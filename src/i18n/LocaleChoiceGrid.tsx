import { LocaleFlag } from "./flags";
import { LOCALE_OPTIONS, type AppLocale } from "./locales";
import "./languageFlagPicker.css";

/** Flag + endonym choices for profile create/edit and settings. */
export function LocaleChoiceGrid({
  value,
  onChange,
  labelledBy,
}: {
  value: AppLocale;
  onChange: (locale: AppLocale) => void;
  labelledBy?: string;
}) {
  return (
    <div className="locale-choice-row" role="group" aria-labelledby={labelledBy}>
      {LOCALE_OPTIONS.map((option) => (
        <button
          key={option.id}
          type="button"
          className={`choice locale-choice-btn${value === option.id ? " is-on" : ""}`}
          aria-pressed={value === option.id}
          onClick={() => onChange(option.id)}
        >
          <LocaleFlag flag={option.flag} />
          <span>{option.endonym}</span>
        </button>
      ))}
    </div>
  );
}
