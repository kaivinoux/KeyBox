import type { TotpCodeResult } from "./types.js";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function decodeBase32(input: string): Uint8Array | null {
  const cleaned = input.replace(/[\s=-]+/g, "").toUpperCase();
  if (!cleaned) return null;

  let bits = 0;
  let value = 0;
  const output: number[] = [];

  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) return null;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  return output.length > 0 ? new Uint8Array(output) : null;
}

function sha1(message: Uint8Array): Uint8Array {
  const ml = message.length * 8;
  const paddedLength = Math.ceil((message.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLength);
  padded.set(message);
  padded[message.length] = 0x80;

  const view = new DataView(padded.buffer);
  view.setUint32(paddedLength - 8, Math.floor(ml / 0x100000000), false);
  view.setUint32(paddedLength - 4, ml >>> 0, false);

  let h0 = 0x67452301;
  let h1 = 0xefcdab89;
  let h2 = 0x98badcfe;
  let h3 = 0x10325476;
  let h4 = 0xc3d2e1f0;

  const w = new Uint32Array(80);
  const rotl = (n: number, s: number) => ((n << s) | (n >>> (32 - s))) >>> 0;

  for (let i = 0; i < paddedLength; i += 64) {
    for (let j = 0; j < 16; j++) {
      w[j] = view.getUint32(i + j * 4, false);
    }
    for (let j = 16; j < 80; j++) {
      w[j] = rotl(w[j - 3] ^ w[j - 8] ^ w[j - 14] ^ w[j - 16], 1);
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;

    for (let j = 0; j < 80; j++) {
      let f: number;
      let k: number;
      if (j < 20) {
        f = (b & c) | (~b & d);
        k = 0x5a827999;
      } else if (j < 40) {
        f = b ^ c ^ d;
        k = 0x6ed9eba1;
      } else if (j < 60) {
        f = (b & c) | (b & d) | (c & d);
        k = 0x8f1bbcdc;
      } else {
        f = b ^ c ^ d;
        k = 0xca62c1d6;
      }
      const temp = (rotl(a, 5) + f + e + k + w[j]) >>> 0;
      e = d;
      d = c;
      c = rotl(b, 30);
      b = a;
      a = temp;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
  }

  const out = new Uint8Array(20);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  return out;
}

function hmacSha1(key: Uint8Array, data: Uint8Array): Uint8Array {
  const blockSize = 64;
  let normKey = key.length > blockSize ? sha1(key) : key;
  const keyBlock = new Uint8Array(blockSize);
  keyBlock.set(normKey);

  const oKeyPad = new Uint8Array(blockSize);
  const iKeyPad = new Uint8Array(blockSize);
  for (let i = 0; i < blockSize; i++) {
    oKeyPad[i] = keyBlock[i] ^ 0x5c;
    iKeyPad[i] = keyBlock[i] ^ 0x36;
  }

  const innerInput = new Uint8Array(blockSize + data.length);
  innerInput.set(iKeyPad);
  innerInput.set(data, blockSize);
  const innerHash = sha1(innerInput);

  const outerInput = new Uint8Array(blockSize + innerHash.length);
  outerInput.set(oKeyPad);
  outerInput.set(innerHash, blockSize);
  return sha1(outerInput);
}

export interface ParsedTotpConfig {
  secret: string;
  period: number;
  digits: number;
  issuer?: string;
  label?: string;
}

export function parseTotpInput(raw: string): ParsedTotpConfig | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.toLowerCase().startsWith("otpauth://")) {
    try {
      const url = new URL(trimmed);
      if (url.hostname.toLowerCase() !== "totp") return null;
      const secret = url.searchParams.get("secret") ?? "";
      if (!secret) return null;
      const periodRaw = Number(url.searchParams.get("period") ?? "30");
      const digitsRaw = Number(url.searchParams.get("digits") ?? "6");
      const issuer = url.searchParams.get("issuer") ?? undefined;
      const label = decodeURIComponent(url.pathname.replace(/^\//, "")) || undefined;
      return {
        secret,
        period: Number.isFinite(periodRaw) && periodRaw >= 10 && periodRaw <= 120 ? Math.round(periodRaw) : 30,
        digits: digitsRaw === 8 ? 8 : 6,
        issuer,
        label,
      };
    } catch {
      return null;
    }
  }

  return {
    secret: trimmed,
    period: 30,
    digits: 6,
  };
}

export function generateTotpCode(
  secretOrUri: string,
  nowMs: number = Date.now(),
): TotpCodeResult {
  const parsed = parseTotpInput(secretOrUri);
  if (!parsed) {
    return {
      valid: false,
      code: "",
      remainingSeconds: 0,
      period: 30,
      error: "Invalid TOTP secret or otpauth:// URI.",
    };
  }

  const key = decodeBase32(parsed.secret);
  if (!key) {
    return {
      valid: false,
      code: "",
      remainingSeconds: 0,
      period: parsed.period,
      error: "Secret is not valid Base32.",
    };
  }

  const unixSeconds = Math.floor(nowMs / 1000);
  const counter = Math.floor(unixSeconds / parsed.period);
  const remainingSeconds = parsed.period - (unixSeconds % parsed.period);

  const counterBytes = new Uint8Array(8);
  const view = new DataView(counterBytes.buffer);
  view.setUint32(0, Math.floor(counter / 0x100000000), false);
  view.setUint32(4, counter >>> 0, false);

  const digest = hmacSha1(key, counterBytes);
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);

  const mod = 10 ** parsed.digits;
  const code = String(binary % mod).padStart(parsed.digits, "0");

  return {
    valid: true,
    code,
    remainingSeconds,
    period: parsed.period,
    issuer: parsed.issuer,
    label: parsed.label,
  };
}
