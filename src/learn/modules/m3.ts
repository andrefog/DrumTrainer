import { translate } from "../../i18n/runtime";
import { defineModule } from "../factory";
import { altHands, cell, hatEighths, hatSixteenths, layer, rockBackbeat } from "../patterns";

const oneHand16 = [
  ...hatSixteenths(4, false),
  ...rockBackbeat(),
];

const kickEA = [
  ...hatEighths(),
  cell(0, "kick", { velocity: 112 }),
  cell(0.75, "kick", { velocity: 92 }),
  cell(1.5, "kick", { velocity: 96 }),
  cell(2, "kick", { velocity: 110 }),
  cell(2.75, "kick", { velocity: 92 }),
  cell(3.5, "kick", { velocity: 96 }),
  cell(1, "snare", { hand: "L", velocity: 114 }),
  cell(3, "snare", { hand: "L", velocity: 114 }),
];

const displacedSnare = [
  ...hatSixteenths(),
  cell(0, "kick", { velocity: 112 }),
  cell(2, "kick", { velocity: 108 }),
  cell(1.25, "snare", { hand: "L", velocity: 116 }),
  cell(3.25, "snare", { hand: "L", velocity: 116 }),
];

/**
 * Walk This Way intro: open-hat bark on 1, closed eighths after,
 * kick on 1, 2a, 3 and 3&, snare on 2 and 4.
 */
const walkIntro = [
  cell(0, "hihat", { hand: "R", velocity: 112, flags: { open: true, accent: true } }),
  cell(0, "kick", { velocity: 118 }),
  cell(0.5, "hihat", { hand: "R", velocity: 78 }),
  cell(1, "hihat", { hand: "R", velocity: 90 }),
  cell(1, "snare", { hand: "L", velocity: 122, flags: { accent: true } }),
  cell(1.5, "hihat", { hand: "R", velocity: 74 }),
  cell(1.75, "kick", { velocity: 104 }),
  cell(2, "hihat", { hand: "R", velocity: 92 }),
  cell(2, "kick", { velocity: 116 }),
  cell(2.5, "hihat", { hand: "R", velocity: 76 }),
  cell(2.5, "kick", { velocity: 108 }),
  cell(3, "hihat", { hand: "R", velocity: 90 }),
  cell(3, "snare", { hand: "L", velocity: 122, flags: { accent: true } }),
  cell(3.5, "hihat", { hand: "R", velocity: 74 }),
];

const fill16 = [
  ...hatEighths().slice(0, 4),
  cell(0, "kick"),
  cell(1, "snare", { hand: "L" }),
  ...[2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75].map((quarter, i) =>
    cell(quarter, i < 4 ? "snare" : i < 6 ? "tom_a" : "surdo", { hand: altHands(i), velocity: 96 + i * 2 }),
  ),
];

const movingAccents = hatSixteenths().map((hit, i) => ({
  ...hit,
  velocity: i % 4 === 1 ? 118 : 64,
  flags: i % 4 === 1 ? { accent: true } : undefined,
}));

const groove16Fill = [
  ...hatSixteenths(),
  cell(0, "kick", { velocity: 114 }),
  cell(0.5, "kick", { velocity: 96 }),
  cell(2, "kick", { velocity: 110 }),
  cell(1, "snare", { hand: "L", velocity: 116 }),
  cell(3, "snare", { hand: "L", velocity: 116 }),
];

const groove16FillBar = [
  cell(0, "snare", { hand: "R", velocity: 104 }),
  cell(0.25, "snare", { hand: "L", velocity: 100 }),
  cell(0.5, "tom_a", { hand: "R", velocity: 108 }),
  cell(0.75, "tom_a", { hand: "L", velocity: 108 }),
  cell(1, "tom_m", { hand: "R", velocity: 112 }),
  cell(1.25, "tom_m", { hand: "L", velocity: 112 }),
  cell(1.5, "surdo", { hand: "R", velocity: 116 }),
  cell(1.75, "surdo", { hand: "L", velocity: 118 }),
  cell(2, "crash", { hand: "R", velocity: 122 }),
  cell(2, "kick", { velocity: 116 }),
  cell(3, "snare", { hand: "L", velocity: 116 }),
];

