import type { TourDefinition } from "../types";

export const LEARN_TOUR: TourDefinition = {
  id: "learn",
  label: "Tour da Trilha de Aprendizado",
  steps: [
    {
      id: "learn-profile",
      target: "learn-header-profile",
      placement: "bottom",
      copy: {
        title: "Seu Perfil e Progresso",
        body: "Aqui aparecem seu perfil ativo, nível atual, sequência de dias praticando e o total de estrelas conquistadas na trilha.",
        kidsTitle: "Seu Perfil e Estrelas ⭐",
        kidsBody: "Aqui ficam o seu mascote, os dias seguidos tocando e quantas estrelas você já juntou!",
      },
    },
    {
      id: "learn-chapters",
      target: "learn-chapter-filters",
      placement: "bottom",
      copy: {
        title: "Filtros e Navegação por Capítulos",
        body: "Alterne entre Todas as lições ou apenas Pegadas musicais, e salte direto para qualquer capítulo (1 ao 9) ou desafios finais.",
        kidsTitle: "Escolha o Capítulo 🗺️",
        kidsBody: "Toque em um capítulo colorido para pular direto para lá ou filtre só as Pegadas musicais!",
      },
    },
    {
      id: "learn-station",
      target: "learn-active-station",
      placement: "bottom",
      padding: 12,
      copy: {
        title: "Sua Próxima Lição na Estrada",
        body: "Toque nesta estação para abrir a lição atual. Conquiste estrelas com boa precisão para liberar as próximas fases; no modo Estúdio você também pode ouvir o padrão antes de tocar.",
        kidsTitle: "Você Está Aqui! 🥁",
        kidsBody: "Toque nesta caixa brilhando para começar a lição! Acerte as notas para ganhar até 3 estrelas e abrir a próxima parada.",
      },
    },
    {
      id: "learn-milestone",
      target: "learn-reward-milestone",
      placement: "bottom",
      padding: 10,
      copy: {
        title: "Marcos de Recompensa",
        body: "No final de cada capítulo há um baú, medalha ou troféu especial. Conclua todas as lições do capítulo para iluminar a recompensa e liberar adesivos.",
        kidsTitle: "Baús, Medalhas e Troféu 🏆",
        kidsBody: "Termine todas as lições do capítulo para abrir o baú e deixar as medalhas e o Grande Troféu bem coloridos!",
      },
    },
    {
      id: "learn-footer",
      target: "learn-footer-next",
      placement: "top",
      copy: {
        title: "Tempo de Sessão e Atalho Rápido",
        body: "Acompanhe o tempo sugerido de prática de hoje e use o botão ao lado para ir direto ao seu próximo desafio sem precisar procurar na estrada.",
        kidsTitle: "Hora de Jogar! 🎯",
        kidsBody: "Veja o tempo de treino de hoje e aperte o botão para ir direto para o seu próximo desafio!",
      },
    },
  ],
};
