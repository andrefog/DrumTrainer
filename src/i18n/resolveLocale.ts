import { FALLBACK_LOCALE, isAppLocale, type AppLocale } from "./locales";

/**
 * Maps a device / browser language tag onto a supported UI locale.
 * Unknown languages fall back to English.
 */
export function resolveDeviceLocale(tag: string | null | undefined): AppLocale {
  if (!tag) return FALLBACK_LOCALE;
  const normalized = tag.trim().replace(/_/g, "-");
  if (!normalized) return FALLBACK_LOCALE;
  if (isAppLocale(normalized)) return normalized;

  const lower = normalized.toLowerCase();
  if (lower === "pt-br" || lower.startsWith("pt-br-")) return "pt-BR";
  if (lower === "pt-pt" || lower.startsWith("pt-pt-")) return "pt-PT";
  if (lower === "pt" || lower.startsWith("pt-")) {
    // Bare Portuguese without a region defaults to Brazilian Portuguese.
    return "pt-BR";
  }
  if (lower === "en" || lower.startsWith("en-")) return "en";
  if (lower === "es" || lower.startsWith("es-")) return "es";
  if (lower === "fr" || lower.startsWith("fr-")) return "fr";
  if (lower === "de" || lower.startsWith("de-")) return "de";
  if (lower === "ja" || lower.startsWith("ja-")) return "ja";
  if (
    lower === "zh" ||
    lower === "zh-hans" ||
    lower.startsWith("zh-hans-") ||
    lower === "zh-cn" ||
    lower.startsWith("zh-cn-") ||
    lower === "zh-sg" ||
    lower.startsWith("zh-sg-")
  ) {
    return "zh-Hans";
  }
  return FALLBACK_LOCALE;
}

/** Picks the first supported language from navigator.languages, then navigator.language. */
export function detectDeviceLocale(
  languages: readonly string[] | undefined = typeof navigator === "undefined" ? undefined : navigator.languages,
  language: string | undefined = typeof navigator === "undefined" ? undefined : navigator.language,
): AppLocale {
  const tags = [...(languages ?? []), language ?? ""].filter(Boolean);
  for (const tag of tags) {
    const resolved = resolveDeviceLocale(tag);
    const lower = tag.trim().replace(/_/g, "-").toLowerCase();
    const matched =
      resolved !== FALLBACK_LOCALE ||
      lower === "en" ||
      lower.startsWith("en-");
    if (matched) return resolved;
  }
  return FALLBACK_LOCALE;
}

export function parseStoredLocale(value: unknown): AppLocale | null {
  return isAppLocale(value) ? value : null;
}
