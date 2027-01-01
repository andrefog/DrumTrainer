import { translate } from "../../i18n/runtime";
import { defineModule } from "../factory";
import { altHands, cell, hatEighths, layer, rideEighths, rockBackbeat, sixteenthTripletOffsets } from "../patterns";

const hatBark = [
  ...hatEighths().filter((hit) => hit.quarter !== 3.5),
  cell(3.5, "hihat", { hand: "R", velocity: 108, flags: { open: true } }),
  ...rockBackbeat(),
];

/**
 * You Could Be Mine intro: 16th-note quad around the toms, kick on every quarter,
 * snare accents answering the toms — not a slow descending scale.
 */
const mineIntro = [
  ...[0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75].map((quarter, i) => {
    const lane = i < 4 ? "tom_a" : i < 8 ? "tom_m" : i < 12 ? "surdo" : i < 14 ? "tom_a" : "tom_m";
    return cell(quarter, lane, { hand: altHands(i), velocity: i % 4 === 0 ? 118 : 104 });
  }),
  cell(0, "kick", { velocity: 116 }),
  cell(1, "kick", { velocity: 114 }),
  cell(2, "kick", { velocity: 116 }),
  cell(3, "kick", { velocity: 114 }),
  cell(1, "snare", { hand: "L", velocity: 120, flags: { accent: true } }),
  cell(3, "snare", { hand: "L", velocity: 120, flags: { accent: true } }),
];

const mineGroove = [
  cell(0, "crash", { hand: "R", velocity: 122 }),
  ...hatEighths().slice(1),
  cell(0, "kick", { velocity: 118 }),
  cell(1.5, "kick", { velocity: 108 }),
  cell(2, "kick", { velocity: 114 }),
  cell(1, "snare", { hand: "L", velocity: 122, flags: { accent: true } }),
  cell(3, "snare", { hand: "L", velocity: 122, flags: { accent: true } }),
];

