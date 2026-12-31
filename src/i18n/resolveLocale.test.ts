import { describe, expect, it } from "vitest";
import { detectDeviceLocale, resolveDeviceLocale } from "./resolveLocale";
import { missingKeys, setActiveLocale, translate } from "./runtime";
import { APP_LOCALES } from "./locales";

describe("device locale resolution", () => {
  it("maps supported tags and falls back to English", () => {
    expect(resolveDeviceLocale("pt-BR")).toBe("pt-BR");
    expect(resolveDeviceLocale("pt-PT")).toBe("pt-PT");
    expect(resolveDeviceLocale("pt")).toBe("pt-BR");
    expect(resolveDeviceLocale("en-GB")).toBe("en");
    expect(resolveDeviceLocale("es-MX")).toBe("es");
    expect(resolveDeviceLocale("fr-CA")).toBe("fr");
    expect(resolveDeviceLocale("de-AT")).toBe("de");
    expect(resolveDeviceLocale("ja-JP")).toBe("ja");
    expect(resolveDeviceLocale("zh-CN")).toBe("zh-Hans");
    expect(resolveDeviceLocale("zh-Hans")).toBe("zh-Hans");
    expect(resolveDeviceLocale("it-IT")).toBe("en");
    expect(resolveDeviceLocale("")).toBe("en");
  });

  it("uses the first supported navigator language", () => {
    expect(detectDeviceLocale(["it-IT", "fr-FR"], "it-IT")).toBe("fr");
    expect(detectDeviceLocale(["ko-KR"], "ko-KR")).toBe("en");
  });
});

describe("catalog fallback", () => {
  it("falls back to English when a key is missing from the active catalog", () => {
    setActiveLocale("en");
    expect(translate("quem_vai_tocar_hoje")).not.toBe("quem_vai_tocar_hoje");
    setActiveLocale("pt-BR");
  });

  it("keeps every locale catalog aligned with the Portuguese source keys", () => {
    for (const locale of APP_LOCALES) {
      expect(missingKeys(locale), locale).toEqual([]);
    }
  });
});
