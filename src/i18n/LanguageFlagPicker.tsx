import { useEffect, useId, useRef, useState } from "react";
import { LocaleFlag } from "./flags";
import { useI18n } from "./I18nProvider";
import { LOCALE_OPTIONS, isPortugueseLocale, type AppLocale } from "./locales";
import { catalogFor, translate } from "./runtime";
import "./languageFlagPicker.css";

export function LanguageFlagPicker({
  locale,
  onChange,
  align = "right",
}: {
  locale: AppLocale;
  onChange: (locale: AppLocale) => void;
  align?: "left" | "right";
}) {
  const { locale: uiLocale } = useI18n();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const current = LOCALE_OPTIONS.find((option) => option.id === locale) ?? LOCALE_OPTIONS[0];
  const aria = isPortugueseLocale(uiLocale)
    ? (catalogFor("pt-BR").language_picker_aria ?? "Idioma da tela inicial")
    : translate("language_picker_aria");

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className={`locale-flag-picker${align === "left" ? " is-left" : ""}`} ref={rootRef}>
      <button
        type="button"
        className="locale-flag-btn"
        aria-label={aria}
        title={aria}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        data-testid="home-language-flag"
        onClick={() => setOpen((value) => !value)}
      >
        <LocaleFlag flag={current.flag} />
      </button>
      {open ? (
        <ul className="locale-flag-menu" id={listId} role="listbox" aria-label={translate("language_picker_list")}>
          {LOCALE_OPTIONS.map((option) => (
            <li key={option.id} role="none">
              <button
                type="button"
                role="option"
                aria-selected={option.id === locale}
                className={`locale-flag-option${option.id === locale ? " is-active" : ""}`}
                onClick={() => {
                  onChange(option.id);
                  setOpen(false);
                }}
              >
                <LocaleFlag flag={option.flag} />
                <span className="locale-flag-endonym">{option.endonym}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
