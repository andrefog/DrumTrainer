import { translate } from "../../i18n/runtime";
import { defineModule } from "../factory";
import { cell, hatEighths, layer, rideEighths } from "../patterns";

const footOstinato = [
  cell(0, "kick", { velocity: 112 }),
  cell(0.5, "hihat", { velocity: 92, flags: { pedal: true } }),
  cell(1, "kick", { velocity: 108 }),
  cell(1.5, "hihat", { velocity: 92, flags: { pedal: true } }),
  cell(2, "kick", { velocity: 112 }),
  cell(2.5, "hihat", { velocity: 92, flags: { pedal: true } }),
  cell(3, "kick", { velocity: 108 }),
  cell(3.5, "hihat", { velocity: 92, flags: { pedal: true } }),
  cell(1, "snare", { hand: "L", velocity: 110 }),
  cell(3, "snare", { hand: "L", velocity: 110 }),
];

const sambaFeet = [
  cell(0, "kick", { velocity: 108 }),
  cell(0.5, "hihat", { velocity: 88, flags: { pedal: true } }),
  cell(1, "kick", { velocity: 112 }),
  cell(1.5, "hihat", { velocity: 88, flags: { pedal: true } }),
  cell(2, "kick", { velocity: 104 }),
  cell(2.5, "hihat", { velocity: 88, flags: { pedal: true } }),
  cell(3, "kick", { velocity: 112 }),
  cell(3.5, "hihat", { velocity: 88, flags: { pedal: true } }),
  cell(0.5, "snare", { hand: "L", velocity: 86 }),
  cell(1.5, "snare", { hand: "R", velocity: 80 }),
  cell(2, "snare", { hand: "L", velocity: 112, flags: { accent: true } }),
  cell(3.5, "snare", { hand: "R", velocity: 84 }),
];

/**
 * Chop Suey verse: half-open quarter hats, kick and snare on the downbeat
 * and the "a" of each beat — the 16th-note gallop, not an eighth-note +.
 */
const chopVerse = [
  ...[0, 1, 2, 3].map((beat) => cell(beat, "hihat", { hand: "R", velocity: 96, flags: { open: true } })),
  cell(0, "kick", { velocity: 118 }),
  cell(0.75, "kick", { velocity: 108 }),
  cell(1, "snare", { hand: "L", velocity: 122, flags: { accent: true } }),
  cell(1.75, "snare", { hand: "R", velocity: 110 }),
  cell(2, "kick", { velocity: 116 }),
  cell(2.75, "kick", { velocity: 108 }),
  cell(3, "snare", { hand: "L", velocity: 122, flags: { accent: true } }),
  cell(3.75, "snare", { hand: "R", velocity: 112 }),
];

const chopChorus = [
  ...[0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75].map((quarter, i) =>
    cell(quarter, "ride", { hand: "R", velocity: i % 4 === 0 ? 100 : 74 }),
  ),
  cell(0, "kick", { velocity: 116 }),
  cell(0.75, "kick", { velocity: 104 }),
  cell(2, "kick", { velocity: 114 }),
  cell(2.75, "kick", { velocity: 104 }),
  cell(1, "snare", { hand: "L", velocity: 120, flags: { accent: true } }),
  cell(3, "snare", { hand: "L", velocity: 120, flags: { accent: true } }),
  cell(0, "crash", { hand: "R", velocity: 118 }),
];

const kickPerm = [
  ...hatEighths(),
  cell(0, "kick", { velocity: 112 }),
  cell(0.25, "kick", { velocity: 90 }),
  cell(0.75, "kick", { velocity: 92 }),
  cell(1.5, "kick", { velocity: 96 }),
  cell(2.25, "kick", { velocity: 94 }),
  cell(3, "kick", { velocity: 108 }),
  cell(1, "snare", { hand: "L", velocity: 114 }),
  cell(3, "snare", { hand: "L", velocity: 114 }),
];

const displacedBackbeat = [
  ...hatEighths(),
  cell(0, "kick", { velocity: 112 }),
  cell(2, "kick", { velocity: 108 }),
  cell(1.5, "snare", { hand: "L", velocity: 116 }),
  cell(3.5, "snare", { hand: "L", velocity: 116 }),
];

const jazzComping = [
  ...rideEighths().filter((_, i) => i % 2 === 0 || i === 3 || i === 7),
  cell(1, "hihat", { velocity: 90, flags: { pedal: true } }),
  cell(3, "hihat", { velocity: 90, flags: { pedal: true } }),
  cell(0.5, "snare", { hand: "L", velocity: 70 }),
  cell(2.5, "kick", { velocity: 88 }),
  cell(3.5, "snare", { hand: "L", velocity: 76 }),
];

/**
 * Steve Gadd linear 16ths: kick+hat chick on 1, left-hand hats, snare,
 * kick pickups into 3, floor tom on bar 1 beat 3, toms + 32nd doubles on bar 2.
 */
