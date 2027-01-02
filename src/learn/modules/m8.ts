import { translate } from "../../i18n/runtime";
import { defineModule } from "../factory";
import { cell, hatEighths, layer } from "../patterns";

const fiveFour = [
  ...hatEighths(5),
  cell(0, "kick", { velocity: 114 }),
  cell(3, "kick", { velocity: 108 }),
  cell(2, "snare", { hand: "L", velocity: 116 }),
  cell(4, "snare", { hand: "L", velocity: 112 }),
];

const sevenEight = [
  ...[0, 0.5, 1, 1.5, 2, 2.5, 3].map((quarter) =>
    cell(quarter, "hihat", { hand: "R", velocity: quarter === 0 || quarter === 1 || quarter === 2 ? 92 : 70 }),
  ),
  cell(0, "kick", { velocity: 112 }),
  cell(1, "kick", { velocity: 106 }),
  cell(2, "snare", { hand: "L", velocity: 116 }),
];

const linearFunk = [
  cell(0, "hihat", { hand: "R", velocity: 92 }),
  cell(0.25, "snare", { hand: "L", velocity: 70 }),
  cell(0.5, "kick", { velocity: 108 }),
  cell(0.75, "kick", { velocity: 96 }),
  cell(1, "hihat", { hand: "R", velocity: 88 }),
  cell(1.25, "kick", { velocity: 100 }),
  cell(1.5, "snare", { hand: "L", velocity: 116, flags: { accent: true } }),
  cell(1.75, "kick", { velocity: 94 }),
  cell(2, "hihat", { hand: "R", velocity: 92 }),
  cell(2.25, "snare", { hand: "L", velocity: 68 }),
  cell(2.5, "kick", { velocity: 108 }),
  cell(2.75, "kick", { velocity: 96 }),
  cell(3, "hihat", { hand: "R", velocity: 88 }),
  cell(3.25, "kick", { velocity: 100 }),
  cell(3.5, "snare", { hand: "L", velocity: 116, flags: { accent: true } }),
  cell(3.75, "kick", { velocity: 94 }),
];

const linearFill = [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75].map(
  (quarter, i) => {
    const cycle = i % 4;
    if (cycle === 0) return cell(quarter, i < 8 ? "snare" : "tom_a", { hand: "R", velocity: 108 });
    if (cycle === 1) return cell(quarter, i < 8 ? "snare" : "tom_m", { hand: "L", velocity: 100 });
    return cell(quarter, "kick", { velocity: 104 });
  },
);

/**
 * Take Five: extended jazz ride in 5/4 (ding ding-da ding ding-da ding),
 * hat pedal on 2 and 4, kick on 1, ghost-note pickup into beat 5.
 */
const takeFive = [
  cell(0, "ride", { hand: "R", velocity: 98 }),
  cell(1, "ride", { hand: "R", velocity: 90 }),
  cell(1.667, "ride", { hand: "R", velocity: 76 }),
  cell(2, "ride", { hand: "R", velocity: 94 }),
  cell(3, "ride", { hand: "R", velocity: 90 }),
  cell(3.667, "ride", { hand: "R", velocity: 76 }),
  cell(4, "ride", { hand: "R", velocity: 92 }),
  cell(0, "kick", { velocity: 108 }),
  cell(1, "hihat", { velocity: 90, flags: { pedal: true } }),
  cell(3, "hihat", { velocity: 90, flags: { pedal: true } }),
  cell(1.5, "snare", { hand: "L", velocity: 96 }),
  cell(3, "snare", { hand: "L", velocity: 88 }),
  cell(4, "snare", { hand: "L", velocity: 84 }),
  cell(3.333, "snare", { hand: "L", velocity: 42, flags: { ghost: true } }),
  cell(3.667, "snare", { hand: "L", velocity: 40, flags: { ghost: true } }),
];

