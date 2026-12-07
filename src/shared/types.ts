export type EntryCategory =
  | "general"
  | "web"
  | "bank"
  | "admin"
  | "work"
  | "shopping"
  | "social"
  | "gaming";

export type DriveProvider =
  | "onedrive"
  | "gdrive"
  | "dropbox"
  | "nextcloud"
  | "icloud"
  | "local";

export interface VaultEntry {
  id: string;
  title: string;
  username: string;
  password: string;
  url: string;
  category: EntryCategory;
  totpSecret: string;
  notes: string;
  favorite: boolean;
  appMatch?: string;
  autoTypeSequence?: string;
  createdAt: string;
  updatedAt: string;
  passwordUpdatedAt: string;
  deletedAt: string | null;
}

export type VaultEntryDraft = Omit<
  VaultEntry,
  "id" | "createdAt" | "updatedAt" | "passwordUpdatedAt" | "deletedAt"
> & {
  id?: string;
};

export interface VaultDocument {
  vaultId: string;
  name: string;
  revision: number;
  createdAt: string;
  updatedAt: string;
  entries: VaultEntry[];
}

export interface KdfParams {
  algorithm: "argon2id";
  memory: number; // KiB
  passes: number;
  parallelism: number;
}

export interface KeyBoxHeader {
  format: "keybox-v1";
  vaultId: string;
  kdf: "argon2id";
  salt: string; // base64
  memory: number;
  passes: number;
  parallelism: number;
  cipher: "aes-256-gcm";
  iv: string; // base64
  revision: number;
  updatedAt: string;
}

export interface RecentVaultInfo {
  filePath: string;
  name: string;
  driveProvider: DriveProvider;
  lastOpenedAt: string;
  exists: boolean;
}

export interface VaultSessionInfo {
  filePath: string;
  vaultId: string;
  name: string;
  revision: number;
  updatedAt: string;
  driveProvider: DriveProvider;
  activeCount: number;
  trashedCount: number;
  diskChanged: boolean;
  autoLockMinutes: number;
  clipboardClearSeconds: number;
  autoTypeShortcut: string;
  autoTypeDirectSingleMatch: boolean;
  minimizeToTrayOnClose: boolean;
  launchAtStartup: boolean;
}

export interface VaultStatePayload {
  session: VaultSessionInfo;
  entries: VaultEntry[];
  backups: BackupInfo[];
}

export interface SaveVaultOutcome {
  status: "saved" | "master-password-changed-remotely";
  session: VaultSessionInfo;
  entries: VaultEntry[];
  mergedRemoteEntries: number;
  backupPath?: string;
}

export interface BackupInfo {
  fileName: string;
  filePath: string;
  createdAt: string;
  sizeBytes: number;
}

export type StrengthLevel =
  | "empty"
  | "very-weak"
  | "weak"
  | "fair"
  | "strong"
  | "very-strong";

export type StrengthIssueCode =
  | "empty"
  | "too-short"
  | "low-variety"
  | "common-password"
  | "keyboard-sequence"
  | "repeated-chars"
  | "date-pattern";

export interface PasswordStrengthReport {
  score: number; // 0..100
  level: StrengthLevel;
  entropyBits: number;
  issues: StrengthIssueCode[];
}

export interface ReusedPasswordGroup {
  passwordMask: string;
  count: number;
  entryIds: string[];
  titles: string[];
}

export interface DuplicateAccountGroup {
  domain: string;
  username: string;
  entryIds: string[];
  titles: string[];
}

export interface AuditEntrySummary {
  entryId: string;
  title: string;
  username: string;
  category: EntryCategory;
  score: number;
  level: StrengthLevel;
  issues: StrengthIssueCode[];
  ageDays: number;
}

export interface VaultAuditReport {
  overallScore: number; // 0..100
  totalActive: number;
  weakEntries: AuditEntrySummary[];
  reusedGroups: ReusedPasswordGroup[];
  duplicateAccounts: DuplicateAccountGroup[];
  oldSensitiveEntries: AuditEntrySummary[];
  missingTotpSensitiveCount: number;
}

export interface RandomPasswordOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  digits: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
}

export interface PassphraseOptions {
  wordCount: number;
  separator: "-" | "." | "_" | " ";
  capitalize: boolean;
  appendDigit: boolean;
  language: "fr" | "en";
}

export interface TotpCodeResult {
  valid: boolean;
  code: string;
  remainingSeconds: number;
  period: number;
  issuer?: string;
  label?: string;
  error?: string;
}

export type CsvFormatSource =
  | "chrome-edge-brave"
  | "firefox"
  | "bitwarden"
  | "keepass"
  | "generic"
  | "unknown";

export interface CsvImportCandidate {
  title: string;
  username: string;
  password: string;
  url: string;
  notes: string;
  totpSecret: string;
  category: EntryCategory;
  duplicateOfId: string | null;
  duplicateOfTitle: string | null;
  strengthLevel: StrengthLevel;
}

export interface CsvImportPreview {
  sourcePath: string;
  detectedFormat: CsvFormatSource;
  totalRows: number;
  newCount: number;
  duplicateCount: number;
  weakCount: number;
  skippedEmptyCount: number;
  candidates: CsvImportCandidate[];
}

export interface AppSettings {
  recentVaults: RecentVaultInfo[];
  autoLockMinutes: number;
  clipboardClearSeconds: number;
  autoTypeShortcut: string;
  autoTypeDirectSingleMatch: boolean;
  autoTypeDirectSingleMatchMigrated?: boolean;
  minimizeToTrayOnClose: boolean;
  launchAtStartup: boolean;
}

export interface DetectedDriveFolder {
  provider: DriveProvider;
  label: string;
  folderPath: string;
}

export interface ForegroundWindowInfo {
  hwnd: string;
  title: string;
  processName: string;
  processId: number;
}

export type AutoTypeMode =
  | "default"
  | "username-only"
  | "password-only"
  | "totp-only";

export interface AutoTypeCandidate {
  entryId: string;
  title: string;
  username: string;
  url: string;
  category: EntryCategory;
  hasTotp: boolean;
  appMatch: string;
  sequence: string;
  matchScore: number;
  matchReason: "app-match" | "domain" | "title" | "other";
}

export interface AutoTypePickerPayload {
  targetWindow: ForegroundWindowInfo;
  candidates: AutoTypeCandidate[];
  shortcut: string;
  unlocked: boolean;
  directSingleMatch: boolean;
  pinned: boolean;
  preferredEntryId?: string;
}

export interface AutoTypeExecutionResult {
  ok: boolean;
  reason?:
    | "uipi-elevated"
    | "window-lost"
    | "locked"
    | "entry-not-found"
    | "empty-payload"
    | "bridge-error";
  message?: string;
  fallbackCopied?: boolean;
}
