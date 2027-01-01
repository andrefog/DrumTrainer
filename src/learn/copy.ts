import { translate } from "../i18n/runtime";
/**
 * Every Modo Aprender string the child or the adult can read.
 * Code stays in English; tweak the Portuguese here.
 */

export const STICKERS = {
  bumbo: { id: "sticker-bumbo", get name() { return translate("bumbo_dourado_2"); }, get line() { return translate("voce_ganhou_o_adesivo_do_bumbo_dourado"); } },
  caixa: { id: "sticker-caixa", get name() { return translate("caixa_sorridente_2"); }, get line() { return translate("a_caixa_sorriu_para_voce_novo_adesivo"); } },
  colcheias: { id: "sticker-colcheias", get name() { return translate("colcheias_da_caixa"); }, get line() { return translate("colcheias_na_caixa_novo_adesivo"); } },
  pausas: { id: "sticker-pausas", get name() { return translate("pausa_esperta_2"); }, get line() { return translate("voce_respeitou_a_pausa_adesivo_novo"); } },
  acentos: { id: "sticker-acentos", get name() { return translate("acento_forte"); }, get line() { return translate("o_acento_ficou_forte_olha_o_adesivo"); } },
  juntos: { id: "sticker-juntos", get name() { return translate("dupla_bumbo_e_caixa"); }, get line() { return translate("bumbo_e_caixa_viraram_uma_dupla_olha_o_adesivo"); } },
  chimbal: { id: "sticker-chimbal", get name() { return translate("chimbal_brilhante_2"); }, get line() { return translate("o_chimbal_brilhou_adesivo_novo_na_colecao"); } },
  rock: { id: "sticker-rock", get name() { return translate("banda_de_rock_2"); }, get line() { return translate("sua_banda_de_rock_ganhou_um_adesivo"); } },
  toms: { id: "sticker-toms", get name() { return translate("virada_colorida"); }, get line() { return translate("que_virada_o_adesivo_dos_toms_e_seu"); } },
  crash: { id: "sticker-crash", get name() { return translate("crash_de_festa"); }, get line() { return translate("o_crash_estourou_em_festa_novo_adesivo"); } },
  threeStars: { id: "sticker-tres-estrelas", get name() { return translate("tres_estrelas"); }, get line() { return translate("tres_estrelas_o_adesivo_de_ouro_e_seu"); } },
  streak3: { id: "sticker-tres-dias", get name() { return translate("tres_dias_seguidos"); }, get line() { return translate("tres_dias_seguidos_o_calendario_ganhou_um_adesivo"); } },
  streak7: { id: "sticker-semana", get name() { return translate("semana_inteira"); }, get line() { return translate("uma_semana_inteira_que_adesivo_lindo"); } },
  unitHats: { id: "sticker-unidade-chimbal", get name() { return translate("porta_do_chimbal"); }, get line() { return translate("nova_unidade_aberta_o_chimbal_esta_te_esperando"); } },
  unitFills: { id: "sticker-unidade-viradas", get name() { return translate("porta_das_viradas_2"); }, get line() { return translate("nova_unidade_aberta_hora_das_viradas_e_do_crash"); } },
  unitSixteenths: { id: "sticker-unidade-16", get name() { return translate("porta_das_semicolcheias"); }, get line() { return translate("nova_unidade_aberta_as_semicolcheias_chegaram"); } },
  unitDynamics: { id: "sticker-unidade-dinamica", get name() { return translate("porta_da_dinamica"); }, get line() { return translate("nova_unidade_aberta_chimbal_vivo_e_dinamica"); } },
  unitStyles: { id: "sticker-unidade-estilos", get name() { return translate("porta_dos_estilos"); }, get line() { return translate("nova_unidade_aberta_grooves_de_varios_estilos"); } },
  unitRudiments: { id: "sticker-unidade-rudimentos", get name() { return translate("porta_dos_rudimentos"); }, get line() { return translate("nova_unidade_aberta_rudimentos_no_kit"); } },
  unitIndependence: { id: "sticker-unidade-independencia", get name() { return translate("porta_da_independencia"); }, get line() { return translate("nova_unidade_aberta_coordenacao_avancada"); } },
  unitAdvanced: { id: "sticker-unidade-avancado", get name() { return translate("porta_do_avancado"); }, get line() { return translate("nova_unidade_aberta_impares_linear_e_velocidade"); } },
} as const;

