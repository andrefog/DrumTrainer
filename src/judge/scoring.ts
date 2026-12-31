import { computeTimingStats } from "../engine/consistency";
import type { Judgment, PieceHitStats, PieceId } from "../types/score";
import {
  classifyHitDelta,
  DEFAULT_HIT_WINDOW_PRESET,
  type HitWindowPresetId,
} from "./hitWindows";

export type HitClass = Judgment;

export const TIMING_WINDOW = 8;
export const TIMING_DEADZONE_MS = 12;

export type TimingLabel = "Correndo" | "Atrasando" | "No tempo" | "Sem batidas";
export type TendencyLabel = "adiantado" | "atrasado" | "no tempo" | "sem batidas";

export type SessionSummary = {
  score: number;
  accuracy: number;
  perfect: number;
  good: number;
  poor?: number;
  miss: number;
  /** Extra / wrong-pad strikes outside valid notes (tracked separately from missed notes). */
  extraHits?: number;
  /** Subset of `extraHits` that penalized combo & accuracy (e.g. El Estepario Siberiano). */
  penalizedExtraHits?: number;
  maxCombo: number;
  /** Average timing offset in ms across real matched hits; `null` when no real hits occurred. */
  averageMs: number | null;
  tendency: TendencyLabel;
  /** Timing stability (standard deviation in ms) across all matched hits in the session. */
  jitterMs?: number;
  /** Raw timing deltas (ms) for all matched hits (`perfect`, `good`, `poor`) in the session. */
  hitDeltasMs?: readonly number[];
  /** Longest consecutive streak of `perfect` judgments in this session. */
  maxPerfectStreak?: number;
  /** Per-piece hit breakdown recorded in memory during this session. */
  pieceStats?: Partial<Record<PieceId, PieceHitStats>>;
  /** Real active play time (seconds) accumulated while the transport was running. */
  playTimeSec?: number;
};

/** Real-time delta. Negative means the hit landed before the note (rushing). */
export function hitDeltaMs(expectedAc: number, hitAc: number): number {
  return (hitAc - expectedAc) * 1000;
}

/**
 * Unified hit classifier delegating to `hitWindows.ts`:
 * Adulto: Perfeito ≤ ±45 ms, Bom ≤ ±100 ms, Ruim ≤ ±160 ms, Errou > ±160 ms.
 * Infantil: Perfeito ≤ ±70 ms, Bom ≤ ±135 ms, Ruim ≤ ±210 ms, Errou > ±210 ms.
 */
export function classifyDelta(
  deltaMs: number,
  preset: HitWindowPresetId = DEFAULT_HIT_WINDOW_PRESET,
): HitClass {
  return classifyHitDelta(deltaMs, preset);
}

export function rememberTiming(samples: readonly number[], deltaMs: number, window = TIMING_WINDOW): number[] {
  const kept = samples.length >= window ? samples.slice(samples.length - window + 1) : samples.slice();
  kept.push(deltaMs);
  return kept;
}

export function averageTiming(samples: readonly number[]): number {
  if (!samples.length) return 0;
  const sum = samples.reduce((total, sample) => total + sample, 0);
  return Math.round(sum / samples.length);
}

export function timingGauge(averageMs: number): number {
  if (!Number.isFinite(averageMs)) return 0;
  return Math.max(-1, Math.min(1, averageMs / 80));
}

export function liveTimingLabel(averageMs: number): TimingLabel {
  if (Math.abs(averageMs) < TIMING_DEADZONE_MS) return "No tempo";
  return averageMs < 0 ? "Correndo" : "Atrasando";
}

export function tendencyLabel(averageMs: number): TendencyLabel {
  if (Math.abs(averageMs) < TIMING_DEADZONE_MS) return "no tempo";
  return averageMs < 0 ? "adiantado" : "atrasado";
}

/** Beat search window so a real-time hit window still finds the note at the current speed. */
export function windowBeats(ms: number, beatSec: number, rate: number): number {
  if (!(beatSec > 0)) return 0;
  const fileSec = (ms / 1000) * (rate > 0 ? rate : 1);
  return (fileSec / beatSec) * 1.05;
}

export class Scoreboard {
  combo = 0;
  maxCombo = 0;
  perfectStreak = 0;
  maxPerfectStreak = 0;
  score = 0;
  perfect = 0;
  good = 0;
  poor = 0;
  miss = 0;
  extraHits = 0;
  penalizedExtraHits = 0;
  /** Optional ghost hits: bonus score only, excluded from `accuracy()`. */
  optionalGhostHits = 0;
  samples: number[] = [];
  allHitDeltasMs: number[] = [];
  pieceStats: Partial<Record<PieceId, PieceHitStats>> = {};

  reset() {
    this.combo = 0;
    this.maxCombo = 0;
    this.perfectStreak = 0;
    this.maxPerfectStreak = 0;
    this.score = 0;
    this.perfect = 0;
    this.good = 0;
    this.poor = 0;
    this.miss = 0;
    this.extraHits = 0;
    this.penalizedExtraHits = 0;
    this.optionalGhostHits = 0;
    this.samples = [];
    this.allHitDeltasMs = [];
    this.pieceStats = {};
  }

