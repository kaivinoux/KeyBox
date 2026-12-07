import { contextBridge, ipcRenderer } from "electron";
import type {
  AppSettings,
  AutoTypeExecutionResult,
  AutoTypeMode,
  AutoTypePickerPayload,
  CsvImportPreview,
  DetectedDriveFolder,
  ForegroundWindowInfo,
  RecentVaultInfo,
  SaveVaultOutcome,
  VaultEntryDraft,
  VaultStatePayload,
} from "../shared/types.js";

const api = {
  app: {
    getSettings: (): Promise<AppSettings> =>
      ipcRenderer.invoke("app:getSettings"),
    updatePreferences: (prefs: {
      autoLockMinutes?: number;
      clipboardClearSeconds?: number;
      autoTypeShortcut?: string;
      autoTypeDirectSingleMatch?: boolean;
      minimizeToTrayOnClose?: boolean;
      launchAtStartup?: boolean;
    }): Promise<
      AppSettings & {
        shortcutOk: boolean;
        startupOk?: boolean;
        startupBlockedByUser?: boolean;
      }
    > => ipcRenderer.invoke("app:updatePreferences", prefs),
    detectDrives: (): Promise<DetectedDriveFolder[]> =>
      ipcRenderer.invoke("app:detectDrives"),
    removeRecentVault: (filePath: string): Promise<RecentVaultInfo[]> =>
      ipcRenderer.invoke("app:removeRecentVault", filePath),
    onPreferencesUpdated: (cb: (settings: AppSettings) => void) => {
      const listener = (_: unknown, settings: AppSettings) => cb(settings);
      ipcRenderer.on("app:preferencesUpdated", listener);
      return (): void => {
        ipcRenderer.removeListener("app:preferencesUpdated", listener);
      };
    },
  },
  vault: {
    pickOpenFile: (): Promise<string | null> =>
      ipcRenderer.invoke("vault:pickOpenFile"),
    pickCreatePath: (
      defaultDir?: string,
      suggestedName?: string,
    ): Promise<string | null> =>
      ipcRenderer.invoke("vault:pickCreatePath", defaultDir, suggestedName),
    create: (
      targetPath: string,
      vaultName: string,
      masterPassword: string,
    ): Promise<VaultStatePayload> =>
      ipcRenderer.invoke("vault:create", targetPath, vaultName, masterPassword),
    open: (
      targetPath: string,
      masterPassword: string,
    ): Promise<VaultStatePayload> =>
      ipcRenderer.invoke("vault:open", targetPath, masterPassword),
    lock: (): Promise<void> => ipcRenderer.invoke("vault:lock"),
    syncFromDisk: (): Promise<SaveVaultOutcome> =>
      ipcRenderer.invoke("vault:syncFromDisk"),
    upsertEntry: (draft: VaultEntryDraft): Promise<SaveVaultOutcome> =>
      ipcRenderer.invoke("vault:upsertEntry", draft),
    moveToTrash: (entryId: string): Promise<SaveVaultOutcome> =>
      ipcRenderer.invoke("vault:moveToTrash", entryId),
    restoreEntry: (entryId: string): Promise<SaveVaultOutcome> =>
      ipcRenderer.invoke("vault:restoreEntry", entryId),
    deleteForever: (entryId: string): Promise<SaveVaultOutcome> =>
      ipcRenderer.invoke("vault:deleteForever", entryId),
    changeMasterPassword: (
      currentPassword: string,
      newPassword: string,
    ): Promise<SaveVaultOutcome> =>
      ipcRenderer.invoke(
        "vault:changeMasterPassword",
        currentPassword,
        newPassword,
      ),
    saveCopyTo: (targetPath: string): Promise<VaultStatePayload> =>
      ipcRenderer.invoke("vault:saveCopyTo", targetPath),
    onLocked: (cb: () => void) => {
      const listener = () => cb();
      ipcRenderer.on("vault:locked", listener);
      return (): void => {
        ipcRenderer.removeListener("vault:locked", listener);
      };
    },
    onDiskChanged: (cb: (changed: boolean) => void) => {
      const listener = (_: unknown, changed: boolean) => cb(changed);
      ipcRenderer.on("vault:diskChanged", listener);
      return (): void => {
        ipcRenderer.removeListener("vault:diskChanged", listener);
      };
    },
  },
  autotype: {
    getLastTarget: (): Promise<ForegroundWindowInfo | null> =>
      ipcRenderer.invoke("autotype:getLastTarget"),
    runForEntry: (
      entryId: string,
      mode: AutoTypeMode,
    ): Promise<AutoTypeExecutionResult> =>
      ipcRenderer.invoke("autotype:runForEntry", entryId, mode),
    submitPicker: (
      entryId: string,
      mode: AutoTypeMode,
    ): Promise<AutoTypeExecutionResult> =>
      ipcRenderer.invoke("autotype:submitPicker", entryId, mode),
    cancelPicker: (): Promise<void> =>
      ipcRenderer.invoke("autotype:cancelPicker"),
    focusMainFromPicker: (): Promise<void> =>
      ipcRenderer.invoke("autotype:focusMainFromPicker"),
    setDirectMode: (enabled: boolean): Promise<boolean> =>
      ipcRenderer.invoke("autotype:setDirectMode", enabled),
    setPinned: (pinned: boolean): Promise<boolean> =>
      ipcRenderer.invoke("autotype:setPinned", pinned),
    onPickerData: (cb: (payload: AutoTypePickerPayload) => void) => {
      const listener = (_: unknown, payload: AutoTypePickerPayload) =>
        cb(payload);
      ipcRenderer.on("autotype:pickerData", listener);
      return (): void => {
        ipcRenderer.removeListener("autotype:pickerData", listener);
      };
    },
    onFeedback: (
      cb: (res: AutoTypeExecutionResult & { targetTitle?: string }) => void,
    ) => {
      const listener = (
        _: unknown,
        res: AutoTypeExecutionResult & { targetTitle?: string },
      ) => cb(res);
      ipcRenderer.on("autotype:feedback", listener);
      return (): void => {
        ipcRenderer.removeListener("autotype:feedback", listener);
      };
    },
    onTargetUpdated: (cb: (target: ForegroundWindowInfo | null) => void) => {
      const listener = (_: unknown, target: ForegroundWindowInfo | null) =>
        cb(target);
      ipcRenderer.on("autotype:targetUpdated", listener);
      return (): void => {
        ipcRenderer.removeListener("autotype:targetUpdated", listener);
      };
    },
  },
  transfer: {
    pickCsvAndPreview: (): Promise<CsvImportPreview | null> =>
      ipcRenderer.invoke("transfer:pickCsvAndPreview"),
    applyCsvImport: (skipDuplicates: boolean): Promise<SaveVaultOutcome> =>
      ipcRenderer.invoke("transfer:applyCsvImport", skipDuplicates),
    trashLastCsv: (): Promise<boolean> =>
      ipcRenderer.invoke("transfer:trashLastCsv"),
    exportPlaintext: (format: "csv" | "json"): Promise<string | null> =>
      ipcRenderer.invoke("transfer:exportPlaintext", format),
    openBackupsFolder: (): Promise<string> =>
      ipcRenderer.invoke("transfer:openBackupsFolder"),
  },
  system: {
    copySecret: (secret: string): Promise<{ clearSeconds: number }> =>
      ipcRenderer.invoke("system:copySecret", secret),
    clearClipboardNow: (): Promise<void> =>
      ipcRenderer.invoke("system:clearClipboardNow"),
    openExternalUrl: (rawUrl: string): Promise<boolean> =>
      ipcRenderer.invoke("system:openExternalUrl", rawUrl),
    touchActivity: (): Promise<void> =>
      ipcRenderer.invoke("system:touchActivity"),
    onClipboardTick: (cb: (remainingSeconds: number) => void) => {
      const listener = (_: unknown, sec: number) => cb(sec);
      ipcRenderer.on("clipboard:tick", listener);
      return (): void => {
        ipcRenderer.removeListener("clipboard:tick", listener);
      };
    },
  },
};

contextBridge.exposeInMainWorld("keybox", api);
export type KeyBoxApi = typeof api;
