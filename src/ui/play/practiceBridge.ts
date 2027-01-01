import type { AudioClock } from "../../audio/AudioClock";
import type { RollingWindowResult } from "../../engine/rollingLoopWindow";
import type { WaitModeEngine } from "../../engine/waitMode";
import type { WaitPassage } from "../../engine/waitPassage";
import type { HitJudge } from "../../judge/HitJudge";
import type { StickingOrigin } from "../../notation/sticking";
import type { PieceColors } from "../../pieces/colors";
import type { NoteStyle } from "../../prefs/uiPrefs";
import type { FloorMagicController } from "../../render/floorMagic";
import type { Paint } from "../../render/paint";
import type { ScoreLoop } from "../../score/ScoreLoop";
import type { ExperienceMode, ThemeDefinition } from "../../theme/types";
import type { Hand, PieceId, RuntimeNote, Score } from "../../types/score";

export type PracticeHandResolver = (
  absBeat: number,
  piece: PieceId,
  fallbackHand?: Hand,
  fallbackOrigin?: StickingOrigin,
) => { hand?: Hand; origin?: StickingOrigin };

/**
 * Converts a Practice/Learn `WaitPassage` into a canonical `Score` consumed by the shared
 * `<SheetView>` (Dedicated `staff`, Bottom `rolling`/`paged`, and Side `side` docks).
 */
export function passageToPlayScore(
  passage: WaitPassage,
  resolveNoteHand?: PracticeHandResolver,
): Score {
  const beatsPerBar = Math.max(1, passage.beatsPerBar || 4);
  const beatUnit = passage.beatUnit || 4;
  return {
    version: 1,
    title: passage.title,
    bpm: passage.bpm,
    timeSignature: [beatsPerBar, beatUnit],
    audio: { drums: null, backing: null },
    sections: [
      {
        id: "practice-passage",
        name: passage.title,
        startBar: 0,
        barCount: Math.max(1, passage.barCount),
        kind: "groove",
      },
    ],
    notes: passage.notes.map((n) => {
      const resolved = resolveNoteHand
        ? resolveNoteHand(n.absBeat, n.piece, n.hand, n.stickingOrigin)
        : { hand: n.hand };
      return {
        bar: n.bar,
        t: n.beatInBar,
        piece: n.piece,
        vel: n.vel,
        ...(n.dynamic && n.dynamic !== "normal" ? { dynamic: n.dynamic } : {}),
        ...(resolved.hand ? { hand: resolved.hand } : {}),
        ...(n.graceHand ? { graceHand: n.graceHand } : {}),
      };
    }),
  };
}

/**
 * Lightweight `SheetView` clock adapter reading the continuous beat from `WaitModeEngine`
 * without creating or touching `AudioContext` inside `requestAnimationFrame`.
 */
export function createPracticeSheetClock(wait: WaitModeEngine, passage: WaitPassage) {
  const beatsPerBar = Math.max(1, passage.beatsPerBar || 4);
  const totalBeats = Math.max(beatsPerBar, passage.barCount * beatsPerBar);
  const localBeat = () => {
    const raw = wait.playheadBeat;
    if (!Number.isFinite(raw) || raw < 0) return 0;
    return ((raw % totalBeats) + totalBeats) % totalBeats;
  };
  return {
    beatsPerBar,
    currentBeat: localBeat,
    effectiveBeat: localBeat,
    projectedBeat: localBeat,
    projectedEffectiveBeat: localBeat,
  };
}

/**
 * Populates a reusable `RuntimeNote[]` buffer from a `RollingWindowResult` so the main
 * 3D (`drawRockBand`) and 2D (`drawMelodics`) renderers can draw Practice/Learn sessions
 * directly with zero per-frame allocations.
 */
