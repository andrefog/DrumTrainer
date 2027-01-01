import { translate } from "../i18n/runtime";
import { getHitWindows, type TimingToleranceId } from "../judge/hitWindows";
import { getHighwayMetrics } from "../render/arcadePads";
import { chimbalLane, foldOpenHihat } from "../render/laneLayout";
import { melodicsHitX } from "../render/missedNote";
import type { ExperienceMode } from "../theme/themes";
import type { PieceId, RuntimeNote, Score } from "../types/score";
import type { RectLike } from "./types";

export const DEMO_GOOD_COLOR = "#fbbf24";
export const DEMO_MISS_COLOR = "#f87171";

export type GameTourDemoState = {
  /** Synthetic 1-bar deterministic groove score (never persisted or scored). */
  readonly score: Score;
  /** Frozen musical beat showing past miss, hit-line good, and approaching notes simultaneously. */
  readonly beat: number;
  /** Active lanes matching the current highway layout. */
  readonly lanes: readonly PieceId[];
  /** Synthetic runtime notes rendered in place of `ScoreLoop.active` during the tour. */
  readonly notes: readonly RuntimeNote[];
  /** Reference to the single `good` demo note (`#fbbf24`). */
  readonly goodNote: RuntimeNote;
  /** Reference to the single `miss` demo note (`#f87171`). */
  readonly missNote: RuntimeNote;
  /** Upcoming notes approaching the hit line. */
  readonly incomingNotes: readonly RuntimeNote[];
  /** Positive late timing delta (ms) guaranteed to fall inside the active profile's `good` window. */
  readonly goodDeltaMs: number;
  /** Judgment headline rendered on the `good` note badge. */
  readonly goodLabel: string;
  /** Timing detail rendered on the `good` note badge (e.g. "+72 ms · Atrasado"). */
  readonly goodTimingLabel: string;
  /** Judgment headline rendered on the `miss` note badge. */
  readonly missLabel: string;
};

export type GameTourDemoRects = {
  readonly incoming: RectLike;
  readonly hitLine: RectLike;
  readonly goodNote: RectLike;
  readonly missNote: RectLike;
};

/**
 * Picks 3 distinct demo lanes from the current highway lanes so every demo note
 * aligns 1:1 with the SVG arcade pads / 2D lane rail currently visible on screen.
 */
function pickDemoPieces(activeLanes: readonly PieceId[]): {
  kick: PieceId;
  snare: PieceId;
  hihat: PieceId;
  lanes: readonly PieceId[];
} {
  const lanes =
    activeLanes.length > 0 ? foldOpenHihat(activeLanes) : (["snare", "hihat_closed", "kick"] as PieceId[]);
  const has = (id: PieceId) => lanes.includes(id);

  const snare: PieceId = has("snare") ? "snare" : lanes[0]!;
  const hihat: PieceId = has("hihat_closed")
    ? "hihat_closed"
    : lanes.find((p) => p !== snare) ?? snare;
  const kick: PieceId = has("kick")
    ? "kick"
    : lanes.find((p) => p !== snare && p !== hihat) ?? lanes[lanes.length - 1] ?? snare;

  return { kick, snare, hihat, lanes };
}

/**
 * Creates a completely isolated, deterministic 1-bar demonstration snapshot for the
 * Game screen Spotlight tour:
 * - 1 missed note already past the hit line (`#f87171`, `missed: true`)
 * - 1 judged `good` note right at the hit line (`#fbbf24`) with positive `goodDeltaMs`
 *   strictly inside `(perfectMs, goodMs]` for the active `timingTolerance`
 * - 4 upcoming notes approaching the hit line
 */
