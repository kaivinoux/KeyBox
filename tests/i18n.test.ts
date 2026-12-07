import { describe, expect, it } from "vitest";
import {
  getMessages,
  normalizeLanguage,
  SUPPORTED_LANGUAGES,
} from "../src/shared/i18n.js";

describe("i18n", () => {
  it("normalizes language codes and provides complete bundles for all 6 languages", () => {
    expect(normalizeLanguage("en-US")).toBe("en");
    expect(normalizeLanguage("fr-FR")).toBe("fr");
    expect(normalizeLanguage("es-ES")).toBe("es");
    expect(normalizeLanguage("pt-BR")).toBe("pt");
    expect(normalizeLanguage("it-IT")).toBe("it");
    expect(normalizeLanguage("de-DE")).toBe("de");
    expect(normalizeLanguage(undefined)).toBe("fr");

    expect(SUPPORTED_LANGUAGES).toHaveLength(6);

    for (const { code } of SUPPORTED_LANGUAGES) {
      const bundle = getMessages(code);
      expect(bundle.tabs.vault).toBeTruthy();
      expect(bundle.syncInfo.title).toBeTruthy();
      expect(bundle.syncInfo.pointNoPushBody).toBeTruthy();
      expect(bundle.syncInfo.pointProvidersBody).toBeTruthy();
      expect(bundle.transfer.infoSectionTitle).toBeTruthy();
      expect(bundle.transfer.launchAtStartupLabel).toBeTruthy();
      expect(bundle.transfer.launchAtStartupBlockedHint).toBeTruthy();
      expect(bundle.autoType.trayLaunchAtStartup).toBeTruthy();
      expect(bundle.privacy.points.length).toBe(4);
    }
  });
});
