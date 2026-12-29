import type { CSSProperties } from "react";
import {
  bestRunStatusCopy,
  formatSignedDelta,
  type BestRunComparison,
  type BestRunCounts,
} from "../judge/bestRun";
import type { SessionSummary } from "../judge/scoring";
import { evaluateSessionValidity } from "../judge/sessionValidity";
import {
  ACHIEVEMENT_TIER_META,
  type NewlyUnlockedAchievement,
} from "../score/achievements";
import type { ExperienceMode } from "../theme/themes";
import { playMascotArt, playMascotLabel } from "./mascot/art";
import { summaryMascotExpression, type PlayMascotId } from "./mascot/mood";
import { SummaryBarChart } from "./SummaryBarChart";
import { SummaryKidsRainbowBar } from "./SummaryKidsRainbowBar";
import { PlayIcon } from "./toolIcons";
import { LoopIcon } from "./transportIcons";

export type SummaryAutoRestartProps = {
  active: boolean;
  cancelled: boolean;
  secondsLeft: number;
  totalSeconds: number;
  durationMs: number;
  progress: number;
  label: string;
  sessionKey: number;
  onCancel: () => void;
};

type Props = {
  summary: SessionSummary;
  experienceMode?: ExperienceMode;
  comparison?: BestRunComparison | null;
  mascotId?: PlayMascotId | null;
  showMascot?: boolean;
  autoRestart?: SummaryAutoRestartProps | null;
  unlockedAchievements?: readonly NewlyUnlockedAchievement[];
  onClose: () => void;
  onReplay: () => void;
};

