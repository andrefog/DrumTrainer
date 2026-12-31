import type { NoteDynamic } from "../types/score";
import type { NoteFlags, SongNote } from "../song/types";

export type { NoteDynamic };

export const NOTE_DYNAMICS: readonly NoteDynamic[] = ["normal", "ghost", "accent"];

/** Clone Hero / YARG MIDI dynamics: velocity 1 is a ghost, 127 is an accent. */
export const MIDI_GHOST_VELOCITY = 1;
export const MIDI_ACCENT_VELOCITY = 127;

export function isNoteDynamic(value: unknown): value is NoteDynamic {
  return value === "normal" || value === "ghost" || value === "accent";
}

export function normalizeNoteDynamic(value: unknown): NoteDynamic {
  return isNoteDynamic(value) ? value : "normal";
}

/**
 * Resolve MIDI pad velocity to a chart dynamic.
 * Without `[ENABLE_CHART_DYNAMICS]` / `ENABLE_CHART_DYNAMICS`, every note stays normal.
 */
export function dynamicFromMidiVelocity(velocity: number, dynamicsEnabled: boolean): NoteDynamic {
  if (!dynamicsEnabled) return "normal";
  if (velocity === MIDI_GHOST_VELOCITY) return "ghost";
  if (velocity === MIDI_ACCENT_VELOCITY) return "accent";
  return "normal";
}

/** `.chart` accent markers are frets 34–38; ghost markers are frets 40–44. */
export function isChartAccentFret(fret: number): boolean {
  return fret >= 34 && fret <= 38;
}

export function isChartGhostFret(fret: number): boolean {
  return fret >= 40 && fret <= 44;
}

export function dynamicFromChartMarkers(accent: boolean, ghost: boolean): NoteDynamic {
  if (accent) return "accent";
  if (ghost) return "ghost";
  return "normal";
}

export function dynamicFromFlags(flags: NoteFlags | undefined): NoteDynamic {
  if (flags?.accent) return "accent";
  if (flags?.ghost) return "ghost";
  return "normal";
}

export function flagsForDynamic(dynamic: NoteDynamic, base?: NoteFlags): NoteFlags | undefined {
  const flags: NoteFlags = { ...base };
  delete flags.accent;
  delete flags.ghost;
  if (dynamic === "accent") flags.accent = true;
  if (dynamic === "ghost") flags.ghost = true;
  return Object.keys(flags).length ? flags : undefined;
}

export function songNoteDynamic(note: Pick<SongNote, "flags">): NoteDynamic {
  return dynamicFromFlags(note.flags);
}

export function notesHaveDynamics(
  notes: readonly { dynamic?: NoteDynamic; flags?: NoteFlags }[],
): boolean {
  return notes.some((note) => {
    const dynamic = note.dynamic ?? dynamicFromFlags(note.flags);
    return dynamic === "ghost" || dynamic === "accent";
  });
}

export function isChartDynamicsEventText(text: string): boolean {
  const trimmed = text.trim().replace(/^\[/, "").replace(/\]$/, "").trim();
  return /^ENABLE_CHART_DYNAMICS$/i.test(trimmed);
}

/**
 * Scan every SMF track for a chart-dynamics text/lyric event.
 * `@tonejs/midi` only copies text events from track 0, but the event may live on `PART DRUMS`.
 */
export function midiBytesHaveChartDynamics(data: Uint8Array): boolean {
  if (data.byteLength < 14) return false;
  if (readFourCc(data, 0) !== "MThd") return false;
  const headerLen = readU32(data, 4);
  let offset = 8 + headerLen;
  while (offset + 8 <= data.byteLength) {
    const kind = readFourCc(data, offset);
    const size = readU32(data, offset + 4);
    const start = offset + 8;
    const end = Math.min(data.byteLength, start + size);
    if (kind === "MTrk" && trackHasChartDynamics(data, start, end)) return true;
    offset = start + size;
  }
  return false;
}

function trackHasChartDynamics(data: Uint8Array, start: number, end: number): boolean {
  let i = start;
  let running = 0;
  while (i < end) {
    const delta = readVlq(data, i, end);
    if (!delta) return false;
    i = delta.next;
    if (i >= end) return false;
    let status = data[i]!;
    if (status < 0x80) {
      if (running < 0x80) return false;
      status = running;
    } else {
      i += 1;
      if (status < 0xf0) running = status;
    }
    if (status === 0xff) {
      if (i >= end) return false;
      const type = data[i]!;
      i += 1;
      const len = readVlq(data, i, end);
      if (!len) return false;
      i = len.next;
      const textEnd = Math.min(end, i + len.value);
      if (type === 0x01 || type === 0x05) {
        const text = decodeLatin1(data, i, textEnd);
        if (isChartDynamicsEventText(text)) return true;
      }
      i = textEnd;
      continue;
    }
    if (status === 0xf0 || status === 0xf7) {
      const len = readVlq(data, i, end);
      if (!len) return false;
      i = Math.min(end, len.next + len.value);
      continue;
    }
    const hi = status & 0xf0;
    if (hi === 0xc0 || hi === 0xd0) i += 1;
    else i += 2;
  }
  return false;
}

function readFourCc(data: Uint8Array, offset: number): string {
  return String.fromCharCode(data[offset]!, data[offset + 1]!, data[offset + 2]!, data[offset + 3]!);
}

function readU32(data: Uint8Array, offset: number): number {
  return ((data[offset]! << 24) | (data[offset + 1]! << 16) | (data[offset + 2]! << 8) | data[offset + 3]!) >>> 0;
}

function readVlq(data: Uint8Array, offset: number, end: number): { value: number; next: number } | null {
  let value = 0;
  let i = offset;
  for (let n = 0; n < 4; n++) {
    if (i >= end) return null;
    const byte = data[i]!;
    i += 1;
    value = (value << 7) | (byte & 0x7f);
    if ((byte & 0x80) === 0) return { value, next: i };
  }
  return null;
}

function decodeLatin1(data: Uint8Array, start: number, end: number): string {
  let out = "";
  for (let i = start; i < end; i++) out += String.fromCharCode(data[i]!);
  return out;
}
