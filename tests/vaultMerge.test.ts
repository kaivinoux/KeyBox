import { describe, expect, it } from "vitest";
import { mergeVaultDocuments } from "../src/main/vault/vaultMerge.js";
import type { VaultDocument, VaultEntry } from "../src/shared/types.js";

function entry(overrides: Partial<VaultEntry>): VaultEntry {
  return {
    id: "e1",
    title: "Service",
    username: "user@example.com",
    password: "p1",
    url: "https://example.com",
    category: "web",
    totpSecret: "",
    notes: "",
    favorite: false,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    passwordUpdatedAt: "2026-12-01T10:00:00.000Z",
    deletedAt: null,
    ...overrides,
  };
}

function doc(entries: VaultEntry[], revision = 1): VaultDocument {
  return {
    vaultId: "v1",
    name: "Shared",
    revision,
    createdAt: "2026-12-01T09:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    entries,
  };
}

describe("mergeVaultDocuments", () => {
  it("merges concurrent additions from local and remote Drive without losing either", () => {
    const baseEntry = entry({ id: "e1", title: "Base" });
    const base = doc([baseEntry], 1);
    const local = doc(
      [baseEntry, entry({ id: "e2", title: "Added On PC A" })],
      1,
    );
    const remote = doc(
      [baseEntry, entry({ id: "e3", title: "Added On PC B" })],
      2,
    );

    const { merged, mergedRemoteEntries } = mergeVaultDocuments(
      base,
      local,
      remote,
      "2026-12-01T12:00:00.000Z",
    );

    expect(merged.revision).toBe(3);
    expect(mergedRemoteEntries).toBe(1);
    expect(merged.entries.map((e) => e.id).sort()).toEqual(["e1", "e2", "e3"]);
  });

  it("keeps remote tombstone deletion when local entry was untouched", () => {
    const baseEntry = entry({ id: "e1", title: "ToTrash" });
    const base = doc([baseEntry], 1);
    const local = doc([baseEntry], 1);
    const remote = doc(
      [
        entry({
          id: "e1",
          title: "ToTrash",
          updatedAt: "2026-12-01T11:00:00.000Z",
          deletedAt: "2026-12-01T11:00:00.000Z",
        }),
      ],
      2,
    );

    const { merged, mergedRemoteEntries } = mergeVaultDocuments(
      base,
      local,
      remote,
    );
    expect(mergedRemoteEntries).toBe(1);
    expect(merged.entries[0].deletedAt).toBe("2026-12-01T11:00:00.000Z");
  });

  it("prefers newer timestamp when both devices edited the same entry", () => {
    const baseEntry = entry({ id: "e1", password: "old" });
    const base = doc([baseEntry], 1);
    const local = doc(
      [
        entry({
          id: "e1",
          password: "pc-a-newer",
          updatedAt: "2026-12-01T11:30:00.000Z",
        }),
      ],
      1,
    );
    const remote = doc(
      [
        entry({
          id: "e1",
          password: "pc-b-older",
          updatedAt: "2026-12-01T11:10:00.000Z",
        }),
      ],
      2,
    );

    const { merged } = mergeVaultDocuments(base, local, remote);
    expect(merged.entries[0].password).toBe("pc-a-newer");
  });
});
