import { translate } from "../i18n/runtime";
import type { AchievementLevel, ProfileStats, UnlockedAchievement } from "../types/score";

export type AchievementCategoryId = "habit" | "songs" | "precision" | "study" | "extras";

export type AchievementTierStep = {
  /** Threshold value required to reach this step. */
  target: number;
  /** Medal level awarded (1=Bronze, 2=Prata, 3=Ouro, 4=Platina). */
  level: AchievementLevel;
  /** Optional step-specific label override (e.g. "25h"). */
  label?: string;
};

export type AchievementFormat = "hours" | "days" | "songs" | "notes" | "combo" | "lessons" | "hits" | "count" | "boolean";

export type AchievementDefinition = {
  id: string;
  category: AchievementCategoryId;
  title: string;
  description: string;
  /** Friendly shorter description used in Kids experience mode. */
  kidsDescription?: string;
  icon: string;
  format: AchievementFormat;
  steps: readonly AchievementTierStep[];
  measure: (stats: ProfileStats) => number;
};

export type AchievementCategoryMeta = {
  id: AchievementCategoryId;
  title: string;
  kidsTitle: string;
  icon: string;
};

export const ACHIEVEMENT_CATEGORIES: readonly AchievementCategoryMeta[] = [
  { id: "habit", get title() { return translate("tempo_habito"); }, get kidsTitle() { return translate("ritmo_todo_dia"); }, icon: "🔥" },
  { id: "songs", get title() { return translate("musicas_2"); }, get kidsTitle() { return translate("shows_musicas"); }, icon: "🎵" },
  { id: "precision", get title() { return translate("precisao"); }, get kidsTitle() { return translate("mira_perfeita"); }, icon: "🎯" },
  { id: "study", get title() { return translate("estudo_pecas"); }, get kidsTitle() { return translate("bateria_aulas"); }, icon: "🥁" },
  { id: "extras", get title() { return translate("extras_zueira"); }, get kidsTitle() { return translate("momentos_epicos"); }, icon: "⚡" },
];

export type AchievementTierMeta = {
  level: AchievementLevel;
  label: string;
  color: string;
  bg: string;
  border: string;
};

export const ACHIEVEMENT_TIER_META: Readonly<Record<AchievementLevel, AchievementTierMeta>> = {
  1: {
    level: 1,
    get label() { return translate("bronze"); },
    color: "#e6a065",
    bg: "rgba(205, 127, 50, 0.18)",
    border: "rgba(205, 127, 50, 0.55)",
  },
  2: {
    level: 2,
    get label() { return translate("prata"); },
    color: "#e2e8f0",
    bg: "rgba(203, 213, 225, 0.18)",
    border: "rgba(203, 213, 225, 0.55)",
  },
  3: {
    level: 3,
    get label() { return translate("ouro"); },
    color: "#fbbf24",
    bg: "rgba(251, 191, 36, 0.18)",
    border: "rgba(251, 191, 36, 0.6)",
  },
  4: {
    level: 4,
    get label() { return translate("platina"); },
    color: "#38bdf8",
    bg: "rgba(56, 189, 248, 0.2)",
    border: "rgba(56, 189, 248, 0.7)",
  },
};