export function SummaryModal({
  summary,
  experienceMode = "adult",
  comparison = null,
  mascotId = null,
  showMascot = false,
  autoRestart = null,
  unlockedAchievements = [],
  onClose,
  onReplay,
}: Props) {
  const isKids = experienceMode === "kids";
  const validity = evaluateSessionValidity(summary);
  const hasRealTiming =
    validity.isValidPlay && summary.averageMs !== null && summary.tendency !== "sem batidas";
  const tendency = !hasRealTiming
    ? "sem batidas"
    : summary.tendency === "no tempo"
      ? "no tempo"
      : `${summary.tendency} ${Math.abs(summary.averageMs!)} ms`;
  const expression = summaryMascotExpression(summary.accuracy);
  const hasMascot = Boolean(showMascot && mascotId);

  const currentCounts: BestRunCounts = comparison?.current.counts ?? {
    perfect: summary.perfect,
    good: summary.good,
    bad: summary.poor ?? 0,
    miss: summary.miss,
  };
  const previousBest = comparison?.previousBest ?? null;
  const previousBestCounts = previousBest ? previousBest.counts : null;
  const deltas = validity.isValidPlay ? (comparison?.deltas ?? null) : null;
  const statusInfo = !validity.isValidPlay
    ? bestRunStatusCopy("no-hits", experienceMode)
    : comparison
      ? bestRunStatusCopy(comparison.status, experienceMode)
      : null;
  const visibleAchievements = validity.isValidPlay ? unlockedAchievements : [];
  const extraHits = Math.max(0, Math.round(summary.extraHits ?? 0));
  const penalizedExtraHits = Math.max(0, Math.round(summary.penalizedExtraHits ?? 0));
  const totalNotes =
    currentCounts.perfect + currentCounts.good + currentCounts.bad + currentCounts.miss;

  return (
    <div
      className={`summary${hasMascot ? " has-mascot" : ""}${isKids ? " is-kids" : ""}`}
      data-screen="summary"
      data-experience-mode={experienceMode}
      data-record-status={comparison?.status ?? ""}
    >
      {hasMascot && mascotId ? (
        <div
          className="summary-mascot"
          data-mascot={mascotId}
          data-mascot-side="left"
          data-expression={expression}
          role="img"
          aria-label={playMascotLabel(mascotId, expression)}
        >
          <img src={playMascotArt(mascotId, expression)} alt="" draggable={false} />
        </div>
      ) : null}

      <div className="summary-content">
        {statusInfo ? (
          <div
            className={`summary-record-badge is-${statusInfo.tone}`}
            data-record-badge="1"
            data-no-hits-notice={validity.isValidPlay ? undefined : "1"}
          >
            <span>{statusInfo.label}</span>
          </div>
        ) : null}

        {isKids ? (
          <>
            <SummaryKidsRainbowBar
              accuracy={summary.accuracy}
              totalNotes={totalNotes}
              previousBestAccuracy={previousBest?.accuracy ?? null}
            />
            <SummaryBarChart
              current={currentCounts}
              previousBest={previousBestCounts}
              experienceMode="kids"
            />
            <details className="summary-kids-details" data-kids-details="1">
              <summary>Ver detalhes</summary>
              <div className="summary-kids-details-body">
                <div className="summary-kids-details-grid">
                  <span>
                    Pontuação: <strong>{summary.score}</strong>
                    {deltas ? <DeltaChip value={deltas.score} suffix=" pts" /> : null}
                  </span>
                  <span>
                    Precisão: <strong>{summary.accuracy}%</strong>
                    {deltas ? <DeltaChip value={deltas.accuracy} suffix="%" /> : null}
                  </span>
                  <span>
                    Combo máximo: <strong>{summary.maxCombo}</strong>
                  </span>
                  <span>
                    Tendência: <strong>{tendency}</strong>
                  </span>
                </div>
                <div className="summary-kids-counts-row">
                  <span>Incrível: <strong>{currentCounts.perfect}</strong></span>
                  <span>Bom: <strong>{currentCounts.good}</strong></span>
                  <span>Quase: <strong>{currentCounts.bad}</strong></span>
                  <span>Escapou: <strong>{currentCounts.miss}</strong></span>
                  {extraHits > 0 ? (
                    <span data-extra-hits={extraHits}>
                      Batidas extras: <strong>{extraHits}</strong>
                    </span>
                  ) : null}
                </div>
              </div>
            </details>
          </>
        ) : (
          <>
            <div className="summary-metrics">
              <div className="summary-score">
                <span>Pontuação</span>
                <div className="summary-score-val">
                  <strong>{summary.score}</strong>
                  {deltas ? <DeltaChip value={deltas.score} suffix=" pts" /> : null}
                </div>
              </div>
              <div className="summary-score">
                <span>Precisão</span>
                <div className="summary-score-val">
                  <strong>{summary.accuracy}%</strong>
                  {deltas ? <DeltaChip value={deltas.accuracy} suffix="%" /> : null}
                </div>
              </div>
            </div>

            <SummaryBarChart
              current={currentCounts}
              previousBest={previousBestCounts}
              experienceMode="adult"
            />

            <div className="summary-details-list">
              <p className="summary-detail">
                Combo máximo: <strong>{summary.maxCombo}</strong>
                {deltas && deltas.maxCombo !== 0 ? (
                  <DeltaChip value={deltas.maxCombo} />
                ) : null}
              </p>
              <p className="summary-detail">
                Tendência: <strong>{tendency}</strong>
              </p>
              {extraHits > 0 ? (
                <p className="summary-detail is-extra-hits" data-extra-hits={extraHits}>
                  Batidas extras: <strong>{extraHits}</strong>
                  {penalizedExtraHits > 0 ? (
                    <small className="summary-extra-note"> (descontou combo/precisão)</small>
                  ) : null}
                </p>
              ) : null}
            </div>
          </>
        )}

        {visibleAchievements.length > 0 ? (
          <div
            className="summary-achievements-banner"
            data-unlocked-achievements={visibleAchievements.length}
            role="status"
            aria-live="polite"
          >
            <div className="summary-achievements-head">
              <span className="summary-achievements-kicker">
                {visibleAchievements.length === 1
                  ? "Nova conquista desbloqueada!"
                  : `${visibleAchievements.length} novas conquistas desbloqueadas!`}
              </span>
            </div>
            <ul className="summary-achievements-list">
              {visibleAchievements.map((item) => {
                const tier = ACHIEVEMENT_TIER_META[item.level];
                return (
                  <li
                    key={`${item.id}-${item.level}`}
                    className="summary-achievement-pill"
                    style={
                      {
                        "--dt-tier-color": tier.color,
                        "--dt-tier-bg": tier.bg,
                        "--dt-tier-border": tier.border,
                      } as CSSProperties
                    }
                  >
                    <span className="summary-achievement-icon" aria-hidden="true">
                      {item.icon}
                    </span>
                    <span className="summary-achievement-title">{item.title}</span>
                    <span className="summary-achievement-tier">{tier.label}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        {autoRestart?.active ? (
          <div
            className="summary-auto-restart"
            data-auto-restart="active"
            role="status"
            aria-live="polite"
          >
            <div className="summary-auto-restart-head">
              <span className="summary-auto-restart-icon" aria-hidden="true">
                <LoopIcon size={20} />
              </span>
              <span className="summary-auto-restart-label" data-auto-restart-label="1">
                {autoRestart.label}
              </span>
            </div>
            <div
              className="summary-auto-restart-track"
              role="progressbar"
              aria-label="Tempo restante para reinício automático"
              aria-valuemin={0}
              aria-valuemax={autoRestart.totalSeconds}
              aria-valuenow={autoRestart.secondsLeft}
            >
              <div
                key={autoRestart.sessionKey}
                className="summary-auto-restart-fill"
                style={
                  {
                    "--dt-countdown-ms": `${autoRestart.durationMs}ms`,
                    "--dt-countdown-ratio": String(autoRestart.progress),
                  } as CSSProperties
                }
              />
            </div>
          </div>
        ) : autoRestart?.cancelled ? (
          <div
            className="summary-auto-restart is-cancelled"
            data-auto-restart="cancelled"
            role="status"
          >
            <span className="summary-auto-restart-cancelled-text">
              Reinício automático cancelado
            </span>
          </div>
        ) : null}

        <div className="summary-actions">
          <button
            type="button"
            className="btn primary"
            aria-label={autoRestart?.active ? "Tocar novamente agora" : "Tocar novamente"}
            title={autoRestart?.active ? "Tocar novamente agora" : "Tocar novamente"}
            onClick={onReplay}
          >
            <PlayIcon />
            <span>Jogar novamente</span>
          </button>
          {autoRestart?.active ? (
            <button
              type="button"
              className="btn summary-cancel-restart-btn"
              data-action="cancel-auto-restart"
              onClick={autoRestart.onCancel}
            >
              Cancelar reinício
            </button>
          ) : null}
          <button
            type="button"
            className="btn"
            aria-label="Fechar"
            title="Fechar"
            onClick={onClose}
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}

function DeltaChip({ value, suffix = "" }: { value: number; suffix?: string }) {
  const tone = value > 0 ? "is-up" : value < 0 ? "is-down" : "is-flat";
  return (
    <span className={`summary-delta ${tone}`} data-delta={value}>
      {formatSignedDelta(value, suffix)}
    </span>
  );
}