  multiplier(): number {
    if (this.combo >= 30) return 4;
    if (this.combo >= 20) return 3;
    if (this.combo >= 10) return 2;
    return 1;
  }

  accuracy(): number {
    const total = this.perfect + this.good + this.poor + this.miss + this.penalizedExtraHits;
    if (!total) return 100;
    return Math.round((100 * (this.perfect + this.good * 0.5 + this.poor * 0.25)) / total);
  }

  register(kind: "perfect" | "good" | "poor", deltaMs: number, piece?: PieceId) {
    if (kind === "perfect") {
      this.perfect += 1;
      this.perfectStreak += 1;
      if (this.perfectStreak > this.maxPerfectStreak) {
        this.maxPerfectStreak = this.perfectStreak;
      }
    } else if (kind === "good") {
      this.good += 1;
      this.perfectStreak = 0;
    } else {
      this.poor += 1;
      this.perfectStreak = 0;
    }
    if (piece) {
      let bucket = this.pieceStats[piece];
      if (!bucket) {
        bucket = { hits: 0, total: 0, perfects: 0 };
        this.pieceStats[piece] = bucket;
      }
      bucket.hits += 1;
      bucket.total += 1;
      if (kind === "perfect") bucket.perfects += 1;
    }
    this.combo += 1;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    const basePoints = kind === "perfect" ? 100 : kind === "good" ? 50 : 25;
    this.score += basePoints * this.multiplier();
    this.samples = rememberTiming(this.samples, deltaMs);
    if (Number.isFinite(deltaMs)) {
      this.allHitDeltasMs.push(deltaMs);
    }
  }

  /**
   * Optional ghost hit: bonus points and combo, without changing
   * `perfect + good + poor + miss` of required notes.
   */
  registerOptionalGhost(kind: "perfect" | "good" | "poor", deltaMs: number) {
    this.optionalGhostHits += 1;
    this.combo += 1;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    const basePoints = kind === "perfect" ? 40 : kind === "good" ? 20 : 10;
    this.score += basePoints * this.multiplier();
    this.samples = rememberTiming(this.samples, deltaMs);
    if (Number.isFinite(deltaMs)) this.allHitDeltasMs.push(deltaMs);
  }

  markMiss(piece?: PieceId) {
    this.miss += 1;
    this.combo = 0;
    this.perfectStreak = 0;
    if (piece) {
      let bucket = this.pieceStats[piece];
      if (!bucket) {
        bucket = { hits: 0, total: 0, perfects: 0 };
        this.pieceStats[piece] = bucket;
      }
      bucket.total += 1;
    }
  }

  /**
   * Records an extra or wrong-piece hit separately from overdue missed notes (`miss`).
   * Never increments `miss` or `pieceStats[piece].total`, keeping `perfect + good + poor + miss <= totalNotes`.
   * When `penalize === true` (El Estepario Siberiano), breaks combo and adds to `accuracy()` denominator.
   */
  markExtraHit(_piece?: PieceId, penalize = false) {
    this.extraHits += 1;
    if (penalize) {
      this.penalizedExtraHits += 1;
      this.combo = 0;
      this.perfectStreak = 0;
    }
  }

  averageMs(): number | null {
    if (this.samples.length === 0) return null;
    return averageTiming(this.samples);
  }

  summary(): SessionSummary {
    const totalHits = this.perfect + this.good + this.poor;
    const timing = computeTimingStats(this.allHitDeltasMs);
    const hasRealHits = totalHits > 0 && (timing.sampleCount > 0 || this.samples.length > 0);
    const averageMs = hasRealHits
      ? timing.sampleCount > 0
        ? timing.avgOffsetMs
        : averageTiming(this.samples)
      : null;
    const tendency: TendencyLabel = averageMs === null ? "sem batidas" : tendencyLabel(averageMs);
    const pieceStatsCopy: Partial<Record<PieceId, PieceHitStats>> = {};
    for (const [piece, stats] of Object.entries(this.pieceStats) as [PieceId, PieceHitStats | undefined][]) {
      if (stats) {
        pieceStatsCopy[piece] = { hits: stats.hits, total: stats.total, perfects: stats.perfects };
      }
    }
    return {
      score: this.score,
      accuracy: this.accuracy(),
      perfect: this.perfect,
      good: this.good,
      poor: this.poor,
      miss: this.miss,
      extraHits: this.extraHits,
      penalizedExtraHits: this.penalizedExtraHits,
      maxCombo: this.maxCombo,
      averageMs,
      tendency,
      jitterMs: hasRealHits ? timing.jitterMs : 0,
      hitDeltasMs: [...this.allHitDeltasMs],
      maxPerfectStreak: this.maxPerfectStreak,
      pieceStats: pieceStatsCopy,
    };
  }
}
