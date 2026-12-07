import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type {
  AppSettings,
  BackupInfo,
  RecentVaultInfo,
  SaveVaultOutcome,
  VaultDocument,
  VaultEntry,
  VaultEntryDraft,
  VaultSessionInfo,
  VaultStatePayload,
} from "../../shared/types.js";
import { classifyDriveProvider } from "./driveDetector.js";
import {
  decryptVaultDocument,
  DEFAULT_KDF_PARAMS,
  encryptVaultDocument,
  sha256Hex,
  VaultCryptoError,
} from "./vaultCrypto.js";
import { mergeVaultDocuments } from "./vaultMerge.js";

const SETTINGS_FILE = "settings.json";
const SETTINGS_VERSION = 2;
const MAX_RECENT_VAULTS = 8;
const MAX_BACKUPS_PER_VAULT = 5;

const DEFAULT_SETTINGS: AppSettings = {
  recentVaults: [],
  autoLockMinutes: 5,
  clipboardClearSeconds: 20,
  autoTypeShortcut: "CommandOrControl+Alt+P",
  autoTypeDirectSingleMatch: true,
  autoTypeDirectSingleMatchMigrated: true,
  minimizeToTrayOnClose: true,
  launchAtStartup: false,
};

function cloneDocument(doc: VaultDocument): VaultDocument {
  return {
    ...doc,
    entries: doc.entries.map((e) => ({ ...e })),
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function atomicWriteWithRetry(
  targetPath: string,
  data: Buffer,
): Promise<void> {
  const dir = path.dirname(targetPath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${targetPath}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmpPath, data);

  let lastError: unknown;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      fs.renameSync(tmpPath, targetPath);
      return;
    } catch (err) {
      lastError = err;
      await delay(120 * (attempt + 1));
    }
  }

  // Fallback for VirtualBox/VMware shared folders (vboxsf/hgfs) where rename over existing file can fail
  try {
    fs.writeFileSync(targetPath, data);
    try {
      fs.unlinkSync(tmpPath);
    } catch {
      // Best effort cleanup
    }
    return;
  } catch {
    try {
      fs.unlinkSync(tmpPath);
    } catch {
      // Best effort cleanup
    }
  }
  throw lastError;
}

export class VaultStore {
  private readonly userDataDir: string;
  private readonly kdfMemory: number;
  private readonly kdfPasses: number;

  private filePath: string | null = null;
  private masterPasswordBuf: Buffer | null = null;
  private loadedDiskHash: string | null = null;
  private baseDoc: VaultDocument | null = null;
  private workingDoc: VaultDocument | null = null;
  private settings: AppSettings;

  constructor(
    userDataDir: string,
    options?: { kdfMemory?: number; kdfPasses?: number },
  ) {
    this.userDataDir = userDataDir;
    this.kdfMemory = options?.kdfMemory ?? DEFAULT_KDF_PARAMS.memory;
    this.kdfPasses = options?.kdfPasses ?? DEFAULT_KDF_PARAMS.passes;
    this.settings = this.loadSettings();
  }

  private get settingsPath(): string {
    return path.join(this.userDataDir, SETTINGS_FILE);
  }

