import { evaluatePasswordStrength, normalizeDomain } from "./passwordAudit.js";
import type {
  CsvFormatSource,
  CsvImportCandidate,
  CsvImportPreview,
  EntryCategory,
  VaultEntry,
} from "./types.js";

function detectDelimiter(firstLine: string): "," | ";" {
  let commas = 0;
  let semis = 0;
  let inQuotes = false;
  for (let i = 0; i < firstLine.length; i++) {
    const ch = firstLine[i];
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes) {
      if (ch === ",") commas += 1;
      else if (ch === ";") semis += 1;
    }
  }
  return semis > commas ? ";" : ",";
}

export function parseCsvRows(rawText: string): string[][] {
  const clean = rawText.replace(/^\uFEFF/, "");
  const firstNewline = clean.search(/\r?\n/);
  const firstLine = firstNewline >= 0 ? clean.slice(0, firstNewline) : clean;
  const delimiter = detectDelimiter(firstLine);

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && clean[i + 1] === "\n") {
        i += 1;
      }
      row.push(cell);
      if (row.some((v) => v.length > 0)) {
        rows.push(row);
      }
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  row.push(cell);
  if (row.some((v) => v.length > 0)) {
    rows.push(row);
  }

  return rows;
}

export function inferEntryCategory(url: string, title: string): EntryCategory {
  const text = `${url} ${title}`.toLowerCase();
  if (
    /(impot|ameli|caf\.fr|ants\.gouv|service-public|francetravail|pole-emploi|urssaf|gouv\.fr|edf|engie|veolia)/.test(
      text,
    )
  ) {
    return "admin";
  }
  if (
    /(bnp|societegenerale|credit-agricole|ca-|labanquepostale|boursorama|boursobank|revolut|paypal|stripe|wise|fortuneo|lcl|caisse-epargne|banque)/.test(
      text,
    )
  ) {
    return "bank";
  }
  if (
    /(amazon|fnac|cdiscount|leboncoin|vinted|aliexpress|ebay|decathlon|ikea|zalando|ubereats|deliveroo)/.test(
      text,
    )
  ) {
    return "shopping";
  }
  if (
    /(steam|epicgames|battle\.net|playstation|xbox|nintendo|riotgames|ubisoft|ea\.com|twitch)/.test(
      text,
    )
  ) {
    return "gaming";
  }
  if (
    /(github|gitlab|slack|notion|figma|microsoftonline|office|jira|atlassian|ovh|cloudflare|aws\.amazon|vercel)/.test(
      text,
    )
  ) {
    return "work";
  }
  if (
    /(instagram|facebook|linkedin|tiktok|reddit|x\.com|twitter|discord|snapchat|mastodon)/.test(
      text,
    )
  ) {
    return "social";
  }
  return url ? "web" : "general";
}

function detectFormat(headersLower: string[]): CsvFormatSource {
  const set = new Set(headersLower);
  if (set.has("login_uri") && set.has("login_password")) return "bitwarden";
  if (set.has("httprealm") || set.has("timecreated") || set.has("timepasswordchanged")) {
    return "firefox";
  }
  if (set.has("name") && set.has("url") && set.has("username") && set.has("password")) {
    return "chrome-edge-brave";
  }
  if (
    (set.has("title") && set.has("username") && set.has("password")) ||
    (set.has("account") && set.has("login name") && set.has("password"))
  ) {
    return "keepass";
  }
  if (headersLower.some((h) => /pass|mdp|mot/.test(h))) {
    return "generic";
  }
  return "unknown";
}

function findColumnIndex(headersLower: string[], aliases: string[]): number {
  for (const alias of aliases) {
    const idx = headersLower.indexOf(alias);
    if (idx >= 0) return idx;
  }
  return -1;
}