export const ACHIEVEMENTS: readonly AchievementDefinition[] = [
  // ── Tempo & Hábito ──
  {
    id: "stool_time",
    category: "habit",
    get title() { return translate("tempo_de_banqueta"); },
    get description() { return translate("acumule_horas_reais_tocando_na_bateria"); },
    get kidsDescription() { return translate("toque_bastante_na_bateria_para_ganhar_medalhas"); },
    icon: "⏱️",
    format: "hours",
    steps: [
      { target: 1, level: 1, label: "1h" },
      { target: 5, level: 2, label: "5h" },
      { target: 10, level: 3, label: "10h" },
      { target: 25, level: 3, label: "25h" },
      { target: 50, level: 4, label: "50h" },
    ],
    measure: (stats) => stats.totalPlayTimeSec / 3600,
  },
  {
    id: "stick_fire",
    category: "habit",
    get title() { return translate("fogo_na_baqueta"); },
    get description() { return translate("mantenha_uma_sequencia_de_dias_seguidos_praticando"); },
    get kidsDescription() { return translate("treine_varios_dias_seguidos_sem_parar"); },
    icon: "🔥",
    format: "days",
    steps: [
      { target: 3, level: 1 },
      { target: 7, level: 2 },
      { target: 14, level: 3 },
      { target: 30, level: 4 },
    ],
    measure: (stats) => Math.max(stats.streakDays, stats.maxStreakDays),
  },
  {
    id: "quiet_neighbors",
    category: "habit",
    get title() { return translate("sem_acordar_os_vizinhos"); },
    get description() { return translate("conclua_uma_musica_ou_treino_apos_as_22h"); },
    get kidsDescription() { return translate("toque_um_som_especial_bem_de_noitinha"); },
    icon: "🌙",
    format: "boolean",
    steps: [{ target: 1, level: 2 }],
    measure: (stats) => stats.lateNightCount,
  },

  // ── Músicas ──
  {
    id: "first_show",
    category: "songs",
    get title() { return translate("primeiro_show"); },
    get description() { return translate("conclua_uma_musica_inteira_com_70_ou_mais_de_precisao"); },
    get kidsDescription() { return translate("termine_sua_primeira_musica_mandando_bem"); },
    icon: "🎤",
    format: "boolean",
    steps: [{ target: 1, level: 1 }],
    measure: (stats) => stats.uniqueSongsCompleted70.length,
  },
  {
    id: "steady_hand",
    category: "songs",
    get title() { return translate("mao_firme"); },
    get description() { return translate("conclua_uma_musica_inteira_com_90_ou_mais_de_precisao"); },
    get kidsDescription() { return translate("termine_uma_musica_quase_sem_errar_nenhuma_nota"); },
    icon: "💪",
    format: "boolean",
    steps: [{ target: 1, level: 3 }],
    measure: (stats) => stats.uniqueSongsCompleted90.length,
  },
  {
    id: "masterpiece",
    category: "songs",
    get title() { return translate("obra_prima"); },
    get description() { return translate("feche_uma_musica_com_100_de_precisao_e_zero_erros"); },
    get kidsDescription() { return translate("acerte_todas_as_notas_de_uma_musica_inteira"); },
    icon: "👑",
    format: "boolean",
    steps: [{ target: 1, level: 4 }],
    measure: (stats) => stats.uniqueSongsCompleted100.length,
  },
  {
    id: "marathoner",
    category: "songs",
    get title() { return translate("maratonista"); },
    get description() { return translate("feche_uma_musica_com_mais_de_500_ou_1_000_notas_acima_de"); },
    get kidsDescription() { return translate("venca_uma_musica_gigante_cheia_de_notas"); },
    icon: "🏃",
    format: "notes",
    steps: [
      { target: 500, level: 2 },
      { target: 1000, level: 4 },
    ],
    measure: (stats) => stats.marathonNotesBest,
  },
  {
    id: "respect_setlist",
    category: "songs",
    get title() { return translate("setlist_de_respeito"); },
    get description() { return translate("conclua_musicas_diferentes_com_80_ou_mais_de_precisao"); },
    get kidsDescription() { return translate("colecione_varias_musicas_diferentes_no_seu_show"); },
    icon: "🎶",
    format: "songs",
    steps: [
      { target: 5, level: 1 },
      { target: 15, level: 2 },
      { target: 30, level: 4 },
    ],
    measure: (stats) => stats.uniqueSongsCompleted80.length,
  },
  {
    id: "slow_to_real",
    category: "songs",
    get title() { return translate("do_lento_ao_real"); },
    get description() { return translate("treine_uma_musica_abaixo_de_80_e_feche_depois_em_100_com"); },
    get kidsDescription() { return translate("treine_devagarinho_e_depois_arrebente_na_velocidade_norm"); },
    icon: "🐢",
    format: "boolean",
    steps: [{ target: 1, level: 3 }],
    measure: (stats) => stats.slowToRealSongs.length,
  },
  {
    id: "no_training_wheels",
    category: "songs",
    get title() { return translate("sem_rodinhas"); },
    get description() { return translate("feche_uma_musica_com_85_usando_apenas_a_partitura_pura"); },
    get kidsDescription() { return translate("toque_lendo_so_a_partitura_como_um_batera_pro"); },
    icon: "🎼",
    format: "boolean",
    steps: [{ target: 1, level: 3 }],
    measure: (stats) => stats.staffOnlyCompletedSongs.length,
  },

  // ── Precisão ──
  {
    id: "in_the_groove",
    category: "precision",
    get title() { return translate("embalado"); },
    get description() { return translate("alcance_sequencias_longas_de_acertos_seguidos_combo"); },
    get kidsDescription() { return translate("faca_um_combo_gigante_sem_perder_o_ritmo"); },
    icon: "⚡",
    format: "combo",
    steps: [
      { target: 50, level: 1 },
      { target: 150, level: 2 },
      { target: 300, level: 3 },
      { target: 500, level: 4 },
    ],
    measure: (stats) => stats.maxComboEver,
  },
  {
    id: "time_sniper",
    category: "precision",
    get title() { return translate("sniper_do_tempo"); },
    get description() { return translate("acerte_30_ou_75_notas_seguidas_como_perfeito"); },
    get kidsDescription() { return translate("acerte_muitas_notas_perfeitas_uma_atras_da_outra"); },
    icon: "🎯",
    format: "combo",
    steps: [
      { target: 30, level: 2 },
      { target: 75, level: 4 },
    ],
    measure: (stats) => stats.maxPerfectStreakEver,
  },
  {
    id: "swiss_clock",
    category: "precision",
    get title() { return translate("relogio_suico"); },
    get description() { return translate("conclua_uma_musica_com_jitter_22_ms_e_timing_no_tempo"); },
    get kidsDescription() { return translate("toque_certinho_no_tempo_como_um_reloginho"); },
    icon: "⌚",
    format: "boolean",
    steps: [{ target: 1, level: 4 }],
    measure: (stats) => stats.swissClockCount,
  },
  {
    id: "estepario_survivor",
    category: "precision",
    get title() { return translate("sobrevivente_do_estepario"); },
    get description() { return translate("conclua_uma_musica_com_85_no_nivel_el_estepario_siberian"); },
    get kidsDescription() { return translate("venca_o_desafio_mais_dificil_da_bateria"); },
    icon: "🤘",
    format: "boolean",
    steps: [{ target: 1, level: 4 }],
    measure: (stats) => stats.esteparioCompletedSongs.length,
  },
  {
    id: "rock_mode",
    category: "precision",
    get title() { return translate("modo_rock"); },
    get description() { return translate("deixe_o_mascote_em_modo_rock_em_1_5_e_10_musicas_diferen"); },
    get kidsDescription() { return translate("faca_o_mascote_entrar_no_modo_rock_varias_vezes"); },
    icon: "🎸",
    format: "songs",
    steps: [
      { target: 1, level: 1 },
      { target: 5, level: 3 },
      { target: 10, level: 4 },
    ],
    measure: (stats) => stats.rockModeSongs.length,
  },

  // ── Estudo & Peças ──
  {
    id: "first_fill",
    category: "study",
    get title() { return translate("primeira_virada"); },
    get description() { return translate("conclua_seu_primeiro_treino_na_categoria_de_viradas"); },
    get kidsDescription() { return translate("complete_seu_primeiro_treino_de_virada"); },
    icon: "🌀",
    format: "boolean",
    steps: [{ target: 1, level: 1 }],
    measure: (stats) => stats.fillDrillsCompletedCount,
  },
  {
    id: "dedicated_student",
    category: "study",
    get title() { return translate("aluno_dedicado"); },
    get description() { return translate("conclua_licoes_da_trilha_de_aprendizado"); },
    get kidsDescription() { return translate("avance_pela_trilha_completando_varias_licoes"); },
    icon: "🎓",
    format: "lessons",
    steps: [
      { target: 5, level: 1 },
      { target: 20, level: 2 },
      { target: 50, level: 3 },
      { target: 98, level: 4 },
    ],
    measure: (stats) => stats.lessonsCompletedCount,
  },
  {
    id: "fundamentals_master",
    category: "study",
    get title() { return translate("mestre_dos_fundamentos"); },
    get description() { return translate("complete_todos_os_exercicios_de_uma_categoria_de_treinos"); },
    get kidsDescription() { return translate("complete_todos_os_treinos_de_um_estilo_inteiro"); },
    icon: "🏅",
    format: "boolean",
    steps: [{ target: 1, level: 3 }],
    measure: (stats) => stats.completedDrillCategories.length,
  },
  {
    id: "iron_leg",
    category: "study",
    get title() { return translate("perna_de_aco"); },
    get description() { return translate("acerte_milhares_de_golpes_no_bumbo"); },
    get kidsDescription() { return translate("pise_forte_no_bumbo_milhares_de_vezes"); },
    icon: "🦵",
    format: "hits",
    steps: [
      { target: 1_000, level: 1 },
      { target: 10_000, level: 3 },
      { target: 50_000, level: 4 },
    ],
    measure: (stats) => stats.pieceStats.kick.hits,
  },
  {
    id: "skin_breaker",
    category: "study",
    get title() { return translate("quebrador_de_pele"); },
    get description() { return translate("acerte_milhares_de_golpes_na_caixa"); },
    get kidsDescription() { return translate("mande_ver_na_caixa_milhares_de_vezes"); },
    icon: "🥁",
    format: "hits",
    steps: [
      { target: 1_000, level: 1 },
      { target: 10_000, level: 3 },
      { target: 50_000, level: 4 },
    ],
    measure: (stats) => stats.pieceStats.snare.hits,
  },
  {
    id: "hihat_lord",
    category: "study",
    get title() { return translate("senhor_do_chimbal"); },
    get description() { return translate("acerte_milhares_de_golpes_no_chimbal"); },
    get kidsDescription() { return translate("domine_o_chimbal_com_milhares_de_acertos"); },
    icon: "✨",
    format: "hits",
    steps: [
      { target: 2_500, level: 2 },
      { target: 15_000, level: 4 },
    ],
    measure: (stats) =>
      stats.pieceStats.hihat_closed.hits +
      stats.pieceStats.hihat_open.hits +
      stats.pieceStats.hihat_pedal.hits,
  },

  // ── Extras & Zueira ──
  {
    id: "heartbreak",
    category: "extras",
    get title() { return translate("dor_no_coracao"); },
    get description() { return translate("erre_exatamente_1_nota_em_uma_musica_com_98_ou_mais"); },
    get kidsDescription() { return translate("quase_100_so_uma_notinha_escapou"); },
    icon: "💔",
    format: "boolean",
    steps: [{ target: 1, level: 2 }],
    measure: (stats) => stats.heartbreakCount,
  },
  {
    id: "never_give_up",
    category: "extras",
    get title() { return translate("nao_desisto_nunca"); },
    get description() { return translate("complete_uma_musica_ate_o_fim_mesmo_abaixo_de_40"); },
    get kidsDescription() { return translate("chegou_ate_o_final_sem_desistir"); },
    icon: "🛡️",
    format: "boolean",
    steps: [{ target: 1, level: 1 }],
    measure: (stats) => stats.neverGiveUpCount,
  },
  {
    id: "overcomer",
    category: "extras",
    get title() { return translate("superacao"); },
    get description() { return translate("bata_o_seu_proprio_recorde_em_musicas_3_vezes"); },
    get kidsDescription() { return translate("bata_sua_propria_marca_3_vezes_seguidas"); },
    icon: "🚀",
    format: "count",
    steps: [{ target: 3, level: 3 }],
    measure: (stats) => stats.recordBeatsCount,
  },
];