export function createGameTourDemo(options: {
  timingTolerance: TimingToleranceId;
  experienceMode: ExperienceMode;
  activeLanes?: readonly PieceId[];
}): GameTourDemoState {
  const windows = getHitWindows(options.timingTolerance);
  // Guarantee strictly inside (perfectMs, goodMs] — e.g. +72 ms for Adult "normal" (45..100ms)
  const goodDeltaMs = Math.min(
    windows.goodMs,
    Math.max(windows.perfectMs + 1, Math.round((windows.perfectMs + windows.goodMs) / 2)),
  );

  const picked = pickDemoPieces(options.activeLanes ?? ["snare", "hihat_closed", "kick"]);
  const beat = 2.0;

  const missNote: RuntimeNote = {
    id: 9001,
    piece: picked.hihat,
    absBar: 0,
    t: 1.62,
    beat: 1.62,
    vel: 100,
    hand: "R",
    hit: false,
    missed: true,
    judgment: "miss",
  };

  const goodNote: RuntimeNote = {
    id: 9002,
    piece: picked.snare,
    absBar: 0,
    t: 2.0,
    beat: 2.0,
    vel: 112,
    hand: "L",
    hit: false,
    missed: false,
    judgment: "good",
  };

  const incomingNotes: RuntimeNote[] = [
    {
      id: 9003,
      piece: picked.kick,
      absBar: 0,
      t: 2.65,
      beat: 2.65,
      vel: 118,
      hit: false,
      missed: false,
      judgment: null,
    },
    {
      id: 9004,
      piece: picked.hihat,
      absBar: 0,
      t: 3.15,
      beat: 3.15,
      vel: 98,
      hand: "R",
      hit: false,
      missed: false,
      judgment: null,
    },
    {
      id: 9005,
      piece: picked.snare,
      absBar: 0,
      t: 3.65,
      beat: 3.65,
      vel: 110,
      hand: "L",
      hit: false,
      missed: false,
      judgment: null,
    },
    {
      id: 9006,
      piece: picked.kick,
      absBar: 0,
      t: 4.15,
      beat: 4.15,
      vel: 115,
      hit: false,
      missed: false,
      judgment: null,
    },
  ];

  const notes: RuntimeNote[] = [missNote, goodNote, ...incomingNotes];

  const score: Score = {
    version: 1,
    title: translate("demo_do_tour"),
    bpm: 100,
    timeSignature: [4, 4],
    audio: { drums: null, backing: null },
    sections: [{ id: "demo-groove", name: translate("groove_demo"), startBar: 0, barCount: 1, kind: "groove" }],
    notes: notes.map((n) => ({
      bar: 0,
      t: n.t,
      piece: n.piece,
      vel: n.vel,
      ...(n.hand ? { hand: n.hand } : {}),
    })),
  };

  const isKids = options.experienceMode === "kids";

  return {
    score,
    beat,
    lanes: picked.lanes,
    notes,
    goodNote,
    missNote,
    incomingNotes,
    goodDeltaMs,
    goodLabel: translate("bom"),
    goodTimingLabel: isKids
      ? translate("ms_um_pouco_atrasado", { goodDeltaMs })
      : translate("ms_atrasado", { goodDeltaMs }),
    missLabel: translate("errou"),
  };
}

export type ProjectedDemoNote = {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
};

/**
 * Pure note coordinate projection mirroring `rockBand.ts` (3D perspective) and
 * `melodics.ts` (2D horizontal lanes) to exact 1px alignment.
 */
export function projectDemoNoteInCanvas(input: {
  mode: "rockband" | "melodics";
  width: number;
  height: number;
  lanes: readonly PieceId[];
  visibleBeats: number;
  demoBeat: number;
  note: Pick<RuntimeNote, "piece" | "beat">;
}): ProjectedDemoNote {
  const { mode, width, height, visibleBeats, demoBeat, note } = input;
  const display = foldOpenHihat(input.lanes.length > 0 ? input.lanes : ["snare", "hihat_closed", "kick"]);
  const laneId = chimbalLane(note.piece);
  const idx = Math.max(0, display.indexOf(laneId));
  const count = Math.max(1, display.length);
  const ahead = note.beat - demoBeat;

  if (mode === "rockband") {
    const metrics = getHighwayMetrics(width, height, count);
    const depthT = (1 - ahead / Math.max(0.5, visibleBeats)) * metrics.hitT;
    const persp = Math.pow(Math.max(0, depthT), metrics.perspPow);
    const x = metrics.lerpX((idx + 0.5) / count, Math.max(0, depthT));
    const y = metrics.lerpY(Math.max(0, depthT));
    const baseSize = count <= 4 ? 22 : 17;
    const radius = Math.max(16, baseSize * (0.48 + persp * 0.78));
    return { x, y, radius };
  }

  // 2D Melodics horizontal lanes
  const hitX = melodicsHitX(width);
  const trackW = Math.max(1, width - hitX - 20);
  const pxPerBeat = trackW / Math.max(0.5, visibleBeats);
  const rowH = Math.max(24, (height - 20) / count);
  const x = hitX + ahead * pxPerBeat;
  const y = 10 + idx * rowH + rowH / 2;
  const radius = Math.max(16, Math.min(rowH * 0.36, 26));
  return { x, y, radius };
}

