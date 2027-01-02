import { timingLabelText } from "../i18n/labels";
import type { HitJudge } from "../judge/HitJudge";
import type { BandFollowerStatus } from "./bandFollower";
import { liveTimingLabel, timingGauge } from "../judge/scoring";
import type { SessionSummary } from "../judge/scoring";
import type { MidiDevice, MidiMonitorEvent } from "../input/InputHub";
import type { MidiStatus } from "../input/midiMap";
import type { MidiTransportId } from "../input/midiTransport";
import { PIECE_ORDER } from "../pieces/mapping";
import type { CountInView } from "../train/countIn";
import type { SummaryFinishReason } from "../train/autoRestart";
import type { PieceId } from "../types/score";
import { formatDeltaMs, judgmentText } from "./hud";

export type HudSnapshot = {
  combo: number;
  mult: number;
  score: number;
  accuracy: number;
  perfect: number;
  good: number;
  poor?: number;
  miss: number;
  extraHits?: number;
  maxCombo: number;
  judgment: string;
  judgmentClass: string;
  msText: string;
  timingLabel: string;
  timingMs: number;
  timingGauge: number;
  playing: boolean;
  sectionLabel: string;
  nextSection: { next: string; current: string; barsLeft: number };
  midiMonitor: string;
  midiDevices: MidiDevice[];
  midiSelectedId: string;
  midiStatus: MidiStatus;
  midiTransport?: MidiTransportId;
  midiError?: string | null;
  midiHitNonce: number;
  midiHitText: string;
  lastMidiEvent: MidiMonitorEvent | null;
  learnPiece: PieceId | null;
  midiNotes: Record<string, number[]>;
  flashPiece: PieceId | null;
  countIn: CountInView | null;
  speed: number;
  bandFollower?: BandFollowerStatus;
  positionSec: number;
  /** Continuous musical time in seconds (frozen while paused, used for 30s rolling mascot mood). */
  songTimeSec?: number;
  /** Incremented on song switch, restart, or seek to clear rolling mood history. */
  moodResetNonce?: number;
  durationSec: number;
  loopA: number | null;
  loopB: number | null;
  loopOn: boolean;
  summary: SessionSummary | null;
  summarySeq: number;
  summaryReason?: SummaryFinishReason | null;
};

export type HudInput = {
  judge: HitJudge;
  notesFor: (id: PieceId) => number[];
  learnPiece: PieceId | null;
  playing: boolean;
  sectionLabel: string;
  nextSection: HudSnapshot["nextSection"];
  midiMonitor: string;
  midiDevices: MidiDevice[];
  midiSelectedId: string;
  midiStatus: MidiStatus;
  midiTransport?: MidiTransportId;
  midiError?: string | null;
  midiHitNonce: number;
  midiHitText: string;
  lastMidiEvent: MidiMonitorEvent | null;
  flashPiece: PieceId | null;
  countIn: CountInView | null;
  speed: number;
  bandFollower?: BandFollowerStatus;
  positionSec: number;
  songTimeSec?: number;
  moodResetNonce?: number;
  durationSec: number;
  loopA: number | null;
  loopB: number | null;
  loopOn: boolean;
  summary: SessionSummary | null;
  summarySeq: number;
  summaryReason?: SummaryFinishReason | null;
};

/** One read-only view of the trainer for React. */
export function buildHudSnapshot(input: HudInput): HudSnapshot {
  const [judgment, judgmentClass] = judgmentText(input.judge.lastJudgment);
  const totalHits = input.judge.perfect + input.judge.good + input.judge.poor;
  const averageMs = totalHits > 0 ? input.judge.board.averageMs() : null;
  const midiNotes: Record<string, number[]> = {};
  for (const id of PIECE_ORDER) midiNotes[id] = input.notesFor(id);
  return {
    combo: input.judge.combo,
    mult: input.judge.multiplier(),
    score: input.judge.score,
    accuracy: input.judge.accuracy(),
    perfect: input.judge.perfect,
    good: input.judge.good,
    poor: input.judge.poor,
    miss: input.judge.miss,
    extraHits: input.judge.extraHits,
    maxCombo: input.judge.maxCombo,
    judgment,
    judgmentClass,
    msText: totalHits > 0 ? formatDeltaMs(input.judge.lastMs) : "Δ —",
    timingLabel: timingLabelText(averageMs === null ? "Sem batidas" : liveTimingLabel(averageMs)),
    timingMs: averageMs ?? 0,
    timingGauge: averageMs === null ? 0 : timingGauge(averageMs),
    playing: input.playing,
    sectionLabel: input.sectionLabel,
    nextSection: input.nextSection,
    midiMonitor: input.midiMonitor,
    midiDevices: input.midiDevices,
    midiSelectedId: input.midiSelectedId,
    midiStatus: input.midiStatus,
    midiTransport: input.midiTransport ?? "web-midi",
    midiError: input.midiError ?? null,
    midiHitNonce: input.midiHitNonce,
    midiHitText: input.midiHitText,
    lastMidiEvent: input.lastMidiEvent,
    learnPiece: input.learnPiece,
    midiNotes,
    flashPiece: input.flashPiece,
    countIn: input.countIn,
    speed: input.speed,
    bandFollower: input.bandFollower,
    positionSec: input.positionSec,
    songTimeSec: input.songTimeSec ?? input.positionSec,
    moodResetNonce: input.moodResetNonce ?? 0,
    durationSec: input.durationSec,
    loopA: input.loopA,
    loopB: input.loopB,
    loopOn: input.loopOn,
    summary: input.summary,
    summarySeq: input.summarySeq,
    summaryReason: input.summaryReason ?? null,
  };
}
