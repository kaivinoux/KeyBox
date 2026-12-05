import { describe, expect, it, vi } from "vitest";
import { AutoTypeService, type AutoTypeDriver } from "../src/main/autotype/autoTypeService.js";
import { Win32AutoTypeBridge } from "../src/main/autotype/win32Bridge.js";
import { rankEntriesForWindow } from "../src/shared/autoTypeMatcher.js";
import {
  parseAutoTypeSequence,
  resolveSequenceForMode,
} from "../src/shared/autoTypeParser.js";
import type { ForegroundWindowInfo, VaultEntry } from "../src/shared/types.js";

function makeEntry(overrides: Partial<VaultEntry>): VaultEntry {
  return {
    id: "e1",
    title: "Service",
    username: "alice@example.com",
    password: "P@ssword!2026#é",
    url: "https://example.com",
    category: "web",
    totpSecret: "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ",
    notes: "",
    favorite: false,
    appMatch: "",
    autoTypeSequence: "",
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    passwordUpdatedAt: "2026-12-01T00:00:00.000Z",
    deletedAt: null,
    ...overrides,
  };
}

describe("autoTypeMatcher", () => {
  it("ranks appMatch, domain, and title matches ahead of unrelated entries", () => {
    const entries: VaultEntry[] = [
      makeEntry({ id: "other", title: "Banque", url: "https://banque.fr" }),
      makeEntry({
        id: "steam",
        title: "Mon compte jeux",
        url: "https://store.steampowered.com",
        appMatch: "steamwebhelper.exe, steam",
      }),
      makeEntry({
        id: "discord",
        title: "Discord",
        url: "https://discord.com",
      }),
    ];

    const steamWin: ForegroundWindowInfo = {
      hwnd: "12345",
      title: "Connexion à Steam",
      processName: "steamwebhelper.exe",
      processId: 4444,
    };

    const ranked = rankEntriesForWindow(entries, steamWin);
    expect(ranked[0].entryId).toBe("steam");
    expect(ranked[0].matchReason).toBe("app-match");
    expect(ranked[0].matchScore).toBeGreaterThanOrEqual(100);
  });

  it("matches domain in browser window title without false positives from browser suffix", () => {
    const entries: VaultEntry[] = [
      makeEntry({ id: "1", title: "Code Repo", url: "https://github.com/login" }),
      makeEntry({
        id: "2",
        title: "accounts.google.com",
        url: "https://accounts.google.com/v3/signin",
      }),
    ];

    const onGithub = rankEntriesForWindow(entries, {
      hwnd: "99",
      title: "Sign in to GitHub · GitHub - Google Chrome",
      processName: "chrome.exe",
      processId: 777,
    });
    expect(onGithub[0].entryId).toBe("1");
    expect(onGithub[0].matchReason).toBe("domain");
    expect(onGithub[1].matchScore).toBe(0);

    const onGoogle = rankEntriesForWindow(entries, {
      hwnd: "100",
      title: "Connexion : comptes Google - Personnel - Microsoft Edge",
      processName: "msedge.exe",
      processId: 777,
    });
    expect(onGoogle[0].entryId).toBe("2");
    expect(onGoogle[0].matchReason).toBe("domain");
    expect(onGoogle[0].matchScore).toBeGreaterThanOrEqual(55);

    // Step 2 of Google Sign-In where page title becomes the user's name only, boosted via hwnd hint
    const onGoogleStep2 = rankEntriesForWindow(
      entries,
      {
        hwnd: "100",
        title: "Kévin Grelot - Personnel - Microsoft Edge",
        processName: "msedge.exe",
        processId: 777,
      },
      { entryId: "2", domain: "accounts.google.com" },
    );
    expect(onGoogleStep2[0].entryId).toBe("2");
    expect(onGoogleStep2[0].matchScore).toBeGreaterThanOrEqual(90);
  });
});

describe("autoTypeParser", () => {
  it("parses tokens, live TOTP, escaped braces, and delays", () => {
    const entry = makeEntry({
      username: "alice",
      password: "Sec{ret}!",
      autoTypeSequence: "{CLEAR}{USERNAME}{TAB}{PASSWORD}{DELAY 900}{TOTP}{ENTER}",
    });

    const seq = resolveSequenceForMode(entry, "default");
    const steps = parseAutoTypeSequence(seq, entry, 59_000);
    expect(steps).toEqual([
      { kind: "key", key: "CLEAR" },
      { kind: "text", value: "alice" },
      { kind: "key", key: "TAB" },
      { kind: "text", value: "Sec{ret}!" },
      { kind: "delay", ms: 900 },
      { kind: "text", value: "287082" },
      { kind: "key", key: "ENTER" },
    ]);
  });

  it("supports single-field modes", () => {
    const entry = makeEntry({ username: "bob", password: "pw" });
    expect(parseAutoTypeSequence(resolveSequenceForMode(entry, "username-only"), entry)).toEqual([
      { kind: "text", value: "bob" },
    ]);
    expect(parseAutoTypeSequence(resolveSequenceForMode(entry, "password-only"), entry)).toEqual([
      { kind: "text", value: "pw" },
    ]);
    expect(parseAutoTypeSequence(resolveSequenceForMode(entry, "totp-only"), entry, 59_000)).toEqual([
      { kind: "text", value: "287082" },
    ]);
  });
});

describe("AutoTypeService & Win32 bridge", () => {
  it("triggers timed clipboard fallback when Windows UIPI blocks typing into an elevated window", async () => {
    const driver: AutoTypeDriver = {
      warmup: async () => {},
      getForegroundWindow: async () => ({
        hwnd: "555",
        title: "Admin Terminal",
        processName: "wt.exe",
        processId: 9001,
      }),
      typeSteps: async () => ({ ok: false, reason: "uipi-elevated" }),
      dispose: () => {},
    };

    const service = new AutoTypeService(driver);
    const copied: string[] = [];
    const entry = makeEntry({ password: "AdminSecret!99" });

    const res = await service.executeForEntry(
      entry,
      "555",
      "default",
      async (secret) => {
        copied.push(secret);
      },
    );

    expect(res.ok).toBe(false);
    expect(res.reason).toBe("uipi-elevated");
    expect(res.fallbackCopied).toBe(true);
    expect(copied).toEqual(["AdminSecret!99"]);
  });

  if (process.platform === "win32") {
    it("compiles the persistent Win32 PowerShell C# bridge and reads foreground window", async () => {
      const bridge = new Win32AutoTypeBridge();
      try {
        await bridge.warmup();
        const fg = await bridge.getForegroundWindow();
        expect(typeof fg.hwnd).toBe("string");
        expect(typeof fg.title).toBe("string");
        expect(typeof fg.processName).toBe("string");
      } finally {
        bridge.dispose();
      }
    }, 20000);
  }
});
