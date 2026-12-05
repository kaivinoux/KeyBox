import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import readline from "node:readline";
import type { AutoTypeStep } from "../../shared/autoTypeParser.js";
import type { ForegroundWindowInfo } from "../../shared/types.js";

const PS_WORKER_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Add-Type -Language CSharp -TypeDefinition @"
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

public static class KeyBoxWin32 {
    [StructLayout(LayoutKind.Sequential)]
    public struct MOUSEINPUT {
        public int dx;
        public int dy;
        public uint mouseData;
        public uint dwFlags;
        public uint time;
        public IntPtr dwExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct KEYBDINPUT {
        public ushort wVk;
        public ushort wScan;
        public uint dwFlags;
        public uint time;
        public IntPtr dwExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct HARDWAREINPUT {
        public uint uMsg;
        public ushort wParamL;
        public ushort wParamH;
    }

    [StructLayout(LayoutKind.Explicit)]
    public struct INPUTUNION {
        [FieldOffset(0)] public MOUSEINPUT mi;
        [FieldOffset(0)] public KEYBDINPUT ki;
        [FieldOffset(0)] public HARDWAREINPUT hi;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct INPUT {
        public uint type;
        public INPUTUNION u;
    }

    private const uint INPUT_KEYBOARD = 1;
    private const uint KEYEVENTF_KEYUP = 0x0002;
    private const uint KEYEVENTF_UNICODE = 0x0004;
    private const int SW_HIDE = 0;
    private const uint GA_ROOT = 2;

    private const ushort VK_BACK = 0x08;
    private const ushort VK_TAB = 0x09;
    private const ushort VK_RETURN = 0x0D;
    private const ushort VK_SHIFT = 0x10;
    private const ushort VK_CONTROL = 0x11;
    private const ushort VK_MENU = 0x12;
    private const ushort VK_ESCAPE = 0x1B;
    private const ushort VK_SPACE = 0x20;
    private const ushort VK_A = 0x41;
    private const ushort VK_LWIN = 0x5B;
    private const ushort VK_RWIN = 0x5C;

    [DllImport("user32.dll")]
    private static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll")]
    private static extern bool SetForegroundWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern bool BringWindowToTop(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern bool ShowWindowAsync(IntPtr hWnd, int nCmdShow);

    [DllImport("user32.dll")]
    private static extern bool IsWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern IntPtr GetAncestor(IntPtr hwnd, uint gaFlags);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetWindowTextLength(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);

    [DllImport("user32.dll")]
    private static extern short GetAsyncKeyState(int vKey);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern uint SendInput(uint nInputs, INPUT[] pInputs, int cbSize);

    [DllImport("user32.dll")]
    private static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);

    [DllImport("kernel32.dll")]
    private static extern uint GetCurrentThreadId();

    public static int InputStructSize() {
        return Marshal.SizeOf(typeof(INPUT));
    }

    public static string GetForegroundInfo(out long hwndVal, out uint pidVal, out string procName) {
        IntPtr hwnd = GetForegroundWindow();
        hwndVal = hwnd.ToInt64();
        pidVal = 0;
        procName = "";
        if (hwnd == IntPtr.Zero) return "";

        GetWindowThreadProcessId(hwnd, out pidVal);
        if (pidVal != 0) {
            try {
                using (Process p = Process.GetProcessById((int)pidVal)) {
                    procName = p.ProcessName + ".exe";
                }
            } catch {
                procName = "";
            }
        }

        int len = GetWindowTextLength(hwnd);
        if (len <= 0) return "";
        StringBuilder sb = new StringBuilder(len + 2);
        GetWindowText(hwnd, sb, sb.Capacity);
        return sb.ToString();
    }

    public static void WaitTriggerKeysReleased(int timeoutMs) {
        int[] keys = new int[] { VK_CONTROL, VK_MENU, VK_SHIFT, VK_LWIN, VK_RWIN, VK_RETURN };
        int waited = 0;
        while (waited < timeoutMs) {
            bool anyDown = false;
            for (int i = 0; i < keys.Length; i++) {
                if ((GetAsyncKeyState(keys[i]) & 0x8000) != 0) {
                    anyDown = true;
                    break;
                }
            }
            if (!anyDown) {
                Thread.Sleep(30);
                return;
            }
            Thread.Sleep(20);
            waited += 20;
        }
    }

    public static bool FocusWindow(long hwndLong, long pickerHwndLong, int timeoutMs, out long fgBefore, out long fgAfter, out uint targetPid) {
        IntPtr target = new IntPtr(hwndLong);
        IntPtr picker = new IntPtr(pickerHwndLong);
        fgBefore = GetForegroundWindow().ToInt64();
        fgAfter = fgBefore;
        targetPid = 0;

        if (target == IntPtr.Zero || !IsWindow(target)) return false;
        GetWindowThreadProcessId(target, out targetPid);

        // Fast path: target already holds foreground (e.g. direct Auto-Type without picker)
        if (picker == IntPtr.Zero && IsTargetFocused(hwndLong, targetPid)) {
            fgAfter = fgBefore;
            return true;
        }

        IntPtr curFg = GetForegroundWindow();
        uint dummy;
        uint fgThread = curFg != IntPtr.Zero ? GetWindowThreadProcessId(curFg, out dummy) : 0;
        uint pickerThread = picker != IntPtr.Zero ? GetWindowThreadProcessId(picker, out dummy) : 0;
        uint targetThread = GetWindowThreadProcessId(target, out dummy);
        uint curThread = GetCurrentThreadId();

        // Attach to the current foreground thread (e.g. pickerWindow) AND target thread so SetForegroundWindow succeeds
        uint anchorThread = pickerThread != 0 ? pickerThread : fgThread;
        bool attachedAnchor = false;
        bool attachedTarget = false;

        if (anchorThread != 0 && anchorThread != curThread) {
            attachedAnchor = AttachThreadInput(curThread, anchorThread, true);
        }
        if (targetThread != 0 && targetThread != curThread && targetThread != anchorThread) {
            attachedTarget = AttachThreadInput(curThread, targetThread, true);
        }

        try {
            BringWindowToTop(target);
            SetForegroundWindow(target);
            if (picker != IntPtr.Zero && IsWindow(picker)) {
                ShowWindowAsync(picker, SW_HIDE);
            }
            SetForegroundWindow(target);
        } finally {
            if (attachedTarget) {
                AttachThreadInput(curThread, targetThread, false);
            }
            if (attachedAnchor) {
                AttachThreadInput(curThread, anchorThread, false);
            }
        }

        int waited = 0;
        while (waited < timeoutMs) {
            if (IsTargetFocused(hwndLong, targetPid)) {
                fgAfter = GetForegroundWindow().ToInt64();
                return true;
            }
            Thread.Sleep(25);
            waited += 25;
            SetForegroundWindow(target);
        }
        fgAfter = GetForegroundWindow().ToInt64();
        return IsTargetFocused(hwndLong, targetPid);
    }

    public static bool IsTargetFocused(long hwndLong, uint targetPid) {
        IntPtr target = new IntPtr(hwndLong);
        if (target == IntPtr.Zero || !IsWindow(target)) return false;
        IntPtr fg = GetForegroundWindow();
        if (fg == IntPtr.Zero) return false;
        if (fg == target) return true;
        if (GetAncestor(fg, GA_ROOT) == target) return true;
        if (targetPid != 0) {
            uint fgPid = 0;
            GetWindowThreadProcessId(fg, out fgPid);
            if (fgPid == targetPid) return true;
        }
        return false;
    }

    private static INPUT MakeVk(ushort vk, bool keyUp) {
        INPUT inp = new INPUT();
        inp.type = INPUT_KEYBOARD;
        inp.u.ki.wVk = vk;
        inp.u.ki.wScan = 0;
        inp.u.ki.dwFlags = keyUp ? KEYEVENTF_KEYUP : 0;
        inp.u.ki.time = 0;
        inp.u.ki.dwExtraInfo = IntPtr.Zero;
        return inp;
    }

    private static INPUT MakeUnicode(ushort scan, bool keyUp) {
        INPUT inp = new INPUT();
        inp.type = INPUT_KEYBOARD;
        inp.u.ki.wVk = 0;
        inp.u.ki.wScan = scan;
        inp.u.ki.dwFlags = KEYEVENTF_UNICODE | (keyUp ? KEYEVENTF_KEYUP : 0);
        inp.u.ki.time = 0;
        inp.u.ki.dwExtraInfo = IntPtr.Zero;
        return inp;
    }

    public static bool SendVirtualKey(string keyName, out int lastErr) {
        lastErr = 0;
        int size = Marshal.SizeOf(typeof(INPUT));
        if (keyName == "CLEAR") {
            INPUT[] clearSeq = new INPUT[] {
                MakeVk(VK_CONTROL, false),
                MakeVk(VK_A, false),
                MakeVk(VK_A, true),
                MakeVk(VK_CONTROL, true)
            };
            if (SendInput((uint)clearSeq.Length, clearSeq, size) == 0) {
                lastErr = Marshal.GetLastWin32Error();
                return false;
            }
            Thread.Sleep(25);
            INPUT[] bs = new INPUT[] { MakeVk(VK_BACK, false), MakeVk(VK_BACK, true) };
            if (SendInput((uint)bs.Length, bs, size) == 0) {
                lastErr = Marshal.GetLastWin32Error();
                return false;
            }
            return true;
        }

        ushort vk = 0;
        if (keyName == "TAB") vk = VK_TAB;
        else if (keyName == "ENTER") vk = VK_RETURN;
        else if (keyName == "SPACE") vk = VK_SPACE;
        else if (keyName == "BACKSPACE") vk = VK_BACK;
        else if (keyName == "ESC") vk = VK_ESCAPE;
        if (vk == 0) return true;

        INPUT[] seq = new INPUT[] { MakeVk(vk, false), MakeVk(vk, true) };
        if (SendInput((uint)seq.Length, seq, size) == 0) {
            lastErr = Marshal.GetLastWin32Error();
            return false;
        }
        return true;
    }

    public static bool SendUnicodeText(string text, out int lastErr) {
        lastErr = 0;
        if (string.IsNullOrEmpty(text)) return true;
        int size = Marshal.SizeOf(typeof(INPUT));
        for (int i = 0; i < text.Length; i++) {
            char ch = text[i];
            if (ch == '\r') continue;
            if (ch == '\n') {
                if (!SendVirtualKey("ENTER", out lastErr)) return false;
                Thread.Sleep(4);
                continue;
            }
            INPUT[] pair = new INPUT[] {
                MakeUnicode((ushort)ch, false),
                MakeUnicode((ushort)ch, true)
            };
            if (SendInput((uint)pair.Length, pair, size) == 0) {
                lastErr = Marshal.GetLastWin32Error();
                return false;
            }
            Thread.Sleep(4);
        }
        return true;
    }
}
"@

[Console]::Out.WriteLine('{"ready":true,"inputSize":' + [KeyBoxWin32]::InputStructSize() + '}')
[Console]::Out.Flush()

while ($null -ne ($line = [Console]::In.ReadLine())) {
    if ([string]::IsNullOrWhiteSpace($line)) { continue }
    try {
        $req = $line | ConvertFrom-Json
        $id = [string]$req.id
        $cmd = [string]$req.cmd

        if ($cmd -eq 'fg') {
            [long]$hwnd = 0
            [uint32]$targetProcId = 0
            [string]$proc = ''
            $title = [KeyBoxWin32]::GetForegroundInfo([ref]$hwnd, [ref]$targetProcId, [ref]$proc)
            $resp = @{
                id = $id
                ok = $true
                hwnd = [string]$hwnd
                pid = [int]$targetProcId
                processName = $proc
                title = $title
            } | ConvertTo-Json -Compress
            [Console]::Out.WriteLine($resp)
            [Console]::Out.Flush()
        }
        elseif ($cmd -eq 'type') {
            [long]$hwnd = [long]$req.hwnd
            [long]$pickerHwnd = if ($req.pickerHwnd) { [long]$req.pickerHwnd } else { 0 }
            [KeyBoxWin32]::WaitTriggerKeysReleased(1500)
            [long]$fgBefore = 0
            [long]$fgAfter = 0
            [uint32]$targetPid = 0
            if (-not [KeyBoxWin32]::FocusWindow($hwnd, $pickerHwnd, 800, [ref]$fgBefore, [ref]$fgAfter, [ref]$targetPid)) {
                $resp = @{
                    id = $id
                    ok = $false
                    reason = 'window-lost'
                    message = "fgBefore=$fgBefore fgAfter=$fgAfter target=$hwnd"
                } | ConvertTo-Json -Compress
                [Console]::Out.WriteLine($resp)
                [Console]::Out.Flush()
                continue
            }
            [System.Threading.Thread]::Sleep(60)
            $failedReason = $null
            $failedMsg = $null
            foreach ($step in $req.steps) {
                if (-not [KeyBoxWin32]::IsTargetFocused($hwnd, $targetPid)) {
                    $failedReason = 'window-lost'
                    $failedMsg = 'Target lost focus mid-sequence'
                    break
                }
                [int]$win32Err = 0
                if ($step.kind -eq 'text') {
                    if (-not [KeyBoxWin32]::SendUnicodeText([string]$step.value, [ref]$win32Err)) {
                        $failedReason = 'uipi-elevated'
                        $failedMsg = "SendInput(text) win32Err=$win32Err"
                        break
                    }
                }
                elseif ($step.kind -eq 'key') {
                    if (-not [KeyBoxWin32]::SendVirtualKey([string]$step.key, [ref]$win32Err)) {
                        $failedReason = 'uipi-elevated'
                        $failedMsg = "SendInput(key) win32Err=$win32Err"
                        break
                    }
                    [System.Threading.Thread]::Sleep(35)
                }
                elseif ($step.kind -eq 'delay') {
                    [System.Threading.Thread]::Sleep([int]$step.ms)
                }
            }
            if ($failedReason) {
                $resp = @{ id = $id; ok = $false; reason = $failedReason; message = $failedMsg } | ConvertTo-Json -Compress
            } else {
                $resp = @{ id = $id; ok = $true; message = "fgBefore=$fgBefore fgAfter=$fgAfter" } | ConvertTo-Json -Compress
            }
            [Console]::Out.WriteLine($resp)
            [Console]::Out.Flush()
        }
        elseif ($cmd -eq 'quit') {
            break
        }
    } catch {
        $errResp = @{
            id = if ($req -and $req.id) { [string]$req.id } else { '' }
            ok = $false
            reason = 'bridge-error'
            message = $_.Exception.Message
        } | ConvertTo-Json -Compress
        [Console]::Out.WriteLine($errResp)
        [Console]::Out.Flush()
    }
}
`;

interface PendingCall {
  resolve: (value: Record<string, unknown>) => void;
  reject: (err: Error) => void;
  timer: NodeJS.Timeout;
}

export class Win32AutoTypeBridge {
  private proc: ChildProcessWithoutNullStreams | null = null;
  private readyPromise: Promise<void> | null = null;
  private pending = new Map<string, PendingCall>();
  private reqCounter = 0;

  private ensureStarted(): Promise<void> {
    if (process.platform !== "win32") {
      return Promise.reject(
        new Error("Windows Auto-Type is only supported on win32."),
      );
    }
    if (this.readyPromise && this.proc && !this.proc.killed) {
      return this.readyPromise;
    }

    this.readyPromise = new Promise<void>((resolve, reject) => {
      const bootstrap = [
        "[Console]::InputEncoding = [System.Text.Encoding]::UTF8",
        "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8",
        "$b64 = [Console]::In.ReadLine()",
        "$script = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String($b64))",
        "Invoke-Expression $script",
      ].join("; ");
      const encodedBootstrap = Buffer.from(bootstrap, "utf16le").toString(
        "base64",
      );
      const child = spawn(
        "powershell.exe",
        [
          "-NoProfile",
          "-NoLogo",
          "-NonInteractive",
          "-ExecutionPolicy",
          "Bypass",
          "-EncodedCommand",
          encodedBootstrap,
        ],
        {
          windowsHide: true,
          stdio: ["pipe", "pipe", "pipe"],
        },
      );

      this.proc = child;
      let resolvedReady = false;
      const scriptB64 = Buffer.from(PS_WORKER_SCRIPT, "utf8").toString("base64");
      child.stdin.write(`${scriptB64}\n`);

      const bootTimer = setTimeout(() => {
        if (!resolvedReady) {
          reject(new Error("Win32 Auto-Type helper timed out during startup."));
          this.dispose();
        }
      }, 15000);

      const rl = readline.createInterface({ input: child.stdout });
      rl.on("line", (line) => {
        const trimmed = line.trim();
        if (!trimmed) return;
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(trimmed) as Record<string, unknown>;
        } catch {
          return;
        }

        if (!resolvedReady && msg.ready === true) {
          resolvedReady = true;
          clearTimeout(bootTimer);
          resolve();
          return;
        }

        const id = typeof msg.id === "string" ? msg.id : "";
        const entry = this.pending.get(id);
        if (entry) {
          this.pending.delete(id);
          clearTimeout(entry.timer);
          entry.resolve(msg);
        }
      });

      let stderrBuf = "";
      child.stderr.on("data", (chunk: Buffer) => {
        stderrBuf += chunk.toString("utf8");
      });

      child.on("exit", (code) => {
        clearTimeout(bootTimer);
        if (!resolvedReady) {
          reject(
            new Error(
              `Win32 helper exited early (${code}): ${stderrBuf.trim()}`,
            ),
          );
        }
        for (const [id, item] of this.pending.entries()) {
          clearTimeout(item.timer);
          item.reject(new Error("Win32 Auto-Type helper terminated."));
          this.pending.delete(id);
        }
        this.proc = null;
        this.readyPromise = null;
      });
    });

    return this.readyPromise;
  }

  private async sendRequest(
    payload: Record<string, unknown>,
    timeoutMs: number,
  ): Promise<Record<string, unknown>> {
    await this.ensureStarted();
    if (!this.proc || !this.proc.stdin.writable) {
      throw new Error("Win32 helper stdin is not writable.");
    }

    const id = String(++this.reqCounter);
    const full = JSON.stringify({ ...payload, id });

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error("Win32 Auto-Type request timed out."));
      }, timeoutMs);

      this.pending.set(id, { resolve, reject, timer });
      this.proc!.stdin.write(`${full}\n`);
    });
  }

  async warmup(): Promise<void> {
    if (process.platform === "win32") {
      await this.ensureStarted();
    }
  }

  async getForegroundWindow(): Promise<ForegroundWindowInfo> {
    const res = await this.sendRequest({ cmd: "fg" }, 4000);
    if (res.ok === false) {
      throw new Error(
        String(res.message || res.reason || "Failed to read foreground window."),
      );
    }
    return {
      hwnd: String(res.hwnd ?? "0"),
      title: String(res.title ?? ""),
      processName: String(res.processName ?? ""),
      processId: Number(res.pid ?? 0),
    };
  }

  async typeSteps(
    hwnd: string,
    steps: AutoTypeStep[],
    pickerHwnd?: string,
  ): Promise<{ ok: boolean; reason?: string; message?: string }> {
    const res = await this.sendRequest(
      { cmd: "type", hwnd, pickerHwnd: pickerHwnd || "0", steps },
      15000,
    );
    return {
      ok: Boolean(res.ok),
      reason: typeof res.reason === "string" ? res.reason : undefined,
      message: typeof res.message === "string" ? res.message : undefined,
    };
  }

  dispose(): void {
    if (this.proc && !this.proc.killed) {
      try {
        this.proc.stdin.write('{"cmd":"quit"}\n');
      } catch {
        // Ignore
      }
      try {
        this.proc.kill();
      } catch {
        // Ignore
      }
    }
    this.proc = null;
    this.readyPromise = null;
  }
}
