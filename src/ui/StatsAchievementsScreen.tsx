import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { PlayerProfile } from "../learn/progress";
import { ArrowLeftIcon } from "../learn/ui/roadmap/RoadmapIcons";
import type { PieceColors } from "../pieces/colors";
import { PIECES, PIECE_ORDER } from "../pieces/mapping";
import {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENT_TIER_META,
  buildAchievementViewModels,
  filterAchievementViewModels,
  formatIntPtBr,
  formatPlayTimePtBr,
  type AchievementFilter,
} from "../score/achievements";
import { formatLocalIsoDay } from "../score/profileStats";
import { ThemeBackdrop } from "../theme/ThemeBackdrop";
import { getThemeById, type ExperienceMode, type ThemeId } from "../theme/themes";
import { useTour } from "../tour/TourContext";
import { TourHelpButton } from "../tour/TourHelpButton";
import {
  createStatsTourTabLifecycle,
  endStatsTourTabLifecycle,
  stepStatsTourTabLifecycle,
  type StatsTourTabLifecycleState,
} from "../tour/tours/statsAchievementsTour";
import "./statsAchievements.css";

export type StatsAchievementsTab = "stats" | "achievements";

const HIT_BAR_COLORS = {
  perfect: "#4ade80",
  good: "#fbbf24",
  poor: "#fb923c",
  miss: "#f87171",
} as const;

export function achievementBadgeAssetUrl(): string {
  const base = import.meta.env.BASE_URL || "/";
  return `${base.endsWith("/") ? base : `${base}/`}assets/icons/achievement-badge.png`;
}

export type ActivityDayCell = {
  iso: string;
  label: string;
  count: number;
  level: 0 | 1 | 2 | 3;
  isToday: boolean;
};

/**
 * Pure helper building the last N days (30 or 90) of calendar activity cells
 * from `practiceDays` + `stats.dailyActivity`.
 */
export function buildActivityCalendar(
  daysCount: 30 | 90,
  practiceDays: readonly string[],
  dailyActivity: Readonly<Record<string, number>>,
  today: Date = new Date(),
): ActivityDayCell[] {
  const practicedSet = new Set(practiceDays);
  const todayIso = formatLocalIsoDay(today);
  const cells: ActivityDayCell[] = [];
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  start.setDate(start.getDate() - (daysCount - 1));

  for (let i = 0; i < daysCount; i += 1) {
    const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const iso = formatLocalIsoDay(cursor);
    const count = Math.max(dailyActivity[iso] ?? 0, practicedSet.has(iso) ? 1 : 0);
    const level: 0 | 1 | 2 | 3 =
      count >= 5 ? 3 : count >= 2 ? 2 : count >= 1 ? 1 : 0;
    const dd = String(cursor.getDate()).padStart(2, "0");
    const mm = String(cursor.getMonth() + 1).padStart(2, "0");
    cells.push({
      iso,
      label: `${dd}/${mm}`,
      count,
      level,
      isToday: iso === todayIso,
    });
  }
  return cells;
}

type Props = {
  player: PlayerProfile;
  experienceMode: ExperienceMode;
  theme?: ThemeId;
  colors: PieceColors;
  initialTab?: StatsAchievementsTab;
  onTabChange?: (tab: StatsAchievementsTab) => void;
  onBack: () => void;
};

