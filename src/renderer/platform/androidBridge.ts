import { Capacitor, registerPlugin } from "@capacitor/core";
import type { KeyBoxApi } from "../../main/preload.cjs";
import {
  buildCsvImportPreview,
  exportEntriesToCsv,
} from "../../shared/csvImport.js";
import type {
  AppSettings,
  BackupInfo,
  CsvImportPreview,
  DriveProvider,
  RecentVaultInfo,
  SaveVaultOutcome,
  VaultDocument,
  VaultEntry,
  VaultEntryDraft,
  VaultSessionInfo,
  VaultStatePayload,
} from "../../shared/types.js";
import {
  base64ToBytes,
  bytesToBase64,
  decryptVaultDocumentWeb,
  encryptVaultDocumentWeb,
  sha256HexWeb,
  WebVaultCryptoError,
} from "../../shared/vaultCryptoWeb.js";
import { mergeVaultDocuments } from "../../shared/vaultMerge.js";

interface KeyBoxNativePlugin {
  loadSettings(): Promise<{ json: string }>;
  saveSettings(opts: { json: string }): Promise<void>;
  pickOpenFile(): Promise<{ uri: string; name: string } | null>;
  pickCreateFile(opts: {
    suggestedName: string;
  }): Promise<{ uri: string; name: string } | null>;
  readVaultBytes(opts: {
    uri: string;
  }): Promise<{ base64: string; name: string; exists: boolean }>;
  writeVaultBytes(opts: { uri: string; base64: string }): Promise<void>;
  checkVaultExists(opts: {
    uris: string[];
  }): Promise<{ map: Record<string, boolean> }>;
  writeLocalBackup(opts: {
    vaultId: string;
    base64: string;
  }): Promise<{ path: string }>;
  listBackups(opts: { vaultId: string }): Promise<{ items: BackupInfo[] }>;
  pickCsvAndRead(): Promise<{
    uri: string;
    name: string;
    content: string;
  } | null>;
  exportTextFile(opts: {
    suggestedName: string;
    mimeType: string;
    content: string;
  }): Promise<{ uri: string } | null>;
  copySecret(opts: { secret: string }): Promise<void>;
  clearClipboard(): Promise<void>;
  openExternalUrl(opts: { url: string }): Promise<{ opened: boolean }>;
  addListener(
    eventName: "appResumed" | "appPaused",
    listenerFunc: () => void,
  ): Promise<{ remove: () => Promise<void> }>;
}

const KeyBoxNative = registerPlugin<KeyBoxNativePlugin>("KeyBoxNative");

export function isAndroidPlatform(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
}

function classifyAndroidDriveProvider(uri: string): DriveProvider {
  const lower = uri.toLowerCase();
  if (lower.includes("com.google.android.apps.docs")) return "gdrive";
  if (lower.includes("com.microsoft.skydrive") || lower.includes("onedrive")) {
    return "onedrive";
  }
  if (lower.includes("nextcloud") || lower.includes("owncloud")) {
    return "nextcloud";
  }
  if (lower.includes("dropbox")) return "dropbox";
  return "local";
}

function cloneDoc(doc: VaultDocument): VaultDocument {
  return {
    ...doc,
    entries: doc.entries.map((e) => ({ ...e })),
  };
}

const DEFAULT_SETTINGS: AppSettings = {
  recentVaults: [],
  autoLockMinutes: 5,
  clipboardClearSeconds: 20,
  autoTypeShortcut: "CommandOrControl+Alt+P",
  autoTypeDirectSingleMatch: true,
  autoTypeDirectSingleMatchMigrated: true,
  minimizeToTrayOnClose: false,
  launchAtStartup: false,
};

