import { PIECES } from "../pieces/mapping";
import { chimbalLane, foldOpenHihat } from "./laneLayout";
import type { PieceId, RuntimeNote } from "../types/score";
import type { Point2D } from "./arcadePads";
import { drawStyledNote } from "./glyphs";
import { drawHandBadge } from "./handBadge";
import { MelodicsSurfaceCache } from "./highwayCache";
import { drawAccentHalo, drawAccentMark, highwayDynamicAlpha, highwayDynamicScale } from "./noteDynamicsDraw";
import { drawGlowPad } from "./notePad";
import { DISABLED_NOTE_ALPHA, isDimmed, type Paint } from "./paint";
import { drawHatAccent, drawPieceShape } from "./noteShape";
import { drawDrumPieceIcon, noteIconSize } from "./pieceIconImage";
import { drawMissedCross, melodicsHitX, missedRunoff2D } from "./missedNote";
import {
  buildMelodicsBeatGridMarkers,
  draw2DBeatGridLines,
  type MelodicsBeatMarker,
} from "./beatGrid2D";
import { drawHighwayBackdrop } from "./skyDecor";
import { mixHex, rgba, stagePalette } from "./stageLook";

const beatMarkersScratch: MelodicsBeatMarker[] = [];
const melodicsSurfaceCache = new MelodicsSurfaceCache();
const melodicsRowOf = new Map<PieceId, number>();
const melodicsSeenStampKeys = new Set<string>();
const melodicsHitCenters = new Map<PieceId, Point2D>();

type Visible2DItem = {
  note: RuntimeNote;
  row: number;
  ahead: number;
  x: number;
  cy: number;
  dimmed: boolean;
  missed: boolean;
  runoffAlpha: number;
  noteSize: number;
};

const visible2DScratch: Visible2DItem[] = [];
const melodicsAuraGradCache = new WeakMap<
  CanvasRenderingContext2D,
  { hitX: number; w: number; grad: CanvasGradient }
>();

export { buildMelodicsBeatGridMarkers, type MelodicsBeatMarker, type MelodicsTimeSignatureSpan } from "./beatGrid2D";

