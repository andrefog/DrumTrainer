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
  { id: "habit", title: "Tempo & Hábito", kidsTitle: "Ritmo Todo Dia", icon: "🔥" },
  { id: "songs", title: "Músicas", kidsTitle: "Shows & Músicas", icon: "🎵" },
  { id: "precision", title: "Precisão", kidsTitle: "Mira Perfeita", icon: "🎯" },
  { id: "study", title: "Estudo & Peças", kidsTitle: "Bateria & Aulas", icon: "🥁" },
  { id: "extras", title: "Extras & Zueira", kidsTitle: "Momentos Épicos", icon: "⚡" },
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
    label: "Bronze",
    color: "#e6a065",
    bg: "rgba(205, 127, 50, 0.18)",
    border: "rgba(205, 127, 50, 0.55)",
  },
  2: {
    level: 2,
    label: "Prata",
    color: "#e2e8f0",
    bg: "rgba(203, 213, 225, 0.18)",
    border: "rgba(203, 213, 225, 0.55)",
  },
  3: {
    level: 3,
    label: "Ouro",
    color: "#fbbf24",
    bg: "rgba(251, 191, 36, 0.18)",
    border: "rgba(251, 191, 36, 0.6)",
  },
  4: {
    level: 4,
    label: "Platina",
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
    title: "Tempo de Banqueta",
    description: "Acumule horas reais tocando na bateria.",
    kidsDescription: "Toque bastante na bateria para ganhar medalhas!",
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
    title: "Fogo na Baqueta",
    description: "Mantenha uma sequência de dias seguidos praticando.",
    kidsDescription: "Treine vários dias seguidos sem parar!",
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
    title: "Sem Acordar os Vizinhos",
    description: "Conclua uma música ou treino após as 22h.",
    kidsDescription: "Toque um som especial bem de noitinha!",
    icon: "🌙",
    format: "boolean",
    steps: [{ target: 1, level: 2 }],
    measure: (stats) => stats.lateNightCount,
  },

  // ── Músicas ──
  {
    id: "first_show",
    category: "songs",
    title: "Primeiro Show",
    description: "Conclua uma música inteira com 70% ou mais de precisão.",
    kidsDescription: "Termine sua primeira música mandando bem!",
    icon: "🎤",
    format: "boolean",
    steps: [{ target: 1, level: 1 }],
    measure: (stats) => stats.uniqueSongsCompleted70.length,
  },
  {
    id: "steady_hand",
    category: "songs",
    title: "Mão Firme",
    description: "Conclua uma música inteira com 90% ou mais de precisão.",
    kidsDescription: "Termine uma música quase sem errar nenhuma nota!",
    icon: "💪",
    format: "boolean",
    steps: [{ target: 1, level: 3 }],
    measure: (stats) => stats.uniqueSongsCompleted90.length,
  },
  {
    id: "masterpiece",
    category: "songs",
    title: "Obra-Prima",
    description: "Feche uma música com 100% de precisão e zero erros.",
    kidsDescription: "Acerte todas as notas de uma música inteira!",
    icon: "👑",
    format: "boolean",
    steps: [{ target: 1, level: 4 }],
    measure: (stats) => stats.uniqueSongsCompleted100.length,
  },
  {
    id: "marathoner",
    category: "songs",
    title: "Maratonista",
    description: "Feche uma música com mais de 500 ou 1.000 notas acima de 90%.",
    kidsDescription: "Vença uma música gigante cheia de notas!",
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
    title: "Setlist de Respeito",
    description: "Conclua músicas diferentes com 80% ou mais de precisão.",
    kidsDescription: "Colecione várias músicas diferentes no seu show!",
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
    title: "Do Lento ao Real",
    description: "Treine uma música abaixo de 80% e feche depois em 100% com >= 85%.",
    kidsDescription: "Treine devagarinho e depois arrebente na velocidade normal!",
    icon: "🐢",
    format: "boolean",
    steps: [{ target: 1, level: 3 }],
    measure: (stats) => stats.slowToRealSongs.length,
  },
  {
    id: "no_training_wheels",
    category: "songs",
    title: "Sem Rodinhas",
    description: "Feche uma música com >= 85% usando apenas a partitura pura.",
    kidsDescription: "Toque lendo só a partitura como um batera pro!",
    icon: "🎼",
    format: "boolean",
    steps: [{ target: 1, level: 3 }],
    measure: (stats) => stats.staffOnlyCompletedSongs.length,
  },

  // ── Precisão ──
  {
    id: "in_the_groove",
    category: "precision",
    title: "Embalado",
    description: "Alcance sequências longas de acertos seguidos (combo).",
    kidsDescription: "Faça um combo gigante sem perder o ritmo!",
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
    title: "Sniper do Tempo",
    description: "Acerte 30 ou 75 notas seguidas como Perfeito.",
    kidsDescription: "Acerte muitas notas perfeitas uma atrás da outra!",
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
    title: "Relógio Suíço",
    description: "Conclua uma música com jitter <= 22 ms e timing No tempo.",
    kidsDescription: "Toque certinho no tempo como um reloginho!",
    icon: "⌚",
    format: "boolean",
    steps: [{ target: 1, level: 4 }],
    measure: (stats) => stats.swissClockCount,
  },
  {
    id: "estepario_survivor",
    category: "precision",
    title: "Sobrevivente do Estepario",
    description: "Conclua uma música com >= 85% no nível El Estepario Siberiano.",
    kidsDescription: "Vença o desafio mais difícil da bateria!",
    icon: "🤘",
    format: "boolean",
    steps: [{ target: 1, level: 4 }],
    measure: (stats) => stats.esteparioCompletedSongs.length,
  },
  {
    id: "rock_mode",
    category: "precision",
    title: "Modo Rock",
    description: "Deixe o mascote em modo Rock em 1, 5 e 10 músicas diferentes.",
    kidsDescription: "Faça o mascote entrar no Modo Rock várias vezes!",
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
    title: "Primeira Virada",
    description: "Conclua seu primeiro treino na categoria de viradas.",
    kidsDescription: "Complete seu primeiro treino de virada!",
    icon: "🌀",
    format: "boolean",
    steps: [{ target: 1, level: 1 }],
    measure: (stats) => stats.fillDrillsCompletedCount,
  },
  {
    id: "dedicated_student",
    category: "study",
    title: "Aluno Dedicado",
    description: "Conclua lições da trilha de aprendizado.",
    kidsDescription: "Avance pela trilha completando várias lições!",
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
    title: "Mestre dos Fundamentos",
    description: "Complete todos os exercícios de uma categoria de treinos.",
    kidsDescription: "Complete todos os treinos de um estilo inteiro!",
    icon: "🏅",
    format: "boolean",
    steps: [{ target: 1, level: 3 }],
    measure: (stats) => stats.completedDrillCategories.length,
  },
  {
    id: "iron_leg",
    category: "study",
    title: "Perna de Aço",
    description: "Acerte milhares de golpes no bumbo.",
    kidsDescription: "Pise forte no bumbo milhares de vezes!",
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
    title: "Quebrador de Pele",
    description: "Acerte milhares de golpes na caixa.",
    kidsDescription: "Mande ver na caixa milhares de vezes!",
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
    title: "Senhor do Chimbal",
    description: "Acerte milhares de golpes no chimbal.",
    kidsDescription: "Domine o chimbal com milhares de acertos!",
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
    title: "Dor no Coração",
    description: "Erre exatamente 1 nota em uma música com 98% ou mais.",
    kidsDescription: "Quase 100%! Só uma notinha escapou!",
    icon: "💔",
    format: "boolean",
    steps: [{ target: 1, level: 2 }],
    measure: (stats) => stats.heartbreakCount,
  },
  {
    id: "never_give_up",
    category: "extras",
    title: "Não Desisto Nunca",
    description: "Complete uma música até o fim mesmo abaixo de 40%.",
    kidsDescription: "Chegou até o final sem desistir!",
    icon: "🛡️",
    format: "boolean",
    steps: [{ target: 1, level: 1 }],
    measure: (stats) => stats.neverGiveUpCount,
  },
  {
    id: "overcomer",
    category: "extras",
    title: "Superação",
    description: "Bata o seu próprio recorde em músicas 3 vezes.",
    kidsDescription: "Bata sua própria marca 3 vezes seguidas!",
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
      return `${curStr.replace(".", ",")}h / ${target}h`;
    }
    case "days":
      return `${Math.floor(clamped)} / ${target} dias`;
    case "songs":
      return `${Math.floor(clamped)} / ${target} ${target === 1 ? "música" : "músicas"}`;
    case "notes":
      return `${formatIntPtBr(Math.floor(clamped))} / ${formatIntPtBr(target)} notas`;
    case "combo":
      return `${formatIntPtBr(Math.floor(clamped))} / ${formatIntPtBr(target)}`;
    case "lessons":
      return `${Math.floor(clamped)} / ${target} lições`;
    case "hits":
      return `${formatCompactPtBr(Math.floor(clamped))} / ${formatCompactPtBr(target)}`;
    case "count":
      return `${Math.floor(clamped)} / ${target}`;
    case "boolean":
      return completed ? "Concluído" : "0 / 1";
  }
}

export function formatPlayTimePtBr(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds || 0));
  if (safe < 60) return `${safe}s`;
  const totalMinutes = Math.floor(safe / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} min`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${String(minutes).padStart(2, "0")}m`;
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
