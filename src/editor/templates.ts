import { translate } from "../i18n/runtime";
import { secondsAtTick } from "../song/time";
import type { LaneId, SongNote } from "../song/types";
import type { Hand } from "../types/score";
import { clampBars, emptySong } from "./document";
import { isCymbalLane } from "./lanes";
import { barWidthTicks, beatUnitTicks, openingMeter } from "./meter";
import { roundSec, sortNotes } from "./notes";
import type { EditorDoc } from "./types";

export type TemplateId = "blank" | "kick-snare" | "rock-hats";

export const TEMPLATES: readonly { id: TemplateId; label: string; detail: string }[] = [
  { id: "blank", get label() { return translate("em_branco"); }, get detail() { return translate("grade_vazia_para_montar_o_exercicio_do_zero"); } },
  { id: "kick-snare", get label() { return translate("bumbo_caixa_basico"); }, get detail() { return translate("bumbo_nos_tempos_fortes_e_caixa_respondendo"); } },
  {
    id: "rock-hats",
    get label() { return translate("rock_4_4_com_chimbal"); },
    get detail() { return translate("chimbal_em_colcheias_bumbo_no_1_e_no_3_caixa_no_2_e_no_4"); },
  },
];

export type ExerciseInput = {
  title: string;
  artist: string;
  bpm: number;
  numerator: number;
  denominator: number;
  bars: number;
  template: TemplateId;
};

export const EXERCISE_DEFAULTS: ExerciseInput = {
  get title() { return translate("meu_exercicio"); },
  artist: "",
  bpm: 100,
  numerator: 4,
  denominator: 4,
  bars: 4,
  template: "rock-hats",
};

export function createExercise(input: ExerciseInput): EditorDoc {
  const bars = clampBars(input.bars);
  const song = emptySong(input);
  const doc: EditorDoc = { song, barCount: bars };
  if (input.template === "blank") return doc;
  const notes = input.template === "rock-hats" ? rockHatNotes(doc) : kickSnareNotes(doc);
  return { ...doc, song: { ...song, notes } };
}

function kickSnareNotes(doc: EditorDoc): SongNote[] {
  const { kick, snare } = kickSnareBeats(openingMeter(doc.song).numerator, openingMeter(doc.song).denominator);
  const notes: SongNote[] = [];
  for (let bar = 0; bar < doc.barCount; bar++) {
    for (const beat of kick) notes.push(hit(doc, bar, beat, "kick", 110));
    for (const beat of snare) notes.push(hit(doc, bar, beat, "snare", 112, "L"));
  }
  return notes;
}

function rockHatNotes(doc: EditorDoc): SongNote[] {
  const notes = kickSnareNotes(doc);
  const eighth = Math.max(1, Math.round(doc.song.resolution / 2));
  const width = barWidthTicks(doc.song);
  const steps = Math.max(1, Math.round(width / eighth));
  for (let bar = 0; bar < doc.barCount; bar++) {
    const start = bar * width;
    for (let step = 0; step < steps; step++) {
      const tick = start + step * eighth;
      if (tick >= start + width) break;
      notes.push(hitAt(doc, tick, "hihat", step % 2 === 0 ? 90 : 70, "R"));
    }
  }
  return sortNotes(notes);
}

/** Beat indexes inside the bar, counted in the meter's own beat (quarter in 4/4, eighth in 6/8). */
export function kickSnareBeats(numerator: number, denominator: number): { kick: number[]; snare: number[] } {
  if (numerator === 6 && denominator === 8) return { kick: [0], snare: [3] };
  if (numerator === 4 && denominator === 4) return { kick: [0, 2], snare: [1, 3] };
  if (numerator === 3 && denominator === 4) return { kick: [0], snare: [1, 2] };
  if (numerator === 2 && denominator === 4) return { kick: [0], snare: [1] };
  const last = Math.max(0, numerator - 1);
  return { kick: [0], snare: last === 0 ? [] : [last] };
}

function hit(doc: EditorDoc, bar: number, beat: number, lane: LaneId, velocity: number, hand?: Hand): SongNote {
  const tick = bar * barWidthTicks(doc.song) + beat * beatUnitTicks(doc.song);
  return hitAt(doc, tick, lane, velocity, hand);
}

function hitAt(doc: EditorDoc, tick: number, lane: LaneId, velocity: number, hand?: Hand): SongNote {
  const song = doc.song;
  const note: SongNote = {
    tick,
    lane,
    velocity,
    time: roundSec(secondsAtTick(tick, song.resolution, song.tempo, song.offsetMs / 1000)),
  };
  if (isCymbalLane(lane)) note.flags = { cymbal: true };
  if (hand && lane !== "kick") note.hand = hand;
  return note;
}
