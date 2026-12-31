import { translate } from "../../i18n/runtime";
import type { StatsAchievementsTab } from "../../ui/StatsAchievementsScreen";
import type { TourDefinition } from "../types";

/**
 * Contextual Spotlight tour for Conquistas & Estatísticas (`stats-achievements`),
 * automatically switching between `"stats"` and `"achievements"` tabs and restoring
 * the originally active tab on close.
 */
export const STATS_ACHIEVEMENTS_TOUR: TourDefinition = {
  id: "stats-achievements",
  get label() { return translate("tour_de_conquistas_e_estatisticas"); },
  steps: [
    {
      id: "stats-tabs",
      target: "stats-tabs",
      placement: "bottom",
      copy: {
        get title() { return translate("estatisticas_e_conquistas"); },
        get body() { return translate("alterne_entre_o_painel_de_estatisticas_do_seu_desempenho"); },
        get kidsTitle() { return translate("numeros_e_medalhas"); },
        get kidsBody() { return translate("aqui_voce_troca_entre_ver_seus_numeros_na_bateria_e_toda"); },
      },
    },
    {
      id: "stats-kpis",
      target: "stats-kpis",
      placement: "bottom",
      deferredMount: true,
      copy: {
        get title() { return translate("resumo_do_seu_progresso"); },
        get body() { return translate("acompanhe_tempo_real_tocando_sem_contar_pausas_no_menu_t"); },
        get kidsTitle() { return translate("seu_resumo_geral"); },
        get kidsBody() { return translate("veja_quanto_tempo_voce_ja_tocou_quantas_notas_acertou_se"); },
      },
    },
    {
      id: "stats-calendar",
      target: "stats-calendar",
      placement: "bottom",
      deferredMount: true,
      copy: {
        get title() { return translate("calendario_de_atividade"); },
        get body() { return translate("visualize_sua_constancia_diaria_nos_ultimos_30_ou_90_dia"); },
        get kidsTitle() { return translate("meus_dias_de_bateria_2"); },
        get kidsBody() { return translate("cada_quadradinho_colorido_e_um_dia_em_que_voce_tocou_da_"); },
      },
    },
    {
      id: "stats-distribution",
      target: "stats-distribution",
      placement: "top",
      deferredMount: true,
      copy: {
        get title() { return translate("distribuicao_de_acertos"); },
        get body() { return translate("compare_a_proporcao_de_golpes_julgados_como_perfeito_bom"); },
        get kidsTitle() { return translate("cores_dos_seus_acertos"); },
        get kidsBody() { return translate("veja_quantas_notas_foram_incrivel_bom_quase_ou_escapou_e"); },
      },
    },
    {
      id: "stats-pieces",
      target: "stats-pieces",
      placement: "top",
      deferredMount: true,
      copy: {
        get title() { return translate("sua_bateria_em_numeros"); },
        get body() { return translate("raio_x_completo_das_10_pecas_da_bateria_com_percentual_d"); },
        get kidsTitle() { return translate("sua_bateria_em_numeros_2"); },
        get kidsBody() { return translate("descubra_qual_peca_da_bateria_voce_mais_acertou_do_bumbo"); },
      },
    },
    {
      id: "stats-timing",
      target: "stats-timing",
      placement: "top",
      deferredMount: true,
      experienceModes: ["adult"],
      copy: {
        get title() { return translate("assinatura_ritmica_ms_e_jitter"); },
        get body() { return translate("analise_sua_tendencia_media_de_timing_adiantado_no_tempo"); },
      },
    },
    {
      id: "achievements-filters",
      target: "achievements-filters",
      placement: "bottom",
      deferredMount: true,
      copy: {
        get title() { return translate("filtros_de_conquistas"); },
        get body() { return translate("filtre_suas_conquistas_entre_todas_em_progresso_ou_concl"); },
        get kidsTitle() { return translate("filtrar_medalhas"); },
        get kidsBody() { return translate("veja_todas_as_medalhas_so_as_que_voce_ainda_esta_conquis"); },
      },
    },
    {
      id: "achievements-grid",
      target: "achievements-grid",
      placement: "top",
      deferredMount: true,
      copy: {
        get title() { return translate("medalhas_progressivas"); },
        get body() { return translate("cada_conquista_evolui_pelos_niveis_bronze_prata_ouro_pla"); },
        get kidsTitle() { return translate("colecao_de_medalhas"); },
        get kidsBody() { return translate("cada_cartao_mostra_sua_barrinha_crescendo_de_bronze_ate_"); },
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