export const ACHIEVEMENT_BY_ID: ReadonlyMap<string, AchievementDefinition> = new Map(
  ACHIEVEMENTS.map((def) => [def.id, def]),
);

export type NewlyUnlockedAchievement = {
  id: string;
  title: string;
  icon: string;
  category: AchievementCategoryId;
  level: AchievementLevel;
  tierLabel: string;
  isUpgrade: boolean;
  unlockedAt: string;
};

export type AchievementEvaluationResult = {
  nextUnlocked: Record<string, UnlockedAchievement>;
  newlyUnlocked: NewlyUnlockedAchievement[];
};

/**
 * Evaluates all achievement definitions against the current `ProfileStats`,
 * preserving previously unlocked levels (never downgrading) and returning
 * any newly unlocked or upgraded achievements to be queued for the result UI.
 */
export function evaluateAchievements(
  stats: ProfileStats,
  previousUnlocked: Readonly<Record<string, UnlockedAchievement>>,
  nowIso: string = new Date().toISOString(),
): AchievementEvaluationResult {
  const nextUnlocked: Record<string, UnlockedAchievement> = {};
  for (const [id, item] of Object.entries(previousUnlocked)) {
    nextUnlocked[id] = { unlockedAt: item.unlockedAt, level: item.level };
  }
  const newlyUnlocked: NewlyUnlockedAchievement[] = [];

  for (const def of ACHIEVEMENTS) {
    const value = def.measure(stats);
    const achieved = highestAchievedLevel(def.steps, value);
    if (!achieved) continue;

    const existing = nextUnlocked[def.id];
    const prevLevel = existing?.level ?? 0;
    if (achieved > prevLevel) {
      nextUnlocked[def.id] = {
        unlockedAt: nowIso,
        level: achieved,
      };
      newlyUnlocked.push({
        id: def.id,
        title: def.title,
        icon: def.icon,
        category: def.category,
        level: achieved,
        tierLabel: ACHIEVEMENT_TIER_META[achieved].label,
        isUpgrade: prevLevel > 0,
        unlockedAt: nowIso,
      });
    }
  }

  return { nextUnlocked, newlyUnlocked };
}

