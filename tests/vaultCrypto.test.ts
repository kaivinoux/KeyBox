import { describe, expect, it } from "vitest";
import {
  decryptVaultDocument,
  encryptVaultDocument,
  KEYBOX_MAGIC,
  VaultCryptoError,
} from "../src/main/vault/vaultCrypto.js";
import type { VaultDocument } from "../src/shared/types.js";

const FAST_KDF = {
  algorithm: "argon2id" as const,
  memory: 2048,
  passes: 1,
  parallelism: 1,
};

function makeDoc(): VaultDocument {
  return {
    vaultId: "vault-123",
    name: "Coffre Test",
    revision: 1,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    entries: [
      {
        id: "entry-1",
        title: "GitHub",
        username: "alice@example.com",
        password: "Super!Password#99",
        url: "https://github.com",
        category: "work",
        totpSecret: "JBSWY3DPEHPK3PXP",
        notes: "Compte principal",
        favorite: true,
        createdAt: "2026-12-01T10:00:00.000Z",
        updatedAt: "2026-12-01T10:00:00.000Z",
        passwordUpdatedAt: "2026-12-01T10:00:00.000Z",
        deletedAt: null,
      },
    ],
  };
}

describe("vaultCrypto", () => {
  it("encrypts and decrypts a .keybox document with Argon2id + AES-256-GCM", async () => {
    const doc = makeDoc();
    const buf = await encryptVaultDocument(doc, "MasterPass!2026", FAST_KDF);

    expect(buf.subarray(0, KEYBOX_MAGIC.length).equals(KEYBOX_MAGIC)).toBe(true);
    expect(buf.toString("utf8")).not.toContain("Super!Password#99");
    expect(buf.toString("utf8")).not.toContain("alice@example.com");

    const { doc: decoded, header } = await decryptVaultDocument(
      buf,
      "MasterPass!2026",
    );
    expect(decoded).toEqual(doc);
    expect(header.vaultId).toBe("vault-123");
    expect(header.kdf).toBe("argon2id");
  });

  it("rejects wrong master passwords cleanly", async () => {
    const buf = await encryptVaultDocument(makeDoc(), "RightPass!1", FAST_KDF);
    await expect(
      decryptVaultDocument(buf, "WrongPass!2"),
    ).rejects.toMatchObject({
      code: "WRONG_PASSWORD_OR_CORRUPTED",
    });
  });

  it("rejects tampered ciphertext or tampered AAD header", async () => {
    const buf = await encryptVaultDocument(makeDoc(), "RightPass!1", FAST_KDF);
    const tampered = Buffer.from(buf);
    tampered[tampered.length - 1] ^= 0xff;

    await expect(decryptVaultDocument(tampered, "RightPass!1")).rejects.toThrow(
      VaultCryptoError,
    );
  });

  it("rejects non-keybox files", async () => {
    await expect(
      decryptVaultDocument(Buffer.from("not a vault file"), "pw"),
    ).rejects.toMatchObject({
      code: "INVALID_FORMAT",
    });
  });
});
