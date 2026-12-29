import type { ExperienceMode, ThemeDefinition } from "../theme/types";
import { roundRect } from "./helpers";

export type MelodicsTimeSignatureSpan = {
  /** Starting musical beat (in quarter-note beats) where this meter begins. */
  readonly startBeat: number;
  /** Beats per measure (e.g. 4 in 4/4, 3 in 3/4, 6 in 6/8). */
  readonly numerator: number;
  /** Beat note value denominator (e.g. 4 in 4/4 & 3/4, 8 in 6/8). */
  readonly denominator: number;
};

export type MelodicsBeatMarker = {
  readonly beat: number;
  readonly x: number;
  readonly kind: "bar" | "beat";
  /** 1-based measure number (defined for downbeat barlines). */
  readonly barNumber?: number;
  /** 1-based beat index within the measure (1 = downbeat, 2..N = internal beats). */
  readonly beatInBar: number;
};

export type MelodicsBeatGridInput = {
  /** Current musical beat at the Hit Line. */
  readonly beat: number;
  /** Visible beats spanning from `hitX` to the right edge of the track. */
  readonly visibleBeats: number;
  /** Canvas CSS width in px. */
  readonly width: number;
  /** X coordinate of the Hit Line in px. */
  readonly hitX: number;
  /** Default beats per measure when `timeSignatures` is not provided (e.g. 4, 3, 6). */
  readonly beatsPerBar: number;
  /** Optional variable time-signature map (sorted by `startBeat`). */
  readonly timeSignatures?: readonly MelodicsTimeSignatureSpan[] | null;
};

/**
 * Pure generator for 2D Melodics vertical beat & measure grid lines.
 * Supports uniform meters (`4/4`, `3/4`, `5/4`, etc.) as well as variable `timeSignatures`
 * (`3/4`, `6/8`, mid-song meter changes). Accepts an optional reusable `out` array so
 * 60fps canvas render loops remain allocation-free.
 */
export function buildMelodicsBeatGridMarkers(
  input: MelodicsBeatGridInput,
  out: MelodicsBeatMarker[] = [],
): MelodicsBeatMarker[] {
  out.length = 0;
  const vis = Math.max(0.25, input.visibleBeats);
  const trackW = Math.max(1, input.width - input.hitX - 20);
  const pxPerBeat = trackW / vis;
  const minX = 4;
  const maxX = input.width + 20;
  const minBeat = Math.max(0, input.beat - (input.hitX - minX) / pxPerBeat - 0.001);
  const maxBeat = input.beat + (maxX - input.hitX) / pxPerBeat + 0.001;
  if (maxBeat < 0) return out;

  const spans = input.timeSignatures;
  if (spans && spans.length > 0) {
    let cursorBeat = 0;
    let barNumber = 1;
    let spanIdx = 0;
    let guard = 0;

    while (cursorBeat <= maxBeat + 1e-6 && guard < 4096) {
      guard += 1;
      while (spanIdx + 1 < spans.length && spans[spanIdx + 1]!.startBeat <= cursorBeat + 1e-6) {
        spanIdx += 1;
      }
      const active = spans[spanIdx]!;
      const num = Math.max(1, Math.round(active.numerator || 4));
      const den = Math.max(1, Math.round(active.denominator || 4));
      const beatStep = 4 / den;
      const nextSpanStart =
        spanIdx + 1 < spans.length ? spans[spanIdx + 1]!.startBeat : Number.POSITIVE_INFINITY;

      for (let i = 0; i < num; i++) {
        const b = cursorBeat + i * beatStep;
        if (b >= nextSpanStart - 1e-6) break;
        if (b >= minBeat - 1e-6 && b <= maxBeat + 1e-6) {
          const x = input.hitX + (b - input.beat) * pxPerBeat;
          if (x >= minX && x <= maxX) {
            out.push({
              beat: b,
              x,
              kind: i === 0 ? "bar" : "beat",
              barNumber: i === 0 ? barNumber : undefined,
              beatInBar: i + 1,
            });
          }
        }
      }

      const measureEnd = cursorBeat + num * beatStep;
      cursorBeat = measureEnd > nextSpanStart - 1e-6 ? nextSpanStart : measureEnd;
      barNumber += 1;
    }
    return out;
  }

  // Fast O(visibleBeats) path for constant beats-per-bar (4/4, 3/4, 5/4, 6/8, etc.)
  const bpb = Math.max(1, Math.round(input.beatsPerBar || 4));
  const firstBeat = Math.max(0, Math.floor(minBeat));
  const lastBeat = Math.ceil(maxBeat);
  for (let b = firstBeat; b <= lastBeat; b++) {
    const x = input.hitX + (b - input.beat) * pxPerBeat;
    if (x < minX || x > maxX) continue;
    const mod = ((b % bpb) + bpb) % bpb;
    const isBar = mod === 0;
    out.push({
      beat: b,
      x,
      kind: isBar ? "bar" : "beat",
      barNumber: isBar ? Math.floor(b / bpb) + 1 : undefined,
      beatInBar: mod + 1,
    });
  }
  return out;
}

