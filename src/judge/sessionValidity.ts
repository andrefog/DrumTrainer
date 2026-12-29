import type { SessionSummary } from "./scoring";

export type SessionValidityCounts = Pick<SessionSummary, "perfect" | "good" | "poor" | "miss">;

export type SessionValidity = {
  /** Total matched player hits (`perfect + good + poor`). */
  readonly totalHits: number;
  /** Total judged notes in the session (`totalHits + miss`). */
  readonly totalNotes: number;
  /**
   * Minimum real hits required to unlock completion, time-of-day, or persistence achievements:
   * `Math.min(10, Math.ceil(totalNotes * 0.1))` (at least 10 valid hits, or 10% on short passages).
   */
  readonly minEngagementHits: number;
  /** True when the player landed at least 1 real hit (`totalHits > 0`). False = AFK/playback only. */
  readonly isValidPlay: boolean;
  /** True when the player met minimum real engagement (`totalHits > 0 && totalHits >= minEngagementHits`). */
  readonly hasMinimumEngagement: boolean;
};

/**
 * Centralized pure validity rule for Game, Practice, and Learn sessions:
 * - Zero real hits (`perfect + good + poor === 0`): playback/audition only — never counts for
 *   `bestRuns`, streaks, total play time, session counts, or any achievements.
 * - Minimum engagement (`totalHits >= Math.min(10, Math.ceil(totalNotes * 0.1))`): required for
 *   completion, late-night ("Sem Acordar os Vizinhos"), and persistence ("Não Desisto Nunca") achievements.
 */
export function evaluateSessionValidity(summary: SessionValidityCounts): SessionValidity {
  const perfect = Math.max(0, Math.round(summary.perfect || 0));
  const good = Math.max(0, Math.round(summary.good || 0));
  const poor = Math.max(0, Math.round(summary.poor ?? 0));
  const miss = Math.max(0, Math.round(summary.miss || 0));
  const totalHits = perfect + good + poor;
  const totalNotes = totalHits + miss;
  const minEngagementHits = totalNotes > 0 ? Math.min(10, Math.ceil(totalNotes * 0.1)) : 1;
  const isValidPlay = totalHits > 0;
  const hasMinimumEngagement = isValidPlay && totalHits >= minEngagementHits;
  return {
    totalHits,
    totalNotes,
    minEngagementHits,
    isValidPlay,
    hasMinimumEngagement,
  };
}

export function hasMinimumEngagement(summary: SessionValidityCounts): boolean {
  return evaluateSessionValidity(summary).hasMinimumEngagement;
}
