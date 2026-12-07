import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  Notification,
  powerMonitor,
  shell,
  Tray,
} from "electron";
import {
  rankEntriesForWindow,
  type WindowMatchHint,
} from "../shared/autoTypeMatcher.js";
import { normalizeDomain } from "../shared/passwordAudit.js";
import { buildCsvImportPreview, exportEntriesToCsv } from "../shared/csvImport.js";
import { getMessages, normalizeLanguage } from "../shared/i18n.js";
import type {
  AutoTypeExecutionResult,
  AutoTypeMode,
  AutoTypePickerPayload,
  CsvImportPreview,
  ForegroundWindowInfo,
  VaultEntryDraft,
} from "../shared/types.js";
import { AutoTypeService } from "./autotype/autoTypeService.js";
import {
  getWindowsStartupState,
  setWindowsStartupEnabled,
  type ElectronStartupAdapter,
} from "./system/windowsStartup.js";
import { detectDriveFolders } from "./vault/driveDetector.js";
import { VaultCryptoError } from "./vault/vaultCrypto.js";
import { VaultStore } from "./vault/vaultStore.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
let mainWindow: BrowserWindow | null = null;
let pickerWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let store: VaultStore | null = null;
const autoTypeService = new AutoTypeService();

let isQuitting = false;
let lastActivityMs = Date.now();
let lastObservedDiskMtimeMs: number | null = null;
let lastDiskChangedNotified = false;

let lastCopiedSecret: string | null = null;
let clipboardTimer: NodeJS.Timeout | null = null;
let clipboardRemainingSec = 0;

let lastCsvPreview: CsvImportPreview | null = null;
let activePickerTarget: ForegroundWindowInfo | null = null;
let pickerShownAtMs = 0;
let isSubmittingPicker = false;
let isPickerPinned = false;
let userPinnedPicker = false;
let pickerHasCustomPosition = false;
const lastUsedByHwnd = new Map<string, WindowMatchHint>();

function sendToUi(channel: string, payload?: unknown): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

function touchActivity(): void {
  lastActivityMs = Date.now();
}

async function copySecretWithTimer(secret: string): Promise<{ clearSeconds: number }> {
  const text = String(secret || "");
  if (!text) return { clearSeconds: 0 };

  await clearSecretClipboard(false);
  await clipboard.writeText(text);
  lastCopiedSecret = text;

  const clearSeconds = store?.getSettings().clipboardClearSeconds ?? 20;
  clipboardRemainingSec = clearSeconds;
  sendToUi("clipboard:tick", clipboardRemainingSec);

  clipboardTimer = setInterval(() => {
    clipboardRemainingSec -= 1;
    if (clipboardRemainingSec <= 0) {
      void clearSecretClipboard(false);
    } else {
      sendToUi("clipboard:tick", clipboardRemainingSec);
    }
  }, 1000);

  return { clearSeconds };
}

async function clearSecretClipboard(force: boolean): Promise<void> {
  if (clipboardTimer) {
    clearInterval(clipboardTimer);
    clipboardTimer = null;
  }
  const secretToMatch = lastCopiedSecret;
  lastCopiedSecret = null;
  clipboardRemainingSec = 0;
  sendToUi("clipboard:tick", 0);

  if (secretToMatch !== null) {
    try {
      if (force || (await clipboard.readText()) === secretToMatch) {
        clipboard.clear();
      }
    } catch {
      // Ignore clipboard access error on lock screen
    }
  }
}

function lockVaultSession(): void {
  void clearSecretClipboard(false);
  lastCsvPreview = null;
  lastObservedDiskMtimeMs = null;
  lastDiskChangedNotified = false;
  isPickerPinned = false;
  userPinnedPicker = false;
  lastUsedByHwnd.clear();
  if (pickerWindow && !pickerWindow.isDestroyed() && pickerWindow.isVisible()) {
    pickerWindow.hide();
  }
  if (store?.isUnlocked()) {
    store.lock();
    sendToUi("vault:locked");
  }
  refreshTrayMenu();
}

