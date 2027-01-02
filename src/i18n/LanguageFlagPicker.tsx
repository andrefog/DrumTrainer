import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { LocaleFlag } from "./flags";
import { placeFlagMenu } from "./flagMenuPosition";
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
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({});
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  const listId = useId();
  const current = LOCALE_OPTIONS.find((option) => option.id === locale) ?? LOCALE_OPTIONS[0];
  const aria = isPortugueseLocale(uiLocale)
    ? (catalogFor("pt-BR").language_picker_aria ?? "Idioma da tela inicial")
    : translate("language_picker_aria");

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const button = rootRef.current?.querySelector("button")?.getBoundingClientRect();
      if (!button) return;
      const box = placeFlagMenu(button, { width: window.innerWidth, height: window.innerHeight }, align);
      setMenuStyle({
        position: "fixed",
        top: box.top,
        left: box.left,
        width: box.width,
        right: "auto",
        zIndex: 80,
      });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, align]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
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

  const menu = open ? (
    <ul
      ref={menuRef}
      className="locale-flag-menu is-ported"
      id={listId}
      role="listbox"
      aria-label={translate("language_picker_list")}
      data-testid="home-language-menu"
      style={menuStyle}
    >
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
  ) : null;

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
      {menu && typeof document !== "undefined" ? createPortal(menu, document.body) : menu}
    </div>
  );
}