export function buildPracticeRuntimeNotes(
  win: RollingWindowResult,
  bpm: number,
  beatsPerBar: number,
  resolveNoteHand?: PracticeHandResolver,
  out: RuntimeNote[] = [],
): RuntimeNote[] {
  out.length = 0;
  const safeBpm = Math.max(30, bpm || 100);
  const beatsPerSec = safeBpm / 60;
  const bpb = Math.max(1, beatsPerBar || 4);
  let seq = 1;

  for (let i = 0; i < win.steps.length; i++) {
    const item = win.steps[i]!;
    const beat = item.absTimeSec * beatsPerSec;
    const absBar = Math.max(0, Math.floor(beat / bpb));
    const t = beat - absBar * bpb;

    for (let j = 0; j < item.step.notes.length; j++) {
      const n = item.step.notes[j]!;
      const pieceEntry = item.pieceJudgments.get(n.piece);
      const effectiveJudgment = pieceEntry?.judgment ?? (item.judged ? item.judgment : null);
      const isMissed = effectiveJudgment === "miss";
      const isHit =
        !isMissed && (effectiveJudgment != null || item.partialPieces.has(n.piece));
      const handInfo = resolveNoteHand
        ? resolveNoteHand(item.step.absBeat, n.piece, n.hand, n.stickingOrigin)
        : { hand: n.hand };
      out.push({
        id: seq++,
        piece: n.piece,
        absBar,
        t,
        beat,
        vel: n.vel,
        ...(n.dynamic && n.dynamic !== "normal" ? { dynamic: n.dynamic } : {}),
        hand: handInfo.hand,
        graceHand: n.graceHand,
        hit: isHit,
        missed: isMissed,
        judgment: effectiveJudgment,
      });
    }
  }
  return out;
}

/**
 * Builds a complete `Paint` context for rendering Practice/Learn through `drawRockBand` (3D)
 * or `drawMelodics` (2D), using only in-memory `ThemeDefinition` tokens (zero `getComputedStyle`).
 */
export function buildPracticePaint(input: {
  bgCtx: CanvasRenderingContext2D;
  fgCtx: CanvasRenderingContext2D;
  w: number;
  h: number;
  dpr?: number;
  nowMs: number;
  dtSec: number;
  beat: number;
  playing: boolean;
  hasSvgPads: boolean;
  lanes: readonly PieceId[];
  notes: readonly RuntimeNote[];
  score: Score;
  beatsPerBar: number;
  visibleBeats: number;
  colors: PieceColors;
  colored: boolean;
  enabled: ReadonlySet<PieceId> | null;
  noteStyle: NoteStyle;
  themeDef: ThemeDefinition;
  experienceMode: ExperienceMode;
  showSticking: boolean;
  useUniversalStickingNotation: boolean;
  leftHanded: boolean;
  pieceFlash: Readonly<Partial<Record<PieceId, number>>>;
  hitTimes: Readonly<Partial<Record<PieceId, number>>>;
  magic: FloorMagicController;
}): Paint {
  const fakeClock = {
    beatsPerBar: input.beatsPerBar,
    playing: input.playing,
    paused: !input.playing,
    now: () => input.nowMs * 0.001,
  } as unknown as AudioClock;

  const fakeLoop = {
    active: input.notes,
    score: input.score,
  } as unknown as ScoreLoop;

  const fakeJudge = {
    kickFlash: input.pieceFlash.kick ?? 0,
    pieceFlash: input.pieceFlash,
    hitTimes: input.hitTimes,
  } as unknown as HitJudge;

  return {
    ctx: input.bgCtx,
    fgCtx: input.fgCtx,
    w: input.w,
    h: input.h,
    dpr: input.dpr,
    beat: input.beat,
    dt: input.dtSec,
    nowMs: input.nowMs,
    playing: input.playing,
    hasSvgPads: input.hasSvgPads,
    visualEffects: true,
    noteParticles: true,
    themeAnimations: false,
    streakGlow: false,
    rockActive: false,
    magic: input.magic,
    clock: fakeClock,
    loop: fakeLoop,
    judge: fakeJudge,
    colored: input.colored,
    enabled: input.enabled,
    visibleBeats: input.visibleBeats,
    noteStyle: input.noteStyle,
    lanes: input.lanes,
    colors: input.colors,
    theme: input.themeDef.id,
    themeDef: input.themeDef,
    experienceMode: input.experienceMode,
    stageSky: false,
    showSticking: input.showSticking,
    autoSticking: false,
    useUniversalStickingNotation: input.useUniversalStickingNotation,
    leftHanded: input.leftHanded,
    locale: "pt-BR",
  };
}