export type AchievementViewModel = {
  definition: AchievementDefinition;
  currentValue: number;
  targetValue: number;
  progressPct: number;
  progressLabel: string;
  currentLevel: AchievementLevel | null;
  nextLevel: AchievementLevel | null;
  completedStepCount: number;
  totalStepCount: number;
  isUnlocked: boolean;
  isCompleted: boolean;
  isInProgress: boolean;
  unlockedAt: string | null;
};

export type AchievementFilter = "all" | "in_progress" | "completed";

/**
 * Builds rich presentation models for the Conquistas tab, including current step,
 * progress bar percentage, formatted progress string (e.g. `7,2h / 10h`), and medal tier.
 */
export function buildAchievementViewModels(
  stats: ProfileStats,
  unlocked: Readonly<Record<string, UnlockedAchievement>>,
): AchievementViewModel[] {
  return ACHIEVEMENTS.map((def) => {
    const currentValue = Math.max(0, def.measure(stats));
    const saved = unlocked[def.id] ?? null;

    let completedStepCount = 0;
    for (const step of def.steps) {
      if (currentValue >= step.target) completedStepCount += 1;
    }

    const derivedLevel = highestAchievedLevel(def.steps, currentValue);
    const currentLevel: AchievementLevel | null =
      saved && derivedLevel
        ? (Math.max(saved.level, derivedLevel) as AchievementLevel)
        : (saved?.level ?? derivedLevel);

    const maxStep = def.steps[def.steps.length - 1]!;
    const isCompleted =
      completedStepCount >= def.steps.length ||
      (saved != null && saved.level >= maxStep.level && def.steps.length === 1);

    const activeStep = isCompleted ? maxStep : def.steps[completedStepCount] ?? maxStep;
    const targetValue = activeStep.target;
    const rawPct = targetValue > 0 ? (currentValue / targetValue) * 100 : 0;
    const progressPct = isCompleted ? 100 : Math.max(0, Math.min(99, Math.round(rawPct)));

    const isUnlocked = currentLevel != null;
    const isInProgress = !isCompleted && (currentValue > 0 || isUnlocked);

    return {
      definition: def,
      currentValue,
      targetValue,
      progressPct,
      progressLabel: formatAchievementProgress(def.format, currentValue, targetValue, isCompleted),
      currentLevel,
      nextLevel: isCompleted ? null : activeStep.level,
      completedStepCount: isCompleted ? def.steps.length : completedStepCount,
      totalStepCount: def.steps.length,
      isUnlocked,
      isCompleted,
      isInProgress,
      unlockedAt: saved?.unlockedAt ?? null,
    };
  });
}

