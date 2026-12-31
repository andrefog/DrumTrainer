import { translate } from "../../i18n/runtime";
import { defineModule } from "../factory";
import { cell, hatEighths, layer, swingHat, swingRide } from "../patterns";

const halfTimeShuffle = [
  ...swingRide(4),
  cell(0, "kick", { velocity: 112 }),
  cell(2, "snare", { hand: "L", velocity: 118, flags: { accent: true } }),
  cell(1.333, "snare", { hand: "L", velocity: 42, flags: { ghost: true } }),
  cell(2.667, "snare", { hand: "L", velocity: 40, flags: { ghost: true } }),
  cell(3.333, "snare", { hand: "L", velocity: 44, flags: { ghost: true } }),
];

const blues128 = [
  ...[0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5].map((quarter, i) =>
    cell(quarter, "ride", { hand: "R", velocity: i % 3 === 0 ? 92 : 70 }),
  ),
  cell(0, "kick", { velocity: 110 }),
  cell(3, "kick", { velocity: 106 }),
  cell(1.5, "snare", { hand: "L", velocity: 114 }),
  cell(4.5, "snare", { hand: "L", velocity: 114 }),
];

const oneDrop = [
  ...hatEighths(),
  cell(2, "kick", { velocity: 114 }),
  cell(2, "snare", { hand: "L", velocity: 116 }),
];

/** Superstition: four-on-the-floor, snare 2 and 4, funky 16th-hat chatter. */
const superstitionHats = [
  cell(0, "hihat", { hand: "R", velocity: 92 }),
  cell(0.5, "hihat", { hand: "R", velocity: 70 }),
  cell(1, "hihat", { hand: "R", velocity: 88 }),
  cell(1.5, "hihat", { hand: "R", velocity: 68 }),
  cell(1.75, "hihat", { hand: "R", velocity: 64 }),
  cell(2, "hihat", { hand: "R", velocity: 90 }),
  cell(2.25, "hihat", { hand: "R", velocity: 62 }),
  cell(2.5, "hihat", { hand: "R", velocity: 70 }),
  cell(3, "hihat", { hand: "R", velocity: 88 }),
  cell(3.5, "hihat", { hand: "R", velocity: 68 }),
  cell(3.75, "hihat", { hand: "R", velocity: 64 }),
];

const superstition = [
  ...superstitionHats,
  cell(0, "kick", { velocity: 116 }),
  cell(1, "kick", { velocity: 112 }),
  cell(2, "kick", { velocity: 114 }),
  cell(3, "kick", { velocity: 112 }),
  cell(1, "snare", { hand: "L", velocity: 120, flags: { accent: true } }),
  cell(1.25, "snare", { hand: "L", velocity: 42, flags: { ghost: true } }),
  cell(2.75, "snare", { hand: "L", velocity: 40, flags: { ghost: true } }),
  cell(3, "snare", { hand: "L", velocity: 120, flags: { accent: true } }),
];

const superstitionTurn = [
  ...superstitionHats.filter((hit) => hit.quarter !== 3.5),
  cell(3.5, "hihat", { hand: "R", velocity: 104, flags: { open: true } }),
  cell(0, "kick", { velocity: 116 }),
  cell(1, "kick", { velocity: 112 }),
  cell(1.75, "kick", { velocity: 100 }),
  cell(2, "kick", { velocity: 114 }),
  cell(3, "kick", { velocity: 112 }),
  cell(3.75, "kick", { velocity: 98 }),
  cell(1, "snare", { hand: "L", velocity: 120, flags: { accent: true } }),
  cell(2.5, "snare", { hand: "L", velocity: 108 }),
  cell(3, "snare", { hand: "L", velocity: 120, flags: { accent: true } }),
];

const jazzRide = [
  cell(0, "ride", { hand: "R", velocity: 96 }),
  cell(1, "ride", { hand: "R", velocity: 88 }),
  cell(1.5, "ride", { hand: "R", velocity: 80 }),
  cell(2, "ride", { hand: "R", velocity: 94 }),
  cell(3, "ride", { hand: "R", velocity: 88 }),
  cell(3.5, "ride", { hand: "R", velocity: 80 }),
  cell(1, "hihat", { velocity: 92, flags: { pedal: true } }),
  cell(3, "hihat", { velocity: 92, flags: { pedal: true } }),
];

