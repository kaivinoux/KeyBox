import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export const STORE_STARTUP_TASK_ID = "KeyBoxStartupTask";

export interface WindowsStartupStatus {
  supported: boolean;
  enabled: boolean;
  blockedByUser: boolean;
  blockedByPolicy: boolean;
  isStorePackage: boolean;
}

export interface ElectronStartupAdapter {
  platform: NodeJS.Platform;
  isPackaged: boolean;
  isWindowsStore: boolean;
  appPath: string;
  execPath: string;
  getLoginItemSettings: (opts?: {
    path?: string;
    args?: string[];
  }) => { openAtLogin: boolean };
  setLoginItemSettings: (opts: {
    openAtLogin: boolean;
    path?: string;
    args?: string[];
  }) => void;
  runStoreStartupScript?: (mode: "get" | "enable" | "disable") => Promise<string>;
}

const STORE_STARTUP_STATES = {
  Disabled: 0,
  DisabledByUser: 1,
  Enabled: 2,
  DisabledByPolicy: 3,
  EnabledByPolicy: 4,
} as const;

function buildStoreStartupPsScript(
  mode: "get" | "enable" | "disable",
  taskId = STORE_STARTUP_TASK_ID,
): string {
  const safeId = taskId.replace(/[^a-zA-Z0-9_-]/g, "");
  return `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1'
})[0]
function Await-WinRt([object]$op, [Type]$resultType) {
  $task = $asTaskGeneric.MakeGenericMethod($resultType).Invoke($null, @($op))
  $task.Wait(-1) | Out-Null
  return $task.Result
}
[Windows.ApplicationModel.StartupTask, Windows.ApplicationModel, ContentType = WindowsRuntime] | Out-Null
[Windows.ApplicationModel.StartupTaskState, Windows.ApplicationModel, ContentType = WindowsRuntime] | Out-Null
$task = Await-WinRt ([Windows.ApplicationModel.StartupTask]::GetAsync('${safeId}')) ([Windows.ApplicationModel.StartupTask])
if ('${mode}' -eq 'enable') {
  $state = Await-WinRt ($task.RequestEnableAsync()) ([Windows.ApplicationModel.StartupTaskState])
} elseif ('${mode}' -eq 'disable') {
  $task.Disable()
  $state = $task.State
} else {
  $state = $task.State
}
[int]$stateNum = $state
Write-Output ("STATE:" + $stateNum)
`.trim();
}

async function defaultRunStoreScript(
  mode: "get" | "enable" | "disable",
): Promise<string> {
  const script = buildStoreStartupPsScript(mode);
  const encoded = Buffer.from(script, "utf16le").toString("base64");
  const { stdout } = await execFileAsync(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-EncodedCommand", encoded],
    { windowsHide: true, timeout: 12000 },
  );
  return stdout;
}

export function parseStoreStartupState(rawStdout: string): WindowsStartupStatus {
  const match = /STATE:(\d+)/.exec(rawStdout);
  const code = match ? Number(match[1]) : -1;
  return {
    supported: code >= 0,
    enabled:
      code === STORE_STARTUP_STATES.Enabled ||
      code === STORE_STARTUP_STATES.EnabledByPolicy,
    blockedByUser: code === STORE_STARTUP_STATES.DisabledByUser,
    blockedByPolicy: code === STORE_STARTUP_STATES.DisabledByPolicy,
    isStorePackage: true,
  };
}

function getLoginArgs(adapter: ElectronStartupAdapter): {
  path?: string;
  args?: string[];
} {
  if (adapter.isPackaged) {
    return {};
  }
  return {
    path: adapter.execPath,
    args: [adapter.appPath],
  };
}

export async function getWindowsStartupState(
  adapter: ElectronStartupAdapter,
): Promise<WindowsStartupStatus> {
  if (adapter.platform !== "win32") {
    return {
      supported: false,
      enabled: false,
      blockedByUser: false,
      blockedByPolicy: false,
      isStorePackage: false,
    };
  }

  if (adapter.isWindowsStore) {
    try {
      const runner = adapter.runStoreStartupScript ?? defaultRunStoreScript;
      const out = await runner("get");
      return parseStoreStartupState(out);
    } catch {
      return {
        supported: true,
        enabled: false,
        blockedByUser: false,
        blockedByPolicy: false,
        isStorePackage: true,
      };
    }
  }

  try {
    const login = adapter.getLoginItemSettings(getLoginArgs(adapter));
    return {
      supported: true,
      enabled: Boolean(login.openAtLogin),
      blockedByUser: false,
      blockedByPolicy: false,
      isStorePackage: false,
    };
  } catch {
    return {
      supported: false,
      enabled: false,
      blockedByUser: false,
      blockedByPolicy: false,
      isStorePackage: false,
    };
  }
}

export async function setWindowsStartupEnabled(
  adapter: ElectronStartupAdapter,
  enabled: boolean,
): Promise<WindowsStartupStatus> {
  if (adapter.platform !== "win32") {
    return {
      supported: false,
      enabled: false,
      blockedByUser: false,
      blockedByPolicy: false,
      isStorePackage: false,
    };
  }

  if (adapter.isWindowsStore) {
    try {
      const runner = adapter.runStoreStartupScript ?? defaultRunStoreScript;
      const out = await runner(enabled ? "enable" : "disable");
      return parseStoreStartupState(out);
    } catch {
      return {
        supported: true,
        enabled: false,
        blockedByUser: false,
        blockedByPolicy: false,
        isStorePackage: true,
      };
    }
  }

  try {
    adapter.setLoginItemSettings({
      openAtLogin: enabled,
      ...getLoginArgs(adapter),
    });
    const verify = adapter.getLoginItemSettings(getLoginArgs(adapter));
    return {
      supported: true,
      enabled: Boolean(verify.openAtLogin),
      blockedByUser: false,
      blockedByPolicy: false,
      isStorePackage: false,
    };
  } catch {
    return {
      supported: false,
      enabled: false,
      blockedByUser: false,
      blockedByPolicy: false,
      isStorePackage: false,
    };
  }
}
