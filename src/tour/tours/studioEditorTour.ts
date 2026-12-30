import type { TourDefinition } from "../types";

/**
 * Contextual Spotlight tour for the Studio Song Editor (`studio-editor` / `SongEditor`).
 */
export const STUDIO_EDITOR_TOUR: TourDefinition = {
  id: "studio-editor",
  label: "Tour do Editor do Estúdio",
  steps: [
    {
      id: "studio-editor-measure",
      target: "studio-editor-measure",
      placement: "bottom",
      copy: {
        title: "Compasso, BPM e Subdivisão",
        body: "Defina o andamento (BPM) e a fórmula de compasso (ex.: 4/4, 3/4, 6/8) do compasso atual, além da subdivisão em semicolcheias ou tercinas na barra logo abaixo.",
        kidsTitle: "Velocidade e Compasso ⏱️",
        kidsBody: "Escolha quão rápida a música toca (BPM) e o tamanho de cada compasso!",
      },
    },
    {
      id: "studio-editor-tools",
      target: "studio-editor-tools",
      placement: "bottom",
      copy: {
        title: "Ferramentas de Edição",
        body: "Use Dinâmica (normal/forte/ghost), Mão R/L, Flam, Auto R/L (manulação automática) e Desfazer/Refazer para lapidar cada golpe com precisão.",
        kidsTitle: "Ferramentas Mágicas ✨",
        kidsBody: "Mude a força das batidas, escolha mão direita/esquerda, adicione Flam ou desfaça se errar!",
      },
    },
    {
      id: "studio-editor-grid",
      target: "studio-editor-grid",
      placement: "top",
      copy: {
        title: "Grade Rítmica e Partitura ao Vivo",
        body: "Clique nas células da grade para adicionar ou remover notas (segure ou clique com o botão direito para ciclar dinâmica) e acompanhe a partitura sincronizada ao lado.",
        kidsTitle: "Desenhe suas Batidas 🥁",
        kidsBody: "Toque nos quadradinhos para colocar ou tirar batidas e veja a partitura aparecer na hora!",
      },
    },
    {
      id: "studio-editor-preview",
      target: "studio-editor-preview",
      placement: "bottom",
      copy: {
        title: "Preview de Áudio e Loop",
        body: "Ouça sua criação com timing de precisão do AudioClock, metrônomo, contagem de entrada e loop em 3 modos (desligado, groove inteiro ou apenas 1 compasso).",
        kidsTitle: "Ouvir como Ficou 🎧",
        kidsBody: "Aperte Play para escutar sua batida, ligue o metrônomo ou repita o compasso em loop!",
      },
    },
    {
      id: "studio-editor-record",
      target: "studio-editor-record",
      placement: "bottom",
      copy: {
        title: "Gravação ao Vivo via USB-MIDI",
        body: "Grave tocando diretamente na sua bateria eletrônica USB-MIDI: os golpes entram em overdub e são quantizados automaticamente na grade ao parar a gravação.",
        kidsTitle: "Gravar Tocando na Bateria 🔴",
        kidsBody: "Aperte o botão de gravar e toque na bateria! Suas batidas vão direto para a grade!",
      },
    },
    {
      id: "studio-editor-actions",
      target: "studio-editor-actions",
      placement: "bottom",
      copy: {
        title: "Exportar, Testar no Jogo e Salvar",
        body: "Exporte seu chart (.json/.chart/.mid), salve em Minhas Músicas ou clique em Testar no jogo para tocar na pista 3D/2D e voltar direto para este rascunho depois.",
        kidsTitle: "Salvar e Testar no Jogo 🎮",
        kidsBody: "Salve sua música ou aperte no controle de videogame para testar na pista e depois voltar aqui!",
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