/** Melodics-style 2D horizontal lanes. One row per visible piece, in the shared lane order. */
export function drawMelodics(paint: Paint) {
  const { ctx: bgCtx, fgCtx, w, h, beat, dt, nowMs, playing, noteParticles, streakGlow, rockActive, clock, judge, loop, magic } = paint;
  bgCtx.clearRect(0, 0, w, h);

  const lanes = paint.lanes;
  const laneCount = lanes.length;
  const palette = stagePalette(paint.theme);
  const isInfantil = paint.experienceMode === "kids";
  // Leave a clean runoff gutter to the left of the hit line so missed notes stay visible past the track end.
  const hitX = melodicsHitX(w);

  if (laneCount === 0) {
    if (!paint.stageSky) {
      drawHighwayBackdrop(
        bgCtx,
        w,
        h,
        { ...palette, decor: false },
        () => ({ left: 0, right: w }),
        0,
        h,
      );
    }
    return;
  }

  const display = foldOpenHihat(lanes);
  melodicsRowOf.clear();
  for (let index = 0; index < display.length; index++) {
    melodicsRowOf.set(display[index], index);
  }
  const rowH = (h - 20) / display.length;

  const wakeAlpha = noteParticles ? (magic.syncLayout(`2d:${w}x${h}:${display.join(",")}`), magic.stepWake(playing, dt)) : 0;
  const tSec = nowMs * 0.001;
  melodicsSeenStampKeys.clear();

  // Blit cached static 2D backdrop, lane washes, runoff gutter, horizontal lane dividers, and hit line
  const blitted = melodicsSurfaceCache.draw(
    bgCtx,
    w,
    h,
    hitX,
    display,
    paint.colors,
    paint.enabled,
    paint.theme,
    paint.stageSky,
    paint.dpr,
  );
  if (!blitted) {
    if (!paint.stageSky) {
      drawHighwayBackdrop(
        bgCtx,
        w,
        h,
        { ...palette, decor: false },
        () => ({ left: 0, right: w }),
        0,
        h,
      );
    }
    for (let i = 0; i < display.length; i++) {
      const id = display[i];
      const dim = isDimmed(paint.enabled, id);
      const y0 = 10 + i * rowH;
      bgCtx.fillStyle = rgba(paint.colors[id], dim ? palette.dimLaneAlpha : palette.rowAlpha);
      bgCtx.fillRect(hitX, y0, Math.max(0, w - hitX), rowH);
      bgCtx.fillStyle = rgba(paint.colors[id], (dim ? palette.dimLaneAlpha : palette.rowAlpha) * 0.35);
      bgCtx.fillRect(0, y0, hitX, rowH);
      bgCtx.strokeStyle = palette.grid;
      bgCtx.beginPath();
      bgCtx.moveTo(0, y0 + rowH);
      bgCtx.lineTo(w, y0 + rowH);
      bgCtx.stroke();
    }
    bgCtx.strokeStyle = palette.edge;
    bgCtx.lineWidth = 3;
    bgCtx.beginPath();
    bgCtx.moveTo(hitX, 8);
    bgCtx.lineTo(hitX, h - 8);
    bgCtx.stroke();
  }

  // Vertical measure barlines & internal beat grid lines (shared 2D grid helper)
  const scoreTs = loop.score?.timeSignature;
  const beatsPerBar = Math.max(1, clock.beatsPerBar || scoreTs?.[0] || 4);
  const tsSpans =
    scoreTs && scoreTs[1] && scoreTs[1] !== 4
      ? [{ startBeat: 0, numerator: scoreTs[0] || beatsPerBar, denominator: scoreTs[1] }]
      : null;
  const beatMarkers = buildMelodicsBeatGridMarkers(
    {
      beat,
      visibleBeats: paint.visibleBeats,
      width: w,
      hitX,
      beatsPerBar,
      timeSignatures: tsSpans,
    },
    beatMarkersScratch,
  );
  draw2DBeatGridLines(bgCtx, beatMarkers, {
    topY: 10,
    bottomY: h - 10,
    hitX,
    width: w,
    experienceMode: paint.experienceMode,
    themeDef: paint.themeDef,
    showBarNumbers: true,
  });

  // Guitar Hero-style pulsing aura on 2D lanes when in Rock streak state (zero shadowBlur / cached gradient)
  if (streakGlow && rockActive) {
    const pulse = 0.55 + 0.45 * Math.sin(tSec * 6.4);
    let cachedGrad = melodicsAuraGradCache.get(bgCtx);
    if (!cachedGrad || cachedGrad.hitX !== hitX || cachedGrad.w !== w) {
      const grad = bgCtx.createLinearGradient(hitX, 0, w, 0);
      grad.addColorStop(0, "rgba(250, 204, 21, 0.3)");
      grad.addColorStop(0.35, "rgba(56, 189, 248, 0.16)");
      grad.addColorStop(1, "rgba(250, 204, 21, 0.04)");
      cachedGrad = { hitX, w, grad };
      melodicsAuraGradCache.set(bgCtx, cachedGrad);
    }
    bgCtx.save();
    bgCtx.globalAlpha = 0.58 + pulse * 0.42;
    bgCtx.fillStyle = cachedGrad.grad;
    bgCtx.fillRect(hitX, 10, Math.max(0, w - hitX), Math.max(0, h - 20));

    bgCtx.beginPath();
    bgCtx.moveTo(hitX, 10);
    bgCtx.lineTo(w, 10);
    bgCtx.moveTo(hitX, h - 10);
    bgCtx.lineTo(w, h - 10);
    bgCtx.globalAlpha = 0.22 + pulse * 0.16;
    bgCtx.strokeStyle = "#facc15";
    bgCtx.lineWidth = 10 + pulse * 4;
    bgCtx.stroke();
    bgCtx.globalAlpha = 0.62 + pulse * 0.34;
    bgCtx.strokeStyle = "#fde047";
    bgCtx.lineWidth = 3.5 + pulse * 1.6;
    bgCtx.stroke();

    bgCtx.beginPath();
    bgCtx.moveTo(hitX, 8);
    bgCtx.lineTo(hitX, h - 8);
    bgCtx.globalAlpha = 0.24 + pulse * 0.18;
    bgCtx.strokeStyle = "#38bdf8";
    bgCtx.lineWidth = 9 + pulse * 4;
    bgCtx.stroke();
    bgCtx.globalAlpha = 0.65 + pulse * 0.3;
    bgCtx.strokeStyle = "#7dd3fc";
    bgCtx.lineWidth = 3.5 + pulse * 1.5;
    bgCtx.stroke();
    bgCtx.restore();
  }

  const vis = paint.visibleBeats;
  const trackW = Math.max(1, w - hitX - 20);
  const pxPerBeat = trackW / vis;

  melodicsHitCenters.clear();
  for (let row = 0; row < display.length; row++) {
    const id = display[row];
    const flash = id === "kick"
      ? judge.kickFlash
      : Math.max(
          judge.pieceFlash[id] ?? 0,
          id === "hihat_closed" ? Math.max(judge.pieceFlash.hihat_open ?? 0, judge.pieceFlash.hihat_pedal ?? 0) : 0,
        );
    const cy = 10 + row * rowH + rowH / 2;
    melodicsHitCenters.set(id, { x: hitX, y: cy });
    const dim = isDimmed(paint.enabled, id);
    const color = dim ? mixHex(paint.colors[id], palette.dimToward, 0.35) : paint.colors[id];
    bgCtx.save();
    bgCtx.fillStyle = color;
    bgCtx.globalAlpha = (dim ? 0.28 : 0.55) + flash * 0.4;
    bgCtx.beginPath();
    bgCtx.arc(hitX, cy, 8 + flash * 8, 0, Math.PI * 2);
    bgCtx.fill();
    bgCtx.globalAlpha = (dim ? 0.16 : 0.28) + flash * 0.35;
    bgCtx.beginPath();
    bgCtx.arc(hitX, cy, 16 + flash * 10, 0, Math.PI * 2);
    bgCtx.fill();
    bgCtx.restore();
  }

  const visible2D = visible2DScratch;
  visible2D.length = 0;

  for (const note of loop.active) {
    if (note.hit) continue;
    const piece = PIECES[note.piece];
    if (!piece) continue;
    const row = melodicsRowOf.get(chimbalLane(note.piece));
    if (row == null) continue;
    const ahead = note.beat - beat;
    const x = hitX + ahead * pxPerBeat;
    if (x > w + 40) continue;
    const dimmed = Boolean(note.ignored) || hatDimmed(paint.enabled, note.piece);
    const missed = Boolean(note.missed) && !dimmed;
    const runoff = missedRunoff2D(x, hitX, missed, dimmed);
    if (!runoff.visible) continue;
    const cy = 10 + row * rowH + rowH / 2;
    const noteSize = Math.min(13, rowH * 0.36);
    visible2D.push({ note, row, ahead, x, cy, dimmed, missed, runoffAlpha: runoff.alpha, noteSize });
  }

  // Stamp stationary residual magic stars onto the 2D lane floor (bgCtx, strictly beneath notes)
  if (noteParticles) {
    bgCtx.save();
    for (const item of visible2D) {
      if (item.dimmed || item.missed || item.ahead < 0) continue;
      magic.note2D(bgCtx, {
        key: `${item.note.id}-${item.note.piece}`,
        noteBeat: item.note.beat,
        ahead: item.ahead,
        visibleBeats: vis,
        laneIdx: item.row,
        x: item.x,
        y: item.cy,
        hitX,
        trackW,
        maxX: w - 4,
        laneH: rowH,
        noteSize: item.noteSize,
        noteColor: paint.colors[item.note.piece],
        isInfantil,
        playingNow: playing,
        wakeAlpha,
        tSec,
        seenStampKeys: melodicsSeenStampKeys,
      });
    }
    bgCtx.restore();

    magic.ageAndDrawFloor(bgCtx, dt, tSec, isInfantil, playing, melodicsSeenStampKeys);
  }

  // Draw crisp 2D notes on fgCtx over the floor magic
  for (const item of visible2D) {
    const { note, x, cy, dimmed, missed, runoffAlpha } = item;
    const piece = PIECES[note.piece];
    if (!piece) continue;
    const color = dimmed ? mixHex(paint.colors[note.piece], palette.dimToward, 0.25) : paint.colors[note.piece];
    const dynScale = highwayDynamicScale(note.dynamic);
    const padH = Math.max(10, Math.min(rowH * 0.62, 28)) * dynScale;
    const padW = Math.min(padH * 1.7, 46);
    const shape = Math.min(rowH * 0.62, 34) * dynScale;
    fgCtx.save();
    if (dimmed) fgCtx.globalAlpha = DISABLED_NOTE_ALPHA * runoffAlpha;
    else if (missed) fgCtx.globalAlpha = 0.86 * runoffAlpha;
    else fgCtx.globalAlpha = runoffAlpha * highwayDynamicAlpha(note.dynamic);
    if (paint.noteStyle === "shapes") {
      drawPieceShape(fgCtx, piece.kind, x, cy, shape, Math.min(rowH, 72), color);
    } else {
      drawGlowPad(fgCtx, x, cy, padW, padH, color, !dimmed && !missed);
      if (paint.noteStyle === "instruments") {
        const mark = noteIconSize(padW, padH * 1.35, Math.min(rowH, 96) * 0.78);
        drawDrumPieceIcon(fgCtx, note.piece === "hihat_pedal" ? "hihat_closed" : note.piece, color, x, cy, mark);
      } else {
        drawStyledNote(fgCtx, piece, x, cy, Math.min(padH * 0.9, 22), "notation", "#fffaf3");
      }
      if (note.piece === "hihat_open" || note.piece === "hihat_pedal") drawHatAccent(fgCtx, note.piece, x, cy, padW, padH);
    }
    if (note.dynamic === "accent" && !dimmed) {
      drawAccentHalo(fgCtx, x, cy, Math.max(padW, shape) * 0.58, color);
      drawAccentMark(fgCtx, x, cy - padH * 0.85, Math.max(8, padH * 0.62), color);
    }
    fgCtx.restore();

    if (paint.showSticking) {
      const resolvedHand = note.hand ?? (paint.autoSticking ? note.autoHand : undefined);
      const isAuto = note.hand == null && paint.autoSticking && note.autoHand != null;
      if (resolvedHand) {
        const badgeSize = Math.max(14, Math.min(20, Math.round(padH * 0.74)));
        const anchorHalfW = paint.noteStyle === "shapes" ? shape * 0.44 : padW * 0.46;
        const anchorHalfH = paint.noteStyle === "shapes" ? shape * 0.42 : padH * 0.52;
        const badgeAlpha = dimmed ? DISABLED_NOTE_ALPHA * runoffAlpha : missed ? 0.86 * runoffAlpha : runoffAlpha;
        drawHandBadge(fgCtx, {
          piece: note.piece,
          hand: resolvedHand,
          isAuto,
          x: x - anchorHalfW,
          y: cy - anchorHalfH,
          size: badgeSize,
          universal: paint.useUniversalStickingNotation,
          leftHanded: paint.leftHanded,
          locale: paint.locale,
          isInfantil,
          alpha: badgeAlpha,
        });
      }
    }

    if (missed) {
      const frameW = paint.noteStyle === "shapes"
        ? piece.kind === "kick"
          ? Math.max(Math.max(10, shape * 0.4) * 2.1, Math.min(Math.min(rowH, 72) * 0.62, shape * 1.7))
          : Math.max(14, shape * 0.84)
        : padW;
      const frameH = paint.noteStyle === "shapes"
        ? piece.kind === "kick"
          ? Math.max(10, shape * 0.4)
          : Math.max(14, shape * 0.84)
        : padH;
      drawMissedCross(fgCtx, x, cy, frameW, frameH, runoffAlpha);
    }
  }

  // Impact spark bursts on fgCtx
  if (noteParticles) {
    magic.syncHitBursts(judge.hitTimes, display, melodicsHitCenters, paint.colors, paint.enabled, isInfantil);
    magic.ageAndDrawParticles(fgCtx, dt);
  }
}

function hatDimmed(enabled: Paint["enabled"], piece: PieceId): boolean {
  if (isDimmed(enabled, piece)) return true;
  return (piece === "hihat_open" || piece === "hihat_pedal") && isDimmed(enabled, "hihat_closed");
}
