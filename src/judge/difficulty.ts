import { translate } from "../i18n/runtime";
export type JudgeDifficultyId = "mamae" | "ninguem" | "baqueta" | "estepario";

export type JudgeDifficultyMeta = {
  id: JudgeDifficultyId;
  level: 1 | 2 | 3 | 4;
  name: string;
  shortName: string;
  description: string;
  badge: string;
};

export const JUDGE_DIFFICULTY_IDS: readonly JudgeDifficultyId[] = [
  "mamae",
  "ninguem",
  "baqueta",
  "estepario",
];

export const DEFAULT_JUDGE_DIFFICULTY: JudgeDifficultyId = "baqueta";

export const JUDGE_DIFFICULTIES: Record<JudgeDifficultyId, JudgeDifficultyMeta> = {
  mamae: {
    id: "mamae",
    level: 1,
    get name() { return translate("orgulho_da_mamae"); },
    get shortName() { return translate("orgulho_da_mamae"); },
    get description() { return translate("qualquer_pad_no_tempo_conta_acertou_o_ritmo_limpou_o_tem"); },
    badge: "💖",
  },
  ninguem: {
    id: "ninguem",
    level: 2,
    get name() { return translate("ninguem_ta_vendo"); },
    get shortName() { return translate("ninguem_ta_vendo"); },
    get description() { return translate("qualquer_pad_vale_mas_precisa_bater_pelo_menos_a_mesma_q"); },
    badge: "👀",
  },
  baqueta: {
    id: "baqueta",
    level: 3,
    get name() { return translate("baqueta_quebrada"); },
    get shortName() { return translate("baqueta_quebrada"); },
    get description() { return translate("pecas_certas_no_tempo_sem_punir_batidas_extras"); },
    badge: "🥁",
  },
  estepario: {
    id: "estepario",
    level: 4,
    get name() { return translate("el_estepario_siberiano"); },
    get shortName() { return translate("el_estepario"); },
    get description() { return translate("tudo_exato_peca_errada_batida_extra_ou_fora_do_lugar_da_"); },
    badge: "🔥",
  },
};

export function isJudgeDifficulty(value: unknown): value is JudgeDifficultyId {
  return value === "mamae" || value === "ninguem" || value === "baqueta" || value === "estepario";
}

export {
  DEFAULT_GHOST_NOTES_PREF,
  GHOST_NOTES_PREFS,
  ghostsAreHidden,
  ghostsAreOptional,
  isGhostNotesPref,
  isOptionalGhostNote,
  parseGhostNotesPref,
  type GhostNotesPref,
} from "./ghostPolicy";
