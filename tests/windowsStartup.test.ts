import { describe, expect, it } from "vitest";
import {
  getWindowsStartupState,
  parseStoreStartupState,
  setWindowsStartupEnabled,
  type ElectronStartupAdapter,
} from "../src/main/system/windowsStartup.js";

function makeAdapter(
  overrides: Partial<ElectronStartupAdapter> = {},
): ElectronStartupAdapter {
  let openAtLogin = false;
  return {
    platform: "win32",
    isPackaged: true,
    isWindowsStore: false,
    appPath: "C:\\Program Files\\KeyBox",
    execPath: "C:\\Program Files\\KeyBox\\IA For EveryOne — KeyBox.exe",
    getLoginItemSettings: () => ({ openAtLogin }),
    setLoginItemSettings: (opts) => {
      openAtLogin = opts.openAtLogin;
    },
    ...overrides,
  };
}

describe("windowsStartup", () => {
  it("toggles Electron LoginItem on standard Windows builds", async () => {
    const adapter = makeAdapter();
    expect((await getWindowsStartupState(adapter)).enabled).toBe(false);

    const enabled = await setWindowsStartupEnabled(adapter, true);
    expect(enabled.supported).toBe(true);
    expect(enabled.enabled).toBe(true);
    expect(enabled.isStorePackage).toBe(false);

    const disabled = await setWindowsStartupEnabled(adapter, false);
    expect(disabled.enabled).toBe(false);
  });

  it("parses WinRT StartupTask states including DisabledByUser", async () => {
    expect(parseStoreStartupState("STATE:2").enabled).toBe(true);
    expect(parseStoreStartupState("STATE:4").enabled).toBe(true);
    const blocked = parseStoreStartupState("STATE:1");
    expect(blocked.enabled).toBe(false);
    expect(blocked.blockedByUser).toBe(true);

    const adapter = makeAdapter({
      isWindowsStore: true,
      runStoreStartupScript: async (mode) =>
        mode === "enable" ? "STATE:1" : "STATE:0",
    });
    const res = await setWindowsStartupEnabled(adapter, true);
    expect(res.isStorePackage).toBe(true);
    expect(res.enabled).toBe(false);
    expect(res.blockedByUser).toBe(true);
  });
});
