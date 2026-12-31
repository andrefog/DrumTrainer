import { translate } from "../../i18n/runtime";
import type { TourDefinition } from "../types";
import { MENU_TOUR_STEPS } from "./menuTour";

/**
 * Interactive Phase 2 tour for the main Game Screen (`game`), combining
 * virtual Canvas Spotlight cutouts (over the isolated 1-bar demo) with DOM controls.
 */
export const GAME_TOUR: TourDefinition = {
  id: "game",
  get label() { return translate("tour_da_tela_do_jogo"); },
  steps: [
    {
      id: "game-incoming",
      target: "game-incoming",
      placement: "right",
      padding: 10,
      copy: {
        get title() { return translate("a_pista_de_notas"); },
        get body() { return translate("as_notas_descem_3d_ou_rolam_2d_seguindo_o_ritmo_da_music"); },
        get kidsTitle() { return translate("olha_as_notas_chegando"); },
        get kidsBody() { return translate("cada_cor_e_caminho_e_uma_peca_da_bateria_acompanhe_as_no"); },
      },
    },
    {
      id: "game-hit-line",
      target: "game-hit-line",
      placement: "top",
      padding: 8,
      copy: {
        get title() { return translate("a_hora_certa_de_bater_linha_de_acerto"); },
        get body() { return translate("toque_o_pad_ou_pedal_exatamente_quando_a_nota_cruzar_est"); },
        get kidsTitle() { return translate("hora_de_bater"); },
        get kidsBody() { return translate("bata_na_bateria_bem_na_hora_em_que_a_nota_encostar_nesta"); },
      },
    },
    {
      id: "game-good-note",
      target: "game-good-note",
      placement: "right",
      padding: 8,
      copy: {
        get title() { return translate("acerto_bom_e_tempo_em_ms"); },
        get body() { return translate("esta_nota_amarela_fbbf24_foi_julgada_como_bom_porque_che"); },
        get kidsTitle() { return translate("acerto_bom"); },
        get kidsBody() { return translate("quando_a_nota_fica_amarela_como_bom_voce_acertou_quase_n"); },
      },
    },
    {
      id: "game-miss-note",
      target: "game-miss-note",
      placement: "right",
      padding: 8,
      copy: {
        get title() { return translate("nota_perdida_errou"); },
        get body() { return translate("quando_uma_nota_passa_pela_linha_sem_ser_tocada_ou_fora_"); },
        get kidsTitle() { return translate("ops_escapou"); },
        get kidsBody() { return translate("se_a_nota_passar_da_linha_sem_voce_bater_ela_fica_vermel"); },
      },
    },
    {
      id: "game-transport",
      target: "game-transport",
      placement: "bottom",
      copy: {
        get title() { return translate("transporte_velocidade_e_loop"); },
        get body() { return translate("controle_play_pause_parar_loop_da_musica_inteira_ou_de_u"); },
        get kidsTitle() { return translate("play_velocidade_e_repetir"); },
        get kidsBody() { return translate("aqui_voce_da_play_deixa_a_musica_mais_devagar_para_trein"); },
      },
    },
    {
      id: "game-view-train",
      target: "game-view-train",
      placement: "bottom",
      copy: {
        get title() { return translate("visualizacao_e_modo_treino"); },
        get body() { return translate("alterne_entre_pista_3d_pista_2d_ou_partitura_pura_e_abra"); },
        get kidsTitle() { return translate("n_3d_2d_e_partitura"); },
        get kidsBody() { return translate("troque_o_jeito_de_ver_a_pista_entre_3d_2d_ou_partitura_q"); },
      },
    },
    {
      id: "game-aux-sheet",
      target: "game-aux-sheet",
      placement: "left",
      copy: {
        get title() { return translate("partitura_auxiliar"); },
        get body() { return translate("acompanhe_a_partitura_sincronizada_com_a_pista_3d_ou_2d_"); },
        get kidsTitle() { return translate("partitura_junto_com_a_pista"); },
        get kidsBody() { return translate("veja_as_notas_na_partitura_junto_com_a_pista_3d_ou_2d_vo"); },
      },
    },
    {
      id: "game-dock",
      target: "game-dock",
      placement: "top",
      copy: {
        get title() { return translate("dock_da_bateria"); },
        get body() { return translate("toque_em_qualquer_peca_para_ouvir_o_som_de_referencia_ou"); },
        get kidsTitle() { return translate("sua_bateria_embaixo"); },
        get kidsBody() { return translate("toque_nas_pecas_para_ouvir_o_som_ou_desligue_alguma_peca"); },
      },
    },
    {
      id: "game-combo-hud",
      target: "game-combo-hud",
      placement: "right",
      copy: {
        get title() { return translate("combo_pontuacao_e_mascote"); },
        get body() { return translate("acompanhe_seu_combo_consecutivo_pontuacao_e_a_reacao_ao_"); },
        get kidsTitle() { return translate("seu_mascote_e_combo"); },
        get kidsBody() { return translate("quanto_mais_notas_voce_acertar_seguidas_mais_animado_seu"); },
      },
    },
    {
      id: "game-menu-button",
      target: "game-menu-button",
      placement: "bottom",
      copy: {
        get title() { return translate("menu_principal_2"); },
        get body() { return translate("aqui_ficam_todos_os_outros_modos_do_app_busca_de_musicas"); },
        get kidsTitle() { return translate("botao_do_menu"); },
        get kidsBody() { return translate("aqui_ficam_as_aulas_treinos_conquistas_e_troca_de_jogado"); },
      },
    },
    ...MENU_TOUR_STEPS.map((step) => ({
      ...step,
      id: `game-${step.id}`,
      deferredMount: true,
    })),
  ],
};
