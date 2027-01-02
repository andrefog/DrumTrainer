import { translate } from "../../i18n/runtime";
import type { TourDefinition } from "../types";

/**
 * Contextual Spotlight tour for the Studio Library (`studio-library` / `MySongsLibrary`).
 */
export const STUDIO_LIBRARY_TOUR: TourDefinition = {
  id: "studio-library",
  get label() { return translate("tour_da_biblioteca_do_estudio"); },
  steps: [
    {
      id: "studio-lib-create",
      target: "studio-lib-create",
      placement: "bottom",
      copy: {
        get title() { return translate("criar_nova_musica"); },
        get body() { return translate("clique_aqui_para_abrir_um_rascunho_em_branco_no_editor_e"); },
        get kidsTitle() { return translate("criar_batida_nova"); },
        get kidsBody() { return translate("aperte_o_botao_para_inventar_sua_propria_musica_de_bater"); },
      },
    },
    {
      id: "studio-lib-import",
      target: "studio-lib-import",
      placement: "bottom",
      copy: {
        get title() { return translate("importar_arquivos_e_partituras"); },
        get body() { return translate("importe_charts_nos_formatos_json_mid_e_musicxml_ou_tire_"); },
        get kidsTitle() { return translate("trazer_musicas_de_fora"); },
        get kidsBody() { return translate("aqui_voce_pode_importar_arquivos_de_musica_ou_ate_fotos_"); },
      },
    },
    {
      id: "studio-lib-filters",
      target: "studio-lib-filters",
      placement: "bottom",
      copy: {
        get title() { return translate("filtros_da_biblioteca"); },
        get body() { return translate("filtre_rapidamente_entre_todas_minhas_criacoes_musicas_a"); },
        get kidsTitle() { return translate("escolher_o_que_ver"); },
        get kidsBody() { return translate("use_estas_abinhas_para_encontrar_suas_musicas_ou_musicas"); },
      },
    },
    {
      id: "studio-lib-list",
      target: "studio-lib-list",
      placement: "top",
      copy: {
        get title() { return translate("suas_musicas_e_permissoes"); },
        get body() { return translate("nas_suas_proprias_musicas_voce_pode_tocar_editar_alterna"); },
        get kidsTitle() { return translate("cartoes_das_musicas"); },
        get kidsBody() { return translate("aqui_voce_da_play_treina_em_loop_ou_faz_uma_copia_sua_pa"); },
      },
    },
  ],
};
