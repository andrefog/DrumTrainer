import type { TourDefinition } from "../types";

/**
 * Unified Train tour covering both the Drills Library (`drills`) and the Wait Mode
 * Practice Screen (`drills-wait` / `game-wait` / `learn-wait`). Steps whose targets
 * are not mounted in the current view are skipped automatically by the Spotlight engine.
 */
export const TRAIN_TOUR: TourDefinition = {
  id: "train",
  label: "Tour dos Treinos e Prática",
  steps: [
    // Drills Library steps (visible on `drills`)
    {
      id: "train-categories",
      target: "train-categories",
      placement: "bottom",
      copy: {
        title: "Categorias de Treino",
        body: "Navegue entre Grooves (Ritmos), Viradas, Rudimentos (Mãos), Independência (Pés) e Pegadas musicais para focar exatamente no que deseja evoluir.",
        kidsTitle: "Escolha o Estilo de Treino 🥁",
        kidsBody: "Toque nas ilhas coloridas para treinar Ritmos, Viradas, Mãozinhas, Pezinhos ou Pegadas!",
      },
    },
    {
      id: "train-exercises",
      target: "train-exercise-list",
      placement: "top",
      copy: {
        title: "Escolha e Ouça o Exercício",
        body: "Cada cartão mostra o padrão, BPM e seu progresso. Você pode ouvir uma prévia antes de tocar ou abrir o exercício direto no modo de prática.",
        kidsTitle: "Escolha um Exercício ⭐",
        kidsBody: "Toque no botão de som para ouvir o ritmo antes, ou clique no cartão para começar a treinar!",
      },
    },

    // Wait Mode Practice steps (visible on `drills-wait` / `game-wait` / `learn-wait`)
    {
      id: "train-tempo-visual",
      target: "train-tempo-visual",
      placement: "bottom",
      copy: {
        title: "Velocidade (BPM) e Metrônomo",
        body: "Ajuste o andamento em passos de 5 BPM para estudar devagar e acelerar aos poucos, com metrônomo e áudio de referência do exercício.",
        kidsTitle: "Velocidade do Ritmo ⚡",
        kidsBody: "Use o − e o + para deixar o ritmo mais devagar ou mais rápido enquanto treina!",
      },
    },
    {
      id: "train-modes",
      target: "train-practice-modes",
      placement: "bottom",
      copy: {
        title: "Modo Espera (Junto) vs. Modo Livre",
        body: "No modo Junto (Espera), a pista aguarda você acertar cada passo antes de seguir. No modo Livre, o loop corre continuamente com contagem de entrada ou início no 1º toque.",
        kidsTitle: "Junto (Espera) ou Livre 🎯",
        kidsBody: "No modo Junto a bateria espera você acertar cada batida! No modo Livre a música segue direto com contagem.",
      },
    },
    {
      id: "train-view-controls",
      target: "play-view-controls",
      placement: "bottom",
      copy: {
        title: "Visualização 3D / 2D / Partitura",
        body: "Alterne instantaneamente entre pista 3D, pista 2D ou Partitura dedicada, escolha o estilo das notas e abra ou recolha a partitura auxiliar (embaixo ou ao lado).",
        kidsTitle: "3D, 2D e Partitura 👀",
        kidsBody: "Troque o jeito de ver as notas entre 3D, 2D ou Partitura e ligue a partitura de apoio quando quiser!",
      },
    },
    {
      id: "train-stage",
      target: "train-stage",
      placement: "top",
      padding: 6,
      copy: {
        title: "Pista e Partitura Sincronizadas",
        body: "Aqui o exercício acontece em loop: acompanhe as notas chegando na linha de acerto (3D ou 2D) e a partitura auxiliar sincronizada — você também pode clicar nos pads para testar o som.",
        kidsTitle: "Hora de Tocar! 🎶",
        kidsBody: "Bata nas peças quando as notas chegarem na linha brilhante e acompanhe a partitura juntinho!",
      },
    },
  ],
};