export function filterAchievementViewModels(
  items: readonly AchievementViewModel[],
  filter: AchievementFilter,
): AchievementViewModel[] {
  if (filter === "all") return [...items];
  if (filter === "completed") return items.filter((item) => item.isCompleted);
  return items.filter((item) => !item.isCompleted);
}

export function formatAchievementProgress(
  format: AchievementFormat,
  current: number,
  target: number,
  completed: boolean,
): string {
  const clamped = completed ? target : Math.min(current, target);
  switch (format) {
    case "hours": {
      const curStr = clamped >= 10 ? clamped.toFixed(1) : clamped.toFixed(1);
      return translate("h_h", { v0: curStr.replace(".", ","), target });
    }
    case "days":
      return translate("dias_2", { v0: Math.floor(clamped), target });
    case "songs":
      return translate("msg_5fa54d14", { v0: Math.floor(clamped), target, v2: target === 1 ? translate("musica_2") : translate("musicas") });
    case "notes":
      return translate("notas_3", { v0: formatIntPtBr(Math.floor(clamped)), v1: formatIntPtBr(target) });
    case "combo":
      return `${formatIntPtBr(Math.floor(clamped))} / ${formatIntPtBr(target)}`;
    case "lessons":
      return translate("licoes_4", { v0: Math.floor(clamped), target });
    case "hits":
      return `${formatCompactPtBr(Math.floor(clamped))} / ${formatCompactPtBr(target)}`;
    case "count":
      return translate("msg_92c7a1d8", { v0: Math.floor(clamped), target });
    case "boolean":
      return completed ? translate("concluido") : "0 / 1";
  }
}

export function formatPlayTimePtBr(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds || 0));
  if (safe < 60) return `${safe}s`;
  const totalMinutes = Math.floor(safe / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return translate("min", { minutes });
  if (minutes === 0) return `${hours}h`;
  return translate("h_m", { hours, v1: String(minutes).padStart(2, "0") });
}

export function formatIntPtBr(value: number): string {
  return Math.round(value).toLocaleString("pt-BR");
}

function formatCompactPtBr(value: number): string {
  if (value >= 10_000) {
    const k = value / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1).replace(".", ",")}k`;
  }
  return formatIntPtBr(value);
}

function highestAchievedLevel(
  steps: readonly AchievementTierStep[],
  value: number,
): AchievementLevel | null {
  let highest: AchievementLevel | null = null;
  for (const step of steps) {
    if (value >= step.target) {
      highest = highest == null ? step.level : (Math.max(highest, step.level) as AchievementLevel);
    }
  }
  return highest;
}
