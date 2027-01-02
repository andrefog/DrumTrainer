import { translate } from "../../i18n/runtime";
import type { TourDefinition } from "../types";

/**
 * Contextual Spotlight tour for the Studio Song Editor (`studio-editor` / `SongEditor`).
 */
export const STUDIO_EDITOR_TOUR: TourDefinition = {
  id: "studio-editor",
  get label() { return translate("tour_do_editor_do_estudio"); },
  steps: [
    {
      id: "studio-editor-measure",
      target: "studio-editor-measure",
      placement: "bottom",
      copy: {
        get title() { return translate("compasso_bpm_e_subdivisao"); },
        get body() { return translate("defina_o_andamento_bpm_e_a_formula_de_compasso_ex_4_4_3_"); },
        get kidsTitle() { return translate("velocidade_e_compasso"); },
        get kidsBody() { return translate("escolha_quao_rapida_a_musica_toca_bpm_e_o_tamanho_de_cad"); },
      },
    },
    {
      id: "studio-editor-tools",
      target: "studio-editor-tools",
      placement: "bottom",
      copy: {
        get title() { return translate("ferramentas_de_edicao"); },
        get body() { return translate("use_dinamica_normal_forte_ghost_mao_r_l_flam_auto_r_l_ma"); },
        get kidsTitle() { return translate("ferramentas_magicas"); },
        get kidsBody() { return translate("mude_a_forca_das_batidas_escolha_mao_direita_esquerda_ad"); },
      },
    },
    {
      id: "studio-editor-grid",
      target: "studio-editor-grid",
      placement: "top",
      copy: {
        get title() { return translate("grade_ritmica_e_partitura_ao_vivo"); },
        get body() { return translate("clique_nas_celulas_da_grade_para_adicionar_ou_remover_no"); },
        get kidsTitle() { return translate("desenhe_suas_batidas"); },
        get kidsBody() { return translate("toque_nos_quadradinhos_para_colocar_ou_tirar_batidas_e_v"); },
      },
    },
    {
      id: "studio-editor-preview",
      target: "studio-editor-preview",
      placement: "bottom",
      copy: {
        get title() { return translate("preview_de_audio_e_loop"); },
        get body() { return translate("ouca_sua_criacao_com_timing_de_precisao_do_audioclock_me"); },
        get kidsTitle() { return translate("ouvir_como_ficou"); },
        get kidsBody() { return translate("aperte_play_para_escutar_sua_batida_ligue_o_metronomo_ou"); },
      },
    },
    {
      id: "studio-editor-record",
      target: "studio-editor-record",
      placement: "bottom",
      copy: {
        get title() { return translate("gravacao_ao_vivo_via_usb_midi"); },
        get body() { return translate("grave_tocando_diretamente_na_sua_bateria_eletronica_usb_"); },
        get kidsTitle() { return translate("gravar_tocando_na_bateria"); },
        get kidsBody() { return translate("aperte_o_botao_de_gravar_e_toque_na_bateria_suas_batidas"); },
      },
    },
    {
      id: "studio-editor-actions",
      target: "studio-editor-actions",
      placement: "bottom",
      copy: {
        get title() { return translate("exportar_testar_no_jogo_e_salvar"); },
        get body() { return translate("exporte_seu_chart_json_chart_mid_salve_em_minhas_musicas"); },
        get kidsTitle() { return translate("salvar_e_testar_no_jogo"); },
        get kidsBody() { return translate("salve_sua_musica_ou_aperte_no_controle_de_videogame_para"); },
      },
    },
  ],
};

/**
 * Pure safety helper called on `studio-editor` tour start:
 * stops active preview playback and cancels live MIDI recording WITHOUT committing
 * recorded hits to chart history, guaranteeing the chart's dirty state is never altered.
 */
export function pauseStudioEditorForTour(actions: {
  stopPreview: () => void;
  clearPendingRecording: () => void;
  clearHitInterceptor: () => void;
  setPlaying: (playing: boolean) => void;
  setRecording: (recording: boolean) => void;
  setPlayheadBeat: (beat: number | null) => void;
}): void {
  actions.stopPreview();
  actions.clearPendingRecording();
  actions.clearHitInterceptor();
  actions.setRecording(false);
  actions.setPlaying(false);
  actions.setPlayheadBeat(null);
}
