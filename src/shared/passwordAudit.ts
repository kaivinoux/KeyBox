import type {
  AuditEntrySummary,
  DuplicateAccountGroup,
  EntryCategory,
  PasswordStrengthReport,
  ReusedPasswordGroup,
  StrengthIssueCode,
  StrengthLevel,
  VaultAuditReport,
  VaultEntry,
} from "./types.js";

const COMMON_PASSWORDS = new Set([
  "123456",
  "12345678",
  "123456789",
  "1234567890",
  "password",
  "password1",
  "password123",
  "azerty",
  "azerty123",
  "qwerty",
  "qwerty123",
  "admin",
  "admin123",
  "welcome",
  "motdepasse",
  "bonjour",
  "soleil",
  "loulou",
  "chouchou",
  "iloveyou",
  "letmein",
  "111111",
  "000000",
  "abcdef",
  "abc123",
  "passw0rd",
  "p@ssword",
]);

const KEYBOARD_PATTERNS = [
  "azerty",
  "qsdfgh",
  "wxcvbn",
  "qwerty",
  "asdfgh",
  "zxcvbn",
  "123456",
  "234567",
  "345678",
  "456789",
  "987654",
  "654321",
  "abcdef",
];

const SENSITIVE_CATEGORIES = new Set<EntryCategory>(["bank", "admin", "work"]);
const DAY_MS = 24 * 60 * 60 * 1000;

export function normalizeDomain(urlOrTitle: string): string {
  const raw = urlOrTitle.trim();
  if (!raw) return "";
  try {
    const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const parsed = new URL(withProto);
    if (!parsed.hostname || !parsed.hostname.includes(".")) {
      return raw.toLowerCase();
    }
    return parsed.hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return raw.toLowerCase();
  }
}

export function maskPasswordSummary(password: string): string {
  if (!password) return "—";
  if (password.length <= 2) return `${"•".repeat(password.length)} (${password.length})`;
  return `${password[0]}${"•".repeat(Math.min(6, password.length - 2))}${password[password.length - 1]} (${password.length})`;
}

export function evaluatePasswordStrength(
  password: string,
): PasswordStrengthReport {
  if (!password) {
    return {
      score: 0,
      level: "empty",
      entropyBits: 0,
      issues: ["empty"],
    };
  }

  const lower = password.toLowerCase();
  const issues: StrengthIssueCode[] = [];

  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);

  let pool = 0;
  if (hasLower) pool += 26;
  if (hasUpper) pool += 26;
  if (hasDigit) pool += 10;
  if (hasSymbol) pool += 32;
  if (pool === 0) pool = 26;

  const uniqueChars = new Set(password).size;
  const effectiveLength = Math.min(password.length, uniqueChars * 1.45);
  const entropyBits = Math.round(effectiveLength * Math.log2(pool));

  let score = Math.min(100, Math.round((entropyBits / 88) * 100));

  if (password.length < 10) {
    issues.push("too-short");
    score = Math.min(score, password.length < 7 ? 20 : 45);
  }

  const classCount =
    Number(hasLower) + Number(hasUpper) + Number(hasDigit) + Number(hasSymbol);
  if (classCount < 3 && password.length < 16) {
    issues.push("low-variety");
    score -= 12;
  }

  const strippedLower = lower.replace(/[^a-z0-9]/g, "");
  if (COMMON_PASSWORDS.has(lower) || COMMON_PASSWORDS.has(strippedLower)) {
    issues.push("common-password");
    score = Math.min(score, 12);
  }

  if (KEYBOARD_PATTERNS.some((pat) => lower.includes(pat))) {
    issues.push("keyboard-sequence");
    score -= 22;
  }

  if (/(.)\1{2,}/.test(password)) {
    issues.push("repeated-chars");
    score -= 15;
  }

  if (/(?:19[6-9]\d|20[0-2]\d)/.test(password)) {
    issues.push("date-pattern");
    score -= 10;
  }

  score = Math.max(0, Math.min(100, score));

  let level: StrengthLevel;
  if (score < 22) level = "very-weak";
  else if (score < 45) level = "weak";
  else if (score < 68) level = "fair";
  else if (score < 86) level = "strong";
  else level = "very-strong";

  return { score, level, entropyBits, issues };
}

