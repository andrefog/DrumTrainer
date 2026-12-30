import type { TourDefinition } from "../types";
import { MENU_TOUR_STEPS } from "./menuTour";

/**
 * Interactive Phase 2 tour for the main Game Screen (`game`), combining
 * virtual Canvas Spotlight cutouts (over the isolated 1-bar demo) with DOM controls.
 */
export const GAME_TOUR: TourDefinition = {
  id: "game",
  label: "Tour da Tela do Jogo",
  steps: [
    {
      id: "game-incoming",
      target: "game-incoming",
      placement: "right",
      padding: 10,
      copy: {
        title: "A Pista de Notas",
        body: "As notas descem (3D) ou rolam (2D) seguindo o ritmo da música. Cada cor e raia representa uma peça específica da sua bateria.",
        kidsTitle: "Olha as Notas Chegando! 🥁",
        kidsBody: "Cada cor e caminho é uma peça da bateria! Acompanhe as notas vindo até você no ritmo da música.",
      },
    },
    {
      id: "game-hit-line",
      target: "game-hit-line",
      placement: "top",
      padding: 8,
      copy: {
        title: "A Hora Certa de Bater (Linha de Acerto)",
        body: "Toque o pad ou pedal exatamente quando a nota cruzar esta linha de acerto. É a referência visual do tempo exato da batida.",
        kidsTitle: "Hora de Bater! 🎯",
        kidsBody: "Bata na bateria bem na hora em que a nota encostar nesta linha brilhante!",
      },
    },
    {
      id: "game-good-note",
      target: "game-good-note",
      placement: "right",
      padding: 8,
      copy: {
        title: "Acerto \"Bom\" e Tempo em ms",
        body: "Esta nota amarela (#fbbf24) foi julgada como Bom porque chegou um pouco atrasada (+ms) — fora da janela de Perfeito, mas ainda dentro da tolerância. Use o valor em ms (adiantado/no tempo/atrasado) para calibrar seu groove.",
        kidsTitle: "Acerto \"Bom\" ⭐",
        kidsBody: "Quando a nota fica amarela como Bom, você acertou quase na mosca — só um pouquinho depois do tempo exato!",
      },
    },
    {
      id: "game-miss-note",
      target: "game-miss-note",
      placement: "right",
      padding: 8,
      copy: {
        title: "Nota Perdida (\"Errou\")",
        body: "Quando uma nota passa pela linha sem ser tocada (ou fora da janela máxima), ela fica marcada em vermelho (#f87171) como Errou, não pontua e zera o combo atual.",
        kidsTitle: "Ops, Escapou! 😅",
        kidsBody: "Se a nota passar da linha sem você bater, ela fica vermelha e o combo recomeça — mas é só continuar tocando!",
      },
    },
    {
      id: "game-transport",
      target: "game-transport",
      placement: "bottom",
      copy: {
        title: "Transporte, Velocidade e Loop",
        body: "Controle Play/Pause, Parar, Loop (da música inteira ou de um trecho A–B), andamento/velocidade sem mudar o tom e rigor de julgamento ou latência.",
        kidsTitle: "Play, Velocidade e Repetir 🎵",
        kidsBody: "Aqui você dá Play, deixa a música mais devagar para treinar ou liga o botão de repetir!",
      },
    },
    {
      id: "game-view-train",
      target: "game-view-train",
      placement: "bottom",
      copy: {
        title: "Visualização e Modo Treino",
        body: "Alterne entre pista 3D, pista 2D ou Partitura pura, e abra/recolha a partitura auxiliar para marcar compassos e praticar trechos no Modo Treino.",
        kidsTitle: "3D, 2D e Partitura 👀",
        kidsBody: "Troque o jeito de ver a pista entre 3D, 2D ou Partitura quando quiser!",
      },
    },
    {
      id: "game-aux-sheet",
      target: "game-aux-sheet",
      placement: "left",
      copy: {
        title: "Partitura Auxiliar",
        body: "Acompanhe a partitura sincronizada com a pista (3D ou 2D), ancorada na lateral ou embaixo. Na lateral você também pode marcar compassos e clicar em Treinar para praticar no Modo Espera.",
        kidsTitle: "Partitura Junto com a Pista 🎼",
        kidsBody: "Veja as notas na partitura junto com a pista 3D ou 2D! Você pode deixá-la do lado ou embaixo.",
      },
    },
    {
      id: "game-dock",
      target: "game-dock",
      placement: "top",
      copy: {
        title: "Dock da Bateria",
        body: "Toque em qualquer peça para ouvir o som de referência ou clique no olho para silenciar/desativar peças que você ainda não quer tocar nesta música.",
        kidsTitle: "Sua Bateria embaixo 🥁",
        kidsBody: "Toque nas peças para ouvir o som ou desligue alguma peça se quiser tocar mais fácil!",
      },
    },
    {
      id: "game-combo-hud",
      target: "game-combo-hud",
      placement: "right",
      copy: {
        title: "Combo, Pontuação e Mascote",
        body: "Acompanhe seu combo consecutivo, pontuação e a reação ao vivo do mascote conforme sua precisão nos últimos 30 segundos.",
        kidsTitle: "Seu Mascote e Combo 🔥",
        kidsBody: "Quanto mais notas você acertar seguidas, mais animado seu mascote fica até entrar no Modo Rock!",
      },
    },
    {
      id: "game-menu-button",
      target: "game-menu-button",
      placement: "bottom",
      copy: {
        title: "Menu Principal (☰)",
        body: "Aqui ficam todos os outros modos do app, busca de músicas, histórico, favoritos e ajustes. Vamos abrir o menu no próximo passo para conhecer cada opção.",
        kidsTitle: "Botão do Menu ☰",
        kidsBody: "Aqui ficam as aulas, treinos, conquistas e troca de jogador! No próximo passo vamos abrir o menu juntos.",
      },
    },
    ...MENU_TOUR_STEPS.map((step) => ({
      ...step,
      id: `game-${step.id}`,
      deferredMount: true,
    })),
  ],
};
