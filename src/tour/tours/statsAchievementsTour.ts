import type { StatsAchievementsTab } from "../../ui/StatsAchievementsScreen";
import type { TourDefinition } from "../types";

/**
 * Contextual Spotlight tour for Conquistas & Estatísticas (`stats-achievements`),
 * automatically switching between `"stats"` and `"achievements"` tabs and restoring
 * the originally active tab on close.
 */
export const STATS_ACHIEVEMENTS_TOUR: TourDefinition = {
  id: "stats-achievements",
  label: "Tour de Conquistas e Estatísticas",
  steps: [
    {
      id: "stats-tabs",
      target: "stats-tabs",
      placement: "bottom",
      copy: {
        title: "Estatísticas e Conquistas",
        body: "Alterne entre o painel de Estatísticas do seu desempenho e a coleção completa de Conquistas e medalhas do perfil ativo.",
        kidsTitle: "Números e Medalhas 🏆",
        kidsBody: "Aqui você troca entre ver seus números na bateria e todas as medalhas que pode ganhar!",
      },
    },
    {
      id: "stats-kpis",
      target: "stats-kpis",
      placement: "bottom",
      deferredMount: true,
      copy: {
        title: "Resumo do Seu Progresso",
        body: "Acompanhe tempo real tocando (sem contar pausas no menu), total de notas acertadas, sequência de dias e músicas concluídas (70%, 90% e 100%).",
        kidsTitle: "Seu Resumo Geral ⭐",
        kidsBody: "Veja quanto tempo você já tocou, quantas notas acertou, seus dias seguidos e suas estrelas!",
      },
    },
    {
      id: "stats-calendar",
      target: "stats-calendar",
      placement: "bottom",
      deferredMount: true,
      copy: {
        title: "Calendário de Atividade",
        body: "Visualize sua constância diária nos últimos 30 ou 90 dias. Cada quadradinho aceso mostra quantas sessões você concluiu naquele dia.",
        kidsTitle: "Meus Dias de Bateria 📅",
        kidsBody: "Cada quadradinho colorido é um dia em que você tocou! Dá para ver os últimos 30 ou 90 dias.",
      },
    },
    {
      id: "stats-distribution",
      target: "stats-distribution",
      placement: "top",
      deferredMount: true,
      copy: {
        title: "Distribuição de Acertos",
        body: "Compare a proporção de golpes julgados como Perfeito, Bom, Ruim e Errou em toda a sua jornada musical.",
        kidsTitle: "Cores dos seus Acertos 🌈",
        kidsBody: "Veja quantas notas foram Incrível, Bom, Quase ou Escapou em uma barra super colorida!",
      },
    },
    {
      id: "stats-pieces",
      target: "stats-pieces",
      placement: "top",
      deferredMount: true,
      copy: {
        title: "Sua Bateria em Números",
        body: "Raio-X completo das 10 peças da bateria com percentual de precisão, volume de golpes e perfeitos acumulados em cada peça.",
        kidsTitle: "Sua Bateria em Números 🥁",
        kidsBody: "Descubra qual peça da bateria você mais acertou — do bumbo até os pratos!",
      },
    },
    {
      id: "stats-timing",
      target: "stats-timing",
      placement: "top",
      deferredMount: true,
      experienceModes: ["adult"],
      copy: {
        title: "Assinatura Rítmica (ms e Jitter)",
        body: "Analise sua tendência média de timing (adiantado, no tempo ou atrasado em ms), estabilidade (jitter geral), melhor combo, Full Combos e Platinas.",
      },
    },
    {
      id: "achievements-filters",
      target: "achievements-filters",
      placement: "bottom",
      deferredMount: true,
      copy: {
        title: "Filtros de Conquistas",
        body: "Filtre suas conquistas entre Todas, Em progresso ou Concluídas para planejar rapidamente seu próximo desafio.",
        kidsTitle: "Filtrar Medalhas 🔎",
        kidsBody: "Veja todas as medalhas, só as que você ainda está conquistando ou as que já completou!",
      },
    },
    {
      id: "achievements-grid",
      target: "achievements-grid",
      placement: "top",
      deferredMount: true,
      copy: {
        title: "Medalhas Progressivas",
        body: "Cada conquista evolui pelos níveis Bronze → Prata → Ouro → Platina com barras de progresso atualizadas automaticamente ao final das sessões.",
        kidsTitle: "Coleção de Medalhas 🏅",
        kidsBody: "Cada cartão mostra sua barrinha crescendo de Bronze até Platina conforme você toca!",
      },
    },
  ],
};

/** Returns which tab must be active for a given `stats-achievements` tour target, or `null` if tab-agnostic. */
export function requiredTabForStatsTarget(
  target: string | null | undefined,
): StatsAchievementsTab | null {
  if (!target) return null;
  if (target.startsWith("achievements-")) return "achievements";
  if (
    target === "stats-kpis" ||
    target === "stats-calendar" ||
    target === "stats-distribution" ||
    target === "stats-pieces" ||
    target === "stats-timing"
  ) {
    return "stats";
  }
  return null;
}

export type StatsTourTabLifecycleState = {
  readonly initialTabBeforeTour: StatsAchievementsTab;
};

export function createStatsTourTabLifecycle(
  activeTab: StatsAchievementsTab,
): StatsTourTabLifecycleState {
  return { initialTabBeforeTour: activeTab };
}

/**
 * Pure tab transition helper when stepping forward or backward in `stats-achievements` tour.
 */
export function stepStatsTourTabLifecycle(input: {
  nextTarget: string | null;
  currentTab: StatsAchievementsTab;
}): StatsAchievementsTab | null {
  const needed = requiredTabForStatsTarget(input.nextTarget);
  if (!needed || needed === input.currentTab) return null;
  return needed;
}

/**
 * Pure restore helper when closing `stats-achievements` tour via Concluir, Pular, Escape, or unmount.
 */
export function endStatsTourTabLifecycle(
  state: StatsTourTabLifecycleState,
  currentTab: StatsAchievementsTab,
): StatsAchievementsTab | null {
  return state.initialTabBeforeTour !== currentTab ? state.initialTabBeforeTour : null;
}