export function auditVaultEntries(
  entries: VaultEntry[],
  nowMs: number = Date.now(),
): VaultAuditReport {
  const active = entries.filter((e) => !e.deletedAt);
  if (active.length === 0) {
    return {
      overallScore: 100,
      totalActive: 0,
      weakEntries: [],
      reusedGroups: [],
      duplicateAccounts: [],
      oldSensitiveEntries: [],
      missingTotpSensitiveCount: 0,
    };
  }

  const weakEntries: AuditEntrySummary[] = [];
  const oldSensitiveEntries: AuditEntrySummary[] = [];
  const passwordMap = new Map<string, VaultEntry[]>();
  const accountMap = new Map<string, VaultEntry[]>();

  let scoreSum = 0;
  let missingTotpSensitiveCount = 0;

  for (const entry of active) {
    const report = evaluatePasswordStrength(entry.password);
    scoreSum += report.score;

    const updatedMs = Date.parse(entry.passwordUpdatedAt || entry.updatedAt) || nowMs;
    const ageDays = Math.max(0, Math.floor((nowMs - updatedMs) / DAY_MS));

    const summary: AuditEntrySummary = {
      entryId: entry.id,
      title: entry.title,
      username: entry.username,
      category: entry.category,
      score: report.score,
      level: report.level,
      issues: report.issues,
      ageDays,
    };

    if (
      report.level === "empty" ||
      report.level === "very-weak" ||
      report.level === "weak"
    ) {
      weakEntries.push(summary);
    }

    if (SENSITIVE_CATEGORIES.has(entry.category)) {
      if (ageDays > 365) {
        oldSensitiveEntries.push(summary);
      }
      if (!entry.totpSecret.trim()) {
        missingTotpSensitiveCount += 1;
      }
    }

    if (entry.password) {
      const group = passwordMap.get(entry.password) ?? [];
      group.push(entry);
      passwordMap.set(entry.password, group);
    }

    const domain = normalizeDomain(entry.url || entry.title);
    const userKey = entry.username.trim().toLowerCase();
    if (domain && userKey) {
      const key = `${domain}::${userKey}`;
      const list = accountMap.get(key) ?? [];
      list.push(entry);
      accountMap.set(key, list);
    }
  }

  const reusedGroups: ReusedPasswordGroup[] = [];
  let reusedExtraCount = 0;
  for (const [pwd, group] of passwordMap.entries()) {
    if (group.length >= 2) {
      reusedExtraCount += group.length - 1;
      reusedGroups.push({
        passwordMask: maskPasswordSummary(pwd),
        count: group.length,
        entryIds: group.map((g) => g.id),
        titles: group.map((g) => g.title),
      });
    }
  }
  reusedGroups.sort((a, b) => b.count - a.count);

  const duplicateAccounts: DuplicateAccountGroup[] = [];
  for (const [key, group] of accountMap.entries()) {
    if (group.length >= 2) {
      const [domain, username] = key.split("::");
      duplicateAccounts.push({
        domain,
        username,
        entryIds: group.map((g) => g.id),
        titles: group.map((g) => g.title),
      });
    }
  }

  weakEntries.sort((a, b) => a.score - b.score);
  oldSensitiveEntries.sort((a, b) => b.ageDays - a.ageDays);

  const avgStrength = scoreSum / active.length;
  const reusePenalty = Math.min(35, (reusedExtraCount / active.length) * 55);
  const dupPenalty = Math.min(10, duplicateAccounts.length * 3);
  const oldPenalty = Math.min(10, oldSensitiveEntries.length * 2);
  const overallScore = Math.max(
    0,
    Math.min(100, Math.round(avgStrength - reusePenalty - dupPenalty - oldPenalty)),
  );

  return {
    overallScore,
    totalActive: active.length,
    weakEntries,
    reusedGroups,
    duplicateAccounts,
    oldSensitiveEntries,
    missingTotpSensitiveCount,
  };
}
