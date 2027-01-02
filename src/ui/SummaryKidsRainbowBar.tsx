import { translate } from "../i18n/runtime";
import type { CSSProperties } from "react";
import { starsFor } from "../learn/stars";

/**
 * Clamp a 0..100 accuracy percentage onto `[4, 96]`% so the animated pointer and
 * previous-best flag never clip outside the rounded ends at 0% or 100%.
 */
export function clampRainbowPosition(accuracy: number): number {
  const safe = Number.isFinite(accuracy) ? Math.max(0, Math.min(100, accuracy)) : 0;
  return Math.round((4 + (safe / 100) * 92) * 10) / 10;
}

export function kidsBandFeedback(accuracy: number): { band: 1 | 2 | 3 | 4 | 5; message: string } {
  const safe = Number.isFinite(accuracy) ? Math.max(0, Math.min(100, accuracy)) : 0;
  if (safe >= 85) return { band: 5, message: translate("arrasou_no_ritmo") };
  if (safe >= 68) return { band: 4, message: translate("mandou_super_bem") };
  if (safe >= 50) return { band: 3, message: translate("boa_ja_esta_pegando_o_jeito") };
  if (safe >= 30) return { band: 2, message: translate("bom_comeco_vamos_tentar_de_novo") };
  return { band: 1, message: translate("treinar_devagarinho_deixa_craque") };
}

export function SummaryKidsRainbowBar({
  accuracy,
  totalNotes,
  previousBestAccuracy,
}: {
  accuracy: number;
  totalNotes: number;
  previousBestAccuracy: number | null;
}) {
  const currentPos = clampRainbowPosition(accuracy);
  const bestPos = previousBestAccuracy != null ? clampRainbowPosition(previousBestAccuracy) : null;
  const flagNearPointer = bestPos != null && Math.abs(currentPos - bestPos) < 9;
  const stars = starsFor(accuracy, Math.max(1, totalNotes));
  const feedback = kidsBandFeedback(accuracy);

  const pointerStyle = {
    "--rainbow-pos": `${currentPos}%`,
  } as CSSProperties;

  return (
    <div className="summary-kids-hero" data-kids-rainbow="1">
      <div
        className="summary-kids-stars"
        aria-label={translate("de_3_estrelas", { stars })}
        data-kids-stars={stars}
      >
        {[1, 2, 3].map((idx) => (
          <svg
            key={idx}
            viewBox="0 0 28 28"
            className={`summary-kids-star${idx <= stars ? " is-earned" : ""}`}
            aria-hidden="true"
          >
            <path d="M14 2.6l3.4 6.9 7.6 1.1-5.5 5.4 1.3 7.6L14 20l-6.8 3.6 1.3-7.6L3 10.6l7.6-1.1L14 2.6z" />
          </svg>
        ))}
      </div>

      <p className="summary-kids-msg">{feedback.message}</p>

      <div
        className="summary-rainbow-wrap"
        role="img"
        aria-label={
          previousBestAccuracy != null
            ? translate("medidor_visual_do_seu_ritmo_comparado_com_sua_melhor_mar")
            : translate("medidor_visual_do_seu_ritmo")
        }
      >
        {bestPos != null ? (
          <div
            className={`summary-rainbow-flag${flagNearPointer ? " is-lifted" : ""}`}
            style={{ left: `${bestPos}%` }}
            data-rainbow-flag="1"
            title={translate("sua_melhor_marca_anterior")}
          >
            <svg viewBox="0 0 22 24" className="summary-rainbow-flag-icon" aria-hidden="true">
              <line x1="4" y1="2" x2="4" y2="23" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              <path
                d="M5 3.5h13.5l-2.6 4.2 2.6 4.3H5z"
                fill="#f59e0b"
                stroke="#ffffff"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        ) : null}

        <div className="summary-rainbow-track" aria-hidden="true">
          <span className="summary-rainbow-tick" style={{ left: "20%" }} />
          <span className="summary-rainbow-tick" style={{ left: "40%" }} />
          <span className="summary-rainbow-tick" style={{ left: "60%" }} />
          <span className="summary-rainbow-tick" style={{ left: "80%" }} />
        </div>

        <div
          className="summary-rainbow-pointer"
          style={pointerStyle}
          data-rainbow-pointer="1"
          aria-hidden="true"
        >
          <span className="summary-rainbow-pointer-head" />
          <span className="summary-rainbow-pointer-stem" />
        </div>
      </div>
    </div>
  );
}