const sloshy = [
  ...[0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((quarter) =>
    cell(quarter, "hihat", { hand: "R", velocity: Number.isInteger(quarter) ? 86 : 78, flags: { open: true } }),
  ),
  ...rockBackbeat(),
];

const ghosts = [
  ...hatEighths(),
  cell(0, "kick", { velocity: 112 }),
  cell(2, "kick", { velocity: 108 }),
  cell(1, "snare", { hand: "L", velocity: 118, flags: { accent: true } }),
  cell(1.5, "snare", { hand: "L", velocity: 44, flags: { ghost: true } }),
  cell(2.5, "snare", { hand: "L", velocity: 42, flags: { ghost: true } }),
  cell(3, "snare", { hand: "L", velocity: 118, flags: { accent: true } }),
  cell(3.5, "snare", { hand: "L", velocity: 44, flags: { ghost: true } }),
];

const ridePedal = [
  ...rideEighths(),
  cell(1, "hihat", { velocity: 96, flags: { pedal: true } }),
  cell(3, "hihat", { velocity: 96, flags: { pedal: true } }),
  cell(0, "kick", { velocity: 110 }),
  cell(2, "kick", { velocity: 106 }),
  cell(1, "snare", { hand: "L", velocity: 112 }),
  cell(3, "snare", { hand: "L", velocity: 112 }),
];

const verseDyn = [
  ...hatEighths().map((hit) => ({ ...hit, velocity: 64 })),
  cell(0, "kick", { velocity: 90 }),
  cell(2, "kick", { velocity: 86 }),
  cell(1, "snare", { hand: "L", velocity: 84 }),
  cell(3, "snare", { hand: "L", velocity: 84 }),
];

const chorusDyn = [
  cell(0, "crash", { hand: "R", velocity: 122 }),
  cell(0, "kick", { velocity: 118 }),
  ...hatEighths().slice(1),
  cell(1, "snare", { hand: "L", velocity: 120, flags: { accent: true } }),
  cell(2, "kick", { velocity: 114 }),
  cell(3, "snare", { hand: "L", velocity: 120, flags: { accent: true } }),
];

/**
 * Come Together intro/verse lick: ride+kick eighths on 1, hi-hat ruff on 2,
 * 16th-triplet tom run, then high-tom/floor-tom ruff on 4.
 */
const comeTogether = (() => {
  const trip = sixteenthTripletOffsets();
  const cells = [
    cell(0, "ride", { hand: "R", velocity: 100 }),
    cell(0, "kick", { velocity: 112 }),
    cell(0.5, "ride", { hand: "R", velocity: 88 }),
    cell(0.5, "kick", { velocity: 104 }),
  ];
  const hatHands: Array<"L" | "R"> = ["L", "R", "L", "R"];
  [trip[0], trip[1], trip[2], 0.5].forEach((offset, i) => {
    cells.push(cell(1 + offset, "hihat", { hand: hatHands[i], velocity: i === 3 ? 108 : 78 }));
  });
  trip.forEach((offset, i) => {
    cells.push(cell(2 + offset, i === 5 ? "tom_m" : "tom_a", { hand: hatHands[i % 2], velocity: i === 5 ? 110 : 96 }));
  });
  const ruffLanes = ["tom_a", "surdo", "tom_a", "surdo"] as const;
  [trip[0], trip[1], trip[2], 0.5].forEach((offset, i) => {
    cells.push(
      cell(3 + offset, ruffLanes[i], {
        hand: hatHands[i],
        velocity: i === 3 ? 118 : 94,
        flags: i === 3 ? { accent: true } : undefined,
      }),
    );
  });
  return cells;
})();

/**
 * Sunday Bloody Sunday: RLRL 16ths moving between hat and snare,
 * kick on every quarter, open-hat bark on 4&.
 * Snare accents: 1, 1a, 2&, 3, 4 plus the two-note pickups.
 */
const sundayMarch = (() => {
  const snareAt = new Set([0, 0.75, 1.5, 2, 3, 3.75]);
  const cells = [0, 1, 2, 3].map((beat) => cell(beat, "kick", { velocity: 114 }));
  for (let i = 0; i < 16; i += 1) {
    const quarter = i * 0.25;
    const hand = altHands(i);
    if (snareAt.has(quarter)) {
      cells.push(
        cell(quarter, "snare", {
          hand,
          velocity: quarter === 0 || quarter === 2 || quarter === 3 ? 120 : 108,
          flags: quarter === 0 || quarter === 2 || quarter === 3 ? { accent: true } : undefined,
        }),
      );
    } else if (quarter === 3.5) {
      cells.push(cell(quarter, "hihat", { hand, velocity: 108, flags: { open: true } }));
    } else {
      cells.push(cell(quarter, "hihat", { hand, velocity: Number.isInteger(quarter) ? 86 : 68 }));
    }
  }
  return cells;
})();

export const MODULE_4 = defineModule(
  {
    id: "m4",
    get title() { return translate("chimbal_vivo_e_dinamica"); },
    get description() { return translate("pedal_chimbal_aberto_fantasmas_e_a_diferenca_entre_verso"); },
    order: 5,
    unlockStickerId: "sticker-unidade-dinamica",
  },
  [
    {
      id: "hat-pedal-facil",
      get title() { return translate("pezinho_no_chimbal_pedal_chick"); },
      get description() { return translate("o_pe_esquerdo_fecha_o_chimbal_em_cada_tempo_o_chick_e_cu"); },
      badge: "pedal",
      bpmMin: 72,
      bpmTarget: 84,
      from: ["hat-pedal-facil", "hat-pedal-medio"],
    },
    {
      id: "accent-facil",
      get title() { return translate("acentos_e_fantasmas_na_caixa"); },
      get description() { return translate("acento_forte_e_toque_fantasma_bem_baixo_na_mesma_caixa"); },
      badge: "acentos",
      bpmMin: 80,
      bpmTarget: 88,
      from: ["accent-facil", "accent-medio"],
    },
    {
      id: "disco-medio",
      get title() { return translate("disco_com_chimbal_aberto_no_contratempo"); },
      get description() { return translate("four_on_the_floor_com_o_chimbal_abrindo_no_contratempo"); },
      badge: "disco",
      bpmMin: 118,
      bpmTarget: 118,
      from: "disco-medio",
    },
    {
      id: "m4-hat-bark",
      get title() { return translate("bark_de_chimbal_no_e_do_4"); },
      get description() { return translate("abra_o_chimbal_so_no_e_do_4_e_feche_de_novo_no_tempo_1"); },
      badge: "bark",
      bpmMin: 84,
      bpmTarget: 112,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(hatBark)] },
    },
    {
      id: "pegada-you-could-be-mine",
      get title() { return translate("pegada_de_musica_you_could_be_mine_entrada"); },
      get description() { return translate("quad_em_semicolcheias_nos_tons_bumbo_em_cada_tempo_e_cai"); },
      badge: "pegada",
      pegada: true,
      bpmMin: 146,
      bpmTarget: 152,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(mineIntro, [0, 1]), layer(mineGroove, [2, 3])] },
    },
    {
      id: "m4-sloshy",
      get title() { return translate("chimbal_semi_aberto_sloshy_rock"); },
      get description() { return translate("chimbal_aberto_o_tempo_todo_som_largo_caixa_no_2_e_no_4"); },
      badge: "sloshy",
      bpmMin: 96,
      bpmTarget: 130,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(sloshy)] },
    },
    {
      id: "m4-ghosts",
      get title() { return translate("ghost_notes_no_backbeat"); },
      get description() { return translate("caixa_forte_no_2_e_no_4_fantasmas_baixinhos_no_meio"); },
      badge: "fantasmas",
      bpmMin: 76,
      bpmTarget: 100,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(ghosts)] },
    },
    {
      id: "m4-ride-pedal",
      get title() { return translate("conducao_no_ride_pedal_de_chimbal_no_2_e_4"); },
      get description() { return translate("ride_na_mao_direita_chick_do_pedal_junto_com_a_caixa"); },
      badge: "ride",
      bpmMin: 80,
      bpmTarget: 110,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(ridePedal)] },
    },
    {
      id: "m4-verse-chorus",
      get title() { return translate("dinamica_de_verso_e_refrao"); },
      get description() { return translate("dois_compassos_macios_e_dois_compassos_cheios_sem_mudar_"); },
      get badge() { return translate("dinamica_2"); },
      bpmMin: 88,
      bpmTarget: 116,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(verseDyn, [0, 1]), layer(chorusDyn, [2, 3])] },
    },
    {
      id: "pegada-come-together",
      get title() { return translate("pegada_de_musica_come_together_tons_e_chimbal"); },
      get description() { return translate("ride_e_bumbo_no_1_rufo_de_chimbal_no_2_e_a_descida_dos_t"); },
      badge: "pegada",
      pegada: true,
      bpmMin: 80,
      bpmTarget: 82,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(comeTogether)] },
    },
    {
      id: "pegada-sunday-bloody-sunday",
      get title() { return translate("pegada_de_musica_sunday_bloody_sunday_marcha"); },
      get description() { return translate("marcha_militar_caixa_em_1_1a_2_3_e_4_bumbo_em_cada_tempo"); },
      badge: "pegada",
      pegada: true,
      bpmMin: 100,
      bpmTarget: 102,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(sundayMarch)] },
    },
  ],
);
