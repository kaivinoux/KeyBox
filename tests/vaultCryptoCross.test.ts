import { describe, expect, it } from "vitest";
import {
  decryptVaultDocument,
  encryptVaultDocument,
} from "../src/main/vault/vaultCrypto.js";
import {
  decryptVaultDocumentWeb,
  encryptVaultDocumentWeb,
} from "../src/shared/vaultCryptoWeb.js";
import type { VaultDocument } from "../src/shared/types.js";

const FAST_KDF = {
  algorithm: "argon2id" as const,
  memory: 2048,
  passes: 1,
  parallelism: 1,
};

function makeDoc(): VaultDocument {
  return {
    vaultId: "cross-vault-1",
    name: "Coffre Android PC",
    revision: 3,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-05T01:00:00.000Z",
    entries: [
      {
        id: "e-1",
        title: "Google",
        username: "kevin@example.com",
        password: "Sécure#Pass2026!",
        url: "https://accounts.google.com",
        category: "web",
        totpSecret: "GEZDGNBVGY3TQOJQ",
        notes: "Accents éàè€",
        favorite: true,
        appMatch: "chrome.exe",
        autoTypeSequence: "{USERNAME}{TAB}{PASSWORD}{ENTER}",
        createdAt: "2026-12-01T10:00:00.000Z",
        updatedAt: "2026-12-05T01:00:00.000Z",
        passwordUpdatedAt: "2026-12-05T01:00:00.000Z",
        deletedAt: null,
      },
    ],
  };
}

describe("Node <-> WebCrypto .keybox interoperability", () => {
  it("decrypts Node-created .keybox files in WebCrypto (Android)", async () => {
    const doc = makeDoc();
    const nodeBytes = await encryptVaultDocument(doc, "Master#Android99", FAST_KDF);
    const decoded = await decryptVaultDocumentWeb(
      new Uint8Array(nodeBytes),
      "Master#Android99",
    );
    expect(decoded.doc).toEqual(doc);
  });

  it("decrypts WebCrypto-created (Android) .keybox files in Node (Windows)", async () => {
    const doc = makeDoc();
    const webBytes = await encryptVaultDocumentWeb(doc, "Master#Android99", FAST_KDF);
    const decoded = await decryptVaultDocument(
      Buffer.from(webBytes),
      "Master#Android99",
    );
    expect(decoded.doc).toEqual(doc);
  });
});
