import type { VaultDocument, VaultEntry } from "./types.js";

function entriesEqual(a: VaultEntry, b: VaultEntry): boolean {
  return (
    a.id === b.id &&
    a.title === b.title &&
    a.username === b.username &&
    a.password === b.password &&
    a.url === b.url &&
    a.category === b.category &&
    a.totpSecret === b.totpSecret &&
    a.notes === b.notes &&
    a.favorite === b.favorite &&
    (a.appMatch ?? "") === (b.appMatch ?? "") &&
    (a.autoTypeSequence ?? "") === (b.autoTypeSequence ?? "") &&
    a.createdAt === b.createdAt &&
    a.updatedAt === b.updatedAt &&
    a.passwordUpdatedAt === b.passwordUpdatedAt &&
    (a.deletedAt ?? null) === (b.deletedAt ?? null)
  );
}

function pickNewerEntry(a: VaultEntry, b: VaultEntry): VaultEntry {
  const ta = Date.parse(a.updatedAt) || 0;
  const tb = Date.parse(b.updatedAt) || 0;
  if (tb > ta) return b;
  if (ta > tb) return a;
  if (b.deletedAt && !a.deletedAt) return b;
  return a;
}

export interface MergeVaultResult {
  merged: VaultDocument;
  mergedRemoteEntries: number;
}

/**
 * Deterministic 3-way merge of two decrypted snapshots of the same vault.
 * Shared between Electron desktop and Android Capacitor.
 */
export function mergeVaultDocuments(
  base: VaultDocument | null,
  local: VaultDocument,
  remote: VaultDocument,
  nowIso: string = new Date().toISOString(),
): MergeVaultResult {
  const baseMap = new Map<string, VaultEntry>();
  if (base) {
    for (const entry of base.entries) {
      baseMap.set(entry.id, entry);
    }
  }

  const localMap = new Map<string, VaultEntry>();
  for (const entry of local.entries) {
    localMap.set(entry.id, entry);
  }

  const remoteMap = new Map<string, VaultEntry>();
  for (const entry of remote.entries) {
    remoteMap.set(entry.id, entry);
  }

  const allIds = new Set<string>([
    ...localMap.keys(),
    ...remoteMap.keys(),
  ]);

  const mergedEntries: VaultEntry[] = [];
  let mergedRemoteEntries = 0;

  for (const id of allIds) {
    const b = baseMap.get(id);
    const l = localMap.get(id);
    const r = remoteMap.get(id);

    if (l && !r) {
      if (!b || !entriesEqual(l, b)) {
        mergedEntries.push(l);
      }
      continue;
    }

    if (!l && r) {
      if (!b || !entriesEqual(r, b)) {
        mergedEntries.push(r);
        mergedRemoteEntries += 1;
      }
      continue;
    }

    if (l && r) {
      if (entriesEqual(l, r)) {
        mergedEntries.push(l);
        continue;
      }
      if (b) {
        const localChanged = !entriesEqual(l, b);
        const remoteChanged = !entriesEqual(r, b);
        if (localChanged && !remoteChanged) {
          mergedEntries.push(l);
          continue;
        }
        if (!localChanged && remoteChanged) {
          mergedEntries.push(r);
          mergedRemoteEntries += 1;
          continue;
        }
      }
      const winner = pickNewerEntry(l, r);
      mergedEntries.push(winner);
      if (winner === r) {
        mergedRemoteEntries += 1;
      }
    }
  }

  mergedEntries.sort((a, b) => a.title.localeCompare(b.title));

  const remoteTime = Date.parse(remote.updatedAt) || 0;
  const localTime = Date.parse(local.updatedAt) || 0;
  const resolvedName = remoteTime > localTime ? remote.name : local.name;

  return {
    merged: {
      vaultId: local.vaultId,
      name: resolvedName,
      revision: Math.max(local.revision, remote.revision) + 1,
      createdAt:
        (Date.parse(remote.createdAt) || Infinity) <
        (Date.parse(local.createdAt) || Infinity)
          ? remote.createdAt
          : local.createdAt,
      updatedAt: nowIso,
      entries: mergedEntries,
    },
    mergedRemoteEntries,
  };
}
