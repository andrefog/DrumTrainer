import { translate } from "../../i18n/runtime";
import type { TourDefinition } from "../types";

export const LEARN_TOUR: TourDefinition = {
  id: "learn",
  get label() { return translate("tour_da_trilha_de_aprendizado"); },
  steps: [
    {
      id: "learn-profile",
      target: "learn-header-profile",
      placement: "bottom",
      copy: {
        get title() { return translate("seu_perfil_e_progresso"); },
        get body() { return translate("aqui_aparecem_seu_perfil_ativo_nivel_atual_sequencia_de_"); },
        get kidsTitle() { return translate("seu_perfil_e_estrelas"); },
        get kidsBody() { return translate("aqui_ficam_o_seu_mascote_os_dias_seguidos_tocando_e_quan"); },
      },
    },
    {
      id: "learn-chapters",
      target: "learn-chapter-filters",
      placement: "bottom",
      copy: {
        get title() { return translate("filtros_e_navegacao_por_capitulos"); },
        get body() { return translate("alterne_entre_todas_as_licoes_ou_apenas_pegadas_musicais"); },
        get kidsTitle() { return translate("escolha_o_capitulo"); },
        get kidsBody() { return translate("toque_em_um_capitulo_colorido_para_pular_direto_para_la_"); },
      },
    },
    {
      id: "learn-station",
      target: "learn-active-station",
      placement: "bottom",
      padding: 12,
      copy: {
        get title() { return translate("sua_proxima_licao_na_estrada"); },
        get body() { return translate("toque_nesta_estacao_para_abrir_a_licao_atual_conquiste_e"); },
        get kidsTitle() { return translate("voce_esta_aqui_2"); },
        get kidsBody() { return translate("toque_nesta_caixa_brilhando_para_comecar_a_licao_acerte_"); },
      },
    },
    {
      id: "learn-milestone",
      target: "learn-reward-milestone",
      placement: "bottom",
      padding: 10,
      copy: {
        get title() { return translate("marcos_de_recompensa"); },
        get body() { return translate("no_final_de_cada_capitulo_ha_um_bau_medalha_ou_trofeu_es"); },
        get kidsTitle() { return translate("baus_medalhas_e_trofeu"); },
        get kidsBody() { return translate("termine_todas_as_licoes_do_capitulo_para_abrir_o_bau_e_d"); },
      },
    },
    {
      id: "learn-footer",
      target: "learn-footer-next",
      placement: "top",
      copy: {
        get title() { return translate("tempo_de_sessao_e_atalho_rapido"); },
        get body() { return translate("acompanhe_o_tempo_sugerido_de_pratica_de_hoje_e_use_o_bo"); },
        get kidsTitle() { return translate("hora_de_jogar"); },
        get kidsBody() { return translate("veja_o_tempo_de_treino_de_hoje_e_aperte_o_botao_para_ir_"); },
      },
    },
  ],
};
