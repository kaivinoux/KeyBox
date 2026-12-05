import { describe, expect, it } from "vitest";
import {
  auditVaultEntries,
  evaluatePasswordStrength,
  normalizeDomain,
} from "../src/shared/passwordAudit.js";
import {
  generatePassphrase,
  generateRandomPassword,
} from "../src/shared/passwordGenerator.js";
import type { VaultEntry } from "../src/shared/types.js";

function makeEntry(overrides: Partial<VaultEntry>): VaultEntry {
  return {
    id: "id-1",
    title: "Site",
    username: "user@example.com",
    password: "Correct!Horse#Battery99",
    url: "https://example.com",
    category: "web",
    totpSecret: "",
    notes: "",
    favorite: false,
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
    passwordUpdatedAt: "2026-11-01T00:00:00.000Z",
    deletedAt: null,
    ...overrides,
  };
}

describe("passwordAudit & generator", () => {
  it("flags weak/common passwords and rewards strong random passwords", () => {
    expect(evaluatePasswordStrength("azerty123").level).toBe("very-weak");
    expect(evaluatePasswordStrength("123456").issues).toContain("common-password");

    const strong = generateRandomPassword({
      length: 20,
      uppercase: true,
      lowercase: true,
      digits: true,
      symbols: true,
      excludeAmbiguous: true,
    });
    expect(strong.length).toBe(20);
    expect(evaluatePasswordStrength(strong).score).toBeGreaterThanOrEqual(80);
  });

  it("generates French passphrases cleanly", () => {
    const phrase = generatePassphrase({
      wordCount: 4,
      separator: "-",
      capitalize: true,
      appendDigit: true,
      language: "fr",
    });
    expect(phrase.split("-").length).toBe(4);
    expect(/\d/.test(phrase)).toBe(true);
  });

  it("detects reused passwords, duplicates, and old sensitive entries", () => {
    const nowMs = Date.parse("2026-12-04T00:00:00.000Z");
    const entries: VaultEntry[] = [
      makeEntry({
        id: "1",
        title: "GitHub",
        url: "https://www.github.com/login",
        username: "dev@mail.fr",
        password: "SamePassword!123",
      }),
      makeEntry({
        id: "2",
        title: "GitHub Duplicate",
        url: "https://github.com/settings",
        username: "dev@mail.fr",
        password: "SamePassword!123",
      }),
      makeEntry({
        id: "3",
        title: "Ma Banque",
        url: "https://banque.fr",
        category: "bank",
        password: "123456",
        passwordUpdatedAt: "2024-01-01T00:00:00.000Z",
      }),
      makeEntry({
        id: "4",
        title: "Trashed",
        password: "123456",
        deletedAt: "2026-11-10T00:00:00.000Z",
      }),
    ];

    const report = auditVaultEntries(entries, nowMs);
    expect(normalizeDomain("https://www.github.com/login")).toBe("github.com");
    expect(report.totalActive).toBe(3);
    expect(report.reusedGroups.length).toBe(1);
    expect(report.reusedGroups[0].count).toBe(2);
    expect(report.duplicateAccounts.length).toBe(1);
    expect(report.weakEntries.map((w) => w.entryId)).toContain("3");
    expect(report.oldSensitiveEntries.map((o) => o.entryId)).toContain("3");
    expect(report.missingTotpSensitiveCount).toBe(1);
  });
});