function formatIpcError(err: unknown): string {
  if (err instanceof VaultCryptoError) {
    return err.code;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return String(err);
}

function sanitizeSafeWebUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  const candidate = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function getWindowHwndString(win: BrowserWindow | null): string {
  if (!win || win.isDestroyed()) return "0";
  try {
    const buf = win.getNativeWindowHandle();
    if (buf.length >= 8) return buf.readBigInt64LE(0).toString();
    if (buf.length >= 4) return String(buf.readInt32LE(0));
  } catch {
    // Ignore
  }
  return "0";
}

function appendAutoTypeLog(line: string): void {
  try {
    const logPath = path.join(app.getPath("userData"), "autotype.log");
    fs.appendFileSync(logPath, `${new Date().toISOString()} ${line}\n`, "utf8");
  } catch {
    // Ignore logging errors
  }
}

function resolveBuildAsset(relNames: string[]): string | undefined {
  for (const name of relNames) {
    const candidate = path.join(__dirname, "../../build", name);
    const unpacked = candidate.replace(
      /app\.asar([\\/])/i,
      "app.asar.unpacked$1",
    );
    if (unpacked !== candidate && fs.existsSync(unpacked)) return unpacked;
    if (fs.existsSync(candidate)) return candidate;
  }
  return undefined;
}

function resolveWindowIconPath(): string | undefined {
  return resolveBuildAsset(
    process.platform === "win32"
      ? ["icon.ico", "icon.png"]
      : ["icon.png"],
  );
}

function resolveTrayIconPath(): string | undefined {
  return resolveBuildAsset(
    process.platform === "win32"
      ? ["tray-icon.ico", "tray-icon.png", "icon.ico", "icon.png"]
      : ["tray-icon.png", "icon.png"],
  );
}

function showMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  if (!mainWindow.isVisible()) mainWindow.show();
  mainWindow.focus();
}

function notifyAutoTypeIssue(
  res: AutoTypeExecutionResult,
  targetTitle?: string,
): void {
  sendToUi("autotype:feedback", { ...res, targetTitle });
  if (!res.ok && Notification.isSupported()) {
    const body =
      res.reason === "uipi-elevated"
        ? "Windows a bloqué la frappe (fenêtre Administrateur). Mot de passe copié temporairement."
        : res.reason === "window-lost"
          ? "La fenêtre cible a changé ou disparu avant la frappe."
          : res.message || "Échec Auto-Type.";
    new Notification({
      title: "IA For EveryOne — KeyBox",
      body,
    }).show();
  }
}

async function runAutoTypeOnTarget(
  entryId: string,
  mode: AutoTypeMode,
  target: ForegroundWindowInfo | null,
  pickerHwnd?: string,
): Promise<AutoTypeExecutionResult> {
  if (!store?.isUnlocked()) {
    return { ok: false, reason: "locked", message: "Vault is locked." };
  }
  const entry = store.getEntryById(entryId);
  if (!entry) {
    return { ok: false, reason: "entry-not-found", message: "Entry not found." };
  }
  if (!target || !target.hwnd || target.hwnd === "0") {
    appendAutoTypeLog(`ABORT no-target mode=${mode}`);
    return {
      ok: false,
      reason: "window-lost",
      message: "No external target window captured.",
    };
  }

  const res = await autoTypeService.executeForEntry(
    entry,
    target.hwnd,
    mode,
    async (secret) => {
      await copySecretWithTimer(secret);
    },
    pickerHwnd,
  );
  appendAutoTypeLog(
    `EXEC targetHwnd=${target.hwnd} proc=${target.processName} mode=${mode} pickerHwnd=${pickerHwnd || "0"} ok=${res.ok} reason=${res.reason || "none"} msg=${res.message || ""}`,
  );
  if (res.ok) {
    lastUsedByHwnd.set(target.hwnd, {
      entryId: entry.id,
      domain: normalizeDomain(entry.url),
    });
  }
  notifyAutoTypeIssue(res, target.title || target.processName);
  return res;
}

