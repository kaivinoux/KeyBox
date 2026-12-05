import { argon2id } from "hash-wasm";
import type { KdfParams, KeyBoxHeader, VaultDocument } from "./types.js";

const KEYBOX_MAGIC = new Uint8Array([75, 69, 89, 66, 79, 88, 48, 49]); // "KEYBOX01"
const AUTH_TAG_LENGTH = 16;
const SALT_LENGTH = 16;
const IV_LENGTH = 12;
const KEY_LENGTH = 32;
const MAX_HEADER_BYTES = 64 * 1024;

export const DEFAULT_WEB_KDF_PARAMS: KdfParams = {
  algorithm: "argon2id",
  memory: 65536,
  passes: 3,
  parallelism: 1,
};

export type WebVaultCryptoErrorCode =
  | "INVALID_FORMAT"
  | "UNSUPPORTED_HEADER"
  | "WRONG_PASSWORD_OR_CORRUPTED";

export class WebVaultCryptoError extends Error {
  readonly code: WebVaultCryptoErrorCode;

  constructor(code: WebVaultCryptoErrorCode, message: string) {
    super(message);
    this.name = "WebVaultCryptoError";
    this.code = code;
  }
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function sha256HexWeb(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", copy);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function validateHeader(raw: unknown): KeyBoxHeader {
  if (!raw || typeof raw !== "object") {
    throw new WebVaultCryptoError("UNSUPPORTED_HEADER", "Malformed KeyBox header.");
  }
  const obj = raw as Record<string, unknown>;
  if (
    obj.format !== "keybox-v1" ||
    obj.kdf !== "argon2id" ||
    obj.cipher !== "aes-256-gcm" ||
    typeof obj.vaultId !== "string" ||
    typeof obj.salt !== "string" ||
    typeof obj.iv !== "string" ||
    typeof obj.memory !== "number" ||
    typeof obj.passes !== "number" ||
    typeof obj.parallelism !== "number" ||
    typeof obj.revision !== "number" ||
    typeof obj.updatedAt !== "string"
  ) {
    throw new WebVaultCryptoError(
      "UNSUPPORTED_HEADER",
      "Unsupported or damaged KeyBox header fields.",
    );
  }
  if (
    obj.memory < 1024 ||
    obj.memory > 1048576 ||
    obj.passes < 1 ||
    obj.passes > 32 ||
    obj.parallelism < 1 ||
    obj.parallelism > 16
  ) {
    throw new WebVaultCryptoError(
      "UNSUPPORTED_HEADER",
      "KeyBox KDF parameters are outside safe bounds.",
    );
  }
  return obj as unknown as KeyBoxHeader;
}

export function parseKeyBoxHeaderWeb(fileBytes: Uint8Array): {
  header: KeyBoxHeader;
  headerBytes: Uint8Array;
  authTag: Uint8Array;
  ciphertext: Uint8Array;
} {
  if (fileBytes.length < KEYBOX_MAGIC.length + 4 + AUTH_TAG_LENGTH) {
    throw new WebVaultCryptoError(
      "INVALID_FORMAT",
      "File is too small to be a valid .keybox vault.",
    );
  }
  for (let i = 0; i < KEYBOX_MAGIC.length; i++) {
    if (fileBytes[i] !== KEYBOX_MAGIC[i]) {
      throw new WebVaultCryptoError(
        "INVALID_FORMAT",
        "File does not have a valid KEYBOX01 signature.",
      );
    }
  }

  const view = new DataView(
    fileBytes.buffer,
    fileBytes.byteOffset,
    fileBytes.byteLength,
  );
  const headerLength = view.getUint32(KEYBOX_MAGIC.length, false);
  const headerStart = KEYBOX_MAGIC.length + 4;
  const headerEnd = headerStart + headerLength;

  if (
    headerLength === 0 ||
    headerLength > MAX_HEADER_BYTES ||
    headerEnd + AUTH_TAG_LENGTH > fileBytes.length
  ) {
    throw new WebVaultCryptoError("INVALID_FORMAT", "Invalid KeyBox header length.");
  }

  const headerBytes = fileBytes.subarray(headerStart, headerEnd);
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(headerBytes));
  } catch {
    throw new WebVaultCryptoError(
      "UNSUPPORTED_HEADER",
      "KeyBox header JSON could not be parsed.",
    );
  }

  const header = validateHeader(parsed);
  const authTag = fileBytes.subarray(headerEnd, headerEnd + AUTH_TAG_LENGTH);
  const ciphertext = fileBytes.subarray(headerEnd + AUTH_TAG_LENGTH);
  return { header, headerBytes, authTag, ciphertext };
}