  private loadSettings(): AppSettings {
    try {
      if (!fs.existsSync(this.settingsPath)) {
        return { ...DEFAULT_SETTINGS, recentVaults: [] };
      }
      const raw = JSON.parse(fs.readFileSync(this.settingsPath, "utf8"));
      const recentRaw = Array.isArray(raw.recentVaults) ? raw.recentVaults : [];
      const recentVaults: RecentVaultInfo[] = recentRaw
        .filter(
          (item: unknown): item is RecentVaultInfo =>
            Boolean(item) &&
            typeof (item as RecentVaultInfo).filePath === "string" &&
            typeof (item as RecentVaultInfo).name === "string",
        )
        .map((item: RecentVaultInfo) => ({
          ...item,
          driveProvider: classifyDriveProvider(item.filePath),
          exists: fs.existsSync(item.filePath),
        }));
      const isLegacyDefaults =
        typeof raw.settingsVersion !== "number" ||
        raw.settingsVersion < SETTINGS_VERSION;
      const loaded: AppSettings = {
        recentVaults,
        autoLockMinutes:
          typeof raw.autoLockMinutes === "number" &&
          raw.autoLockMinutes >= 1 &&
          raw.autoLockMinutes <= 120
            ? raw.autoLockMinutes
            : DEFAULT_SETTINGS.autoLockMinutes,
        clipboardClearSeconds:
          typeof raw.clipboardClearSeconds === "number" &&
          raw.clipboardClearSeconds >= 5 &&
          raw.clipboardClearSeconds <= 120
            ? raw.clipboardClearSeconds
            : DEFAULT_SETTINGS.clipboardClearSeconds,
        autoTypeShortcut:
          typeof raw.autoTypeShortcut === "string" &&
          raw.autoTypeShortcut.trim().length > 0
            ? raw.autoTypeShortcut.trim()
            : DEFAULT_SETTINGS.autoTypeShortcut,
        autoTypeDirectSingleMatch:
          raw.autoTypeDirectSingleMatchMigrated === true &&
          typeof raw.autoTypeDirectSingleMatch === "boolean"
            ? raw.autoTypeDirectSingleMatch
            : true,
        autoTypeDirectSingleMatchMigrated: true,
        minimizeToTrayOnClose: isLegacyDefaults
          ? true
          : typeof raw.minimizeToTrayOnClose === "boolean"
            ? raw.minimizeToTrayOnClose
            : DEFAULT_SETTINGS.minimizeToTrayOnClose,
        launchAtStartup:
          typeof raw.launchAtStartup === "boolean"
            ? raw.launchAtStartup
            : DEFAULT_SETTINGS.launchAtStartup,
      };
      if (isLegacyDefaults || raw.autoTypeDirectSingleMatchMigrated !== true) {
        try {
          fs.mkdirSync(this.userDataDir, { recursive: true });
          fs.writeFileSync(
            this.settingsPath,
            JSON.stringify(
              { ...loaded, settingsVersion: SETTINGS_VERSION },
              null,
              2,
            ),
            "utf8",
          );
        } catch {
          // Best-effort migration write
        }
      }
      return loaded;
    } catch {
      return { ...DEFAULT_SETTINGS, recentVaults: [] };
    }
  }

  private persistSettings(): void {
    fs.mkdirSync(this.userDataDir, { recursive: true });
    fs.writeFileSync(
      this.settingsPath,
      JSON.stringify(
        { ...this.settings, settingsVersion: SETTINGS_VERSION },
        null,
        2,
      ),
      "utf8",
    );
  }

  private recordRecentVault(filePath: string, name: string): void {
    const resolved = path.resolve(filePath);
    const now = new Date().toISOString();
    const filtered = this.settings.recentVaults.filter(
      (r) => r.filePath.toLowerCase() !== resolved.toLowerCase(),
    );
    const updated: RecentVaultInfo = {
      filePath: resolved,
      name,
      driveProvider: classifyDriveProvider(resolved),
      lastOpenedAt: now,
      exists: fs.existsSync(resolved),
    };
    this.settings.recentVaults = [updated, ...filtered].slice(
      0,
      MAX_RECENT_VAULTS,
    );
    this.persistSettings();
  }

  getRecentVaults(): RecentVaultInfo[] {
    return this.settings.recentVaults.map((item) => ({
      ...item,
      driveProvider: classifyDriveProvider(item.filePath),
      exists: fs.existsSync(item.filePath),
    }));
  }

  getSettings(): AppSettings {
    return {
      ...this.settings,
      recentVaults: this.getRecentVaults(),
    };
  }

