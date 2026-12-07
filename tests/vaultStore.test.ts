import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { VaultStore } from "../src/main/vault/vaultStore.js";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "keybox-test-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("VaultStore Drive sync & backup lifecycle", () => {
  it("creates, saves, detects concurrent Drive update, merges, and keeps local backups", async () => {
    const root = makeTempDir();
    const userDataA = path.join(root, "userA");
    const userDataB = path.join(root, "userB");
    const sharedVaultPath = path.join(root, "OneDrive", "shared.keybox");

    const storeA = new VaultStore(userDataA, { kdfMemory: 2048, kdfPasses: 1 });
    await storeA.createVault(sharedVaultPath, "Coffre Famille", "Master#2026!");

    await storeA.upsertEntry({
      title: "Impots",
      username: "alice@example.fr",
      password: "Strong!Password#1",
      url: "https://impots.gouv.fr",
      category: "admin",
      totpSecret: "",
      notes: "",
      favorite: true,
    });

    // Second device opens the same Drive-synced vault file
    const storeB = new VaultStore(userDataB, { kdfMemory: 2048, kdfPasses: 1 });
    await storeB.openVault(sharedVaultPath, "Master#2026!");
    await storeB.upsertEntry({
      title: "Orange",
      username: "alice@orange.fr",
      password: "Orange!Strong#99",
      url: "https://orange.fr",
      category: "web",
      totpSecret: "",
      notes: "",
      favorite: false,
    });

    // Device A did not reload yet and adds GitHub -> save must merge Orange from disk instead of overwriting it!
    expect(storeA.getState().session.diskChanged).toBe(true);

    const outcome = await storeA.upsertEntry({
      title: "GitHub",
      username: "alice-dev",
      password: "GitHub!Strong#88",
      url: "https://github.com",
      category: "work",
      totpSecret: "",
      notes: "",
      favorite: false,
    });

    expect(outcome.status).toBe("saved");
    expect(outcome.mergedRemoteEntries).toBe(1);
    const titles = outcome.entries.map((e) => e.title).sort();
    expect(titles).toEqual(["GitHub", "Impots", "Orange"]);
    expect(storeA.listBackups().length).toBeGreaterThanOrEqual(2);

    storeA.lock();
    storeB.lock();
    expect(storeA.isUnlocked()).toBe(false);
  });

  it("enables minimizeToTrayOnClose by default, migrates legacy defaults, and preserves explicit opt-out", () => {
    const freshDir = makeTempDir();
    const freshStore = new VaultStore(freshDir, { kdfMemory: 2048, kdfPasses: 1 });
    expect(freshStore.getSettings().minimizeToTrayOnClose).toBe(true);

    // Simulate an existing v0.1.0 settings.json where minimizeToTrayOnClose defaulted to false
    const legacyDir = makeTempDir();
    fs.writeFileSync(
      path.join(legacyDir, "settings.json"),
      JSON.stringify({
        recentVaults: [],
        autoLockMinutes: 5,
        clipboardClearSeconds: 20,
        autoTypeShortcut: "CommandOrControl+Alt+P",
        autoTypeDirectSingleMatch: false,
        minimizeToTrayOnClose: false,
      }),
      "utf8",
    );

    const migratedStore = new VaultStore(legacyDir, { kdfMemory: 2048, kdfPasses: 1 });
    expect(migratedStore.getSettings().minimizeToTrayOnClose).toBe(true);

    // Explicit opt-out after migration must persist across restarts
    migratedStore.updatePreferences({
      minimizeToTrayOnClose: false,
      launchAtStartup: true,
    });
    const reloadedStore = new VaultStore(legacyDir, { kdfMemory: 2048, kdfPasses: 1 });
    expect(reloadedStore.getSettings().minimizeToTrayOnClose).toBe(false);
    expect(reloadedStore.getSettings().launchAtStartup).toBe(true);
  });
});