const baiao = [
  ...hatEighths(),
  cell(0, "kick", { velocity: 114 }),
  cell(0.75, "kick", { velocity: 96 }),
  cell(2, "kick", { velocity: 110 }),
  cell(1, "snare", { hand: "L", velocity: 100 }),
  cell(2.5, "surdo", { hand: "L", velocity: 108 }),
  cell(3, "snare", { hand: "L", velocity: 112 }),
];

/** Rosanna half-time shuffle on the HI-HAT, ghost notes, Bo Diddley kick. */
const rosanna = [
  ...swingHat(4),
  cell(0, "kick", { velocity: 114 }),
  cell(1.667, "kick", { velocity: 100 }),
  cell(3.667, "kick", { velocity: 98 }),
  cell(2, "snare", { hand: "L", velocity: 120, flags: { accent: true } }),
  cell(0.333, "snare", { hand: "L", velocity: 40, flags: { ghost: true } }),
  cell(1.333, "snare", { hand: "L", velocity: 38, flags: { ghost: true } }),
  cell(2.333, "snare", { hand: "L", velocity: 42, flags: { ghost: true } }),
  cell(2.667, "snare", { hand: "L", velocity: 40, flags: { ghost: true } }),
  cell(3.333, "snare", { hand: "L", velocity: 40, flags: { ghost: true } }),
];

/** Three Little Birds one-drop: empty 1, kick+snare together on 3, hats with offbeat openings. */
const threeBirds = [
  cell(0, "hihat", { hand: "R", velocity: 78 }),
  cell(0.5, "hihat", { hand: "R", velocity: 70, flags: { open: true } }),
  cell(1, "hihat", { hand: "R", velocity: 76 }),
  cell(1.5, "hihat", { hand: "R", velocity: 68, flags: { open: true } }),
  cell(2, "hihat", { hand: "R", velocity: 80 }),
  cell(2.5, "hihat", { hand: "R", velocity: 70, flags: { open: true } }),
  cell(3, "hihat", { hand: "R", velocity: 76 }),
  cell(3.5, "hihat", { hand: "R", velocity: 68, flags: { open: true } }),
  cell(2, "kick", { velocity: 112 }),
  cell(2, "snare", { hand: "L", velocity: 114, flags: { accent: true } }),
];