/**
 * Projects all 4 interactive Game Tour spotlight regions into viewport `RectLike` boxes
 * for either 3D Rock Band or 2D Melodics geometry (zero DOM reflow / zero `getComputedStyle`).
 */
export function projectGameTourDemoRects(input: {
  mode: "rockband" | "melodics";
  canvasRect: RectLike;
  lanes: readonly PieceId[];
  visibleBeats: number;
  demo: GameTourDemoState;
}): GameTourDemoRects | null {
  const { mode, canvasRect, lanes, visibleBeats, demo } = input;
  if (canvasRect.width < 40 || canvasRect.height < 40) return null;

  const w = canvasRect.width;
  const h = canvasRect.height;
  const display = foldOpenHihat(lanes.length > 0 ? lanes : demo.lanes);
  const count = Math.max(1, display.length);

  const toViewport = (local: RectLike): RectLike => {
    const left = clamp(local.left, 0, Math.max(0, w - 24));
    const top = clamp(local.top, 0, Math.max(0, h - 24));
    const right = clamp(local.left + local.width, left + 24, w);
    const bottom = clamp(local.top + local.height, top + 24, h);
    return {
      left: Math.round(canvasRect.left + left),
      top: Math.round(canvasRect.top + top),
      width: Math.round(right - left),
      height: Math.round(bottom - top),
    };
  };

  // 1. Incoming approaching notes bounding box
  const incPts = demo.incomingNotes.map((note) =>
    projectDemoNoteInCanvas({ mode, width: w, height: h, lanes: display, visibleBeats, demoBeat: demo.beat, note }),
  );
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const pt of incPts) {
    minX = Math.min(minX, pt.x - pt.radius - 16);
    minY = Math.min(minY, pt.y - pt.radius - 12);
    maxX = Math.max(maxX, pt.x + pt.radius + 16);
    maxY = Math.max(maxY, pt.y + pt.radius + 12);
  }
  const incoming = toViewport({
    left: minX,
    top: minY,
    width: Math.max(120, maxX - minX),
    height: Math.max(84, maxY - minY),
  });

  // 2. Hit line / pads target band
  let hitLine: RectLike;
  if (mode === "rockband") {
    const metrics = getHighwayMetrics(w, h, count);
    const padLeft = metrics.lerpX(0, metrics.hitT) - 18;
    const padRight = metrics.lerpX(1, metrics.hitT) + 18;
    hitLine = toViewport({
      left: padLeft,
      top: metrics.hitY - 36,
      width: Math.max(140, padRight - padLeft),
      height: 82,
    });
  } else {
    const hitX = melodicsHitX(w);
    hitLine = toViewport({
      left: hitX - 30,
      top: 8,
      width: 60,
      height: Math.max(80, h - 16),
    });
  }

  // 3. Judged "Bom" (#fbbf24) note + "+XX ms · Atrasado" badge
  const goodPt = projectDemoNoteInCanvas({
    mode,
    width: w,
    height: h,
    lanes: display,
    visibleBeats,
    demoBeat: demo.beat,
    note: demo.goodNote,
  });
  const goodNote = toViewport({
    left: goodPt.x - 104,
    top: goodPt.y - goodPt.radius - 58,
    width: 208,
    height: goodPt.radius * 2 + 76,
  });

  // 4. Missed "Errou" (#f87171) note past the hit line + "Errou" badge
  const missPt = projectDemoNoteInCanvas({
    mode,
    width: w,
    height: h,
    lanes: display,
    visibleBeats,
    demoBeat: demo.beat,
    note: demo.missNote,
  });
  const missNote = toViewport({
    left: missPt.x - 64,
    top: missPt.y - missPt.radius - 46,
    width: 128,
    height: missPt.radius * 2 + 64,
  });

  return { incoming, hitLine, goodNote, missNote };
}

