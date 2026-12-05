import {
  parseAutoTypeSequence,
  resolveSequenceForMode,
} from "../../shared/autoTypeParser.js";
import type {
  AutoTypeExecutionResult,
  AutoTypeMode,
  ForegroundWindowInfo,
  VaultEntry,
} from "../../shared/types.js";
import { Win32AutoTypeBridge } from "./win32Bridge.js";

export interface AutoTypeDriver {
  warmup(): Promise<void>;
  getForegroundWindow(): Promise<ForegroundWindowInfo>;
  typeSteps(
    hwnd: string,
    steps: ReturnType<typeof parseAutoTypeSequence>,
    pickerHwnd?: string,
  ): Promise<{ ok: boolean; reason?: string; message?: string }>;
  dispose(): void;
}

export class AutoTypeService {
  private readonly driver: AutoTypeDriver;
  private lastExternalWindow: ForegroundWindowInfo | null = null;

  constructor(driver: AutoTypeDriver = new Win32AutoTypeBridge()) {
    this.driver = driver;
  }

  warmup(): Promise<void> {
    return this.driver.warmup();
  }

  async captureTargetWindow(
    ownProcessId: number,
  ): Promise<ForegroundWindowInfo | null> {
    const fg = await this.driver.getForegroundWindow();
    if (fg.hwnd && fg.hwnd !== "0" && fg.processId !== ownProcessId) {
      this.lastExternalWindow = fg;
      return fg;
    }
    return this.lastExternalWindow;
  }

  getLastExternalWindow(): ForegroundWindowInfo | null {
    return this.lastExternalWindow;
  }

  setLastExternalWindow(info: ForegroundWindowInfo | null): void {
    this.lastExternalWindow = info;
  }

  async executeForEntry(
    entry: VaultEntry,
    targetHwnd: string,
    mode: AutoTypeMode,
    onFallbackCopy?: (secret: string) => Promise<void>,
    pickerHwnd?: string,
  ): Promise<AutoTypeExecutionResult> {
    const sequence = resolveSequenceForMode(entry, mode);
    const steps = parseAutoTypeSequence(sequence, entry);
    const hasPayload = steps.some(
      (s) => (s.kind === "text" && s.value.length > 0) || s.kind === "key",
    );
    if (!hasPayload) {
      return {
        ok: false,
        reason: "empty-payload",
        message: "Nothing to type for this entry/mode.",
      };
    }

    const res = await this.driver.typeSteps(targetHwnd, steps, pickerHwnd);
    if (res.ok) {
      return { ok: true };
    }

    const reason = (res.reason ?? "bridge-error") as NonNullable<
      AutoTypeExecutionResult["reason"]
    >;

    if (reason === "uipi-elevated" && onFallbackCopy) {
      const secretFallback =
        mode === "username-only"
          ? entry.username
          : mode === "totp-only"
            ? steps.find((s) => s.kind === "text")?.value ?? ""
            : entry.password || entry.username;
      if (secretFallback) {
        await onFallbackCopy(secretFallback);
        return {
          ok: false,
          reason,
          fallbackCopied: true,
          message: res.message,
        };
      }
    }

    return {
      ok: false,
      reason,
      message: res.message,
    };
  }

  dispose(): void {
    this.driver.dispose();
  }
}