const thrash = [
  ...[0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((quarter) =>
    cell(quarter, "hihat", { hand: "R", velocity: Number.isInteger(quarter) ? 100 : 78 }),
  ),
  cell(0, "kick", { velocity: 118 }),
  cell(0.5, "kick", { velocity: 108 }),
  cell(1.5, "kick", { velocity: 110 }),
  cell(2, "kick", { velocity: 116 }),
  cell(2.5, "kick", { velocity: 108 }),
  cell(3.5, "kick", { velocity: 110 }),
  cell(1, "snare", { hand: "L", velocity: 122, flags: { accent: true } }),
  cell(3, "snare", { hand: "L", velocity: 122, flags: { accent: true } }),
];

const gallop = [
  ...hatEighths(),
  cell(0, "kick", { velocity: 116 }),
  cell(0.5, "kick", { velocity: 100 }),
  cell(0.75, "kick", { velocity: 104 }),
  cell(1, "snare", { hand: "L", velocity: 118 }),
  cell(2, "kick", { velocity: 116 }),
  cell(2.5, "kick", { velocity: 100 }),
  cell(2.75, "kick", { velocity: 104 }),
  cell(3, "snare", { hand: "L", velocity: 118 }),
];

const doubleKick = [
  ...hatEighths(),
  ...[0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75].map((quarter, i) =>
    cell(quarter, "kick", { velocity: i % 2 === 0 ? 112 : 92 }),
  ),
  cell(1, "snare", { hand: "L", velocity: 116 }),
  cell(3, "snare", { hand: "L", velocity: 116 }),
];

/**
 * Money in 7/4 as 4+3: swung ride, kick on 1, 3, 5 and pickup 7,
 * snare on 2, 4 and 6, crash marking 1 and 7.
 */
const money = [
  ...[0, 0.667, 1, 1.667, 2, 2.667, 3, 3.667, 4, 4.667, 5, 5.667, 6, 6.667].map((quarter) =>
    cell(quarter, "ride", { hand: "R", velocity: Number.isInteger(quarter) ? 92 : 70 }),
  ),
  cell(0, "crash", { hand: "R", velocity: 118 }),
  cell(6, "crash", { hand: "R", velocity: 112 }),
  cell(0, "kick", { velocity: 116 }),
  cell(2, "kick", { velocity: 110 }),
  cell(4, "kick", { velocity: 114 }),
  cell(6, "kick", { velocity: 108 }),
  cell(1, "snare", { hand: "L", velocity: 118, flags: { accent: true } }),
  cell(3, "snare", { hand: "L", velocity: 116 }),
  cell(5, "snare", { hand: "L", velocity: 116 }),
];

/** Painkiller: continuous 16th double-kick, half-open hats, snare backbeat, tom accents. */
const painkiller = [
  ...[0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75].map((quarter, i) =>
    cell(quarter, "kick", { velocity: i % 2 === 0 ? 116 : 100 }),
  ),
  ...[0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((quarter) =>
    cell(quarter, "hihat", { hand: "R", velocity: Number.isInteger(quarter) ? 92 : 74, flags: { open: true } }),
  ),
  cell(1, "snare", { hand: "L", velocity: 122, flags: { accent: true } }),
  cell(3, "snare", { hand: "L", velocity: 122, flags: { accent: true } }),
  cell(0, "crash", { hand: "R", velocity: 120 }),
  cell(2.5, "tom_a", { hand: "R", velocity: 110 }),
  cell(3.5, "surdo", { hand: "L", velocity: 112 }),
];

/** Eagle Fly Free: 16th double-kick under ride eighths, snare on 2 and 4, crash on 1. */
const eagle = [
  cell(0, "crash", { hand: "R", velocity: 122, flags: { accent: true } }),
  ...[0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((quarter) =>
    cell(quarter, "ride", { hand: "R", velocity: Number.isInteger(quarter) ? 96 : 76 }),
  ),
  ...[0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75].map((quarter, i) =>
    cell(quarter, "kick", { velocity: i % 2 === 0 ? 118 : 102 }),
  ),
  cell(1, "snare", { hand: "L", velocity: 122, flags: { accent: true } }),
  cell(3, "snare", { hand: "L", velocity: 122, flags: { accent: true } }),
];

export const MODULE_8 = defineModule(
  {
    id: "m8",
    get title() { return translate("avancado_impares_linear_e_velocidade"); },
    get description() { return translate("n_5_4_7_8_7_4_grooves_lineares_galope_e_metal_rapido"); },
    order: 9,
    unlockStickerId: "sticker-unidade-avancado",
  },
  [
    {
      id: "m8-five-four",
      get title() { return translate("compasso_5_4_agrupamento_3_2"); },
      get description() { return translate("cinco_tempos_grupo_de_3_e_grupo_de_2_sem_perder_o_1"); },
      badge: "5/4",
      bpmMin: 110,
      bpmTarget: 150,
      bars: 4,
      meter: [5, 4],
      chart: { kind: "pattern", layers: [layer(fiveFour)] },
    },
    {
      id: "m8-seven-eight",
      get title() { return translate("compasso_7_8_agrupamento_2_2_3"); },
      get description() { return translate("sete_colcheias_dois_dois_e_tres"); },
      badge: "7/8",
      bpmMin: 100,
      bpmTarget: 136,
      bars: 4,
      meter: [7, 8],
      chart: { kind: "pattern", layers: [layer(sevenEight)] },
    },
    {
      id: "m8-linear-funk",
      get title() { return translate("groove_linear_funk_rlkk_rklk"); },
      get description() { return translate("nenhuma_mao_e_pe_no_mesmo_instante_o_funk_linear"); },
      badge: "linear",
      bpmMin: 80,
      bpmTarget: 112,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(linearFunk)] },
    },
    {
      id: "m8-linear-fill",
      get title() { return translate("virada_linear_rapida_rlkk_nos_tons"); },
      get description() { return translate("rlkk_descendo_pelos_tons_sem_empilhar_golpes"); },
      badge: "linear",
      bpmMin: 90,
      bpmTarget: 132,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(linearFill)] },
    },
    {
      id: "pegada-take-five",
      get title() { return translate("pegada_de_musica_take_five_5_4"); },
      get description() { return translate("ride_de_jazz_em_5_4_pedal_no_2_e_no_4_bumbo_no_1_e_fanta"); },
      badge: "pegada",
      pegada: true,
      bpmMin: 164,
      bpmTarget: 170,
      bars: 4,
      meter: [5, 4],
      chart: { kind: "pattern", layers: [layer(takeFive)] },
    },
    {
      id: "m8-thrash",
      get title() { return translate("thrash_skank_beat_velocidade"); },
      get description() { return translate("chimbal_rapido_bumbo_em_colcheias_e_caixa_cravada"); },
      badge: "thrash",
      bpmMin: 140,
      bpmTarget: 185,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(thrash)] },
    },
    {
      id: "m8-gallop",
      get title() { return translate("galope_de_bumbo_power_metal"); },
      get description() { return translate("bumbo_em_galope_uma_colcheia_e_duas_semicolcheias"); },
      badge: "galope",
      bpmMin: 130,
      bpmTarget: 170,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(gallop)] },
    },
    {
      id: "m8-double-kick",
      get title() { return translate("tapete_de_bumbo_em_semicolcheias_double_kick"); },
      get description() { return translate("o_bumbo_cobre_todas_as_semicolcheias_relaxe_o_tornozelo"); },
      badge: "bumbo",
      bpmMin: 110,
      bpmTarget: 160,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(doubleKick)] },
    },
    {
      id: "pegada-money",
      get title() { return translate("pegada_de_musica_money_7_4"); },
      get description() { return translate("n_7_4_suingado_ride_bumbo_no_1_3_5_e_7_caixa_no_2_4_e_6_"); },
      badge: "pegada",
      pegada: true,
      bpmMin: 120,
      bpmTarget: 124,
      bars: 4,
      meter: [7, 4],
      chart: { kind: "pattern", layers: [layer(money)] },
    },
    {
      id: "pegada-painkiller",
      get title() { return translate("pegada_de_musica_painkiller_entrada"); },
      get description() { return translate("bumbo_duplo_em_semicolcheias_chimbal_meio_aberto_caixa_n"); },
      badge: "pegada",
      pegada: true,
      bpmMin: 100,
      bpmTarget: 103,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(painkiller)] },
    },
    {
      id: "pegada-eagle-fly-free",
      get title() { return translate("pegada_de_musica_eagle_fly_free_power_metal"); },
      get description() { return translate("bumbo_duplo_em_semicolcheias_ride_em_colcheias_crash_no_"); },
      badge: "pegada",
      pegada: true,
      bpmMin: 157,
      bpmTarget: 168,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(eagle)] },
    },
  ],
);
