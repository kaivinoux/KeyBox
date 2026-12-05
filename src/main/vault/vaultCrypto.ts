import crypto from "node:crypto";
import { argon2id } from "hash-wasm";
import type { KdfParams, KeyBoxHeader, VaultDocument } from "../../shared/types.js";

export const KEYBOX_MAGIC = Buffer.from("KEYBOX01", "ascii");
const AUTH_TAG_LENGTH = 16;
const SALT_LENGTH = 16;
const IV_LENGTH = 12;
const KEY_LENGTH = 32;
const MAX_HEADER_BYTES = 64 * 1024;

export const DEFAULT_KDF_PARAMS: KdfParams = {
  algorithm: "argon2id",
  memory: 65536, // 64 MiB
  passes: 3,
  parallelism: 1,
};

export type VaultCryptoErrorCode =
  | "INVALID_FORMAT"
  | "UNSUPPORTED_HEADER"
  | "WRONG_PASSWORD_OR_CORRUPTED";

export class VaultCryptoError extends Error {
  readonly code: VaultCryptoErrorCode;

  constructor(code: VaultCryptoErrorCode, message: string) {
    super(message);
    this.name = "VaultCryptoError";
    this.code = code;
  }
}

export function sha256Hex(buffer: Buffer): string {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

async function deriveArgon2Key(
  password: Buffer,
  salt: Buffer,
  params: KdfParams,
): Promise<Buffer> {
  const derived = await argon2id({
    password: new Uint8Array(password.buffer, password.byteOffset, password.byteLength),
    salt: new Uint8Array(salt.buffer, salt.byteOffset, salt.byteLength),
    parallelism: params.parallelism,
    iterations: params.passes,
    memorySize: params.memory,
    hashLength: KEY_LENGTH,
    outputType: "binary",
  });
  try {
    return Buffer.from(derived);
  } finally {
    derived.fill(0);
  }
}

function validateHeader(raw: unknown): KeyBoxHeader {
  if (!raw || typeof raw !== "object") {
    throw new VaultCryptoError("UNSUPPORTED_HEADER", "Malformed KeyBox header.");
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
    throw new VaultCryptoError(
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
    throw new VaultCryptoError(
      "UNSUPPORTED_HEADER",
      "KeyBox KDF parameters are outside safe bounds.",
    );
  }
  return obj as unknown as KeyBoxHeader;
}

export function parseKeyBoxHeader(fileBuffer: Buffer): {
  header: KeyBoxHeader;
  headerBytes: Buffer;
  authTag: Buffer;
  ciphertext: Buffer;
} {
  if (fileBuffer.length < KEYBOX_MAGIC.length + 4 + AUTH_TAG_LENGTH) {
    throw new VaultCryptoError(
      "INVALID_FORMAT",
      "File is too small to be a valid .keybox vault.",
    );
  }
  if (!fileBuffer.subarray(0, KEYBOX_MAGIC.length).equals(KEYBOX_MAGIC)) {
    throw new VaultCryptoError(
      "INVALID_FORMAT",
      "File does not have a valid KEYBOX01 signature.",
    );
  }

  const headerLength = fileBuffer.readUInt32BE(KEYBOX_MAGIC.length);
  const headerStart = KEYBOX_MAGIC.length + 4;
  const headerEnd = headerStart + headerLength;

  if (
    headerLength === 0 ||
    headerLength > MAX_HEADER_BYTES ||
    headerEnd + AUTH_TAG_LENGTH > fileBuffer.length
  ) {
    throw new VaultCryptoError(
      "INVALID_FORMAT",
      "Invalid KeyBox header length.",
    );
  }

  const headerBytes = fileBuffer.subarray(headerStart, headerEnd);
  let parsed: unknown;
  try {
    parsed = JSON.parse(headerBytes.toString("utf8"));
  } catch {
    throw new VaultCryptoError(
      "UNSUPPORTED_HEADER",
      "KeyBox header JSON could not be parsed.",
    );
  }

  const header = validateHeader(parsed);
  const authTag = fileBuffer.subarray(headerEnd, headerEnd + AUTH_TAG_LENGTH);
  const ciphertext = fileBuffer.subarray(headerEnd + AUTH_TAG_LENGTH);

  return { header, headerBytes, authTag, ciphertext };
}

export async function encryptVaultDocument(
  doc: VaultDocument,
  masterPassword: string | Buffer,
  kdfParams: KdfParams = DEFAULT_KDF_PARAMS,
): Promise<Buffer> {
  const passwordBuf = Buffer.isBuffer(masterPassword)
    ? Buffer.from(masterPassword)
    : Buffer.from(masterPassword, "utf8");
  const salt = crypto.randomBytes(SALT_LENGTH);
  const iv = crypto.randomBytes(IV_LENGTH);

  const header: KeyBoxHeader = {
    format: "keybox-v1",
    vaultId: doc.vaultId,
    kdf: "argon2id",
    salt: salt.toString("base64"),
    memory: kdfParams.memory,
    passes: kdfParams.passes,
    parallelism: kdfParams.parallelism,
    cipher: "aes-256-gcm",
    iv: iv.toString("base64"),
    revision: doc.revision,
    updatedAt: doc.updatedAt,
  };

  const headerBytes = Buffer.from(JSON.stringify(header), "utf8");
  const plaintext = Buffer.from(JSON.stringify(doc), "utf8");
  let derivedKey: Buffer | null = null;

  try {
    derivedKey = await deriveArgon2Key(passwordBuf, salt, kdfParams);
    const cipher = crypto.createCipheriv("aes-256-gcm", derivedKey, iv);
    cipher.setAAD(headerBytes);
    const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const authTag = cipher.getAuthTag();

    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(headerBytes.length, 0);

    return Buffer.concat([
      KEYBOX_MAGIC,
      lenBuf,
      headerBytes,
      authTag,
      encrypted,
    ]);
  } finally {
    passwordBuf.fill(0);
    plaintext.fill(0);
    if (derivedKey) {
      derivedKey.fill(0);
    }
  }
}

export async function decryptVaultDocument(
  fileBuffer: Buffer,
  masterPassword: string | Buffer,
): Promise<{ doc: VaultDocument; header: KeyBoxHeader }> {
  const { header, headerBytes, authTag, ciphertext } =
    parseKeyBoxHeader(fileBuffer);

  const salt = Buffer.from(header.salt, "base64");
  const iv = Buffer.from(header.iv, "base64");
  if (salt.length < 8 || iv.length !== IV_LENGTH) {
    throw new VaultCryptoError(
      "UNSUPPORTED_HEADER",
      "Invalid salt or IV size in KeyBox header.",
    );
  }

  const passwordBuf = Buffer.isBuffer(masterPassword)
    ? Buffer.from(masterPassword)
    : Buffer.from(masterPassword, "utf8");

  let derivedKey: Buffer | null = null;
  let plaintext: Buffer | null = null;

  try {
    derivedKey = await deriveArgon2Key(passwordBuf, salt, {
      algorithm: "argon2id",
      memory: header.memory,
      passes: header.passes,
      parallelism: header.parallelism,
    });

    const decipher = crypto.createDecipheriv("aes-256-gcm", derivedKey, iv);
    decipher.setAAD(headerBytes);
    decipher.setAuthTag(authTag);

    try {
      plaintext = Buffer.concat([
        decipher.update(ciphertext),
        decipher.final(),
      ]);
    } catch {
      throw new VaultCryptoError(
        "WRONG_PASSWORD_OR_CORRUPTED",
        "Incorrect master password or corrupted vault file.",
      );
    }

    const doc = JSON.parse(plaintext.toString("utf8")) as VaultDocument;
    if (!doc || !Array.isArray(doc.entries) || typeof doc.vaultId !== "string") {
      throw new VaultCryptoError(
        "INVALID_FORMAT",
        "Decrypted vault payload is invalid.",
      );
    }
    return { doc, header };
  } finally {
    passwordBuf.fill(0);
    if (derivedKey) {
      derivedKey.fill(0);
    }
    if (plaintext) {
      plaintext.fill(0);
    }
  }
}