/**
 * Draws synchronized 2D vertical measure barlines (with discreet bar number pill) and
 * subtle dashed internal beat lines directly from `ThemeDefinition` in memory
 * (zero `getComputedStyle()` inside `requestAnimationFrame`).
 */
export function draw2DBeatGridLines(
  ctx: CanvasRenderingContext2D,
  markers: readonly MelodicsBeatMarker[],
  opts: {
    readonly topY: number;
    readonly bottomY: number;
    readonly hitX: number;
    readonly width: number;
    readonly experienceMode: ExperienceMode;
    readonly themeDef: ThemeDefinition;
    readonly showBarNumbers?: boolean;
  },
): void {
  if (markers.length === 0) return;
  const isKids = opts.experienceMode === "kids";
  const isDark = opts.themeDef.colorScheme === "dark";
  const barStroke = isKids
    ? "rgba(255, 241, 168, 0.72)"
    : isDark
      ? "rgba(125, 211, 252, 0.56)"
      : "rgba(30, 64, 175, 0.42)";
  const beatStroke = isDark ? "rgba(255, 255, 255, 0.19)" : "rgba(15, 23, 42, 0.18)";
  const pillBg = isDark ? "rgba(15, 23, 42, 0.82)" : "rgba(255, 255, 255, 0.88)";
  const pillText = isDark ? "#e2e8f0" : "#0f172a";
  const pillBorder = isKids
    ? "rgba(250, 204, 21, 0.65)"
    : isDark
      ? "rgba(125, 211, 252, 0.45)"
      : "rgba(30, 64, 175, 0.32)";
  const showNumbers = opts.showBarNumbers !== false;

  ctx.save();
  // 1. Subtle dashed internal beat lines
  ctx.strokeStyle = beatStroke;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  for (let i = 0; i < markers.length; i++) {
    const m = markers[i]!;
    if (m.kind !== "beat") continue;
    ctx.moveTo(m.x, opts.topY);
    ctx.lineTo(m.x, opts.bottomY);
  }
  ctx.stroke();

  // 2. Prominent solid measure barlines
  ctx.setLineDash([]);
  ctx.strokeStyle = barStroke;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  for (let i = 0; i < markers.length; i++) {
    const m = markers[i]!;
    if (m.kind !== "bar") continue;
    ctx.moveTo(m.x, opts.topY);
    ctx.lineTo(m.x, opts.bottomY);
  }
  ctx.stroke();

  // 3. Discreet measure number pill at top of each barline (kept clear of the Hit Line)
  if (showNumbers) {
    ctx.font = "700 10.5px system-ui, -apple-system, sans-serif";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    for (let i = 0; i < markers.length; i++) {
      const m = markers[i]!;
      if (m.kind !== "bar" || m.barNumber == null) continue;
      if (m.x < opts.hitX + 10 || m.x > opts.width - 36) continue;
      const label = String(m.barNumber);
      const pillW = Math.max(20, Math.ceil(ctx.measureText(label).width) + 10);
      const pillH = 16;
      const px = m.x + 4;
      const py = opts.topY + 4;
      ctx.fillStyle = pillBg;
      ctx.strokeStyle = pillBorder;
      ctx.lineWidth = 1;
      roundRect(ctx, px, py, pillW, pillH, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pillText;
      ctx.fillText(label, px + 5, py + pillH * 0.5 + 0.5);
    }
  }
  ctx.restore();
}