const fiftyWaysBar1 = [
  cell(0, "kick", { velocity: 112 }),
  cell(0, "hihat", { velocity: 86, flags: { pedal: true } }),
  cell(0.25, "hihat", { hand: "L", velocity: 78 }),
  cell(0.5, "snare", { hand: "R", velocity: 96 }),
  cell(0.75, "hihat", { velocity: 84, flags: { pedal: true } }),
  cell(1, "hihat", { hand: "L", velocity: 80 }),
  cell(1.25, "snare", { hand: "R", velocity: 108, flags: { accent: true } }),
  cell(1.5, "hihat", { hand: "L", velocity: 76 }),
  cell(1.75, "kick", { velocity: 104 }),
  cell(2, "kick", { velocity: 114 }),
  cell(2, "surdo", { hand: "R", velocity: 110 }),
  cell(2.25, "hihat", { hand: "L", velocity: 78 }),
  cell(2.5, "snare", { hand: "R", velocity: 100 }),
  cell(2.75, "hihat", { hand: "L", velocity: 76 }),
  cell(3, "hihat", { hand: "L", velocity: 82 }),
  cell(3.125, "hihat", { hand: "L", velocity: 74 }),
  cell(3.25, "snare", { hand: "R", velocity: 112, flags: { accent: true } }),
  cell(3.5, "snare", { hand: "R", velocity: 100 }),
  cell(3.625, "snare", { hand: "R", velocity: 92 }),
  cell(3.75, "snare", { hand: "L", velocity: 96 }),
  cell(3.875, "snare", { hand: "L", velocity: 98 }),
];

const fiftyWaysBar2 = [
  ...fiftyWaysBar1.filter((hit) => hit.quarter < 2),
  cell(2, "kick", { velocity: 114 }),
  cell(2.25, "hihat", { hand: "L", velocity: 78 }),
  cell(2.5, "snare", { hand: "R", velocity: 100 }),
  cell(2.75, "hihat", { hand: "L", velocity: 76 }),
  cell(3, "surdo", { hand: "R", velocity: 116, flags: { accent: true } }),
  cell(3, "tom_m", { hand: "L", velocity: 112 }),
  cell(3.5, "snare", { hand: "R", velocity: 104 }),
  cell(3.625, "snare", { hand: "R", velocity: 96 }),
  cell(3.75, "snare", { hand: "L", velocity: 100 }),
  cell(3.875, "snare", { hand: "L", velocity: 102 }),
];

export const MODULE_7 = defineModule(
  {
    id: "m7",
    get title() { return translate("independencia_e_coordenacao_avancada"); },
    get description() { return translate("pes_em_ostinato_samba_bumbo_em_semicolcheias_e_jazz_a_qu"); },
    order: 8,
    unlockStickerId: "sticker-unidade-independencia",
  },
  [
    {
      id: "kick-snare-medio",
      get title() { return translate("pes_e_caixa_independencia_inicial"); },
      get description() { return translate("bumbo_em_colcheias_com_a_caixa_no_2_e_no_4"); },
      get badge() { return translate("independencia"); },
      bpmMin: 92,
      bpmTarget: 92,
      from: "kick-snare-medio",
    },
    {
      id: "m7-foot-ostinato",
      get title() { return translate("ostinato_de_pes_bumbo_chimbal_alternados"); },
      get description() { return translate("bumbo_e_pedal_do_chimbal_se_revezam_enquanto_a_caixa_seg"); },
      get badge() { return translate("pes_2"); },
      bpmMin: 76,
      bpmTarget: 104,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(footOstinato)] },
    },
    {
      id: "m7-samba-feet",
      get title() { return translate("ostinato_de_samba_nos_pes_melodia_na_caixa"); },
      get description() { return translate("os_pes_repetem_o_samba_a_caixa_desenha_a_melodia_por_cim"); },
      badge: "samba",
      bpmMin: 84,
      bpmTarget: 112,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(sambaFeet)] },
    },
    {
      id: "pegada-chop-suey-verso",
      get title() { return translate("pegada_de_musica_chop_suey_groove_do_verso"); },
      get description() { return translate("chimbal_meio_aberto_em_seminimas_bumbo_e_caixa_no_tempo_"); },
      badge: "pegada",
      pegada: true,
      bpmMin: 124,
      bpmTarget: 127,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(chopVerse, [0, 1]), layer(chopChorus, [2, 3])] },
    },
    {
      id: "m7-kick-perm",
      get title() { return translate("permutacoes_de_semicolcheias_no_bumbo"); },
      get description() { return translate("o_bumbo_visita_o_1_o_e_o_a_e_outros_cantos_do_tempo"); },
      badge: "bumbo",
      bpmMin: 76,
      bpmTarget: 100,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(kickPerm)] },
    },
    {
      id: "m7-displaced-backbeat",
      get title() { return translate("deslocamento_de_caixa_backbeat_deslocado"); },
      get description() { return translate("a_caixa_sai_do_2_e_do_4_e_cai_no_contratempo_seguinte"); },
      badge: "deslocada",
      bpmMin: 80,
      bpmTarget: 108,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(displacedBackbeat)] },
    },
    {
      id: "m7-jazz-comping",
      get title() { return translate("independencia_4_membros_comping_no_jazz"); },
      get description() { return translate("ride_pedal_no_2_e_4_e_conversas_leves_de_bumbo_e_caixa"); },
      badge: "jazz",
      bpmMin: 96,
      bpmTarget: 130,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(jazzComping)] },
    },
    {
      id: "pegada-50-ways",
      get title() { return translate("pegada_de_musica_50_ways_to_leave_your_lover_marcha"); },
      get description() { return translate("groove_linear_de_steve_gadd_chimbal_de_mao_e_de_pe_caixa"); },
      badge: "pegada",
      pegada: true,
      bpmMin: 100,
      bpmTarget: 102,
      bars: 4,
      chart: {
        kind: "pattern",
        layers: [layer(fiftyWaysBar1, [0, 2]), layer(fiftyWaysBar2, [1, 3])],
      },
    },
  ],
);