export function StatsAchievementsScreen({
  player,
  experienceMode,
  theme,
  colors,
  initialTab = "stats",
  onTabChange,
  onBack,
}: Props) {
  const [tab, setTab] = useState<StatsAchievementsTab>(initialTab);
  const [filter, setFilter] = useState<AchievementFilter>("all");
  const [calendarRange, setCalendarRange] = useState<30 | 90>(30);

  const isKids = experienceMode === "kids";
  const resolvedThemeId = theme ?? player.themeId;
  const themeDef = useMemo(() => getThemeById(resolvedThemeId), [resolvedThemeId]);
  const stats = player.stats;

  const selectTab = useCallback(
    (next: StatsAchievementsTab) => {
      setTab(next);
      onTabChange?.(next);
    },
    [onTabChange],
  );

  // Spotlight tour binding: automatic tab switching ("stats" <-> "achievements") + guaranteed restore
  const tour = useTour();
  const registerScreenBinding = tour?.registerScreenBinding;
  const tabRef = useRef<StatsAchievementsTab>(tab);
  tabRef.current = tab;
  const tourTabLifecycleRef = useRef<StatsTourTabLifecycleState>(createStatsTourTabLifecycle(tab));

  useEffect(() => {
    if (!registerScreenBinding) return;
    return registerScreenBinding("stats-achievements", {
      onStart: () => {
        tourTabLifecycleRef.current = createStatsTourTabLifecycle(tabRef.current);
      },
      onStepChange: (nextStep) => {
        const switchTo = stepStatsTourTabLifecycle({
          nextTarget: nextStep?.target ?? null,
          currentTab: tabRef.current,
        });
        if (switchTo) {
          selectTab(switchTo);
        }
      },
      onEnd: () => {
        const restoreTab = endStatsTourTabLifecycle(
          tourTabLifecycleRef.current,
          tabRef.current,
        );
        if (restoreTab) {
          selectTab(restoreTab);
        }
      },
    });
  }, [registerScreenBinding, selectTab]);

  const achievementCards = useMemo(
    () => buildAchievementViewModels(stats, player.unlockedAchievements),
    [stats, player.unlockedAchievements],
  );

  const filteredCards = useMemo(
    () => filterAchievementViewModels(achievementCards, filter),
    [achievementCards, filter],
  );

  const achievementCounts = useMemo(() => {
    const completed = achievementCards.filter((item) => item.isCompleted).length;
    const unlocked = achievementCards.filter((item) => item.isUnlocked).length;
    return {
      total: achievementCards.length,
      completed,
      inProgress: achievementCards.length - completed,
      unlocked,
    };
  }, [achievementCards]);

  const calendarCells = useMemo(
    () => buildActivityCalendar(calendarRange, player.practiceDays, stats.dailyActivity),
    [calendarRange, player.practiceDays, stats.dailyActivity],
  );

  const totalStars = useMemo(() => {
    let sum = 0;
    for (const lesson of Object.values(player.lessons)) sum += lesson.stars;
    return sum;
  }, [player.lessons]);

  const hitTotal =
    stats.hitCounts.perfect +
    stats.hitCounts.good +
    stats.hitCounts.poor +
    stats.hitCounts.miss;
  const hitDistribution = useMemo(() => {
    const segments = [
      {
        key: "perfect" as const,
        label: isKids ? "Incrível" : "Perfeito",
        count: stats.hitCounts.perfect,
        color: HIT_BAR_COLORS.perfect,
      },
      {
        key: "good" as const,
        label: "Bom",
        count: stats.hitCounts.good,
        color: HIT_BAR_COLORS.good,
      },
      {
        key: "poor" as const,
        label: isKids ? "Quase" : "Ruim",
        count: stats.hitCounts.poor,
        color: HIT_BAR_COLORS.poor,
      },
      {
        key: "miss" as const,
        label: isKids ? "Escapou" : "Passou",
        count: stats.hitCounts.miss,
        color: HIT_BAR_COLORS.miss,
      },
    ];
    return segments.map((seg) => ({
      ...seg,
      pct: hitTotal > 0 ? Math.round((seg.count / hitTotal) * 1000) / 10 : 0,
    }));
  }, [hitTotal, isKids, stats.hitCounts]);

  const overallAccuracyPct =
    stats.totalNotesPlayed > 0
      ? Math.round((stats.totalNotesHit / stats.totalNotesPlayed) * 100)
      : 0;

  const pieceRows = useMemo(
    () =>
      PIECE_ORDER.map((id) => {
        const entry = stats.pieceStats[id] ?? { hits: 0, total: 0, perfects: 0 };
        const accuracy = entry.total > 0 ? Math.round((entry.hits / entry.total) * 100) : 0;
        const perfectPct = entry.total > 0 ? Math.round((entry.perfects / entry.total) * 100) : 0;
        return {
          id,
          label: PIECES[id].label,
          color: colors[id] ?? PIECES[id].color,
          hits: entry.hits,
          total: entry.total,
          perfects: entry.perfects,
          accuracy,
          perfectPct,
        };
      }),
    [colors, stats.pieceStats],
  );

  const rhythmicTimingLabel =
    stats.timingSamplesCount === 0
      ? "Sem dados ainda"
      : Math.abs(stats.avgTimingOffsetMs) < 12
        ? "No tempo"
        : stats.avgTimingOffsetMs < 0
          ? `Adiantado (${Math.round(stats.avgTimingOffsetMs)} ms)`
          : `Atrasado (+${Math.round(stats.avgTimingOffsetMs)} ms)`;

  const activeCalendarDays = calendarCells.filter((cell) => cell.count > 0).length;

  return (
    <section
      className={`stats-screen is-mode-${experienceMode} is-scheme-${themeDef.colorScheme}`}
      data-screen="stats-achievements"
      data-experience-mode={experienceMode}
      data-theme={themeDef.id}
      data-color-scheme={themeDef.colorScheme}
      data-active-tab={tab}
      aria-label="Conquistas e Estatísticas"
    >
      <ThemeBackdrop
        theme={themeDef}
        variant="celebration"
        showEqualizer={themeDef.colorScheme === "dark"}
      />

      <header className="stats-header">
        <div className="stats-header-left">
          <button
            type="button"
            className="stats-back-btn icon-action-btn"
            aria-label="Voltar"
            title="Voltar"
            onClick={onBack}
          >
            <ArrowLeftIcon size={18} />
          </button>

          <div className="stats-brand">
            <img
              src={achievementBadgeAssetUrl()}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="stats-banner-icon"
              data-stats-banner-icon="1"
            />
            <div className="stats-brand-copy">
              <h1 className="stats-title">Conquistas &amp; Estatísticas</h1>
              <p className="stats-subtitle">Seu progresso, medalhas e histórico musical</p>
            </div>
          </div>
        </div>

        <div className="stats-header-right">
          <div className="stats-profile-pill" aria-label={`Perfil ativo: ${player.name}`}>
            <span className="stats-profile-name">{player.name}</span>
            <span className="stats-profile-medals">
              🏅 {achievementCounts.unlocked}/{achievementCounts.total}
            </span>
          </div>
          <TourHelpButton tourId="stats-achievements" />
        </div>
      </header>

      <div className="stats-tabs-bar" role="tablist" aria-label="Seções de Conquistas e Estatísticas" data-tour="stats-tabs">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "stats"}
          className={`stats-tab-btn${tab === "stats" ? " is-active" : ""}`}
          data-stats-tab="stats"
          onClick={() => selectTab("stats")}
        >
          <span aria-hidden="true">📊</span>
          <span>Estatísticas</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "achievements"}
          className={`stats-tab-btn${tab === "achievements" ? " is-active" : ""}`}
          data-stats-tab="achievements"
          onClick={() => selectTab("achievements")}
        >
          <span aria-hidden="true">🏆</span>
          <span>Conquistas</span>
          <span className="stats-tab-count">
            {achievementCounts.completed}/{achievementCounts.total}
          </span>
        </button>
      </div>

      <div className="stats-body">
        {tab === "stats" ? (
          <div className="stats-panel" role="tabpanel" aria-label="Estatísticas">
            {/* Top Summary Cards */}
            <div className="stats-kpi-grid" data-stats-kpi-grid="1" data-tour="stats-kpis">
              <article className="stats-kpi-card">
                <span className="stats-kpi-icon" aria-hidden="true">⏱️</span>
                <div className="stats-kpi-copy">
                  <span className="stats-kpi-label">
                    {isKids ? "Tempo tocando" : "Tempo total de prática"}
                  </span>
                  <strong className="stats-kpi-value">
                    {formatPlayTimePtBr(stats.totalPlayTimeSec)}
                  </strong>
                  <span className="stats-kpi-sub">
                    {formatIntPtBr(stats.totalSessions)}{" "}
                    {stats.totalSessions === 1 ? "sessão" : "sessões"}
                  </span>
                </div>
              </article>

              <article className="stats-kpi-card">
                <span className="stats-kpi-icon" aria-hidden="true">🥁</span>
                <div className="stats-kpi-copy">
                  <span className="stats-kpi-label">Notas acertadas</span>
                  <strong className="stats-kpi-value">
                    {formatIntPtBr(stats.totalNotesHit)}
                  </strong>
                  <span className="stats-kpi-sub">
                    {stats.totalNotesPlayed > 0
                      ? `${overallAccuracyPct}% de ${formatIntPtBr(stats.totalNotesPlayed)} notas`
                      : "Toque sua primeira música!"}
                  </span>
                </div>
              </article>

              <article className="stats-kpi-card">
                <span className="stats-kpi-icon" aria-hidden="true">🔥</span>
                <div className="stats-kpi-copy">
                  <span className="stats-kpi-label">Sequência de dias</span>
                  <strong className="stats-kpi-value">
                    {stats.streakDays} {stats.streakDays === 1 ? "dia" : "dias"}
                  </strong>
                  <span className="stats-kpi-sub">
                    Recorde: {stats.maxStreakDays}{" "}
                    {stats.maxStreakDays === 1 ? "dia" : "dias"}
                  </span>
                </div>
              </article>

              <article className="stats-kpi-card">
                <span className="stats-kpi-icon" aria-hidden="true">
                  {isKids ? "⭐" : "🎵"}
                </span>
                <div className="stats-kpi-copy">
                  <span className="stats-kpi-label">
                    {isKids ? "Músicas & Estrelas" : "Músicas concluídas"}
                  </span>
                  <strong className="stats-kpi-value">
                    {isKids
                      ? `${formatIntPtBr(totalStars)} ★`
                      : formatIntPtBr(stats.uniqueSongsCompleted70.length)}
                  </strong>
                  <span className="stats-kpi-sub">
                    70%: {stats.uniqueSongsCompleted70.length} · 90%:{" "}
                    {stats.uniqueSongsCompleted90.length} · 100%:{" "}
                    {stats.uniqueSongsCompleted100.length}
                  </span>
                </div>
              </article>
            </div>

            {isKids ? (
              <div className="stats-kids-highlights" data-kids-stats-highlights="1">
                <div className="stats-highlight-chip">
                  <span className="stats-highlight-emoji" aria-hidden="true">⚡</span>
                  <strong>{formatIntPtBr(stats.maxComboEver)}</strong>
                  <span>Maior Combo</span>
                </div>
                <div className="stats-highlight-chip">
                  <span className="stats-highlight-emoji" aria-hidden="true">🌟</span>
                  <strong>{formatIntPtBr(player.stickers.length)}</strong>
                  <span>Figurinhas</span>
                </div>
                <div className="stats-highlight-chip">
                  <span className="stats-highlight-emoji" aria-hidden="true">🎓</span>
                  <strong>{formatIntPtBr(stats.lessonsCompletedCount)}</strong>
                  <span>Lições Feitas</span>
                </div>
                <div className="stats-highlight-chip">
                  <span className="stats-highlight-emoji" aria-hidden="true">💎</span>
                  <strong>{formatIntPtBr(stats.platinasCount)}</strong>
                  <span>Platinas</span>
                </div>
              </div>
            ) : null}

            {/* Activity Calendar Heatmap */}
            <section className="stats-section-card" aria-label="Calendário de atividade" data-tour="stats-calendar">
              <div className="stats-section-head">
                <div>
                  <h2 className="stats-section-title">
                    {isKids ? "Meus dias de bateria" : "Atividade recente"}
                  </h2>
                  <p className="stats-section-desc">
                    {activeCalendarDays}{" "}
                    {activeCalendarDays === 1 ? "dia ativo" : "dias ativos"} nos últimos{" "}
                    {calendarRange} dias
                  </p>
                </div>
                <div className="stats-range-toggle" role="group" aria-label="Período do calendário">
                  <button
                    type="button"
                    className={`stats-pill-btn${calendarRange === 30 ? " is-active" : ""}`}
                    aria-pressed={calendarRange === 30}
                    onClick={() => setCalendarRange(30)}
                  >
                    30 dias
                  </button>
                  <button
                    type="button"
                    className={`stats-pill-btn${calendarRange === 90 ? " is-active" : ""}`}
                    aria-pressed={calendarRange === 90}
                    onClick={() => setCalendarRange(90)}
                  >
                    90 dias
                  </button>
                </div>
              </div>
              <div
                className={`stats-calendar-grid is-range-${calendarRange}`}
                data-activity-calendar={calendarRange}
              >
                {calendarCells.map((cell) => (
                  <div
                    key={cell.iso}
                    className={`stats-calendar-cell is-level-${cell.level}${cell.isToday ? " is-today" : ""}`}
                    title={`${cell.label}: ${cell.count} ${cell.count === 1 ? "sessão" : "sessões"}`}
                    aria-label={`${cell.label}: ${cell.count} ${cell.count === 1 ? "sessão" : "sessões"}`}
                  />
                ))}
              </div>
            </section>

            {/* Stacked Note Distribution Bar */}
            <section className="stats-section-card" aria-label="Distribuição de notas" data-tour="stats-distribution">
              <div className="stats-section-head">
                <div>
                  <h2 className="stats-section-title">Distribuição de notas</h2>
                  <p className="stats-section-desc">
                    {hitTotal > 0
                      ? `${formatIntPtBr(hitTotal)} notas julgadas no total`
                      : "Jogue uma música ou treino para ver sua distribuição"}
                  </p>
                </div>
              </div>

              <div
                className="stats-stacked-bar"
                data-hit-distribution-bar="1"
                role="img"
                aria-label={hitDistribution
                  .map((seg) => `${seg.label}: ${seg.count} (${seg.pct}%)`)
                  .join(", ")}
              >
                {hitTotal > 0 ? (
                  hitDistribution.map((seg) =>
                    seg.count > 0 ? (
                      <div
                        key={seg.key}
                        className="stats-stacked-segment"
                        style={{
                          width: `${Math.max(2, seg.pct)}%`,
                          backgroundColor: seg.color,
                        }}
                        title={`${seg.label}: ${formatIntPtBr(seg.count)} (${seg.pct}%)`}
                      />
                    ) : null,
                  )
                ) : (
                  <div className="stats-stacked-empty" />
                )}
              </div>

              <div className="stats-stacked-legend">
                {hitDistribution.map((seg) => (
                  <div key={seg.key} className="stats-legend-item">
                    <span
                      className="stats-legend-dot"
                      style={{ backgroundColor: seg.color }}
                      aria-hidden="true"
                    />
                    <span className="stats-legend-label">{seg.label}</span>
                    <strong className="stats-legend-val">
                      {formatIntPtBr(seg.count)}
                    </strong>
                    <span className="stats-legend-pct">({seg.pct}%)</span>
                  </div>
                ))}
              </div>
            </section>

            {/* Adult-focused Rhythmic Signature & Piece X-Ray vs Kids Drum Kit Favorites */}
            {!isKids ? (
              <>
                <section
                  className="stats-section-card"
                  data-rhythmic-signature="1"
                  data-tour="stats-timing"
                  aria-label="Assinatura rítmica"
                >
                  <div className="stats-section-head">
                    <div>
                      <h2 className="stats-section-title">Assinatura rítmica</h2>
                      <p className="stats-section-desc">
                        Estabilidade temporal, tendência de adiantamento/atraso e consistência
                      </p>
                    </div>
                  </div>
                  <div className="stats-signature-grid">
                    <div className="stats-signature-metric">
                      <span className="stats-signature-label">Timing médio</span>
                      <strong className="stats-signature-value">{rhythmicTimingLabel}</strong>
                    </div>
                    <div className="stats-signature-metric">
                      <span className="stats-signature-label">Jitter geral</span>
                      <strong className="stats-signature-value">
                        {stats.timingSamplesCount > 0
                          ? `${stats.avgJitterMs.toFixed(1).replace(".", ",")} ms`
                          : "—"}
                      </strong>
                    </div>
                    <div className="stats-signature-metric">
                      <span className="stats-signature-label">Melhor combo</span>
                      <strong className="stats-signature-value">
                        {formatIntPtBr(stats.maxComboEver)}
                      </strong>
                    </div>
                    <div className="stats-signature-metric">
                      <span className="stats-signature-label">Sequência de Perfeitos</span>
                      <strong className="stats-signature-value">
                        {formatIntPtBr(stats.maxPerfectStreakEver)}
                      </strong>
                    </div>
                    <div className="stats-signature-metric">
                      <span className="stats-signature-label">Full Combos</span>
                      <strong className="stats-signature-value">
                        {formatIntPtBr(stats.fullCombosCount)}
                      </strong>
                    </div>
                    <div className="stats-signature-metric">
                      <span className="stats-signature-label">Platinas (100%)</span>
                      <strong className="stats-signature-value">
                        {formatIntPtBr(stats.platinasCount)}
                      </strong>
                    </div>
                  </div>
                </section>

                <section
                  className="stats-section-card"
                  data-piece-xray="1"
                  data-tour="stats-pieces"
                  aria-label="Desempenho por peça"
                >
                  <div className="stats-section-head">
                    <div>
                      <h2 className="stats-section-title">Desempenho por peça (Raio-X)</h2>
                      <p className="stats-section-desc">
                        Precisão e volume acumulado de golpes em cada peça da bateria
                      </p>
                    </div>
                  </div>
                  <div className="stats-piece-grid">
                    {pieceRows.map((piece) => (
                      <div
                        key={piece.id}
                        className="stats-piece-row"
                        style={{ "--piece-color": piece.color } as CSSProperties}
                      >
                        <div className="stats-piece-head">
                          <span className="stats-piece-dot" aria-hidden="true" />
                          <span className="stats-piece-name">{piece.label}</span>
                          <span className="stats-piece-pct">
                            {piece.total > 0 ? `${piece.accuracy}%` : "—"}
                          </span>
                        </div>
                        <div className="stats-piece-bar-track" aria-hidden="true">
                          <div
                            className="stats-piece-bar-fill"
                            style={{ width: `${piece.total > 0 ? piece.accuracy : 0}%` }}
                          />
                        </div>
                        <div className="stats-piece-meta">
                          <span>{formatIntPtBr(piece.hits)} acertos</span>
                          <span>
                            {piece.total > 0
                              ? `${formatIntPtBr(piece.perfects)} perfeitos (${piece.perfectPct}%)`
                              : "Sem golpes registrados"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            ) : (
              <section
                className="stats-section-card"
                data-kids-piece-summary="1"
                data-tour="stats-pieces"
                aria-label="Peças que você mais tocou"
              >
                <div className="stats-section-head">
                  <div>
                    <h2 className="stats-section-title">Sua Bateria em Números</h2>
                    <p className="stats-section-desc">
                      Veja quantas vezes você acertou cada peça!
                    </p>
                  </div>
                </div>
                <div className="stats-kids-piece-grid" data-kids-piece-count={pieceRows.length}>
                  {pieceRows.map((piece) => (
                    <div
                      key={piece.id}
                      className="stats-kids-piece-card"
                      data-piece-id={piece.id}
                      style={{ "--piece-color": piece.color } as CSSProperties}
                    >
                      <span className="stats-piece-dot" aria-hidden="true" />
                      <strong className="stats-kids-piece-count">
                        {formatIntPtBr(piece.hits)}
                      </strong>
                      <span className="stats-kids-piece-name">{piece.label}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        ) : (
          <div className="stats-panel" role="tabpanel" aria-label="Conquistas">
            <div className="achievements-toolbar">
              <div className="achievements-filters" role="group" aria-label="Filtrar conquistas" data-tour="achievements-filters">
                <button
                  type="button"
                  className={`stats-pill-btn${filter === "all" ? " is-active" : ""}`}
                  aria-pressed={filter === "all"}
                  data-achievement-filter="all"
                  onClick={() => setFilter("all")}
                >
                  Todas ({achievementCounts.total})
                </button>
                <button
                  type="button"
                  className={`stats-pill-btn${filter === "in_progress" ? " is-active" : ""}`}
                  aria-pressed={filter === "in_progress"}
                  data-achievement-filter="in_progress"
                  onClick={() => setFilter("in_progress")}
                >
                  Em progresso ({achievementCounts.inProgress})
                </button>
                <button
                  type="button"
                  className={`stats-pill-btn${filter === "completed" ? " is-active" : ""}`}
                  aria-pressed={filter === "completed"}
                  data-achievement-filter="completed"
                  onClick={() => setFilter("completed")}
                >
                  Concluídas ({achievementCounts.completed})
                </button>
              </div>
            </div>

            <div className="achievements-list-wrap" data-tour="achievements-grid">
            {filteredCards.length === 0 ? (
              <div className="achievements-empty">
                <p>
                  {filter === "completed"
                    ? "Você ainda não completou todas as etapas de uma conquista. Continue tocando!"
                    : "Parabéns! Todas as conquistas já foram concluídas!"}
                </p>
              </div>
            ) : (
              ACHIEVEMENT_CATEGORIES.map((category) => {
                const items = filteredCards.filter(
                  (item) => item.definition.category === category.id,
                );
                if (items.length === 0) return null;
                return (
                  <section
                    key={category.id}
                    className="achievements-category"
                    data-achievement-category={category.id}
                  >
                    <h2 className="achievements-category-title">
                      <span aria-hidden="true">{category.icon}</span>
                      <span>{isKids ? category.kidsTitle : category.title}</span>
                    </h2>

                    <div className="achievements-grid">
                      {items.map((item) => {
                        const tierMeta = item.currentLevel
                          ? ACHIEVEMENT_TIER_META[item.currentLevel]
                          : null;
                        const nextTierMeta = item.nextLevel
                          ? ACHIEVEMENT_TIER_META[item.nextLevel]
                          : null;
                        const cardStyle = tierMeta
                          ? ({
                              "--tier-color": tierMeta.color,
                              "--tier-bg": tierMeta.bg,
                              "--tier-border": tierMeta.border,
                            } as CSSProperties)
                          : undefined;
                        return (
                          <article
                            key={item.definition.id}
                            className={`achievement-card${item.isCompleted ? " is-completed" : item.isUnlocked ? " is-unlocked" : " is-locked"}`}
                            style={cardStyle}
                            data-achievement-id={item.definition.id}
                            data-achievement-level={item.currentLevel ?? 0}
                          >
                            <div className="achievement-card-top">
                              <span className="achievement-icon" aria-hidden="true">
                                {item.definition.icon}
                              </span>
                              <div className="achievement-head-copy">
                                <h3 className="achievement-title">{item.definition.title}</h3>
                                <p className="achievement-desc">
                                  {isKids && item.definition.kidsDescription
                                    ? item.definition.kidsDescription
                                    : item.definition.description}
                                </p>
                              </div>
                              {item.isCompleted ? (
                                <span className="achievement-status-badge is-done">
                                  Concluído
                                </span>
                              ) : tierMeta ? (
                                <span className="achievement-status-badge is-tier">
                                  {tierMeta.label}
                                </span>
                              ) : (
                                <span className="achievement-status-badge is-locked">
                                  {nextTierMeta ? nextTierMeta.label : "Bloqueada"}
                                </span>
                              )}
                            </div>

                            <div className="achievement-progress-block">
                              <div className="achievement-progress-meta">
                                <span className="achievement-progress-text">
                                  {item.progressLabel}
                                </span>
                                {item.totalStepCount > 1 ? (
                                  <span className="achievement-tier-dots" aria-hidden="true">
                                    {item.definition.steps.map((step, idx) => {
                                      const reached = idx < item.completedStepCount;
                                      const stepTier = ACHIEVEMENT_TIER_META[step.level];
                                      return (
                                        <span
                                          key={`${item.definition.id}-step-${idx}`}
                                          className={`achievement-tier-dot${reached ? " is-reached" : ""}`}
                                          style={
                                            reached
                                              ? { backgroundColor: stepTier.color }
                                              : undefined
                                          }
                                          title={step.label ?? stepTier.label}
                                        />
                                      );
                                    })}
                                  </span>
                                ) : tierMeta ? (
                                  <span className="achievement-tier-label">{tierMeta.label}</span>
                                ) : null}
                              </div>
                              <div
                                className="achievement-progress-track"
                                role="progressbar"
                                aria-label={`Progresso de ${item.definition.title}`}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuenow={item.progressPct}
                              >
                                <div
                                  className="achievement-progress-fill"
                                  style={{ width: `${item.progressPct}%` }}
                                />
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                );
              })
            )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
