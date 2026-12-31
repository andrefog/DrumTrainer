import type { ReactNode } from "react";
import type { LocaleOption } from "./locales";

type FlagId = LocaleOption["flag"];

function FlagSvg({ children, title }: { children: ReactNode; title: string }) {
  return (
    <svg className="locale-flag-svg" viewBox="0 0 60 40" width="28" height="19" aria-hidden="true" focusable="false">
      <title>{title}</title>
      {children}
    </svg>
  );
}

function BrazilFlag() {
  return (
    <FlagSvg title="Brasil">
      <rect width="60" height="40" fill="#009b3a" />
      <polygon points="30,4 56,20 30,36 4,20" fill="#fedf00" />
      <circle cx="30" cy="20" r="8" fill="#002776" />
    </FlagSvg>
  );
}

function PortugalFlag() {
  return (
    <FlagSvg title="Portugal">
      <rect width="24" height="40" fill="#006600" />
      <rect x="24" width="36" height="40" fill="#ff0000" />
      <circle cx="24" cy="20" r="6.5" fill="#ffcc00" stroke="#ffffff" strokeWidth="1.2" />
    </FlagSvg>
  );
}

function UnitedKingdomMark() {
  return (
    <g>
      <rect width="60" height="40" fill="#012169" />
      <path d="M0,0 L60,40 M60,0 L0,40" stroke="#fff" strokeWidth="8" />
      <path d="M0,0 L60,40 M60,0 L0,40" stroke="#c8102e" strokeWidth="3" />
      <path d="M30,0 V40 M0,20 H60" stroke="#fff" strokeWidth="12" />
      <path d="M30,0 V40 M0,20 H60" stroke="#c8102e" strokeWidth="6" />
    </g>
  );
}

function UnitedStatesMark() {
  return (
    <g>
      <rect width="60" height="40" fill="#fff" />
      {Array.from({ length: 7 }, (_, i) => (
        <rect key={i} y={i * 6} width="60" height="3" fill="#b22234" />
      ))}
      <rect width="26" height="21" fill="#3c3b6e" />
    </g>
  );
}

function EnglishFlag() {
  return (
    <FlagSvg title="English">
      <defs>
        <clipPath id="flag-en-us">
          <polygon points="0,0 60,0 0,40" />
        </clipPath>
        <clipPath id="flag-en-uk">
          <polygon points="60,0 60,40 0,40" />
        </clipPath>
      </defs>
      <g clipPath="url(#flag-en-us)">
        <UnitedStatesMark />
      </g>
      <g clipPath="url(#flag-en-uk)">
        <UnitedKingdomMark />
      </g>
      <line x1="60" y1="0" x2="0" y2="40" stroke="#ffffff" strokeWidth="1.4" />
    </FlagSvg>
  );
}

function SpainMark() {
  return (
    <g>
      <rect width="60" height="40" fill="#c60b1e" />
      <rect y="10" width="60" height="20" fill="#ffc400" />
    </g>
  );
}

function MexicoMark() {
  return (
    <g>
      <rect width="20" height="40" fill="#006847" />
      <rect x="20" width="20" height="40" fill="#ffffff" />
      <rect x="40" width="20" height="40" fill="#ce1126" />
    </g>
  );
}

function SpanishFlag() {
  return (
    <FlagSvg title="Español">
      <defs>
        <clipPath id="flag-es-mx">
          <polygon points="0,0 60,0 0,40" />
        </clipPath>
        <clipPath id="flag-es-es">
          <polygon points="60,0 60,40 0,40" />
        </clipPath>
      </defs>
      <g clipPath="url(#flag-es-mx)">
        <MexicoMark />
      </g>
      <g clipPath="url(#flag-es-es)">
        <SpainMark />
      </g>
      <line x1="60" y1="0" x2="0" y2="40" stroke="#ffffff" strokeWidth="1.4" />
    </FlagSvg>
  );
}

function FranceFlag() {
  return (
    <FlagSvg title="France">
      <rect width="20" height="40" fill="#002395" />
      <rect x="20" width="20" height="40" fill="#ffffff" />
      <rect x="40" width="20" height="40" fill="#ed2939" />
    </FlagSvg>
  );
}

function GermanyFlag() {
  return (
    <FlagSvg title="Deutschland">
      <rect width="60" height="13.34" fill="#000000" />
      <rect y="13.33" width="60" height="13.34" fill="#dd0000" />
      <rect y="26.66" width="60" height="13.34" fill="#ffce00" />
    </FlagSvg>
  );
}

function JapanFlag() {
  return (
    <FlagSvg title="日本">
      <rect width="60" height="40" fill="#ffffff" />
      <circle cx="30" cy="20" r="9" fill="#bc002d" />
    </FlagSvg>
  );
}

function ChinaFlag() {
  return (
    <FlagSvg title="中国">
      <rect width="60" height="40" fill="#de2910" />
      <polygon points="12,8 13.8,13.2 19.2,13.2 14.8,16.4 16.6,21.6 12,18.4 7.4,21.6 9.2,16.4 4.8,13.2 10.2,13.2" fill="#ffde00" />
    </FlagSvg>
  );
}

const FLAG_VIEW: Record<FlagId, () => ReactNode> = {
  br: BrazilFlag,
  pt: PortugalFlag,
  en: EnglishFlag,
  es: SpanishFlag,
  fr: FranceFlag,
  de: GermanyFlag,
  ja: JapanFlag,
  cn: ChinaFlag,
};

export function LocaleFlag({ flag }: { flag: FlagId }) {
  const View = FLAG_VIEW[flag];
  return <>{View()}</>;
}
