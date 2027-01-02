export { APP_LOCALES, FALLBACK_LOCALE, LOCALE_OPTIONS, SOURCE_LOCALE, htmlLangFor, intlLocaleFor, isAppLocale, isPortugueseLocale } from "./locales";
export type { AppLocale, LocaleOption } from "./locales";
export { detectDeviceLocale, parseStoredLocale, resolveDeviceLocale } from "./resolveLocale";
export {
  applyDocumentLang,
  catalogFor,
  getActiveLocale,
  missingKeys,
  resolveHomeLocale,
  setActiveLocale,
  subscribeLocale,
  translate,
} from "./runtime";
export { I18nProvider, useI18n } from "./I18nProvider";
export { LanguageFlagPicker } from "./LanguageFlagPicker";
export { LocaleFlag } from "./flags";
