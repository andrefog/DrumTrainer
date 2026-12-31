import { translate } from "../../i18n/runtime";
import { STICKERS } from "../copy";
import { defineModule } from "../factory";
import { cell, hatEighths, layer, rideEighths, rockBackbeat } from "../patterns";
import { LEGACY_DRAFTS } from "./legacy";

const arenaKick = [
  ...hatEighths(),
  cell(0, "kick", { velocity: 114 }),
  cell(0.5, "kick", { velocity: 96 }),
  cell(2, "kick", { velocity: 108 }),
  cell(1, "snare", { hand: "L", velocity: 114 }),
  cell(3, "snare", { hand: "L", velocity: 114 }),
];

/** Billie Jean: tight closed-hat eighths, kick on 1 and 3, dry snare on 2 and 4. */
const billie = [
  ...hatEighths().map((hit) => ({ ...hit, velocity: Number.isInteger(hit.quarter) ? 86 : 64 })),
  cell(0, "kick", { velocity: 112 }),
  cell(2, "kick", { velocity: 110 }),
  cell(1, "snare", { hand: "L", velocity: 118, flags: { accent: true } }),
  cell(3, "snare", { hand: "L", velocity: 118, flags: { accent: true } }),
];

const rideGroove = [
  ...rideEighths(),
  ...rockBackbeat(),
];

const popSync = [
  ...hatEighths(),
  cell(0, "kick", { velocity: 112 }),
  cell(1.5, "kick", { velocity: 100 }),
  cell(2, "kick", { velocity: 108 }),
  cell(1, "snare", { hand: "L", velocity: 114 }),
  cell(3, "snare", { hand: "L", velocity: 114 }),
];

const hatThenRideHats = [...hatEighths(), ...rockBackbeat()];
const hatThenRideRide = [...rideEighths(), ...rockBackbeat()];

/** Intro count: Phil Rudd's tight closed-hat eighths before the riff. */
const backInBlackCount = hatEighths().map((hit) => ({
  ...hit,
  velocity: Number.isInteger(hit.quarter) ? 96 : 78,
}));

/** Back in Black pocket: hats in eighths, kick on 1, 2& and 3, snare on 2 and 4. */
const backInBlack = [
  ...hatEighths(),
  cell(0, "kick", { velocity: 120 }),
  cell(1.5, "kick", { velocity: 108 }),
  cell(2, "kick", { velocity: 116 }),
  cell(1, "snare", { hand: "L", velocity: 124, flags: { accent: true } }),
  cell(3, "snare", { hand: "L", velocity: 124, flags: { accent: true } }),
];

export const MODULE_1 = defineModule(
  {
    id: "m1",
    get title() { return translate("grooves_base"); },
    get description() { return translate("rock_e_pop_em_colcheias_chimbal_bumbo_caixa_e_a_primeira"); },
    order: 2,
    unlockStickerId: STICKERS.unitHats.id,
  },
  [
    LEGACY_DRAFTS["c3-groove"],
    {
      id: "rock-8-facil",
      get title() { return translate("rock_das_colcheias_e_resposta"); },
      get description() { return translate("groove_de_rock_em_colcheias_no_segundo_compasso_o_bumbo_"); },
      badge: "rock",
      bpmMin: 80,
      bpmTarget: 104,
      from: ["rock-8-facil", "rock-8-medio"],
    },
    {
      id: "m1-arena-kick",
      get title() { return translate("bumbo_duplo_no_1_rock_de_arena"); },
      get description() { return translate("dois_bumbos_no_1_e_no_e_do_1_com_o_chimbal_constante"); },
      badge: "arena",
      bpmMin: 76,
      bpmTarget: 108,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(arenaKick)] },
    },
    {
      id: "disco-facil",
      get title() { return translate("pista_de_danca_four_on_the_floor"); },
      get description() { return translate("bumbo_em_todos_os_tempos_caixa_no_2_e_no_4_chimbal_em_co"); },
      badge: "disco",
      bpmMin: 108,
      bpmTarget: 108,
      from: "disco-facil",
    },
    {
      id: "kick-8-medio",
      get title() { return translate("bumbo_nas_colcheias"); },
      get description() { return translate("o_pe_direito_toca_todas_as_colcheias_mantenha_o_pulso_ig"); },
      badge: "bumbo",
      bpmMin: 80,
      bpmTarget: 80,
      from: "kick-8-medio",
    },
    {
      id: "pegada-billie-jean",
      get title() { return translate("pegada_de_musica_billie_jean_groove_principal"); },
      get description() { return translate("chimbal_fechado_em_colcheias_bumbo_no_1_e_no_3_caixa_sec"); },
      badge: "pegada",
      pegada: true,
      bpmMin: 114,
      bpmTarget: 117,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(billie)] },
    },
    {
      id: "kick-sync-medio",
      get title() { return translate("bumbo_no_contratempo"); },
      get description() { return translate("bumbo_no_1_e_nos_contratempos_o_pe_entra_no_meio_do_temp"); },
      badge: "bumbo",
      bpmMin: 88,
      bpmTarget: 88,
      from: "kick-sync-medio",
    },
    {
      id: "m1-ride",
      get title() { return translate("conducao_no_ride"); },
      get description() { return translate("migre_a_mao_direita_do_chimbal_para_o_ride_e_mantenha_o_"); },
      badge: "ride",
      bpmMin: 84,
      bpmTarget: 116,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(rideGroove)] },
    },
    {
      id: "halftime-facil",
      get title() { return translate("meio_tempo_half_time"); },
      get description() { return translate("a_caixa_cai_no_3_o_tempo_parece_mais_largo_o_pulso_conti"); },
      badge: "meio-tempo",
      bpmMin: 76,
      bpmTarget: 92,
      from: ["halftime-facil", "halftime-medio"],
    },
    {
      id: "m1-pop-sync",
      get title() { return translate("groove_pop_com_bumbo_sincopado"); },
      get description() { return translate("bumbo_no_1_no_e_do_2_e_no_3_caixa_firme_no_2_e_no_4"); },
      badge: "pop",
      bpmMin: 90,
      bpmTarget: 116,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(popSync)] },
    },
    {
      id: "m1-hat-ride",
      get title() { return translate("transicao_chimbal_para_ride"); },
      get description() { return translate("dois_compassos_no_chimbal_e_dois_no_ride_sem_tropecar_no"); },
      badge: "ride",
      bpmMin: 85,
      bpmTarget: 110,
      bars: 4,
      chart: {
        kind: "pattern",
        layers: [layer(hatThenRideHats, [0, 1]), layer(hatThenRideRide, [2, 3])],
      },
    },
    {
      id: "pegada-back-in-black",
      get title() { return translate("pegada_de_musica_back_in_black_levada"); },
      get description() { return translate("contagem_no_chimbal_e_levada_cravada_bumbo_no_1_no_e_do_"); },
      badge: "pegada",
      pegada: true,
      bpmMin: 90,
      bpmTarget: 94,
      bars: 4,
      chart: {
        kind: "pattern",
        layers: [layer(backInBlackCount, [0]), layer(backInBlack, [1, 2, 3])],
      },
    },
  ],
);
