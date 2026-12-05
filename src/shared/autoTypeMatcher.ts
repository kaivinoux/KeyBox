import { normalizeDomain } from "./passwordAudit.js";
import type {
  AutoTypeCandidate,
  ForegroundWindowInfo,
  VaultEntry,
} from "./types.js";

export const DEFAULT_AUTO_TYPE_SEQUENCE = "{USERNAME}{TAB}{PASSWORD}{ENTER}";

const GENERIC_DOMAIN_LABELS = new Set([
  "www",
  "m",
  "mobile",
  "app",
  "web",
  "mail",
  "login",
  "signin",
  "sign",
  "auth",
  "sso",
  "id",
  "my",
  "account",
  "accounts",
  "compte",
  "comptes",
  "portal",
  "portail",
  "espace",
  "client",
  "clients",
  "secure",
  "store",
  "shop",
  "support",
  "help",
  "com",
  "fr",
  "org",
  "net",
  "io",
  "co",
  "uk",
  "de",
  "es",
  "it",
  "eu",
  "gouv",
  "edu",
  "gov",
  "info",
  "biz",
  "me",
  "tv",
  "ai",
  "dev",
  "cloud",
]);

const BROWSER_TITLE_SUFFIX_RE =
  /(?:\s+[-—]\s+(?:personnel|personal|travail|work|profil\s*\d+|profile\s*\d+|invité|guest))?\s+[-—]\s+(?:google\s+chrome|microsoft\u200b?\s*edge|mozilla\s+firefox|brave|opera|vivaldi|arc|chromium)(?:\s+[-—]\s+.*)?$/i;

export function stripBrowserTitleSuffix(title: string): string {
  return title.replace(BROWSER_TITLE_SUFFIX_RE, "").trim();
}

function normalizeProcessBase(processName: string): string {
  return processName
    .trim()
    .toLowerCase()
    .replace(/\.exe$/i, "");
}

function splitMatchRules(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[,;\n]+/)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length >= 2);
}

export function extractBrandLabels(domain: string): string[] {
  if (!domain) return [];
  const parts = domain
    .toLowerCase()
    .split(".")
    .map((p) => p.trim())
    .filter((p) => p.length >= 3 && !GENERIC_DOMAIN_LABELS.has(p));
  return parts;
}

function containsWholeWordOrStem(haystack: string, token: string): boolean {
  if (!haystack || !token) return false;
  if (token.length >= 4 && haystack.includes(token)) return true;
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, "i").test(
    haystack,
  );
}

export function scoreEntryForWindow(
  entry: VaultEntry,
  target: ForegroundWindowInfo,
): { score: number; reason: AutoTypeCandidate["matchReason"] } {
  const rawWinTitle = target.title.toLowerCase();
  const cleanWinTitle = stripBrowserTitleSuffix(target.title).toLowerCase();
  const procFull = target.processName.toLowerCase();
  const procBase = normalizeProcessBase(target.processName);

  // 1. Explicit appMatch rules (e.g. "steam.exe, steamwebhelper, discord")
  const rules = splitMatchRules(entry.appMatch);
  for (const rule of rules) {
    const cleanRule = rule.replace(/\.exe$/i, "");
    if (rule === procFull || (cleanRule && procBase === cleanRule)) {
      return { score: 100 + (entry.favorite ? 3 : 0), reason: "app-match" };
    }
    if (
      (cleanRule && procBase.includes(cleanRule)) ||
      rawWinTitle.includes(rule)
    ) {
      return { score: 85 + (entry.favorite ? 3 : 0), reason: "app-match" };
    }
  }

  // 2. Domain from entry.url matched against browser page title (without "- Google Chrome") or process name
  const domain = normalizeDomain(entry.url);
  if (domain && domain.length >= 3) {
    if (cleanWinTitle.includes(domain)) {
      return { score: 80 + (entry.favorite ? 3 : 0), reason: "domain" };
    }

    const brandLabels = extractBrandLabels(domain);
    for (const label of brandLabels) {
      if (containsWholeWordOrStem(cleanWinTitle, label)) {
        return { score: 70 + (entry.favorite ? 3 : 0), reason: "domain" };
      }
      if (
        label.length >= 4 &&
        procBase.length >= 4 &&
        (procBase.includes(label) || label.includes(procBase))
      ) {
        return { score: 65 + (entry.favorite ? 3 : 0), reason: "domain" };
      }
    }
  }

  // 3. Entry title matched against page title or process name
  const titleLower = entry.title.trim().toLowerCase();
  if (titleLower.length >= 3 && !GENERIC_DOMAIN_LABELS.has(titleLower)) {
    if (
      containsWholeWordOrStem(cleanWinTitle, titleLower) ||
      (procBase.length >= 3 && procBase.includes(titleLower))
    ) {
      return { score: 58 + (entry.favorite ? 3 : 0), reason: "title" };
    }

    const titleTokens = titleLower
      .split(/[\s\-_.:/]+/)
      .filter((w) => w.length >= 4 && !GENERIC_DOMAIN_LABELS.has(w));
    for (const token of titleTokens) {
      if (
        containsWholeWordOrStem(cleanWinTitle, token) ||
        (procBase.length >= 4 &&
          (procBase.includes(token) || token.includes(procBase)))
      ) {
        return { score: 55 + (entry.favorite ? 3 : 0), reason: "title" };
      }
    }
  }

  return { score: entry.favorite ? 3 : 0, reason: "other" };
}

export interface WindowMatchHint {
  entryId: string;
  domain: string;
}

export function rankEntriesForWindow(
  entries: VaultEntry[],
  target: ForegroundWindowInfo,
  hint?: WindowMatchHint | null,
): AutoTypeCandidate[] {
  return entries
    .filter((e) => !e.deletedAt)
    .map((entry): AutoTypeCandidate => {
      let { score, reason } = scoreEntryForWindow(entry, target);
      if (score < 55 && hint) {
        if (entry.id === hint.entryId) {
          score = 92;
          reason = "domain";
        } else if (hint.domain) {
          const entryDomain = normalizeDomain(entry.url);
          if (
            entryDomain &&
            (entryDomain === hint.domain ||
              entryDomain.endsWith(`.${hint.domain}`) ||
              hint.domain.endsWith(`.${entryDomain}`))
          ) {
            score = 72;
            reason = "domain";
          }
        }
      }
      return {
        entryId: entry.id,
        title: entry.title,
        username: entry.username,
        url: entry.url,
        category: entry.category,
        hasTotp: Boolean(entry.totpSecret.trim()),
        appMatch: entry.appMatch ?? "",
        sequence: entry.autoTypeSequence?.trim() || DEFAULT_AUTO_TYPE_SEQUENCE,
        matchScore: score,
        matchReason: reason,
      };
    })
    .sort((a, b) => {
      if (b.matchScore !== a.matchScore) {
        return b.matchScore - a.matchScore;
      }
      return a.title.localeCompare(b.title);
    });
}