export function installPlatformBridge(): void {
  if (typeof window === "undefined") return;
  if (window.keybox) return;
  if (!Capacitor.isNativePlatform()) return;

  let settingsCache: AppSettings = { ...DEFAULT_SETTINGS, recentVaults: [] };
  let activeUri: string | null = null;
  let masterPassword: string | null = null;
  let loadedDiskHash: string | null = null;
  let baseDoc: VaultDocument | null = null;
  let workingDoc: VaultDocument | null = null;
  let lastCsvPreview: CsvImportPreview | null = null;
  let lastActivityMs = Date.now();
  let lastDiskChanged = false;

  let lastCopiedSecret: string | null = null;
  let clipboardTimer: ReturnType<typeof setInterval> | null = null;
  let clipboardRemaining = 0;

  const lockListeners = new Set<() => void>();
  const diskChangedListeners = new Set<(changed: boolean) => void>();
  const clipboardListeners = new Set<(sec: number) => void>();
  const prefsListeners = new Set<(settings: AppSettings) => void>();

  const emitLocked = () => {
    for (const cb of lockListeners) cb();
  };
  const emitDiskChanged = (changed: boolean) => {
    for (const cb of diskChangedListeners) cb(changed);
  };
  const emitClipTick = (sec: number) => {
    for (const cb of clipboardListeners) cb(sec);
  };
  const emitPrefsUpdated = (settings: AppSettings) => {
    for (const cb of prefsListeners) cb(settings);
  };

  async function loadSettingsFromNative(): Promise<AppSettings> {
    try {
      const { json } = await KeyBoxNative.loadSettings();
      if (json) {
        const parsed = JSON.parse(json) as Partial<AppSettings>;
        const rawRecents = Array.isArray(parsed.recentVaults)
          ? parsed.recentVaults
          : [];
        const existRes = await KeyBoxNative.checkVaultExists({
          uris: rawRecents.map((r) => r.filePath),
        }).catch(() => ({ map: {} as Record<string, boolean> }));

        const recentVaults: RecentVaultInfo[] = rawRecents
          .filter(
            (r): r is RecentVaultInfo =>
              Boolean(r) && typeof r.filePath === "string",
          )
          .map((r) => ({
            ...r,
            driveProvider: classifyAndroidDriveProvider(r.filePath),
            exists: existRes.map[r.filePath] ?? true,
          }));

        settingsCache = {
          ...DEFAULT_SETTINGS,
          ...parsed,
          recentVaults,
        };
      }
    } catch {
      settingsCache = { ...DEFAULT_SETTINGS, recentVaults: [] };
    }
    return settingsCache;
  }

  async function saveSettingsToNative(): Promise<void> {
    await KeyBoxNative.saveSettings({
      json: JSON.stringify(settingsCache),
    });
  }

  async function recordRecent(uri: string, name: string): Promise<void> {
    const now = new Date().toISOString();
    const filtered = settingsCache.recentVaults.filter(
      (r) => r.filePath !== uri,
    );
    settingsCache.recentVaults = [
      {
        filePath: uri,
        name,
        driveProvider: classifyAndroidDriveProvider(uri),
        lastOpenedAt: now,
        exists: true,
      },
      ...filtered,
    ].slice(0, 8);
    await saveSettingsToNative();
  }

  function buildSessionInfo(diskChanged: boolean): VaultSessionInfo {
    if (!workingDoc || !activeUri) {
      throw new Error("Vault is locked.");
    }
    let activeCount = 0;
    let trashedCount = 0;
    for (const e of workingDoc.entries) {
      if (e.deletedAt) trashedCount += 1;
      else activeCount += 1;
    }
    return {
      filePath: activeUri,
      vaultId: workingDoc.vaultId,
      name: workingDoc.name,
      revision: workingDoc.revision,
      updatedAt: workingDoc.updatedAt,
      driveProvider: classifyAndroidDriveProvider(activeUri),
      activeCount,
      trashedCount,
      diskChanged,
      autoLockMinutes: settingsCache.autoLockMinutes,
      clipboardClearSeconds: settingsCache.clipboardClearSeconds,
      autoTypeShortcut: settingsCache.autoTypeShortcut,
      autoTypeDirectSingleMatch: settingsCache.autoTypeDirectSingleMatch,
      minimizeToTrayOnClose: settingsCache.minimizeToTrayOnClose,
      launchAtStartup: false,
    };
  }

  async function getStatePayload(): Promise<VaultStatePayload> {
    if (!workingDoc) throw new Error("Vault is locked.");
    const { items: backups } = await KeyBoxNative.listBackups({
      vaultId: workingDoc.vaultId,
    }).catch(() => ({ items: [] as BackupInfo[] }));
    return {
      session: buildSessionInfo(lastDiskChanged),
      entries: workingDoc.entries.map((e) => ({ ...e })),
      backups,
    };
  }

  function clearSecretClipboard(force: boolean): void {
    if (clipboardTimer) {
      clearInterval(clipboardTimer);
      clipboardTimer = null;
    }
    if (lastCopiedSecret !== null && force) {
      void KeyBoxNative.clearClipboard().catch(() => {});
    }
    lastCopiedSecret = null;
    clipboardRemaining = 0;
    emitClipTick(0);
  }

  function lockInternal(): void {
    clearSecretClipboard(true);
    masterPassword = null;
    if (workingDoc) {
      for (const e of workingDoc.entries) {
        e.password = "";
        e.totpSecret = "";
      }
    }
    workingDoc = null;
    baseDoc = null;
    activeUri = null;
    loadedDiskHash = null;
    lastCsvPreview = null;
    lastDiskChanged = false;
    emitLocked();
  }

  async function checkRemoteChanged(): Promise<boolean> {
    if (!activeUri || !loadedDiskHash) return false;
    try {
      const readRes = await KeyBoxNative.readVaultBytes({ uri: activeUri });
      if (!readRes.exists || !readRes.base64) return false;
      const diskBytes = base64ToBytes(readRes.base64);
      const hash = await sha256HexWeb(diskBytes);
      const changed = hash !== loadedDiskHash;
      if (changed !== lastDiskChanged) {
        lastDiskChanged = changed;
        emitDiskChanged(changed);
      }
      return changed;
    } catch {
      return false;
    }
  }

  async function persistWithMerge(
    writeEvenIfUnchanged: boolean,
  ): Promise<SaveVaultOutcome> {
    if (!workingDoc || !activeUri || !masterPassword) {
      throw new Error("Vault is locked.");
    }

    const now = new Date().toISOString();
    workingDoc.updatedAt = now;
    let docToSave = cloneDoc(workingDoc);
    let mergedRemoteEntries = 0;

    const readRes = await KeyBoxNative.readVaultBytes({ uri: activeUri });
    if (readRes.exists && readRes.base64) {
      const diskBytes = base64ToBytes(readRes.base64);
      const diskHash = await sha256HexWeb(diskBytes);

      if (loadedDiskHash && diskHash !== loadedDiskHash) {
        try {
          const { doc: remoteDoc } = await decryptVaultDocumentWeb(
            diskBytes,
            masterPassword,
          );
          if (remoteDoc.vaultId === workingDoc.vaultId) {
            const merged = mergeVaultDocuments(
              baseDoc,
              workingDoc,
              remoteDoc,
              now,
            );
            docToSave = merged.merged;
            mergedRemoteEntries = merged.mergedRemoteEntries;
          } else {
            docToSave.revision += 1;
          }
        } catch (err) {
          if (
            err instanceof WebVaultCryptoError &&
            err.code === "WRONG_PASSWORD_OR_CORRUPTED"
          ) {
            return {
              status: "master-password-changed-remotely",
              session: buildSessionInfo(true),
              entries: workingDoc.entries.map((e) => ({ ...e })),
              mergedRemoteEntries: 0,
            };
          }
          throw err;
        }
        await KeyBoxNative.writeLocalBackup({
          vaultId: workingDoc.vaultId,
          base64: readRes.base64,
        }).catch(() => {});
      } else if (writeEvenIfUnchanged) {
        docToSave.revision += 1;
        await KeyBoxNative.writeLocalBackup({
          vaultId: workingDoc.vaultId,
          base64: readRes.base64,
        }).catch(() => {});
      } else {
        return {
          status: "saved",
          session: buildSessionInfo(false),
          entries: workingDoc.entries.map((e) => ({ ...e })),
          mergedRemoteEntries: 0,
        };
      }
    }

    const encrypted = await encryptVaultDocumentWeb(docToSave, masterPassword);
    const b64 = bytesToBase64(encrypted);
    await KeyBoxNative.writeVaultBytes({ uri: activeUri, base64: b64 });

    loadedDiskHash = await sha256HexWeb(encrypted);
    lastDiskChanged = false;
    emitDiskChanged(false);
    baseDoc = cloneDoc(docToSave);
    workingDoc = cloneDoc(docToSave);
    await recordRecent(activeUri, docToSave.name);

    return {
      status: "saved",
      session: buildSessionInfo(false),
      entries: workingDoc.entries.map((e) => ({ ...e })),
      mergedRemoteEntries,
    };
  }

  // Auto-lock & Drive re-check on resume
  void KeyBoxNative.addListener("appResumed", () => {
    if (!workingDoc) return;
    const idleMs = Date.now() - lastActivityMs;
    if (idleMs >= settingsCache.autoLockMinutes * 60 * 1000) {
      lockInternal();
      return;
    }
    void checkRemoteChanged();
  });

  setInterval(() => {
    if (!workingDoc) return;
    const idleMs = Date.now() - lastActivityMs;
    if (idleMs >= settingsCache.autoLockMinutes * 60 * 1000) {
      lockInternal();
    }
  }, 5000);

  const api: KeyBoxApi = {
    app: {
      getSettings: () => loadSettingsFromNative(),
      updatePreferences: async (prefs) => {
        lastActivityMs = Date.now();
        if (typeof prefs.autoLockMinutes === "number") {
          settingsCache.autoLockMinutes = Math.max(
            1,
            Math.min(120, Math.round(prefs.autoLockMinutes)),
          );
        }
        if (typeof prefs.clipboardClearSeconds === "number") {
          settingsCache.clipboardClearSeconds = Math.max(
            5,
            Math.min(120, Math.round(prefs.clipboardClearSeconds)),
          );
        }
        await saveSettingsToNative();
        emitPrefsUpdated({ ...settingsCache });
        return {
          ...settingsCache,
          shortcutOk: true,
          startupOk: true,
          startupBlockedByUser: false,
        };
      },
      detectDrives: async () => [],
      removeRecentVault: async (filePath) => {
        settingsCache.recentVaults = settingsCache.recentVaults.filter(
          (r) => r.filePath !== filePath,
        );
        await saveSettingsToNative();
        return settingsCache.recentVaults;
      },
      onPreferencesUpdated: (cb) => {
        prefsListeners.add(cb);
        return () => {
          prefsListeners.delete(cb);
        };
      },
    },
    vault: {
      pickOpenFile: async () => {
        const res = await KeyBoxNative.pickOpenFile();
        return res?.uri ?? null;
      },
      pickCreatePath: async (_defaultDir, suggestedName) => {
        const clean = (suggestedName || "Mon-Coffre").trim();
        const fileName = clean.toLowerCase().endsWith(".keybox")
          ? clean
          : `${clean}.keybox`;
        const res = await KeyBoxNative.pickCreateFile({
          suggestedName: fileName,
        });
        return res?.uri ?? null;
      },
      create: async (targetUri, vaultName, pwd) => {
        lastActivityMs = Date.now();
        const now = new Date().toISOString();
        const doc: VaultDocument = {
          vaultId: globalThis.crypto.randomUUID(),
          name: vaultName.trim() || "Mon coffre KeyBox",
          revision: 1,
          createdAt: now,
          updatedAt: now,
          entries: [],
        };
        const encrypted = await encryptVaultDocumentWeb(doc, pwd);
        await KeyBoxNative.writeVaultBytes({
          uri: targetUri,
          base64: bytesToBase64(encrypted),
        });
        activeUri = targetUri;
        masterPassword = pwd;
        loadedDiskHash = await sha256HexWeb(encrypted);
        lastDiskChanged = false;
        baseDoc = cloneDoc(doc);
        workingDoc = cloneDoc(doc);
        await recordRecent(targetUri, doc.name);
        return getStatePayload();
      },
      open: async (targetUri, pwd) => {
        lastActivityMs = Date.now();
        const res = await KeyBoxNative.readVaultBytes({ uri: targetUri });
        if (!res.exists || !res.base64) {
          throw new Error("Vault file not found.");
        }
        const bytes = base64ToBytes(res.base64);
        const { doc } = await decryptVaultDocumentWeb(bytes, pwd);
        activeUri = targetUri;
        masterPassword = pwd;
        loadedDiskHash = await sha256HexWeb(bytes);
        lastDiskChanged = false;
        baseDoc = cloneDoc(doc);
        workingDoc = cloneDoc(doc);
        await recordRecent(targetUri, doc.name);
        return getStatePayload();
      },
      lock: async () => {
        lockInternal();
      },
      syncFromDisk: async () => {
        lastActivityMs = Date.now();
        return persistWithMerge(false);
      },
      upsertEntry: async (draft: VaultEntryDraft) => {
        lastActivityMs = Date.now();
        if (!workingDoc) throw new Error("Vault is locked.");
        const now = new Date().toISOString();
        const idx = draft.id
          ? workingDoc.entries.findIndex((e) => e.id === draft.id)
          : -1;
        if (idx >= 0) {
          const existing = workingDoc.entries[idx];
          const passwordChanged = existing.password !== draft.password;
          workingDoc.entries[idx] = {
            ...existing,
            title: draft.title.trim(),
            username: draft.username.trim(),
            password: draft.password,
            url: draft.url.trim(),
            category: draft.category,
            totpSecret: draft.totpSecret.trim(),
            notes: draft.notes,
            favorite: draft.favorite,
            appMatch: draft.appMatch?.trim() ?? "",
            autoTypeSequence: draft.autoTypeSequence?.trim() ?? "",
            updatedAt: now,
            passwordUpdatedAt: passwordChanged
              ? now
              : existing.passwordUpdatedAt,
            deletedAt: null,
          };
        } else {
          workingDoc.entries.push({
            id: draft.id || globalThis.crypto.randomUUID(),
            title: draft.title.trim(),
            username: draft.username.trim(),
            password: draft.password,
            url: draft.url.trim(),
            category: draft.category,
            totpSecret: draft.totpSecret.trim(),
            notes: draft.notes,
            favorite: draft.favorite,
            appMatch: draft.appMatch?.trim() ?? "",
            autoTypeSequence: draft.autoTypeSequence?.trim() ?? "",
            createdAt: now,
            updatedAt: now,
            passwordUpdatedAt: now,
            deletedAt: null,
          });
        }
        return persistWithMerge(true);
      },
      moveToTrash: async (entryId) => {
        lastActivityMs = Date.now();
        if (!workingDoc) throw new Error("Vault is locked.");
        const target = workingDoc.entries.find((e) => e.id === entryId);
        if (!target) throw new Error("Entry not found.");
        const now = new Date().toISOString();
        target.deletedAt = now;
        target.updatedAt = now;
        return persistWithMerge(true);
      },
      restoreEntry: async (entryId) => {
        lastActivityMs = Date.now();
        if (!workingDoc) throw new Error("Vault is locked.");
        const target = workingDoc.entries.find((e) => e.id === entryId);
        if (!target) throw new Error("Entry not found.");
        target.deletedAt = null;
        target.updatedAt = new Date().toISOString();
        return persistWithMerge(true);
      },
      deleteForever: async (entryId) => {
        lastActivityMs = Date.now();
        if (!workingDoc) throw new Error("Vault is locked.");
        workingDoc.entries = workingDoc.entries.filter(
          (e) => e.id !== entryId,
        );
        return persistWithMerge(true);
      },
      changeMasterPassword: async (currentPwd, newPwd) => {
        lastActivityMs = Date.now();
        if (!workingDoc || !masterPassword) throw new Error("Vault is locked.");
        if (currentPwd !== masterPassword) {
          throw new WebVaultCryptoError(
            "WRONG_PASSWORD_OR_CORRUPTED",
            "Current master password does not match.",
          );
        }
        masterPassword = newPwd;
        return persistWithMerge(true);
      },
      saveCopyTo: async (targetUri) => {
        lastActivityMs = Date.now();
        if (!workingDoc || !masterPassword) throw new Error("Vault is locked.");
        const encrypted = await encryptVaultDocumentWeb(
          workingDoc,
          masterPassword,
        );
        await KeyBoxNative.writeVaultBytes({
          uri: targetUri,
          base64: bytesToBase64(encrypted),
        });
        activeUri = targetUri;
        loadedDiskHash = await sha256HexWeb(encrypted);
        lastDiskChanged = false;
        baseDoc = cloneDoc(workingDoc);
        await recordRecent(targetUri, workingDoc.name);
        return getStatePayload();
      },
      onLocked: (cb) => {
        lockListeners.add(cb);
        return () => {
          lockListeners.delete(cb);
        };
      },
      onDiskChanged: (cb) => {
        diskChangedListeners.add(cb);
        return () => {
          diskChangedListeners.delete(cb);
        };
      },
    },
    autotype: {
      getLastTarget: async () => null,
      runForEntry: async () => ({
        ok: false,
        reason: "bridge-error",
        message: "Not supported on Android.",
      }),
      submitPicker: async () => ({
        ok: false,
        reason: "bridge-error",
        message: "Not supported on Android.",
      }),
      cancelPicker: async () => {},
      focusMainFromPicker: async () => {},
      setDirectMode: async () => false,
      setPinned: async () => false,
      onPickerData: () => () => {},
      onFeedback: () => () => {},
      onTargetUpdated: () => () => {},
    },
    transfer: {
      pickCsvAndPreview: async () => {
        if (!workingDoc) return null;
        lastActivityMs = Date.now();
        const file = await KeyBoxNative.pickCsvAndRead();
        if (!file || typeof file.content !== "string") return null;
        const preview = buildCsvImportPreview(
          file.content,
          file.name,
          workingDoc.entries,
        );
        lastCsvPreview = preview;
        return preview;
      },
      applyCsvImport: async (skipDuplicates) => {
        if (!workingDoc || !lastCsvPreview) {
          throw new Error("No CSV import preview ready.");
        }
        lastActivityMs = Date.now();
        const selected = skipDuplicates
          ? lastCsvPreview.candidates.filter((c) => !c.duplicateOfId)
          : lastCsvPreview.candidates;
        const now = new Date().toISOString();
        for (const c of selected) {
          workingDoc.entries.push({
            id: globalThis.crypto.randomUUID(),
            title: c.title.trim() || "Compte importé",
            username: c.username.trim(),
            password: c.password,
            url: c.url.trim(),
            category: c.category,
            totpSecret: c.totpSecret.trim(),
            notes: c.notes,
            favorite: false,
            appMatch: "",
            autoTypeSequence: "",
            createdAt: now,
            updatedAt: now,
            passwordUpdatedAt: now,
            deletedAt: null,
          });
        }
        return persistWithMerge(true);
      },
      trashLastCsv: async () => false,
      exportPlaintext: async (format) => {
        if (!workingDoc) return null;
        lastActivityMs = Date.now();
        const ext = format === "json" ? "json" : "csv";
        const safeName = workingDoc.name.replace(/[<>:"/\\|?*]+/g, "-");
        const activeEntries: VaultEntry[] = workingDoc.entries.filter(
          (e) => !e.deletedAt,
        );
        const content =
          format === "json"
            ? JSON.stringify(
                {
                  exportedAt: new Date().toISOString(),
                  vaultName: workingDoc.name,
                  entries: activeEntries,
                },
                null,
                2,
              )
            : exportEntriesToCsv(activeEntries);
        const res = await KeyBoxNative.exportTextFile({
          suggestedName: `${safeName}-export.${ext}`,
          mimeType: format === "json" ? "application/json" : "text/csv",
          content,
        });
        return res?.uri ?? null;
      },
      openBackupsFolder: async () => "",
    },
    system: {
      copySecret: async (secret) => {
        lastActivityMs = Date.now();
        const text = String(secret || "");
        if (!text) return { clearSeconds: 0 };
        clearSecretClipboard(false);
        await KeyBoxNative.copySecret({ secret: text });
        lastCopiedSecret = text;
        const clearSeconds = settingsCache.clipboardClearSeconds;
        clipboardRemaining = clearSeconds;
        emitClipTick(clipboardRemaining);
        clipboardTimer = setInterval(() => {
          clipboardRemaining -= 1;
          if (clipboardRemaining <= 0) {
            clearSecretClipboard(true);
          } else {
            emitClipTick(clipboardRemaining);
          }
        }, 1000);
        return { clearSeconds };
      },
      clearClipboardNow: async () => {
        clearSecretClipboard(true);
      },
      openExternalUrl: async (rawUrl) => {
        lastActivityMs = Date.now();
        const res = await KeyBoxNative.openExternalUrl({ url: rawUrl });
        return res?.opened === true;
      },
      touchActivity: async () => {
        lastActivityMs = Date.now();
      },
      onClipboardTick: (cb) => {
        clipboardListeners.add(cb);
        return () => {
          clipboardListeners.delete(cb);
        };
      },
    },
  };

  window.keybox = api;
}