async function handleGlobalAutoTypeShortcut(): Promise<void> {
  if (!store) return;

  let target: ForegroundWindowInfo | null = null;
  try {
    target = await autoTypeService.captureTargetWindow(process.pid);
  } catch (err) {
    appendAutoTypeLog(
      `SHORTCUT_ERR ${err instanceof Error ? err.message : String(err)}`,
    );
  }
  if (!target) {
    target = { hwnd: "0", title: "", processName: "", processId: 0 };
  }
  activePickerTarget = target;
  appendAutoTypeLog(
    `SHORTCUT targetHwnd=${target.hwnd} proc=${target.processName} unlocked=${store.isUnlocked()}`,
  );
  sendToUi("autotype:targetUpdated", target.hwnd !== "0" ? target : null);

  const settings = store.getSettings();
  if (!store.isUnlocked()) {
    if (pickerWindow && !pickerWindow.isDestroyed()) {
      const payload: AutoTypePickerPayload = {
        targetWindow: target,
        candidates: [],
        shortcut: settings.autoTypeShortcut,
        unlocked: false,
        directSingleMatch: settings.autoTypeDirectSingleMatch,
        pinned: isPickerPinned,
      };
      pickerWindow.webContents.send("autotype:pickerData", payload);
      pickerShownAtMs = Date.now();
      if (!pickerHasCustomPosition) {
        pickerWindow.center();
      }
      pickerWindow.show();
      pickerWindow.focus();
    } else {
      showMainWindow();
    }
    return;
  }

  const state = store.getState();
  const hint =
    target.hwnd !== "0" ? (lastUsedByHwnd.get(target.hwnd) ?? null) : null;
  const candidates = rankEntriesForWindow(state.entries, target, hint);

  if (
    settings.autoTypeDirectSingleMatch &&
    !isPickerPinned &&
    target.hwnd !== "0" &&
    candidates.length > 0
  ) {
    const strongMatches = candidates.filter((c) => c.matchScore >= 55);
    if (strongMatches.length === 1) {
      await runAutoTypeOnTarget(strongMatches[0].entryId, "default", target);
      return;
    }
  }

  if (pickerWindow && !pickerWindow.isDestroyed()) {
    const payload: AutoTypePickerPayload = {
      targetWindow: target,
      candidates,
      shortcut: settings.autoTypeShortcut,
      unlocked: true,
      directSingleMatch: settings.autoTypeDirectSingleMatch,
      pinned: isPickerPinned,
      preferredEntryId: hint?.entryId,
    };
    pickerWindow.webContents.send("autotype:pickerData", payload);
    pickerShownAtMs = Date.now();
    if (!pickerHasCustomPosition) {
      pickerWindow.center();
    }
    pickerWindow.show();
    pickerWindow.focus();
  }
}

function registerAutoTypeShortcut(accelerator: string): boolean {
  globalShortcut.unregisterAll();
  try {
    return globalShortcut.register(accelerator, () => {
      void handleGlobalAutoTypeShortcut();
    });
  } catch {
    return false;
  }
}

function createWindow(): void {
  const iconPath = resolveWindowIconPath();
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 960,
    minHeight: 640,
    title: "IA For EveryOne — KeyBox",
    icon: iconPath,
    backgroundColor: "#020617",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.setMenuBarVisibility(false);

  mainWindow.on("close", (ev) => {
    if (!isQuitting && tray && store?.getSettings().minimizeToTrayOnClose) {
      ev.preventDefault();
      mainWindow?.hide();
    }
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
    if (!isQuitting && (!tray || !store?.getSettings().minimizeToTrayOnClose)) {
      isQuitting = true;
      if (pickerWindow && !pickerWindow.isDestroyed()) {
        pickerWindow.destroy();
      }
      app.quit();
    }
  });

  mainWindow.on("blur", () => {
    setTimeout(() => {
      if (
        mainWindow &&
        !mainWindow.isDestroyed() &&
        !mainWindow.isFocused() &&
        (!pickerWindow || pickerWindow.isDestroyed() || !pickerWindow.isFocused())
      ) {
        void autoTypeService
          .captureTargetWindow(process.pid)
          .then((t) => {
            if (t) sendToUi("autotype:targetUpdated", t);
          })
          .catch(() => {});
      }
    }, 150);
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, "../../dist/index.html"));
  }
}

