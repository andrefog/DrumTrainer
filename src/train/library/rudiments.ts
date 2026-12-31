import { translate } from "../../i18n/runtime";
import type { Hand } from "../../types/score";
import { hit, makeExercise, steps, type Exercise } from "./build";

const four = [4, 4] as const;

const alternating = (i: number): Hand => (i % 2 === 0 ? "R" : "L");
const doubles = (i: number): Hand => (Math.floor(i / 2) % 2 === 0 ? "R" : "L");
const PARADIDDLE_CYCLE: readonly Hand[] = ["R", "L", "R", "R", "L", "R", "L", "L"];
const paradiddle = (i: number): Hand => PARADIDDLE_CYCLE[i % PARADIDDLE_CYCLE.length];

/**
 * Hand patterns on the snare with explicit canonical sticking (R / L).
 * A flam pairs a low-velocity grace note (opposite hand) immediately before the primary accented stroke.
 */
export const RUDIMENTS: readonly Exercise[] = [
  makeExercise({
    id: "single-facil",
    category: "rudiments",
    level: "Fácil",
    get title() { return translate("toques_simples"); },
    badge: "simples",
    bpm: 72,
    meter: four,
    get section() { return translate("single_stroke"); },
    notes: steps(0, "snare", 0.5, 4, (i) => (i % 2 === 0 ? 108 : 86), alternating),
  }),
  makeExercise({
    id: "single-medio",
    category: "rudiments",
    level: "Médio",
    get title() { return translate("toques_simples_miudos"); },
    badge: "simples",
    bpm: 84,
    meter: four,
    get section() { return translate("single_stroke"); },
    notes: steps(0, "snare", 0.25, 4, (i) => (i % 2 === 0 ? 108 : 82), alternating),
  }),
  makeExercise({
    id: "double-facil",
    category: "rudiments",
    level: "Fácil",
    get title() { return translate("toques_duplos"); },
    badge: "duplos",
    bpm: 76,
    meter: four,
    get section() { return translate("double_stroke"); },
    notes: steps(0, "snare", 0.5, 4, (i) => (i % 2 === 0 ? 116 : 96), doubles),
  }),
  makeExercise({
    id: "double-medio",
    category: "rudiments",
    level: "Médio",
    get title() { return translate("duplos_miudos"); },
    badge: "duplos",
    bpm: 88,
    meter: four,
    get section() { return translate("double_stroke"); },
    notes: steps(0, "snare", 0.25, 4, (i) => (Math.floor(i / 2) % 2 === 0 ? 114 : 92), doubles),
  }),
  makeExercise({
    id: "paradiddle-facil",
    category: "rudiments",
    level: "Fácil",
    get title() { return translate("paradiddle"); },
    badge: "paradiddle",
    bpm: 80,
    meter: four,
    get section() { return translate("paradiddle"); },
    notes: [120, 78, 108, 70, 120, 78, 108, 70].map((vel, i) => hit(0, i * 0.5, "snare", vel, paradiddle(i))),
  }),
  makeExercise({
    id: "paradiddle-medio",
    category: "rudiments",
    level: "Médio",
    get title() { return translate("paradiddle_miudo"); },
    badge: "paradiddle",
    bpm: 72,
    meter: four,
    get section() { return translate("paradiddle"); },
    notes: [120, 76, 108, 68, 120, 76, 108, 68, 120, 76, 108, 68, 120, 76, 108, 68].map((vel, i) =>
      hit(0, i * 0.25, "snare", vel, paradiddle(i)),
    ),
  }),
  makeExercise({
    id: "flam-facil",
    category: "rudiments",
    level: "Fácil",
    get title() { return translate("flam_macio"); },
    badge: "flam",
    bpm: 70,
    meter: four,
    get section() { return translate("flam"); },
    notes: [0, 1, 2, 3].flatMap((beat, idx) => {
      const main: Hand = alternating(idx);
      const grace: Hand = main === "R" ? "L" : "R";
      return [hit(0, beat, "snare", 42, grace), hit(0, beat + 0.08, "snare", 120, main, grace)];
    }),
  }),
  makeExercise({
    id: "flam-medio",
    category: "rudiments",
    level: "Médio",
    get title() { return translate("flams_nas_colcheias"); },
    badge: "flam",
    bpm: 76,
    meter: four,
    get section() { return translate("flam"); },
    notes: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].flatMap((beat, idx) => {
      const main: Hand = alternating(idx);
      const grace: Hand = main === "R" ? "L" : "R";
      return [hit(0, beat, "snare", 40, grace), hit(0, beat + 0.06, "snare", 116, main, grace)];
    }),
  }),
  makeExercise({
    id: "accent-facil",
    category: "rudiments",
    level: "Fácil",
    get title() { return translate("acentos_no_2_e_no_4"); },
    badge: "acentos",
    bpm: 80,
    meter: four,
    get section() { return translate("acentos"); },
    notes: [70, 122, 70, 122].map((vel, i) => hit(0, i, "snare", vel, alternating(i))),
  }),
  makeExercise({
    id: "accent-medio",
    category: "rudiments",
    level: "Médio",
    get title() { return translate("acentos_e_fantasmas"); },
    badge: "acentos",
    bpm: 88,
    meter: four,
    get section() { return translate("acentos"); },
    notes: steps(0, "snare", 0.5, 4, (i) => (i % 2 === 0 ? 122 : 48), alternating),
  }),
];
