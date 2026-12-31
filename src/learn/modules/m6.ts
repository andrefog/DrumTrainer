import { translate } from "../../i18n/runtime";
import { defineModule } from "../factory";
import { altHands, cell, hatEighths, layer } from "../patterns";

const PARADIDDLE: Array<"R" | "L"> = ["R", "L", "R", "R", "L", "R", "L", "L"];

const paradiddleGroove = [
  ...[0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((quarter, i) => {
    const hand = PARADIDDLE[i];
    if (i === 2 || i === 6) return cell(quarter, "snare", { hand, velocity: 116, flags: { accent: true } });
    return cell(quarter, "hihat", { hand, velocity: 84 });
  }),
  cell(0, "kick", { velocity: 110 }),
  cell(2, "kick", { velocity: 106 }),
];

/**
 * Chop Suey intro: tribal toms, kick on every quarter,
 * high tom + floor tom together on 1, left-hand lead around the kit.
 */
const chopIntro = [
  cell(0, "tom_a", { hand: "R", velocity: 118, flags: { accent: true } }),
  cell(0, "surdo", { hand: "L", velocity: 116 }),
  cell(0, "kick", { velocity: 116 }),
  cell(0.25, "tom_a", { hand: "L", velocity: 100 }),
  cell(0.5, "tom_a", { hand: "R", velocity: 104 }),
  cell(0.75, "tom_m", { hand: "L", velocity: 108 }),
  cell(1, "tom_m", { hand: "R", velocity: 112 }),
  cell(1, "kick", { velocity: 114 }),
  cell(1.25, "tom_m", { hand: "L", velocity: 106 }),
  cell(1.5, "tom_a", { hand: "R", velocity: 110 }),
  cell(1.75, "tom_m", { hand: "L", velocity: 108 }),
  cell(2, "tom_a", { hand: "R", velocity: 114 }),
  cell(2, "kick", { velocity: 116 }),
  cell(2.25, "tom_m", { hand: "L", velocity: 108 }),
  cell(2.5, "surdo", { hand: "R", velocity: 116 }),
  cell(2.75, "surdo", { hand: "L", velocity: 118 }),
  cell(3, "surdo", { hand: "R", velocity: 120, flags: { accent: true } }),
  cell(3, "kick", { velocity: 116 }),
  cell(3.25, "surdo", { hand: "L", velocity: 112 }),
  cell(3.5, "tom_a", { hand: "R", velocity: 108 }),
  cell(3.75, "surdo", { hand: "L", velocity: 96, flags: { ghost: true } }),
];

const chopIntroBuild = [
  ...[0, 0.5, 1, 1.5, 2, 2.5, 3].flatMap((quarter) => [
    cell(quarter, "tom_a", { hand: "R", velocity: 112 }),
    cell(quarter, "surdo", { hand: "L", velocity: 112 }),
    cell(quarter, "kick", { velocity: 114 }),
  ]),
  cell(3.5, "snare", { hand: "L", velocity: 122, graceHand: "R", flags: { accent: true } }),
];

const paradiddleToms = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((quarter, i) => {
  const lanes = ["snare", "snare", "tom_a", "tom_a", "tom_m", "tom_m", "surdo", "surdo"] as const;
  return cell(quarter, lanes[i], { hand: PARADIDDLE[i], velocity: i % 4 === 0 ? 118 : 92 });
});

const dragGroove = [
  ...hatEighths(),
  cell(0, "kick", { velocity: 110 }),
  cell(0.875, "snare", { hand: "L", velocity: 40, flags: { ghost: true } }),
  cell(0.937, "snare", { hand: "R", velocity: 42, flags: { ghost: true } }),
  cell(1, "snare", { hand: "L", velocity: 118, flags: { accent: true } }),
  cell(2, "kick", { velocity: 106 }),
  cell(3, "snare", { hand: "L", velocity: 116 }),
];

const sixStroke = [
  cell(0, "snare", { hand: "R", velocity: 118, flags: { accent: true } }),
  cell(0.25, "snare", { hand: "L", velocity: 78 }),
  cell(0.5, "snare", { hand: "L", velocity: 78 }),
  cell(0.75, "snare", { hand: "R", velocity: 78 }),
  cell(1, "snare", { hand: "R", velocity: 78 }),
  cell(1.25, "snare", { hand: "L", velocity: 118, flags: { accent: true } }),
  cell(1.5, "tom_a", { hand: "R", velocity: 110 }),
  cell(1.75, "tom_a", { hand: "L", velocity: 86 }),
  cell(2, "tom_a", { hand: "L", velocity: 86 }),
  cell(2.25, "tom_m", { hand: "R", velocity: 86 }),
  cell(2.5, "tom_m", { hand: "R", velocity: 86 }),
  cell(2.75, "surdo", { hand: "L", velocity: 116 }),
  cell(3, "kick", { velocity: 112 }),
  cell(3.5, "snare", { hand: altHands(1), velocity: 108 }),
];

export const MODULE_6 = defineModule(
  {
    id: "m6",
    get title() { return translate("rudimentos_aplicados_no_kit"); },
    get description() { return translate("toques_simples_duplos_paradiddle_flam_drag_e_six_stroke_"); },
    order: 7,
    unlockStickerId: "sticker-unidade-rudimentos",
  },
  [
    {
      id: "single-facil",
      get title() { return translate("single_stroke_roll"); },
      get description() { return translate("d_e_e_se_revezam_na_caixa_primeiro_em_colcheias_depois_m"); },
      badge: "simples",
      bpmMin: 72,
      bpmTarget: 84,
      from: ["single-facil", "single-medio"],
    },
    {
      id: "double-facil",
      get title() { return translate("double_stroke_roll"); },
      get description() { return translate("dois_toques_com_cada_mao_rr_ll_rr_ll"); },
      badge: "duplos",
      bpmMin: 76,
      bpmTarget: 88,
      from: ["double-facil", "double-medio"],
    },
    {
      id: "paradiddle-facil",
      get title() { return translate("paradiddle_na_caixa"); },
      get description() { return translate("rlrr_lrll_com_acento_no_primeiro_toque_de_cada_grupo"); },
      badge: "paradiddle",
      bpmMin: 72,
      bpmTarget: 80,
      from: ["paradiddle-facil", "paradiddle-medio"],
    },
    {
      id: "m6-paradiddle-groove",
      get title() { return translate("paradiddle_groove_chimbal_caixa"); },
      get description() { return translate("o_paradiddle_sai_da_caixa_e_vira_groove_entre_chimbal_e_"); },
      badge: "paradiddle",
      bpmMin: 76,
      bpmTarget: 108,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(paradiddleGroove)] },
    },
    {
      id: "pegada-chop-suey-entrada",
      get title() { return translate("pegada_de_musica_chop_suey_entrada_e_ataque"); },
      get description() { return translate("groove_tribal_nos_tons_bumbo_em_cada_tempo_tom_alto_com_"); },
      badge: "pegada",
      pegada: true,
      bpmMin: 124,
      bpmTarget: 127,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(chopIntro, [0, 1, 2]), layer(chopIntroBuild, [3])] },
    },
    {
      id: "m6-paradiddle-toms",
      get title() { return translate("paradiddle_distribuido_nos_tons"); },
      get description() { return translate("o_mesmo_rl_rr_lr_ll_caminhando_da_caixa_ate_o_surdo"); },
      badge: "paradiddle",
      bpmMin: 80,
      bpmTarget: 112,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(paradiddleToms)] },
    },
    {
      id: "flam-facil",
      get title() { return translate("flams_na_caixa_e_em_viradas"); },
      get description() { return translate("a_nota_de_graca_chega_um_instante_antes_do_toque_princip"); },
      badge: "flam",
      bpmMin: 70,
      bpmTarget: 76,
      from: ["flam-facil", "flam-medio"],
    },
    {
      id: "m6-drag",
      get title() { return translate("drag_ruff_aplicado_em_groove"); },
      get description() { return translate("dois_fantasmas_rapidos_preparam_a_caixa_do_tempo_2"); },
      badge: "drag",
      bpmMin: 72,
      bpmTarget: 96,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(dragGroove)] },
    },
    {
      id: "m6-six-stroke",
      get title() { return translate("six_stroke_roll_no_kit_rllrrl"); },
      get description() { return translate("rllrrl_na_caixa_e_depois_espalhado_pelos_tons"); },
      badge: "six-stroke",
      bpmMin: 80,
      bpmTarget: 120,
      bars: 4,
      chart: { kind: "pattern", layers: [layer(sixStroke)] },
    },
  ],
);