  updatePreferences(prefs: {
    autoLockMinutes?: number;
    clipboardClearSeconds?: number;
    autoTypeShortcut?: string;
    autoTypeDirectSingleMatch?: boolean;
    minimizeToTrayOnClose?: boolean;
    launchAtStartup?: boolean;
  }): AppSettings {
    if (
      typeof prefs.autoLockMinutes === "number" &&
      prefs.autoLockMinutes >= 1 &&
      prefs.autoLockMinutes <= 120
    ) {
      this.settings.autoLockMinutes = Math.round(prefs.autoLockMinutes);
    }
    if (
      typeof prefs.clipboardClearSeconds === "number" &&
      prefs.clipboardClearSeconds >= 5 &&
      prefs.clipboardClearSeconds <= 120
    ) {
      this.settings.clipboardClearSeconds = Math.round(
        prefs.clipboardClearSeconds,
      );
    }
    if (
      typeof prefs.autoTypeShortcut === "string" &&
      prefs.autoTypeShortcut.trim().length > 0
    ) {
      this.settings.autoTypeShortcut = prefs.autoTypeShortcut.trim();
    }
    if (typeof prefs.autoTypeDirectSingleMatch === "boolean") {
      this.settings.autoTypeDirectSingleMatch = prefs.autoTypeDirectSingleMatch;
    }
    if (typeof prefs.minimizeToTrayOnClose === "boolean") {
      this.settings.minimizeToTrayOnClose = prefs.minimizeToTrayOnClose;
    }
    if (typeof prefs.launchAtStartup === "boolean") {
      this.settings.launchAtStartup = prefs.launchAtStartup;
    }
    this.persistSettings();
    return this.getSettings();
  }

  removeRecentVault(filePath: string): RecentVaultInfo[] {
    const resolved = path.resolve(filePath).toLowerCase();
    this.settings.recentVaults = this.settings.recentVaults.filter(
      (r) => r.filePath.toLowerCase() !== resolved,
    );
    this.persistSettings();
    return this.getRecentVaults();
  }

  isUnlocked(): boolean {
    return Boolean(this.workingDoc && this.filePath && this.masterPasswordBuf);
  }

  lock(): void {
    if (this.masterPasswordBuf) {
      this.masterPasswordBuf.fill(0);
      this.masterPasswordBuf = null;
    }
    if (this.workingDoc) {
      for (const e of this.workingDoc.entries) {
        e.password = "";
        e.totpSecret = "";
      }
      this.workingDoc = null;
    }
    this.baseDoc = null;
    this.filePath = null;
    this.loadedDiskHash = null;
  }

  private getBackupDir(vaultId: string): string {
    const safeId = vaultId.replace(/[^a-zA-Z0-9_-]/g, "_");
    return path.join(this.userDataDir, "backups", safeId);
  }