function createPickerWindow(): void {
  const iconPath = resolveWindowIconPath();
  pickerWindow = new BrowserWindow({
    width: 560,
    height: 490,
    show: false,
    frame: false,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    icon: iconPath,
    backgroundColor: "#020617",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  pickerWindow.on("moved", () => {
    pickerHasCustomPosition = true;
  });

  pickerWindow.on("blur", () => {
    if (
      !isSubmittingPicker &&
      !isPickerPinned &&
      Date.now() - pickerShownAtMs > 250 &&
      pickerWindow?.isVisible()
    ) {
      pickerWindow.hide();
    }
  });

  pickerWindow.on("close", (ev) => {
    if (!isQuitting) {
      ev.preventDefault();
      pickerWindow?.hide();
    }
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    pickerWindow.loadURL(`${devUrl}#picker`);
  } else {
    pickerWindow.loadFile(path.join(__dirname, "../../dist/index.html"), {
      hash: "picker",
    });
  }
}

function refreshTrayMenu(): void {
  if (!tray) return;
  const msg = getMessages(normalizeLanguage(app.getLocale()));
  const unlocked = Boolean(store?.isUnlocked());
  const minimizeOnClose = Boolean(store?.getSettings().minimizeToTrayOnClose);
  const launchAtStartup = Boolean(store?.getSettings().launchAtStartup);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: msg.autoType.trayOpen,
      click: () => showMainWindow(),
    },
    {
      label: msg.autoType.trayLock,
      enabled: unlocked,
      click: () => lockVaultSession(),
    },
    { type: "separator" },
    {
      label: msg.autoType.trayMinimizeOnClose,
      type: "checkbox",
      checked: minimizeOnClose,
      click: (item) => {
        if (!store) return;
        const updated = store.updatePreferences({
          minimizeToTrayOnClose: item.checked,
        });
        sendToUi("app:preferencesUpdated", updated);
        refreshTrayMenu();
      },
    },
    {
      label: msg.autoType.trayLaunchAtStartup,
      type: "checkbox",
      checked: launchAtStartup,
      click: (item) => {
        void setWindowsStartupEnabled(getStartupAdapter(), item.checked).then(
          (st) => {
            if (!store) return;
            const nextVal = st.supported ? st.enabled : item.checked;
            const updated = store.updatePreferences({
              launchAtStartup: nextVal,
            });
            sendToUi("app:preferencesUpdated", updated);
            refreshTrayMenu();
          },
        );
      },
    },
    { type: "separator" },
    {
      label: msg.autoType.trayQuit,
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);
  const stateName = unlocked ? store?.getState().session.name : undefined;
  tray.setToolTip(
    stateName
      ? `IA For EveryOne — KeyBox (${stateName})`
      : "IA For EveryOne — KeyBox",
  );
  tray.setContextMenu(contextMenu);
}

function setupTray(): void {
  const trayIconPath = resolveTrayIconPath();
  if (!trayIconPath) return;
  tray = new Tray(trayIconPath);
  tray.setToolTip("IA For EveryOne — KeyBox");
  refreshTrayMenu();
  tray.on("click", () => showMainWindow());
  tray.on("double-click", () => showMainWindow());
}

function getStartupAdapter(): ElectronStartupAdapter {
  return {
    platform: process.platform,
    isPackaged: app.isPackaged,
    isWindowsStore: Boolean(process.windowsStore),
    appPath: app.getAppPath(),
    execPath: process.execPath,
    getLoginItemSettings: (opts) => app.getLoginItemSettings(opts),
    setLoginItemSettings: (opts) => app.setLoginItemSettings(opts),
  };
}

async function boot(): Promise<void> {
  const gotLock = app.requestSingleInstanceLock();
  if (!gotLock) {
    app.quit();
    return;
  }

  app.on("second-instance", () => {
    showMainWindow();
  });

  await app.whenReady();
  app.setAppUserModelId("com.iaforeveryone.keybox");
  const userDataDir = app.getPath("userData");
  store = new VaultStore(userDataDir);

  if (app.isPackaged) {
    const startupState = await getWindowsStartupState(getStartupAdapter());
    if (
      startupState.supported &&
      startupState.enabled !== store.getSettings().launchAtStartup
    ) {
      store.updatePreferences({ launchAtStartup: startupState.enabled });
    }
  }

  powerMonitor.on("lock-screen", () => lockVaultSession());
  powerMonitor.on("suspend", () => lockVaultSession());

  // Periodic auto-lock & Drive file change monitor
  setInterval(() => {
    if (!store?.isUnlocked()) return;
    const settings = store.getSettings();
    const idleMs = Date.now() - lastActivityMs;
    if (idleMs >= settings.autoLockMinutes * 60 * 1000) {
      lockVaultSession();
      return;
    }

    try {
      const state = store.getState();
      const filePath = state.session.filePath;
      if (fs.existsSync(filePath)) {
        const mtimeMs = fs.statSync(filePath).mtimeMs;
        if (lastObservedDiskMtimeMs === null) {
          lastObservedDiskMtimeMs = mtimeMs;
        } else if (mtimeMs !== lastObservedDiskMtimeMs) {
          lastObservedDiskMtimeMs = mtimeMs;
          const changed = store.getState().session.diskChanged;
          if (changed !== lastDiskChangedNotified) {
            lastDiskChangedNotified = changed;
            sendToUi("vault:diskChanged", changed);
          }
        }
      }
    } catch {
      // Ignore transient cloud sync locks
    }
  }, 4000);

  ipcMain.handle("app:getSettings", () => {
    return store!.getSettings();
  });

  ipcMain.handle(
    "app:updatePreferences",
    async (
      _,
      prefs: {
        autoLockMinutes?: number;
        clipboardClearSeconds?: number;
        autoTypeShortcut?: string;
        autoTypeDirectSingleMatch?: boolean;
        minimizeToTrayOnClose?: boolean;
        launchAtStartup?: boolean;
      },
    ) => {
      touchActivity();
      const prevShortcut = store!.getSettings().autoTypeShortcut;
      const updated = store!.updatePreferences(prefs);
      let shortcutOk = true;
      if (prefs.autoTypeShortcut && prefs.autoTypeShortcut !== prevShortcut) {
        shortcutOk = registerAutoTypeShortcut(updated.autoTypeShortcut);
        if (!shortcutOk) {
          store!.updatePreferences({ autoTypeShortcut: prevShortcut });
          registerAutoTypeShortcut(prevShortcut);
          refreshTrayMenu();
          return {
            ...store!.getSettings(),
            shortcutOk: false,
            startupOk: true,
            startupBlockedByUser: false,
          };
        }
      }
      let startupOk = true;
      let startupBlockedByUser = false;
      if (typeof prefs.launchAtStartup === "boolean") {
        const st = await setWindowsStartupEnabled(
          getStartupAdapter(),
          prefs.launchAtStartup,
        );
        if (st.supported) {
          store!.updatePreferences({ launchAtStartup: st.enabled });
        }
        startupBlockedByUser = st.blockedByUser || st.blockedByPolicy;
        startupOk = !startupBlockedByUser;
      }
      const finalSettings = store!.getSettings();
      sendToUi("app:preferencesUpdated", finalSettings);
      refreshTrayMenu();
      return {
        ...finalSettings,
        shortcutOk,
        startupOk,
        startupBlockedByUser,
      };
    },
  );

  ipcMain.handle("app:detectDrives", () => {
    return detectDriveFolders();
  });

  ipcMain.handle("app:removeRecentVault", (_, filePath: string) => {
    return store!.removeRecentVault(filePath);
  });

  ipcMain.handle("vault:pickOpenFile", async () => {
    if (!mainWindow) return null;
    const res = await dialog.showOpenDialog(mainWindow, {
      title: "Ouvrir un coffre KeyBox (.keybox)",
      properties: ["openFile"],
      filters: [{ name: "KeyBox Vault", extensions: ["keybox"] }],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    return res.filePaths[0];
  });

  ipcMain.handle(
    "vault:pickCreatePath",
    async (_, defaultDir?: string, suggestedName?: string) => {
      if (!mainWindow) return null;
      const baseDir =
        defaultDir && fs.existsSync(defaultDir)
          ? defaultDir
          : app.getPath("documents");
      const cleanName = (suggestedName || "Mon-Coffre")
        .trim()
        .replace(/[<>:"/\\|?*]+/g, "-");
      const defaultPath = path.join(
        baseDir,
        cleanName.endsWith(".keybox") ? cleanName : `${cleanName}.keybox`,
      );
      const res = await dialog.showSaveDialog(mainWindow, {
        title: "Enregistrer le coffre KeyBox",
        defaultPath,
        filters: [{ name: "KeyBox Vault", extensions: ["keybox"] }],
      });
      if (res.canceled || !res.filePath) return null;
      return res.filePath;
    },
  );

  ipcMain.handle(
    "vault:create",
    async (_, targetPath: string, vaultName: string, masterPassword: string) => {
      try {
        touchActivity();
        const payload = await store!.createVault(
          targetPath,
          vaultName,
          masterPassword,
        );
        lastObservedDiskMtimeMs = fs.statSync(payload.session.filePath).mtimeMs;
        lastDiskChangedNotified = false;
        refreshTrayMenu();
        return payload;
      } catch (err) {
        throw new Error(formatIpcError(err));
      }
    },
  );

  ipcMain.handle(
    "vault:open",
    async (_, targetPath: string, masterPassword: string) => {
      try {
        touchActivity();
        const payload = await store!.openVault(targetPath, masterPassword);
        lastObservedDiskMtimeMs = fs.statSync(payload.session.filePath).mtimeMs;
        lastDiskChangedNotified = false;
        refreshTrayMenu();
        return payload;
      } catch (err) {
        throw new Error(formatIpcError(err));
      }
    },
  );

  ipcMain.handle("vault:lock", () => {
    lockVaultSession();
  });

  ipcMain.handle("vault:syncFromDisk", async () => {
    try {
      touchActivity();
      const outcome = await store!.reloadAndMergeFromDisk();
      lastDiskChangedNotified = false;
      if (fs.existsSync(outcome.session.filePath)) {
        lastObservedDiskMtimeMs = fs.statSync(outcome.session.filePath).mtimeMs;
      }
      return outcome;
    } catch (err) {
      throw new Error(formatIpcError(err));
    }
  });

  ipcMain.handle("vault:upsertEntry", async (_, draft: VaultEntryDraft) => {
    try {
      touchActivity();
      const outcome = await store!.upsertEntry(draft);
      lastDiskChangedNotified = false;
      if (fs.existsSync(outcome.session.filePath)) {
        lastObservedDiskMtimeMs = fs.statSync(outcome.session.filePath).mtimeMs;
      }
      return outcome;
    } catch (err) {
      throw new Error(formatIpcError(err));
    }
  });

  ipcMain.handle("vault:moveToTrash", async (_, entryId: string) => {
    try {
      touchActivity();
      return await store!.moveEntryToTrash(entryId);
    } catch (err) {
      throw new Error(formatIpcError(err));
    }
  });

  ipcMain.handle("vault:restoreEntry", async (_, entryId: string) => {
    try {
      touchActivity();
      return await store!.restoreEntry(entryId);
    } catch (err) {
      throw new Error(formatIpcError(err));
    }
  });

  ipcMain.handle("vault:deleteForever", async (_, entryId: string) => {
    try {
      touchActivity();
      return await store!.permanentlyDeleteEntry(entryId);
    } catch (err) {
      throw new Error(formatIpcError(err));
    }
  });

  ipcMain.handle(
    "vault:changeMasterPassword",
    async (_, currentPassword: string, newPassword: string) => {
      try {
        touchActivity();
        return await store!.changeMasterPassword(currentPassword, newPassword);
      } catch (err) {
        throw new Error(formatIpcError(err));
      }
    },
  );

  ipcMain.handle("vault:saveCopyTo", async (_, targetPath: string) => {
    try {
      touchActivity();
      await store!.saveCopyAs(targetPath);
      lastDiskChangedNotified = false;
      const state = store!.getState();
      if (fs.existsSync(state.session.filePath)) {
        lastObservedDiskMtimeMs = fs.statSync(state.session.filePath).mtimeMs;
      }
      return state;
    } catch (err) {
      throw new Error(formatIpcError(err));
    }
  });

  ipcMain.handle("autotype:getLastTarget", () => {
    return autoTypeService.getLastExternalWindow();
  });

  ipcMain.handle(
    "autotype:runForEntry",
    async (_, entryId: string, mode: AutoTypeMode) => {
      touchActivity();
      const target = autoTypeService.getLastExternalWindow();
      if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isFocused()) {
        mainWindow.minimize();
      }
      return runAutoTypeOnTarget(entryId, mode, target);
    },
  );

  ipcMain.handle(
    "autotype:submitPicker",
    async (_, entryId: string, mode: AutoTypeMode) => {
      touchActivity();
      isSubmittingPicker = true;
      const target = activePickerTarget;
      const pickerHwnd =
        pickerWindow && !pickerWindow.isDestroyed() && pickerWindow.isVisible()
          ? getWindowHwndString(pickerWindow)
          : "0";
      const keepOpenForStep =
        mode === "username-only" || mode === "password-only";
      let res: AutoTypeExecutionResult = { ok: false, reason: "bridge-error" };
      try {
        res = await runAutoTypeOnTarget(entryId, mode, target, pickerHwnd);
        if (res.ok) {
          isPickerPinned = userPinnedPicker || keepOpenForStep;
        }
        return res;
      } finally {
        isSubmittingPicker = false;
        if (pickerWindow && !pickerWindow.isDestroyed()) {
          pickerWindow.hide();
          if (res.ok && (userPinnedPicker || keepOpenForStep)) {
            pickerWindow.showInactive();
          }
        }
      }
    },
  );

  ipcMain.handle("autotype:cancelPicker", () => {
    isPickerPinned = false;
    userPinnedPicker = false;
    if (pickerWindow && !pickerWindow.isDestroyed()) {
      pickerWindow.hide();
    }
  });

  ipcMain.handle("autotype:focusMainFromPicker", () => {
    isPickerPinned = false;
    userPinnedPicker = false;
    if (pickerWindow && !pickerWindow.isDestroyed()) {
      pickerWindow.hide();
    }
    showMainWindow();
  });

  ipcMain.handle("autotype:setDirectMode", (_, enabled: boolean) => {
    touchActivity();
    const updated = store!.updatePreferences({
      autoTypeDirectSingleMatch: Boolean(enabled),
    });
    return updated.autoTypeDirectSingleMatch;
  });

  ipcMain.handle("autotype:setPinned", (_, pinned: boolean) => {
    touchActivity();
    userPinnedPicker = Boolean(pinned);
    isPickerPinned = userPinnedPicker;
    return isPickerPinned;
  });

  ipcMain.handle("transfer:pickCsvAndPreview", async () => {
    if (!mainWindow || !store?.isUnlocked()) return null;
    touchActivity();
    const res = await dialog.showOpenDialog(mainWindow, {
      title: "Importer un export CSV (Chrome, Edge, Firefox, Bitwarden, KeePass)",
      properties: ["openFile"],
      filters: [{ name: "CSV", extensions: ["csv", "txt"] }],
    });
    if (res.canceled || res.filePaths.length === 0) return null;

    const csvPath = res.filePaths[0];
    const raw = fs.readFileSync(csvPath, "utf8");
    const preview = buildCsvImportPreview(
      raw,
      csvPath,
      store.getState().entries,
    );
    lastCsvPreview = preview;
    return preview;
  });

  ipcMain.handle(
    "transfer:applyCsvImport",
    async (_, skipDuplicates: boolean) => {
      if (!store?.isUnlocked() || !lastCsvPreview) {
        throw new Error("No CSV import preview ready.");
      }
      touchActivity();
      const selected = skipDuplicates
        ? lastCsvPreview.candidates.filter((c) => !c.duplicateOfId)
        : lastCsvPreview.candidates;

      const drafts: VaultEntryDraft[] = selected.map((c) => ({
        title: c.title,
        username: c.username,
        password: c.password,
        url: c.url,
        category: c.category,
        totpSecret: c.totpSecret,
        notes: c.notes,
        favorite: false,
      }));

      return store.batchAddEntries(drafts);
    },
  );

  ipcMain.handle("transfer:trashLastCsv", async () => {
    if (!lastCsvPreview?.sourcePath) return false;
    const csvPath = lastCsvPreview.sourcePath;
    if (!fs.existsSync(csvPath)) return false;
    await shell.trashItem(csvPath);
    return true;
  });

  ipcMain.handle(
    "transfer:exportPlaintext",
    async (_, format: "csv" | "json") => {
      if (!mainWindow || !store?.isUnlocked()) return null;
      touchActivity();
      const state = store.getState();
      const ext = format === "json" ? "json" : "csv";
      const safeName = state.session.name.replace(/[<>:"/\\|?*]+/g, "-");
      const res = await dialog.showSaveDialog(mainWindow, {
        title: "Exporter une copie de secours non chiffrée",
        defaultPath: path.join(
          app.getPath("documents"),
          `${safeName}-export.${ext}`,
        ),
        filters: [{ name: ext.toUpperCase(), extensions: [ext] }],
      });
      if (res.canceled || !res.filePath) return null;

      const activeEntries = state.entries.filter((e) => !e.deletedAt);
      const content =
        format === "json"
          ? JSON.stringify(
              {
                exportedAt: new Date().toISOString(),
                vaultName: state.session.name,
                entries: activeEntries,
              },
              null,
              2,
            )
          : exportEntriesToCsv(activeEntries);

      fs.writeFileSync(res.filePath, content, "utf8");
      return res.filePath;
    },
  );

  ipcMain.handle("transfer:openBackupsFolder", async () => {
    if (!store?.isUnlocked()) return "";
    const state = store.getState();
    const safeId = state.session.vaultId.replace(/[^a-zA-Z0-9_-]/g, "_");
    const dir = path.join(userDataDir, "backups", safeId);
    fs.mkdirSync(dir, { recursive: true });
    return shell.openPath(dir);
  });

  ipcMain.handle("system:copySecret", async (_, secret: string) => {
    touchActivity();
    return copySecretWithTimer(secret);
  });

  ipcMain.handle("system:clearClipboardNow", async () => {
    await clearSecretClipboard(true);
  });

  ipcMain.handle("system:openExternalUrl", async (_, rawUrl: string) => {
    touchActivity();
    const safe = sanitizeSafeWebUrl(rawUrl);
    if (!safe) return false;
    await shell.openExternal(safe);
    return true;
  });

  ipcMain.handle("system:touchActivity", () => {
    touchActivity();
  });

  createWindow();
  createPickerWindow();
  setupTray();
  registerAutoTypeShortcut(store.getSettings().autoTypeShortcut);

  // Warm up Win32 SendInput worker in background so first Ctrl+Alt+P is instant
  void autoTypeService.warmup().catch(() => {});

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    } else {
      showMainWindow();
    }
  });
}

app.on("before-quit", () => {
  isQuitting = true;
  lockVaultSession();
});

app.on("will-quit", () => {
  globalShortcut.unregisterAll();
  autoTypeService.dispose();
  if (tray) {
    tray.destroy();
    tray = null;
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

boot().catch((err) => {
  console.error("Failed to boot KeyBox:", err);
  app.quit();
});