export const MODULE_5 = defineModule(
  {
    id: "m5",
    get title() { return translate("grooves_por_estilo"); },
    get description() { return translate("funk_shuffle_blues_reggae_bossa_samba_valsa_6_8_jazz_e_b"); },
    order: 6,
    unlockStickerId: "sticker-unidade-estilos",
  },
  [
    {
      id: "funk-facil",
      get title() { return translate("funk_com_fantasminhas_2"); },
      get description() { return translate("chimbal_miudo_bumbo_sincopado_e_fantasmas_na_caixa"); },
      badge: "funk",
      bpmMin: 88,
      bpmTarget: 98,
      from: ["funk-facil", "funk-medio"],
    },
    {
      id: "shuffle-facil",
      get title() { return translate("shuffle_classico"); },
      get description() { return translate("ride_em_tercinas_bumbo_e_caixa_no_lugar_do_rock"); },
      badge: "shuffle",
      bpmMin: 96,
      bpmTarget: 108,
      from: ["shuffle-facil", "shuffle-medio"],
    },
    {
      id: "m5-half-shuffle",
      get title() { return translate("half_time_shuffle_purdie_rosanna"); },
      get description() { return translate("caixa_no_3_fantasmas_no_swing_e_bumbo_no_1"); },
      badge: "shuffle",
      bpmMin: 76,
      bpmTarget: 96,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(halfTimeShuffle)] },
    },
    {
      id: "m5-blues-128",
      get title() { return translate("blues_lento_em_12_8"); },
      get description() { return translate("doze_colcheias_no_ride_caixa_no_4_e_no_10"); },
      badge: "12/8",
      bpmMin: 56,
      bpmTarget: 76,
      bars: 4,
      meter: [12, 8],
      chart: { kind: "pattern", layers: [layer(blues128)] },
    },
    {
      id: "m5-one-drop",
      get title() { return translate("reggae_one_drop"); },
      get description() { return translate("o_tempo_1_fica_vazio_bumbo_e_caixa_caem_juntos_no_3"); },
      badge: "reggae",
      bpmMin: 70,
      bpmTarget: 88,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(oneDrop)] },
    },
    {
      id: "bossa-facil",
      get title() { return translate("bossa_nova_no_kit"); },
      get description() { return translate("ride_leve_bumbo_e_caixa_macia_sem_pesar_a_mao"); },
      badge: "bossa",
      bpmMin: 112,
      bpmTarget: 124,
      from: ["bossa-facil", "bossa-medio"],
    },
    {
      id: "pegada-superstition",
      get title() { return translate("pegada_de_musica_superstition_funk"); },
      get description() { return translate("bumbo_nos_quatro_tempos_chimbal_funk_em_semicolcheias_ca"); },
      badge: "pegada",
      pegada: true,
      bpmMin: 98,
      bpmTarget: 101,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(superstition, [0, 1, 2]), layer(superstitionTurn, [3])] },
    },
    {
      id: "samba-facil",
      get title() { return translate("samba_basico_no_kit"); },
      get description() { return translate("telecoteco_na_caixa_bumbo_no_2_e_no_4_chimbal_em_colchei"); },
      badge: "samba",
      bpmMin: 96,
      bpmTarget: 108,
      from: ["samba-facil", "samba-medio"],
    },
    {
      id: "valsa-facil",
      get title() { return translate("valsa_em_3_4"); },
      get description() { return translate("tres_tempos_bumbo_no_1_caixa_no_2_e_no_3"); },
      badge: "valsa",
      bpmMin: 96,
      bpmTarget: 120,
      meter: [3, 4],
      from: ["valsa-facil", "valsa-medio"],
    },
    {
      id: "seis-facil",
      get title() { return translate("balada_em_6_8"); },
      get description() { return translate("dois_tempos_grandes_cada_um_com_tres_colcheias"); },
      badge: "6/8",
      bpmMin: 84,
      bpmTarget: 104,
      meter: [6, 8],
      from: ["seis-facil", "seis-medio"],
    },
    {
      id: "m5-jazz-ride",
      get title() { return translate("swing_jazz_ride_pattern"); },
      get description() { return translate("o_desenho_classico_do_ride_com_o_pedal_do_chimbal_no_2_e"); },
      badge: "jazz",
      bpmMin: 100,
      bpmTarget: 140,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(jazzRide)] },
    },
    {
      id: "m5-baiao",
      get title() { return translate("baiao_groove_latino"); },
      get description() { return translate("bumbo_no_1_e_no_a_do_1_surdo_no_meio_caixa_respondendo"); },
      get badge() { return translate("baiao"); },
      bpmMin: 96,
      bpmTarget: 120,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(baiao)] },
    },
    {
      id: "pegada-rosanna",
      get title() { return translate("pegada_de_musica_rosanna_half_time_shuffle"); },
      get description() { return translate("half_time_shuffle_no_chimbal_nao_no_ride_caixa_no_3_fant"); },
      badge: "pegada",
      pegada: true,
      bpmMin: 82,
      bpmTarget: 86,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(rosanna)] },
    },
    {
      id: "pegada-three-little-birds",
      get title() { return translate("pegada_de_musica_three_little_birds_one_drop"); },
      get description() { return translate("one_drop_o_tempo_1_fica_vazio_bumbo_e_caixa_caem_juntos_"); },
      badge: "pegada",
      pegada: true,
      bpmMin: 72,
      bpmTarget: 74,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(threeBirds)] },
    },
  ],
);
