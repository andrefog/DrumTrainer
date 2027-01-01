import { useCallback, useEffect, useState } from "react";
import {
  detectMidiSupport,
  type MidiSupportState,
} from "../input/midiSupport";
import { translate } from "../i18n/runtime";
import { midiUnsupportedCopy } from "./midiUnsupportedCopy";
import "./midiUnsupportedNotice.css";

export const MIDI_UNSUPPORTED_BANNER_SESSION_KEY = "drumtrainer.midiUnsupportedBannerDismissed";

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fallback below */
  }
  try {
    if (typeof document === "undefined") return false;
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    area.style.pointerEvents = "none";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

function readBannerDismissed(): boolean {
  try {
    return typeof sessionStorage !== "undefined" && sessionStorage.getItem(MIDI_UNSUPPORTED_BANNER_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

function writeBannerDismissed(): void {
  try {
    sessionStorage.setItem(MIDI_UNSUPPORTED_BANNER_SESSION_KEY, "1");
  } catch {
    /* private mode */
  }
}

function currentAppUrl(): string {
  if (typeof window === "undefined") return "";
  return window.location.href;
}

function UsbMidiIcon() {
  return (
    <svg className="midi-unsup-icon" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path
        fill="currentColor"
        d="M9 2h2v5h2V2h2v5h1.5A1.5 1.5 0 0 1 18 8.5V12a6 6 0 0 1-5 5.91V22h-2v-4.09A6 6 0 0 1 6 12V8.5A1.5 1.5 0 0 1 7.5 7H9V2z"
      />
    </svg>
  );
}

function useCopyAppLink() {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2200);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copy = useCallback(async () => {
    const ok = await copyTextToClipboard(currentAppUrl());
    if (ok) setCopied(true);
  }, []);

  return { copied, copy };
}

export function MidiUnsupportedNotice({
  variant = "card",
  support,
}: {
  variant?: "card" | "banner";
  support?: MidiSupportState;
}) {
  const state = support ?? detectMidiSupport();
  const copy = midiUnsupportedCopy(state.status);
  const { copied, copy: copyLink } = useCopyAppLink();
  const [bannerDismissed, setBannerDismissed] = useState(readBannerDismissed);

  if (!copy) return null;

  if (variant === "banner") {
    if (bannerDismissed) return null;
    return (
      <div
        className="midi-unsup-banner"
        role="status"
        aria-live="polite"
        data-midi-support={state.status}
        data-variant="banner"
      >
        <UsbMidiIcon />
        <p className="midi-unsup-banner-text">{copy.banner}</p>
        <div className="midi-unsup-banner-actions">
          <button
            type="button"
            className="midi-unsup-btn"
            onClick={() => void copyLink()}
            aria-label={copied ? copy.copiedLabel : translate("copiar_link")}
            title={copied ? copy.copiedLabel : translate("copiar_link")}
          >
            {copied ? copy.copiedLabel : translate("copiar_link")}
          </button>
          <button
            type="button"
            className="midi-unsup-btn is-quiet"
            onClick={() => {
              writeBannerDismissed();
              setBannerDismissed(true);
            }}
            aria-label={translate("entendi")}
            title={translate("entendi")}
          >
            {translate("entendi")}
          </button>
          <button
            type="button"
            className="midi-unsup-close"
            onClick={() => {
              writeBannerDismissed();
              setBannerDismissed(true);
            }}
            aria-label={translate("dispensar_aviso_de_midi")}
            title={translate("dispensar_aviso_de_midi")}
          >
            ×
          </button>
        </div>
      </div>
    );
  }

  return (
    <section
      className="midi-unsup-card"
      role="status"
      data-midi-support={state.status}
      data-variant="card"
    >
      <div className="midi-unsup-card-head">
        <UsbMidiIcon />
        <h3 className="midi-unsup-title">{copy.title}</h3>
      </div>
      <p className="midi-unsup-body">{copy.body}</p>
      <div className="midi-unsup-card-actions">
        <button
          type="button"
          className="midi-unsup-btn is-accent"
          onClick={() => void copyLink()}
          aria-label={copied ? copy.copiedLabel : copy.copyLabel}
          title={copied ? copy.copiedLabel : copy.copyLabel}
        >
          {copied ? copy.copiedLabel : copy.copyLabel}
        </button>
      </div>
      <p className="midi-unsup-note">{copy.note}</p>
    </section>
  );
}

export function MidiUnsupportedBanner({ support }: { support?: MidiSupportState }) {
  return <MidiUnsupportedNotice variant="banner" support={support} />;
}
