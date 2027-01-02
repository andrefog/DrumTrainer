import { translate } from "../../i18n/runtime";
import type { TourDefinition } from "../types";

/**
 * Unified Train tour covering both the Drills Library (`drills`) and the Wait Mode
 * Practice Screen (`drills-wait` / `game-wait` / `learn-wait`). Steps whose targets
 * are not mounted in the current view are skipped automatically by the Spotlight engine.
 */
export const TRAIN_TOUR: TourDefinition = {
  id: "train",
  get label() { return translate("tour_dos_treinos_e_pratica"); },
  steps: [
    // Drills Library steps (visible on `drills`)
    {
      id: "train-categories",
      target: "train-categories",
      placement: "bottom",
      copy: {
        get title() { return translate("categorias_de_treino"); },
        get body() { return translate("navegue_entre_grooves_ritmos_viradas_rudimentos_maos_ind"); },
        get kidsTitle() { return translate("escolha_o_estilo_de_treino"); },
        get kidsBody() { return translate("toque_nas_ilhas_coloridas_para_treinar_ritmos_viradas_ma"); },
      },
    },
    {
      id: "train-exercises",
      target: "train-exercise-list",
      placement: "top",
      copy: {
        get title() { return translate("escolha_e_ouca_o_exercicio"); },
        get body() { return translate("cada_cartao_mostra_o_padrao_bpm_e_seu_progresso_voce_pod"); },
        get kidsTitle() { return translate("escolha_um_exercicio"); },
        get kidsBody() { return translate("toque_no_botao_de_som_para_ouvir_o_ritmo_antes_ou_clique"); },
      },
    },

    // Wait Mode Practice steps (visible on `drills-wait` / `game-wait` / `learn-wait`)
    {
      id: "train-tempo-visual",
      target: "train-tempo-visual",
      placement: "bottom",
      copy: {
        get title() { return translate("velocidade_bpm_e_metronomo"); },
        get body() { return translate("ajuste_o_andamento_em_passos_de_5_bpm_para_estudar_devag"); },
        get kidsTitle() { return translate("velocidade_do_ritmo"); },
        get kidsBody() { return translate("use_o_e_o_para_deixar_o_ritmo_mais_devagar_ou_mais_rapid"); },
      },
    },
    {
      id: "train-modes",
      target: "train-practice-modes",
      placement: "bottom",
      copy: {
        get title() { return translate("modo_espera_junto_vs_modo_livre"); },
        get body() { return translate("no_modo_junto_espera_a_pista_aguarda_voce_acertar_cada_p"); },
        get kidsTitle() { return translate("junto_espera_ou_livre"); },
        get kidsBody() { return translate("no_modo_junto_a_bateria_espera_voce_acertar_cada_batida_"); },
      },
    },
    {
      id: "train-view-controls",
      target: "play-view-controls",
      placement: "bottom",
      copy: {
        get title() { return translate("visualizacao_3d_2d_partitura"); },
        get body() { return translate("alterne_instantaneamente_entre_pista_3d_pista_2d_ou_part"); },
        get kidsTitle() { return translate("n_3d_2d_e_partitura"); },
        get kidsBody() { return translate("troque_o_jeito_de_ver_as_notas_entre_3d_2d_ou_partitura_"); },
      },
    },
    {
      id: "train-stage",
      target: "train-stage",
      placement: "top",
      padding: 6,
      copy: {
        get title() { return translate("pista_e_partitura_sincronizadas"); },
        get body() { return translate("aqui_o_exercicio_acontece_em_loop_acompanhe_as_notas_che"); },
        get kidsTitle() { return translate("hora_de_tocar"); },
        get kidsBody() { return translate("bata_nas_pecas_quando_as_notas_chegarem_na_linha_brilhan"); },
      },
    },
  ],
};