/** Everlong verse: alternating 16th hats, snare on 2 and 4, kick on 1&, 3 and 3&. */
const everlong = [
  ...hatSixteenths(),
  cell(0.5, "kick", { velocity: 112 }),
  cell(2, "kick", { velocity: 116 }),
  cell(2.5, "kick", { velocity: 108 }),
  cell(1, "snare", { hand: "L", velocity: 122, flags: { accent: true } }),
  cell(3, "snare", { hand: "L", velocity: 122, flags: { accent: true } }),
];

const everlongTurn = [
  ...everlong.filter((hit) => hit.quarter < 3.5),
  cell(3.5, "snare", { hand: "R", velocity: 110 }),
  cell(3.75, "snare", { hand: "L", velocity: 114 }),
];

export const MODULE_3 = defineModule(
  {
    id: "m3",
    get title() { return translate("semicolcheias_e_controle_de_maos"); },
    get description() { return translate("chimbal_miudo_bumbo_nos_e_e_a_caixa_deslocada_e_resisten"); },
    order: 4,
    unlockStickerId: "sticker-unidade-16",
  },
  [
    {
      id: "rock-16-facil",
      get title() { return translate("chimbal_em_semicolcheias_com_2_maos"); },
      get description() { return translate("as_duas_maos_se_revezam_no_chimbal_a_caixa_continua_no_2"); },
      badge: "semicolcheias",
      bpmMin: 72,
      bpmTarget: 96,
      from: ["rock-16-facil", "rock-16-medio"],
    },
    {
      id: "m3-hat-1hand",
      get title() { return translate("chimbal_em_semicolcheias_com_1_mao"); },
      get description() { return translate("so_a_mao_direita_no_chimbal_em_semicolcheias_sem_perder_"); },
      badge: "semicolcheias",
      bpmMin: 68,
      bpmTarget: 92,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(oneHand16)] },
    },
    {
      id: "m3-kick-ea",
      get title() { return translate("bumbo_nas_semicolcheias_e_e_a"); },
      get description() { return translate("o_bumbo_entra_no_e_e_no_a_enquanto_o_chimbal_segue_em_co"); },
      badge: "bumbo",
      bpmMin: 72,
      bpmTarget: 96,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(kickEA)] },
    },
    {
      id: "m3-snare-shift",
      get title() { return translate("caixa_deslocada_em_semicolcheias"); },
      get description() { return translate("a_caixa_sai_do_2_e_do_4_e_cai_no_e_seguinte"); },
      badge: "deslocada",
      bpmMin: 76,
      bpmTarget: 100,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(displacedSnare)] },
    },
    {
      id: "pegada-walk-this-way",
      get title() { return translate("pegada_de_musica_walk_this_way_intro"); },
      get description() { return translate("chimbal_aberto_no_1_bumbo_no_1_no_a_do_2_no_3_e_no_e_do_"); },
      badge: "pegada",
      pegada: true,
      bpmMin: 106,
      bpmTarget: 109,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(walkIntro)] },
    },
    {
      id: "m3-fill-16",
      get title() { return translate("viradas_em_semicolcheias_4_por_tempo"); },
      get description() { return translate("quatro_golpes_por_tempo_na_virada_descendo_da_caixa_para"); },
      badge: "virada",
      bpmMin: 72,
      bpmTarget: 104,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(fill16)] },
    },
    {
      id: "m3-moving-accents",
      get title() { return translate("acentos_moveis_em_semicolcheias"); },
      get description() { return translate("o_acento_anda_pelo_chimbal_agora_no_e_sem_acelerar_o_pul"); },
      badge: "acentos",
      bpmMin: 68,
      bpmTarget: 96,
      bars: 2,
      chart: { kind: "pattern", layers: [layer(movingAccents)] },
    },
    {
      id: "m3-groove-16-fill",
      get title() { return translate("groove_16th_com_bumbo_duplo_e_virada"); },
      get description() { return translate("groove_em_semicolcheias_com_bumbo_duplo_e_uma_virada_no_"); },
      badge: "groove",
      bpmMin: 80,
      bpmTarget: 104,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(groove16Fill, [0, 1, 2]), layer(groove16FillBar, [3])] },
    },
    {
      id: "pegada-everlong",
      get title() { return translate("pegada_de_musica_everlong_resistencia"); },
      get description() { return translate("chimbal_em_semicolcheias_rlrl_caixa_no_2_e_no_4_bumbo_no"); },
      badge: "pegada",
      pegada: true,
      bpmMin: 150,
      bpmTarget: 158,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(everlong, [0, 1, 2]), layer(everlongTurn, [3])] },
    },
  ],
);