/**
 * Draws the visual tour demo highlights (`Bom · +XX ms` in `#fbbf24` and `Errou` in `#f87171`)
 * directly onto `fgCtx` inside `Render.draw` — zero DOM reads, zero `getComputedStyle()`.
 */
export function drawGameTourDemoOverlay(input: {
  ctx: CanvasRenderingContext2D;
  mode: "rockband" | "melodics";
  width: number;
  height: number;
  lanes: readonly PieceId[];
  visibleBeats: number;
  demo: GameTourDemoState;
}): void {
  const { ctx, mode, width, height, lanes, visibleBeats, demo } = input;
  const display = foldOpenHihat(lanes.length > 0 ? lanes : demo.lanes);

  const goodPt = projectDemoNoteInCanvas({
    mode,
    width,
    height,
    lanes: display,
    visibleBeats,
    demoBeat: demo.beat,
    note: demo.goodNote,
  });
  const missPt = projectDemoNoteInCanvas({
    mode,
    width,
    height,
    lanes: display,
    visibleBeats,
    demoBeat: demo.beat,
    note: demo.missNote,
  });

  ctx.save();

  // 1. "Bom" (#fbbf24) golden ring + badge with timing offset in ms
  ctx.beginPath();
  ctx.arc(goodPt.x, goodPt.y, goodPt.radius + 8, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(251, 191, 36, 0.24)";
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = DEMO_GOOD_COLOR;
  ctx.stroke();

  drawCanvasPill(ctx, {
    cx: clamp(goodPt.x, 108, Math.max(108, width - 108)),
    cy: Math.max(26, goodPt.y - goodPt.radius - 30),
    title: demo.goodLabel,
    subtitle: demo.goodTimingLabel,
    accentColor: DEMO_GOOD_COLOR,
    bgColor: "rgba(15, 23, 42, 0.92)",
    textColor: "#fef3c7",
  });

  // 2. "Errou" (#f87171) red ring + badge
  ctx.beginPath();
  ctx.arc(missPt.x, missPt.y, missPt.radius + 7, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(248, 113, 113, 0.24)";
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = DEMO_MISS_COLOR;
  ctx.stroke();

  drawCanvasPill(ctx, {
    cx: clamp(missPt.x, 58, Math.max(58, width - 58)),
    cy: Math.max(24, missPt.y - missPt.radius - 26),
    title: demo.missLabel,
    subtitle: null,
    accentColor: DEMO_MISS_COLOR,
    bgColor: "rgba(15, 23, 42, 0.92)",
    textColor: "#fee2e2",
  });

  ctx.restore();
}

function drawCanvasPill(
  ctx: CanvasRenderingContext2D,
  opts: {
    cx: number;
    cy: number;
    title: string;
    subtitle: string | null;
    accentColor: string;
    bgColor: string;
    textColor: string;
  },
) {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "800 13px system-ui, -apple-system, sans-serif";
  const titleW = ctx.measureText(opts.title).width;
  let subW = 0;
  if (opts.subtitle) {
    ctx.font = "700 11px system-ui, -apple-system, sans-serif";
    subW = ctx.measureText(opts.subtitle).width;
  }
  const padX = 12;
  const pillW = Math.max(66, Math.max(titleW, subW) + padX * 2);
  const pillH = opts.subtitle ? 38 : 24;
  const x = opts.cx - pillW / 2;
  const y = opts.cy - pillH / 2;
  const r = 10;

  ctx.beginPath();
  ctx.roundRect(x, y, pillW, pillH, r);
  ctx.fillStyle = opts.bgColor;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = opts.accentColor;
  ctx.stroke();

  if (opts.subtitle) {
    ctx.font = "900 13px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = opts.accentColor;
    ctx.fillText(opts.title, opts.cx, opts.cy - 7);
    ctx.font = "700 11px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = opts.textColor;
    ctx.fillText(opts.subtitle, opts.cx, opts.cy + 9);
  } else {
    ctx.font = "900 13px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = opts.accentColor;
    ctx.fillText(opts.title, opts.cx, opts.cy + 0.5);
  }
  ctx.restore();
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