export async function encryptVaultDocumentWeb(
  doc: VaultDocument,
  masterPassword: string,
  kdfParams: KdfParams = DEFAULT_WEB_KDF_PARAMS,
): Promise<Uint8Array> {
  const encoder = new TextEncoder();
  const passwordBytes = encoder.encode(masterPassword);
  const salt = new Uint8Array(SALT_LENGTH);
  const iv = new Uint8Array(IV_LENGTH);
  globalThis.crypto.getRandomValues(salt);
  globalThis.crypto.getRandomValues(iv);

  const header: KeyBoxHeader = {
    format: "keybox-v1",
    vaultId: doc.vaultId,
    kdf: "argon2id",
    salt: bytesToBase64(salt),
    memory: kdfParams.memory,
    passes: kdfParams.passes,
    parallelism: kdfParams.parallelism,
    cipher: "aes-256-gcm",
    iv: bytesToBase64(iv),
    revision: doc.revision,
    updatedAt: doc.updatedAt,
  };

  const headerBytes = encoder.encode(JSON.stringify(header));
  const plaintext = encoder.encode(JSON.stringify(doc));

  const derivedKey = await argon2id({
    password: passwordBytes,
    salt,
    parallelism: kdfParams.parallelism,
    iterations: kdfParams.passes,
    memorySize: kdfParams.memory,
    hashLength: KEY_LENGTH,
    outputType: "binary",
  });

  try {
    const aesKey = await globalThis.crypto.subtle.importKey(
      "raw",
      toArrayBuffer(derivedKey),
      { name: "AES-GCM" },
      false,
      ["encrypt"],
    );

    const encryptedCombined = new Uint8Array(
      await globalThis.crypto.subtle.encrypt(
        {
          name: "AES-GCM",
          iv: toArrayBuffer(iv),
          additionalData: toArrayBuffer(headerBytes),
          tagLength: 128,
        },
        aesKey,
        toArrayBuffer(plaintext),
      ),
    );

    const ciphertextLen = encryptedCombined.length - AUTH_TAG_LENGTH;
    const ciphertext = encryptedCombined.subarray(0, ciphertextLen);
    const authTag = encryptedCombined.subarray(ciphertextLen);

    const totalLen =
      KEYBOX_MAGIC.length +
      4 +
      headerBytes.length +
      AUTH_TAG_LENGTH +
      ciphertext.length;
    const out = new Uint8Array(totalLen);
    const outView = new DataView(out.buffer);
    out.set(KEYBOX_MAGIC, 0);
    outView.setUint32(KEYBOX_MAGIC.length, headerBytes.length, false);
    let offset = KEYBOX_MAGIC.length + 4;
    out.set(headerBytes, offset);
    offset += headerBytes.length;
    out.set(authTag, offset);
    offset += AUTH_TAG_LENGTH;
    out.set(ciphertext, offset);
    return out;
  } finally {
    passwordBytes.fill(0);
    plaintext.fill(0);
    derivedKey.fill(0);
  }
}

export async function decryptVaultDocumentWeb(
  fileBytes: Uint8Array,
  masterPassword: string,
): Promise<{ doc: VaultDocument; header: KeyBoxHeader }> {
  const { header, headerBytes, authTag, ciphertext } =
    parseKeyBoxHeaderWeb(fileBytes);
  const salt = base64ToBytes(header.salt);
  const iv = base64ToBytes(header.iv);
  if (salt.length < 8 || iv.length !== IV_LENGTH) {
    throw new WebVaultCryptoError(
      "UNSUPPORTED_HEADER",
      "Invalid salt or IV size in KeyBox header.",
    );
  }

  const encoder = new TextEncoder();
  const passwordBytes = encoder.encode(masterPassword);
  const derivedKey = await argon2id({
    password: passwordBytes,
    salt,
    parallelism: header.parallelism,
    iterations: header.passes,
    memorySize: header.memory,
    hashLength: KEY_LENGTH,
    outputType: "binary",
  });

  try {
    const aesKey = await globalThis.crypto.subtle.importKey(
      "raw",
      toArrayBuffer(derivedKey),
      { name: "AES-GCM" },
      false,
      ["decrypt"],
    );

    const combined = new Uint8Array(ciphertext.length + authTag.length);
    combined.set(ciphertext, 0);
    combined.set(authTag, ciphertext.length);

    let plaintextBytes: Uint8Array;
    try {
      plaintextBytes = new Uint8Array(
        await globalThis.crypto.subtle.decrypt(
          {
            name: "AES-GCM",
            iv: toArrayBuffer(iv),
            additionalData: toArrayBuffer(headerBytes),
            tagLength: 128,
          },
          aesKey,
          toArrayBuffer(combined),
        ),
      );
    } catch {
      throw new WebVaultCryptoError(
        "WRONG_PASSWORD_OR_CORRUPTED",
        "Incorrect master password or corrupted vault file.",
      );
    }

    const jsonText = new TextDecoder().decode(plaintextBytes);
    plaintextBytes.fill(0);
    const doc = JSON.parse(jsonText) as VaultDocument;
    if (!doc || !Array.isArray(doc.entries) || typeof doc.vaultId !== "string") {
      throw new WebVaultCryptoError(
        "INVALID_FORMAT",
        "Decrypted vault payload is invalid.",
      );
    }
    return { doc, header };
  } finally {
    passwordBytes.fill(0);
    derivedKey.fill(0);
  }
}
