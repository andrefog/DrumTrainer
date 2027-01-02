import { en } from "./catalogs/en";
import { de } from "./catalogs/de";
import { es } from "./catalogs/es";
import { fr } from "./catalogs/fr";
import { ja } from "./catalogs/ja";
import { ptBR } from "./catalogs/pt-BR";
import { ptPT } from "./catalogs/pt-PT";
import { zhHans } from "./catalogs/zh-Hans";
import { FALLBACK_LOCALE, SOURCE_LOCALE, htmlLangFor, type AppLocale } from "./locales";
import { detectDeviceLocale, parseStoredLocale } from "./resolveLocale";

export type MessageCatalog = Record<string, string>;

const CATALOGS: Record<AppLocale, MessageCatalog> = {
  "pt-BR": ptBR,
  "pt-PT": ptPT,
  en,
  es,
  fr,
  de,
  ja,
  "zh-Hans": zhHans,
};

type Listener = () => void;

let activeLocale: AppLocale = SOURCE_LOCALE;
const listeners = new Set<Listener>();

export function getActiveLocale(): AppLocale {
  return activeLocale;
}

export function subscribeLocale(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setActiveLocale(locale: AppLocale): void {
  if (activeLocale === locale) {
    applyDocumentLang(locale);
    return;
  }
  activeLocale = locale;
  applyDocumentLang(locale);
  for (const listener of listeners) listener();
}

export function applyDocumentLang(locale: AppLocale = activeLocale): void {
  if (typeof document === "undefined") return;
  document.documentElement.lang = htmlLangFor(locale);
}

function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (match, name: string) => {
    const value = vars[name];
    return value === undefined ? match : String(value);
  });
}

/**
 * Looks up a catalog string for the active locale.
 * Missing keys fall back to English, then to the source Portuguese catalog.
 */
/** Catalog string resolved at call time so module-level readers can follow locale changes. */
export function live(key: string): string {
  return translate(key);
}

export function translate(key: string, vars?: Record<string, string | number>): string {
  const catalog = CATALOGS[activeLocale] ?? CATALOGS[FALLBACK_LOCALE];
  const raw =
    catalog[key] ??
    CATALOGS[FALLBACK_LOCALE][key] ??
    CATALOGS[SOURCE_LOCALE][key] ??
    key;
  return interpolate(raw, vars);
}

export function catalogFor(locale: AppLocale): MessageCatalog {
  return CATALOGS[locale];
}

export function missingKeys(locale: AppLocale): string[] {
  const source = CATALOGS[SOURCE_LOCALE];
  const catalog = CATALOGS[locale];
  return Object.keys(source).filter((key) => !catalog[key]);
}

/** Home language: stored override, otherwise the device locale (English if unsupported). */
export function resolveHomeLocale(stored: unknown): AppLocale {
  return parseStoredLocale(stored) ?? detectDeviceLocale();
}