  private createLocalBackup(vaultId: string, existingBytes: Buffer): string {
    const dir = this.getBackupDir(vaultId);
    fs.mkdirSync(dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const backupName = `backup-${stamp}.keybox.bak`;
    const backupPath = path.join(dir, backupName);
    fs.writeFileSync(backupPath, existingBytes);

    // Rotate backups (keep newest MAX_BACKUPS_PER_VAULT)
    const files = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(".keybox.bak"))
      .map((f) => {
        const full = path.join(dir, f);
        return { name: f, full, mtimeMs: fs.statSync(full).mtimeMs };
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs);

    for (const stale of files.slice(MAX_BACKUPS_PER_VAULT)) {
      try {
        fs.unlinkSync(stale.full);
      } catch {
        // Ignore cleanup failure
      }
    }

    return backupPath;
  }

  listBackups(vaultId?: string): BackupInfo[] {
    const targetId = vaultId ?? this.workingDoc?.vaultId;
    if (!targetId) return [];
    const dir = this.getBackupDir(targetId);
    if (!fs.existsSync(dir)) return [];

    return fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(".keybox.bak"))
      .map((f) => {
        const full = path.join(dir, f);
        const stat = fs.statSync(full);
        return {
          fileName: f,
          filePath: full,
          createdAt: stat.mtime.toISOString(),
          sizeBytes: stat.size,
        };
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  private hasDiskChanged(): boolean {
    if (!this.filePath || !this.loadedDiskHash) return false;
    try {
      if (!fs.existsSync(this.filePath)) return false;
      const diskBytes = fs.readFileSync(this.filePath);
      return sha256Hex(diskBytes) !== this.loadedDiskHash;
    } catch {
      return false;
    }
  }

  private buildSessionInfo(): VaultSessionInfo {
    if (!this.workingDoc || !this.filePath) {
      throw new Error("No vault is currently unlocked.");
    }
    let activeCount = 0;
    let trashedCount = 0;
    for (const entry of this.workingDoc.entries) {
      if (entry.deletedAt) trashedCount += 1;
      else activeCount += 1;
    }
    return {
      filePath: this.filePath,
      vaultId: this.workingDoc.vaultId,
      name: this.workingDoc.name,
      revision: this.workingDoc.revision,
      updatedAt: this.workingDoc.updatedAt,
      driveProvider: classifyDriveProvider(this.filePath),
      activeCount,
      trashedCount,
      diskChanged: this.hasDiskChanged(),
      autoLockMinutes: this.settings.autoLockMinutes,
      clipboardClearSeconds: this.settings.clipboardClearSeconds,
      autoTypeShortcut: this.settings.autoTypeShortcut,
      autoTypeDirectSingleMatch: this.settings.autoTypeDirectSingleMatch,
      minimizeToTrayOnClose: this.settings.minimizeToTrayOnClose,
      launchAtStartup: this.settings.launchAtStartup,
    };
  }

  getEntryById(entryId: string): VaultEntry | null {
    if (!this.workingDoc) return null;
    const found = this.workingDoc.entries.find(
      (e) => e.id === entryId && !e.deletedAt,
    );
    return found ? { ...found } : null;
  }

  getState(): VaultStatePayload {
    if (!this.workingDoc) {
      throw new Error("Vault is locked.");
    }
    return {
      session: this.buildSessionInfo(),
      entries: this.workingDoc.entries.map((e) => ({ ...e })),
      backups: this.listBackups(),
    };
  }

  async createVault(
    targetPath: string,
    vaultName: string,
    masterPassword: string,
  ): Promise<VaultStatePayload> {
    if (!masterPassword || masterPassword.length < 4) {
      throw new Error("Master password must contain at least 4 characters.");
    }

    const resolved = path.resolve(
      targetPath.toLowerCase().endsWith(".keybox")
        ? targetPath
        : `${targetPath}.keybox`,
    );
    const now = new Date().toISOString();
    const doc: VaultDocument = {
      vaultId: crypto.randomUUID(),
      name: vaultName.trim() || "Mon coffre KeyBox",
      revision: 1,
      createdAt: now,
      updatedAt: now,
      entries: [],
    };

    const passBuf = Buffer.from(masterPassword, "utf8");
    const encrypted = await encryptVaultDocument(doc, passBuf, {
      algorithm: "argon2id",
      memory: this.kdfMemory,
      passes: this.kdfPasses,
      parallelism: DEFAULT_KDF_PARAMS.parallelism,
    });
    await atomicWriteWithRetry(resolved, encrypted);

    this.lock();
    this.filePath = resolved;
    this.masterPasswordBuf = passBuf;
    this.loadedDiskHash = sha256Hex(encrypted);
    this.baseDoc = cloneDocument(doc);
    this.workingDoc = cloneDocument(doc);

    this.recordRecentVault(resolved, doc.name);
    return this.getState();
  }

  async openVault(
    targetPath: string,
    masterPassword: string,
  ): Promise<VaultStatePayload> {
    const resolved = path.resolve(targetPath);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Vault file not found: ${resolved}`);
    }
    const diskBytes = fs.readFileSync(resolved);
    const passBuf = Buffer.from(masterPassword, "utf8");

    try {
      const { doc } = await decryptVaultDocument(diskBytes, passBuf);
      this.lock();
      this.filePath = resolved;
      this.masterPasswordBuf = passBuf;
      this.loadedDiskHash = sha256Hex(diskBytes);
      this.baseDoc = cloneDocument(doc);
      this.workingDoc = cloneDocument(doc);
      this.recordRecentVault(resolved, doc.name);
      return this.getState();
    } catch (err) {
      passBuf.fill(0);
      throw err;
    }
  }

  async reloadAndMergeFromDisk(): Promise<SaveVaultOutcome> {
    return this.persistWithMerge(false);
  }

  private async persistWithMerge(writeEvenIfUnchanged: boolean): Promise<SaveVaultOutcome> {
    if (!this.workingDoc || !this.filePath || !this.masterPasswordBuf) {
      throw new Error("Vault is locked.");
    }

    const now = new Date().toISOString();
    this.workingDoc.updatedAt = now;

    let docToSave = cloneDocument(this.workingDoc);
    let mergedRemoteEntries = 0;
    let backupPath: string | undefined;

    if (fs.existsSync(this.filePath)) {
      const diskBytes = fs.readFileSync(this.filePath);
      const diskHash = sha256Hex(diskBytes);

      if (this.loadedDiskHash && diskHash !== this.loadedDiskHash) {
        // Remote Drive updated the file on disk while our session was open!
        try {
          const { doc: remoteDoc } = await decryptVaultDocument(
            diskBytes,
            this.masterPasswordBuf,
          );
          if (remoteDoc.vaultId === this.workingDoc.vaultId) {
            const mergeResult = mergeVaultDocuments(
              this.baseDoc,
              this.workingDoc,
              remoteDoc,
              now,
            );
            docToSave = mergeResult.merged;
            mergedRemoteEntries = mergeResult.mergedRemoteEntries;
          } else {
            // Different vaultId unexpectedly placed at same path -> preserve backup and bump revision
            docToSave.revision += 1;
          }
        } catch (err) {
          if (
            err instanceof VaultCryptoError &&
            err.code === "WRONG_PASSWORD_OR_CORRUPTED"
          ) {
            return {
              status: "master-password-changed-remotely",
              session: this.buildSessionInfo(),
              entries: this.workingDoc.entries.map((e) => ({ ...e })),
              mergedRemoteEntries: 0,
            };
          }
          throw err;
        }
        backupPath = this.createLocalBackup(this.workingDoc.vaultId, diskBytes);
      } else if (writeEvenIfUnchanged) {
        docToSave.revision += 1;
        backupPath = this.createLocalBackup(this.workingDoc.vaultId, diskBytes);
      } else {
        // Disk unchanged and reload-only requested
        return {
          status: "saved",
          session: this.buildSessionInfo(),
          entries: this.workingDoc.entries.map((e) => ({ ...e })),
          mergedRemoteEntries: 0,
        };
      }
    }

    const encrypted = await encryptVaultDocument(
      docToSave,
      this.masterPasswordBuf,
      {
        algorithm: "argon2id",
        memory: this.kdfMemory,
        passes: this.kdfPasses,
        parallelism: DEFAULT_KDF_PARAMS.parallelism,
      },
    );

    await atomicWriteWithRetry(this.filePath, encrypted);

    this.loadedDiskHash = sha256Hex(encrypted);
    this.baseDoc = cloneDocument(docToSave);
    this.workingDoc = cloneDocument(docToSave);
    this.recordRecentVault(this.filePath, docToSave.name);

    return {
      status: "saved",
      session: this.buildSessionInfo(),
      entries: this.workingDoc.entries.map((e) => ({ ...e })),
      mergedRemoteEntries,
      backupPath,
    };
  }

  async upsertEntry(draft: VaultEntryDraft): Promise<SaveVaultOutcome> {
    if (!this.workingDoc) {
      throw new Error("Vault is locked.");
    }
    const now = new Date().toISOString();
    const existingIdx = draft.id
      ? this.workingDoc.entries.findIndex((e) => e.id === draft.id)
      : -1;

    if (existingIdx >= 0) {
      const existing = this.workingDoc.entries[existingIdx];
      const passwordChanged = existing.password !== draft.password;
      this.workingDoc.entries[existingIdx] = {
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
        passwordUpdatedAt: passwordChanged ? now : existing.passwordUpdatedAt,
        deletedAt: null,
      };
    } else {
      const newEntry: VaultEntry = {
        id: draft.id || crypto.randomUUID(),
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
      };
      this.workingDoc.entries.push(newEntry);
    }

    return this.persistWithMerge(true);
  }

  async batchAddEntries(drafts: VaultEntryDraft[]): Promise<SaveVaultOutcome> {
    if (!this.workingDoc) {
      throw new Error("Vault is locked.");
    }
    const now = new Date().toISOString();
    for (const draft of drafts) {
      this.workingDoc.entries.push({
        id: draft.id || crypto.randomUUID(),
        title: draft.title.trim() || "Sans titre",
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
    return this.persistWithMerge(true);
  }

  async moveEntryToTrash(entryId: string): Promise<SaveVaultOutcome> {
    if (!this.workingDoc) {
      throw new Error("Vault is locked.");
    }
    const target = this.workingDoc.entries.find((e) => e.id === entryId);
    if (!target) {
      throw new Error("Entry not found.");
    }
    const now = new Date().toISOString();
    target.deletedAt = now;
    target.updatedAt = now;
    return this.persistWithMerge(true);
  }

  async restoreEntry(entryId: string): Promise<SaveVaultOutcome> {
    if (!this.workingDoc) {
      throw new Error("Vault is locked.");
    }
    const target = this.workingDoc.entries.find((e) => e.id === entryId);
    if (!target) {
      throw new Error("Entry not found.");
    }
    target.deletedAt = null;
    target.updatedAt = new Date().toISOString();
    return this.persistWithMerge(true);
  }

  async permanentlyDeleteEntry(entryId: string): Promise<SaveVaultOutcome> {
    if (!this.workingDoc) {
      throw new Error("Vault is locked.");
    }
    this.workingDoc.entries = this.workingDoc.entries.filter(
      (e) => e.id !== entryId,
    );
    return this.persistWithMerge(true);
  }

  async changeMasterPassword(
    currentPassword: string,
    newPassword: string,
  ): Promise<SaveVaultOutcome> {
    if (!this.masterPasswordBuf || !this.workingDoc) {
      throw new Error("Vault is locked.");
    }
    if (!newPassword || newPassword.length < 4) {
      throw new Error("New master password must contain at least 4 characters.");
    }
    const currentBuf = Buffer.from(currentPassword, "utf8");
    const matches =
      currentBuf.length === this.masterPasswordBuf.length &&
      crypto.timingSafeEqual(currentBuf, this.masterPasswordBuf);
    currentBuf.fill(0);

    if (!matches) {
      throw new VaultCryptoError(
        "WRONG_PASSWORD_OR_CORRUPTED",
        "Current master password does not match.",
      );
    }

    const oldBuf = this.masterPasswordBuf;
    this.masterPasswordBuf = Buffer.from(newPassword, "utf8");
    oldBuf.fill(0);

    return this.persistWithMerge(true);
  }

  async saveCopyAs(targetPath: string): Promise<string> {
    if (!this.workingDoc || !this.masterPasswordBuf) {
      throw new Error("Vault is locked.");
    }
    const resolved = path.resolve(
      targetPath.toLowerCase().endsWith(".keybox")
        ? targetPath
        : `${targetPath}.keybox`,
    );
    const encrypted = await encryptVaultDocument(
      this.workingDoc,
      this.masterPasswordBuf,
      {
        algorithm: "argon2id",
        memory: this.kdfMemory,
        passes: this.kdfPasses,
        parallelism: DEFAULT_KDF_PARAMS.parallelism,
      },
    );
    await atomicWriteWithRetry(resolved, encrypted);
    this.filePath = resolved;
    this.loadedDiskHash = sha256Hex(encrypted);
    this.baseDoc = cloneDocument(this.workingDoc);
    this.recordRecentVault(resolved, this.workingDoc.name);
    return resolved;
  }
}
