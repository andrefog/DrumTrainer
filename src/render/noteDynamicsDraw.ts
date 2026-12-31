import type { NoteDynamic } from "../types/score";

export const GHOST_NOTE_SCALE = 0.68;
export const GHOST_NOTE_ALPHA = 0.52;

export function highwayDynamicScale(dynamic: NoteDynamic | undefined): number {
  return dynamic === "ghost" ? GHOST_NOTE_SCALE : 1;
}

export function highwayDynamicAlpha(dynamic: NoteDynamic | undefined): number {
  return dynamic === "ghost" ? GHOST_NOTE_ALPHA : 1;
}

/** Subtle accent ring that keeps the piece color. */
export function drawAccentHalo(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha *= 0.95;
  ctx.lineWidth = Math.max(2, radius * 0.18);
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawAccentMark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string,
) {
  const w = Math.max(6, size);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.4, w * 0.16);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  // Standard drum accent is a horizontal ">" above or below the notehead.
  ctx.moveTo(cx - w * 0.42, cy - w * 0.32);
  ctx.lineTo(cx + w * 0.42, cy);
  ctx.lineTo(cx - w * 0.42, cy + w * 0.32);
  ctx.stroke();
  ctx.restore();
}

export function drawStaffDynamicMarks(
  ctx: CanvasRenderingContext2D,
  dynamic: NoteDynamic | undefined,
  x: number,
  y: number,
  color: string,
  scale = 1,
) {
  if (dynamic === "ghost") {
    drawGhostParentheses(ctx, x, y, 8.5 * scale, 6.2 * scale, color);
    return;
  }
  if (dynamic === "accent") {
    drawAccentMark(ctx, x, y - 12 * scale, 9 * scale, color);
  }
}

export function drawGhostParentheses(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.2, rx * 0.16);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx - rx * 0.15, cy, Math.max(rx, ry) * 1.15, Math.PI * 0.55, Math.PI * 1.45);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + rx * 0.15, cy, Math.max(rx, ry) * 1.15, -Math.PI * 0.45, Math.PI * 0.45);
  ctx.stroke();
  ctx.restore();
}
