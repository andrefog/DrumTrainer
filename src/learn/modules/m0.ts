import { translate } from "../../i18n/runtime";
import { STICKERS } from "../copy";
import { defineModule } from "../factory";
import { cell, layer } from "../patterns";
import { LEGACY_DRAFTS } from "./legacy";

const rlrlKit = [
  cell(0, "snare", { hand: "R" }),
  cell(0.5, "snare", { hand: "L" }),
  cell(1, "tom_a", { hand: "R" }),
  cell(1.5, "tom_a", { hand: "L" }),
  cell(2, "tom_m", { hand: "R" }),
  cell(2.5, "tom_m", { hand: "L" }),
  cell(3, "surdo", { hand: "R" }),
  cell(3.5, "surdo", { hand: "L" }),
];

/** We Will Rock You: two eighth-note stomps, then the clap — boom-boom-clap. */
const stompClap = [
  cell(0, "kick", { velocity: 118 }),
  cell(0.5, "kick", { velocity: 114 }),
  cell(1, "snare", { hand: "L", velocity: 124, flags: { accent: true } }),
  cell(2, "kick", { velocity: 118 }),
  cell(2.5, "kick", { velocity: 114 }),
  cell(3, "snare", { hand: "L", velocity: 124, flags: { accent: true } }),
];

/** Seven Nation Army verse: kick + floor tom on every quarter, hat chick on the foot. */
const nationVerse = [0, 1, 2, 3].flatMap((beat) => [
  cell(beat, "kick", { velocity: 116 }),
  cell(beat, "surdo", { hand: "R", velocity: 112 }),
  cell(beat, "hihat", { velocity: 78, flags: { pedal: true } }),
]);

/** Chorus opens the backbeat: snare on 2 and 4, crash on 1, kick still four-on-the-floor. */
const nationChorus = [
  cell(0, "crash", { hand: "R", velocity: 122, flags: { accent: true } }),
  cell(0, "kick", { velocity: 118 }),
  cell(1, "kick", { velocity: 114 }),
  cell(1, "snare", { hand: "L", velocity: 122, flags: { accent: true } }),
  cell(2, "kick", { velocity: 116 }),
  cell(3, "kick", { velocity: 114 }),
  cell(3, "snare", { hand: "L", velocity: 122, flags: { accent: true } }),
  cell(3.5, "hihat", { hand: "R", velocity: 96, flags: { open: true } }),
];

export const MODULE_0 = defineModule(
  {
    id: "m0",
    get title() { return translate("primeiros_passos"); },
    get description() { return translate("pulso_caixa_bumbo_e_o_primeiro_encontro_com_o_kit"); },
    order: 1,
    unlockStickerId: null,
  },
  [
    LEGACY_DRAFTS["c1-pulso"],
    LEGACY_DRAFTS["c1-colcheias"],
    LEGACY_DRAFTS["c1-pausas"],
    LEGACY_DRAFTS["c1-acentos"],
    {
      id: "m0-rlrl",
      get title() { return translate("alternancia_de_maos_rlrl_no_kit"); },
      get description() { return translate("alterne_d_e_entre_caixa_e_tons_sem_cruzar_as_baquetas"); },
      badge: "rlrl",
      bpmMin: 60,
      bpmTarget: 90,
      bars: 2,
      chart: { kind: "pattern", layers: [layer(rlrlKit)] },
    },
    {
      id: "pegada-we-will-rock-you",
      get title() { return translate("pegada_de_musica_we_will_rock_you_batida_de_palmas_no_ki"); },
      get description() { return translate("bumbo_bumbo_caixa_em_colcheias_o_stomp_stomp_clap_sem_ch"); },
      badge: "pegada",
      pegada: true,
      bpmMin: 78,
      bpmTarget: 81,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(stompClap)] },
    },
    {
      id: "kick-pulse-facil",
      get title() { return translate("bumbo_no_pulso"); },
      get description() { return translate("um_bumbo_em_cada_tempo_o_pe_marca_o_chao_junto_com_o_met"); },
      badge: "bumbo",
      stickerId: STICKERS.bumbo.id,
      bpmMin: 76,
      bpmTarget: 76,
      from: "kick-pulse-facil",
    },
    LEGACY_DRAFTS["c2-dupla"],
    {
      id: "kick-snare-facil",
      get title() { return translate("bumbo_e_caixa_em_loop"); },
      get description() { return translate("bumbo_no_1_e_no_3_caixa_no_2_e_no_4_sem_chimbal_ainda"); },
      get badge() { return translate("independencia"); },
      bpmMin: 76,
      bpmTarget: 76,
      from: "kick-snare-facil",
    },
    LEGACY_DRAFTS["c3-chimbal"],
    {
      id: "pegada-seven-nation-army",
      get title() { return translate("pegada_de_musica_seven_nation_army_bumbo_marchado"); },
      get description() { return translate("bumbo_e_surdo_juntos_em_cada_tempo_no_refrao_a_caixa_ent"); },
      badge: "pegada",
      pegada: true,
      bpmMin: 120,
      bpmTarget: 124,
      bars: 4,
      chart: {
        kind: "pattern",
        layers: [layer(nationVerse, [0, 1]), layer(nationChorus, [2, 3])],
      },
    },
  ],
);
