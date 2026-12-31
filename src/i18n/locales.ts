/** Supported UI languages. Endonyms are shown in the picker, never translated labels. */
export const APP_LOCALES = ["pt-BR", "pt-PT", "en", "es", "fr", "de", "ja", "zh-Hans"] as const;

export type AppLocale = (typeof APP_LOCALES)[number];

export const FALLBACK_LOCALE: AppLocale = "en";
export const SOURCE_LOCALE: AppLocale = "pt-BR";

export type LocaleOption = {
  id: AppLocale;
  /** Language name written in that language. */
  endonym: string;
  flag: "br" | "pt" | "en" | "es" | "fr" | "de" | "ja" | "cn";
};

export const LOCALE_OPTIONS: readonly LocaleOption[] = [
  { id: "pt-BR", endonym: "Português (Brasil)", flag: "br" },
  { id: "pt-PT", endonym: "Português (Portugal)", flag: "pt" },
  { id: "en", endonym: "English", flag: "en" },
  { id: "es", endonym: "Español", flag: "es" },
  { id: "fr", endonym: "Français", flag: "fr" },
  { id: "de", endonym: "Deutsch", flag: "de" },
  { id: "ja", endonym: "日本語", flag: "ja" },
  { id: "zh-Hans", endonym: "简体中文", flag: "cn" },
];

export function isAppLocale(value: unknown): value is AppLocale {
  return typeof value === "string" && (APP_LOCALES as readonly string[]).includes(value);
}

export function isPortugueseLocale(locale: AppLocale): boolean {
  return locale === "pt-BR" || locale === "pt-PT";
}

/** BCP-47 tag used on <html lang> and Intl formatters. */
export function htmlLangFor(locale: AppLocale): string {
  if (locale === "zh-Hans") return "zh-Hans";
  if (locale === "en") return "en";
  if (locale === "es") return "es";
  return locale;
}

/** Locale passed to sticking / number formatters. */
export function intlLocaleFor(locale: AppLocale): string {
  if (locale === "en") return "en-US";
  if (locale === "es") return "es-419";
  if (locale === "zh-Hans") return "zh-CN";
  if (locale === "ja") return "ja-JP";
  if (locale === "fr") return "fr-FR";
  if (locale === "de") return "de-DE";
  return locale;
}
