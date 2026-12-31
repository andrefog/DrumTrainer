import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { getActiveLocale, setActiveLocale, subscribeLocale, translate } from "./runtime";
import type { AppLocale } from "./locales";

type I18nContextValue = {
  locale: AppLocale;
  translate: typeof translate;
  setLocale: (locale: AppLocale) => void;
};

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const locale = useSyncExternalStore(subscribeLocale, getActiveLocale, getActiveLocale);
  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      translate,
      setLocale: setActiveLocale,
    }),
    [locale],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  const locale = useSyncExternalStore(subscribeLocale, getActiveLocale, getActiveLocale);
  if (ctx) return ctx;
  return { locale, translate, setLocale: setActiveLocale };
}