export function buildCsvImportPreview(
  rawCsv: string,
  sourcePath: string,
  existingEntries: VaultEntry[],
): CsvImportPreview {
  const rows = parseCsvRows(rawCsv);
  if (rows.length < 2) {
    return {
      sourcePath,
      detectedFormat: "unknown",
      totalRows: 0,
      newCount: 0,
      duplicateCount: 0,
      weakCount: 0,
      skippedEmptyCount: 0,
      candidates: [],
    };
  }

  const headersLower = rows[0].map((h) => h.trim().toLowerCase());
  const detectedFormat = detectFormat(headersLower);

  const titleIdx = findColumnIndex(headersLower, [
    "name",
    "title",
    "titre",
    "account",
    "service",
    "site",
  ]);
  const urlIdx = findColumnIndex(headersLower, [
    "url",
    "login_uri",
    "web site",
    "website",
    "uri",
    "origin",
    "domain",
  ]);
  const userIdx = findColumnIndex(headersLower, [
    "username",
    "login_username",
    "login name",
    "login",
    "user",
    "email",
    "identifiant",
  ]);
  const passIdx = findColumnIndex(headersLower, [
    "password",
    "login_password",
    "pass",
    "mot de passe",
    "mdp",
  ]);
  const notesIdx = findColumnIndex(headersLower, [
    "note",
    "notes",
    "comments",
    "comment",
    "extra",
  ]);
  const totpIdx = findColumnIndex(headersLower, [
    "login_totp",
    "totp",
    "2fa",
    "otp",
  ]);

  const activeExisting = existingEntries.filter((e) => !e.deletedAt);
  const existingIndex = new Map<string, VaultEntry>();
  for (const entry of activeExisting) {
    const dom = normalizeDomain(entry.url || entry.title);
    const key = `${dom}::${entry.username.trim().toLowerCase()}::${entry.password}`;
    existingIndex.set(key, entry);
  }

  const candidates: CsvImportCandidate[] = [];
  let duplicateCount = 0;
  let weakCount = 0;
  let skippedEmptyCount = 0;

  for (const row of rows.slice(1)) {
    const url = urlIdx >= 0 ? (row[urlIdx] ?? "").trim() : "";
    const username = userIdx >= 0 ? (row[userIdx] ?? "").trim() : "";
    const password = passIdx >= 0 ? row[passIdx] ?? "" : "";
    const rawTitle = titleIdx >= 0 ? (row[titleIdx] ?? "").trim() : "";
    const notes = notesIdx >= 0 ? (row[notesIdx] ?? "").trim() : "";
    const totpSecret = totpIdx >= 0 ? (row[totpIdx] ?? "").trim() : "";

    if (!password && !username && !url && !rawTitle) {
      skippedEmptyCount += 1;
      continue;
    }
    if (!password && !username) {
      skippedEmptyCount += 1;
      continue;
    }

    const derivedTitle =
      rawTitle || normalizeDomain(url) || username || "Compte importé";
    const dom = normalizeDomain(url || derivedTitle);
    const key = `${dom}::${username.toLowerCase()}::${password}`;
    const dup = existingIndex.get(key) ?? null;

    const strength = evaluatePasswordStrength(password);
    if (dup) duplicateCount += 1;
    if (
      strength.level === "empty" ||
      strength.level === "very-weak" ||
      strength.level === "weak"
    ) {
      weakCount += 1;
    }

    candidates.push({
      title: derivedTitle,
      username,
      password,
      url,
      notes,
      totpSecret,
      category: inferEntryCategory(url, derivedTitle),
      duplicateOfId: dup?.id ?? null,
      duplicateOfTitle: dup?.title ?? null,
      strengthLevel: strength.level,
    });
  }

  return {
    sourcePath,
    detectedFormat,
    totalRows: rows.length - 1,
    newCount: candidates.length - duplicateCount,
    duplicateCount,
    weakCount,
    skippedEmptyCount,
    candidates,
  };
}

function csvCell(value: string): string {
  const str = String(value ?? "");
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportEntriesToCsv(entries: VaultEntry[]): string {
  const header = ["name", "url", "username", "password", "category", "totp", "notes"];
  const lines = [header.join(",")];

  for (const entry of entries) {
    if (entry.deletedAt) continue;
    lines.push(
      [
        csvCell(entry.title),
        csvCell(entry.url),
        csvCell(entry.username),
        csvCell(entry.password),
        csvCell(entry.category),
        csvCell(entry.totpSecret),
        csvCell(entry.notes),
      ].join(","),
    );
  }

  return lines.join("\r\n");
}