export type StickerDef = (typeof STICKERS)[keyof typeof STICKERS];

const STICKER_BY_ID = new Map<string, StickerDef>(Object.values(STICKERS).map((sticker) => [sticker.id, sticker]));

export function stickerById(id: string): StickerDef | null {
  return STICKER_BY_ID.get(id) ?? null;
}

export const COPY = {
  get artist() { return translate("modo_aprender"); },
  players: {
    get starter() { return [translate("liz"), translate("andre")]; },
  },
  units: {
    c1: {
      get title() { return translate("a_caixa_marca_o_tempo"); },
      get description() { return translate("so_a_caixa_no_pulso_depois_vem_padroes_novos"); },
    },
    c2: {
      get title() { return translate("caixa_e_bumbo"); },
      get description() { return translate("o_bumbo_entra_e_conversa_com_a_caixa"); },
    },
    c3: {
      get title() { return translate("o_chimbal_entra"); },
      get description() { return translate("o_chimbal_marca_as_colcheias_e_nasce_o_primeiro_groove"); },
    },
    c4: {
      get title() { return translate("viradas_e_crash"); },
      get description() { return translate("uma_virada_curta_nos_toms_e_um_crash_bem_no_tempo_1"); },
    },
  },
  lessons: {
    "c1-pulso": {
      get title() { return translate("sequencia_de_caixa"); },
      get description() { return translate("um_toque_da_caixa_em_cada_tempo_segura_o_pulso"); },
    },
    "c1-colcheias": {
      get title() { return translate("colcheias_na_caixa_2"); },
      get description() { return translate("dois_toques_da_caixa_em_cada_tempo"); },
    },
    "c1-pausas": {
      get title() { return translate("caixa_e_pausa"); },
      get description() { return translate("toca_descansa_toca_descansa"); },
    },
    "c1-acentos": {
      get title() { return translate("acentos_na_caixa"); },
      get description() { return translate("forte_no_2_e_no_4_macio_no_1_e_no_3"); },
    },
    "c2-dupla": {
      get title() { return translate("caixa_e_bumbo"); },
      get description() { return translate("bumbo_no_1_e_no_3_caixa_no_2_e_no_4"); },
    },
    "c3-chimbal": {
      get title() { return translate("o_chimbal_entra"); },
      get description() { return translate("colcheias_no_chimbal_mais_forte_no_tempo_e_mais_leve_no_"); },
    },
    "c3-groove": {
      get title() { return translate("meu_primeiro_groove_de_rock"); },
      get description() { return translate("chimbal_em_colcheias_bumbo_no_1_e_no_3_caixa_no_2_e_no_4"); },
    },
    "c4-virada": {
      get title() { return translate("viradinha_nos_toms"); },
      get description() { return translate("dois_compassos_de_base_uma_virada_nos_toms_e_a_base_volt"); },
    },
    "c4-crash": {
      get title() { return translate("crash_no_tempo_1"); },
      get description() { return translate("o_crash_junto_com_o_bumbo_no_tempo_1_a_caixa_responde_no"); },
    },
  },
  judgment: {
    get perfect() { return translate("perfeito"); },
    get good() { return translate("bom"); },
    get poor() { return translate("ruim"); },
    get miss() { return translate("errou"); },
  },
  stars: {
    get empty() { return translate("ainda_nao_escutei_as_batidas_toca_junto_comigo"); },
    get 0() { return translate("quase_vamos_de_novo_bem_devagar_voce_consegue"); },
    get 1() { return translate("bom_comeco_uma_estrela_para_a_sua_bateria"); },
    get 2() { return translate("mandou_bem_duas_estrelas_esta_soando_como_musica"); },
    get 3() { return translate("tres_estrelas_ficou_lindissimo"); },
    get platinum() { return translate("platina_voce_acertou_tudinho_sem_errar_nenhuma"); },
  },
  tempo: {
    raise: (bpm: number) => translate("mandou_bem_agora_um_pouquinho_mais_rapido", { bpm }),
    lower: (bpm: number) => translate("sem_pressa_voltamos_para_bem_confortavel", { bpm }),
    hold: (bpm: number) => translate("seguimos_no_voce_esta_indo_bem", { bpm }),
    retry: (bpm: number) => translate("quase_vamos_repetir_no", { bpm }),
    arrive: (bpm: number) => translate("voce_chegou_no_tempo_da_licao", { bpm }),
    floor: (bpm: number) => translate("este_ja_e_o_tempo_mais_calmo_vamos_juntos", { bpm }),
  },
  call: {
    get idle() { return translate("pronta_para_comecar"); },
    get listen() { return translate("ouca"); },
    get yourTurn() { return translate("sua_vez"); },
    get result() { return translate("olha_so"); },
  },
  session: {
    suggest: (minutes: string) => translate("sessao_de_minutos_quando_cansar_a_gente_para", { minutes }),
    get wrapUp() { return translate("esta_quase_na_hora_de_parar_mais_uma_e_depois_um_descans"); },
    get done() { return translate("hora_de_descansar_voce_praticou_muito_bem_hoje"); },
  },
  rewards: {
    lesson: (title: string) => translate("licao_pronta", { title }),
    three: (title: string) => translate("tres_estrelas_em", { title }),
    unit: (title: string) => translate("unidade_nova", { title }),
    get streak3() { return translate("tres_dias_seguidos_de_bateria_que_legal"); },
    get streak7() { return translate("uma_semana_inteira_praticando_voce_e_demais"); },
    mascot: {
      get lesson() { return translate("o_mascote_bate_palminhas"); },
      get three() { return translate("o_mascote_da_um_pulo_de_alegria"); },
      get unit() { return translate("o_mascote_abre_a_cortina_da_proxima_unidade"); },
      get streak() { return translate("o_mascote_marca_o_dia_no_calendario"); },
    },
  },
  errors: {
    get "empty-name"() { return translate("escreva_um_nome_para_o_perfil"); },
    get "long-name"() { return translate("o_nome_pode_ter_no_maximo_24_letras"); },
    get "missing-player"() { return translate("nao_encontrei_esse_perfil"); },
    get "no-player"() { return translate("escolha_quem_vai_tocar"); },
    get "unknown-lesson"() { return translate("nao_encontrei_essa_licao"); },
  },
  pro: {
    accuracy: (accuracy: number) => translate("de_acerto", { accuracy }),
  },
  song: {
    get learnThis() { return translate("aprender_esta_musica"); },
    get empty() { return translate("esse_chart_nao_tem_notas_de_bateria"); },
    get locked() { return translate("ainda_fechada"); },
    get practice() { return translate("praticar"); },
  },
  trail: {
    get entry() { return translate("aprender"); },
    hello: (name: string) => (name ? translate("oi_2", { name }) : translate("oi")),
    get pick() { return translate("escolhe_uma_conquista"); },
    get path() { return translate("trilha"); },
    get pegada() { return translate("pegada_de_musica"); },
    get allLessons() { return translate("todas"); },
    get pegadasOnly() { return translate("pegadas"); },
    get medals() { return translate("medalhas"); },
    get stickers() { return translate("adesivos"); },
    get play() { return translate("tocar"); },
    get again() { return translate("de_novo"); },
    get rest() { return translate("descansar"); },
    get back() { return translate("voltar"); },
    get party() { return translate("eba"); },
    get close() { return translate("fechar"); },
    get locked() { return translate("fechada"); },
    get earned() { return translate("conquistada"); },
    get emptyAlbum() { return translate("seus_adesivos_vao_aparecer_aqui"); },
    days: (days: number) => (days === 1 ? translate("n_1_dia") : translate("dias", { days })),
  },
  debug: {
    get title() { return translate("modo_aprender"); },
    get close() { return translate("fechar"); },
    openLessons: (count: number) => (count === 1 ? translate("n_1_licao_aberta") : translate("licoes_abertas", { count })),
    streak: (days: number) => (days === 1 ? translate("n_1_dia_seguido") : translate("dias_seguidos_2", { days })),
    stars: (stars: number) => {
      if (stars === 1) return translate("n_1_estrela");
      return translate("estrelas_2", { stars });
    },
  },
} as const;
