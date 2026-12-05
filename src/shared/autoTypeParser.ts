import { generateTotpCode } from "./totp.js";
import type { AutoTypeMode, VaultEntry } from "./types.js";
import { DEFAULT_AUTO_TYPE_SEQUENCE } from "./autoTypeMatcher.js";

export type AutoTypeSpecialKey =
  | "TAB"
  | "ENTER"
  | "SPACE"
  | "BACKSPACE"
  | "ESC"
  | "CLEAR";

export type AutoTypeStep =
  | { kind: "text"; value: string }
  | { kind: "key"; key: AutoTypeSpecialKey }
  | { kind: "delay"; ms: number };

const KEY_ALIASES: Record<string, AutoTypeSpecialKey> = {
  TAB: "TAB",
  ENTER: "ENTER",
  RETURN: "ENTER",
  SPACE: "SPACE",
  BACKSPACE: "BACKSPACE",
  BS: "BACKSPACE",
  ESC: "ESC",
  ESCAPE: "ESC",
  CLEAR: "CLEAR",
};

export function resolveSequenceForMode(
  entry: VaultEntry,
  mode: AutoTypeMode,
): string {
  switch (mode) {
    case "username-only":
      return "{USERNAME}";
    case "password-only":
      return "{PASSWORD}";
    case "totp-only":
      return "{TOTP}";
    case "default":
    default:
      return entry.autoTypeSequence?.trim() || DEFAULT_AUTO_TYPE_SEQUENCE;
  }
}

function appendTextStep(steps: AutoTypeStep[], text: string): void {
  if (!text) return;
  const last = steps[steps.length - 1];
  if (last && last.kind === "text") {
    last.value += text;
  } else {
    steps.push({ kind: "text", value: text });
  }
}

export function parseAutoTypeSequence(
  sequence: string,
  entry: Pick<VaultEntry, "username" | "password" | "totpSecret">,
  nowMs: number = Date.now(),
): AutoTypeStep[] {
  const steps: AutoTypeStep[] = [];
  let i = 0;

  while (i < sequence.length) {
    const ch = sequence[i];
    if (ch !== "{") {
      appendTextStep(steps, ch);
      i += 1;
      continue;
    }

    // Escaped opening brace "{{"
    if (sequence[i + 1] === "{") {
      appendTextStep(steps, "{");
      i += 2;
      continue;
    }

    const closeIdx = sequence.indexOf("}", i + 1);
    if (closeIdx === -1) {
      appendTextStep(steps, ch);
      i += 1;
      continue;
    }

    const rawToken = sequence.slice(i + 1, closeIdx).trim();
    const upperToken = rawToken.toUpperCase();
    i = closeIdx + 1;

    if (upperToken === "USERNAME" || upperToken === "USER") {
      appendTextStep(steps, entry.username);
    } else if (upperToken === "PASSWORD" || upperToken === "PASS") {
      appendTextStep(steps, entry.password);
    } else if (upperToken === "TOTP" || upperToken === "2FA") {
      if (entry.totpSecret.trim()) {
        const res = generateTotpCode(entry.totpSecret, nowMs);
        if (res.valid) {
          appendTextStep(steps, res.code);
        }
      }
    } else if (upperToken in KEY_ALIASES) {
      steps.push({ kind: "key", key: KEY_ALIASES[upperToken] });
    } else if (upperToken.startsWith("DELAY")) {
      const parts = upperToken.split(/[\s:=]+/);
      const rawMs = Number(parts[1] ?? "250");
      const ms = Number.isFinite(rawMs)
        ? Math.max(50, Math.min(5000, Math.round(rawMs)))
        : 250;
      steps.push({ kind: "delay", ms });
    }
  }

  return steps;
}
