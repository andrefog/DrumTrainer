import { roadmapDifficultyLabel } from "../../../i18n/labels";
import { translate } from "../../../i18n/runtime";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GameEngine } from "../../../engine/GameEngine";
import { PIECES } from "../../../pieces/mapping";
import { getAllThemes, getThemeById, type ThemeId } from "../../../theme/themes";
import { TourHelpButton } from "../../../tour/TourHelpButton";
import { FinalBossCard } from "../../../ui/FinalBossCard";
import { PlatinumStar } from "../../../ui/PlatinumStar";
import { COPY } from "../../copy";
import type { SessionSnapshot } from "../../session";
import { DrumNotationStaff } from "./DrumNotationStaff";
import {
  ActivityIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  AwardIcon,
  BarChartIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  CloseIcon,
  FlameIcon,
  LayersIcon,
  LockIcon,
  PlayIcon,
  ShieldCheckIcon,
  StopSquareIcon,
  TargetIcon,
  TrendingUpIcon,
  VolumeIcon,
} from "./RoadmapIcons";
import {
  buildCubicBezierSegment,
  shortPieceLabel,
  type RoadmapCheckpointNode,
  type RoadmapEmblemKind,
  type RoadmapLessonNode,
  type RoadmapModel,
} from "./roadmapModel";
import { useHorizontalBoard } from "./useHorizontalBoard";
import { usePatternAudition } from "./usePatternAudition";
import "./roadmap-adult.css";

export type AdultRoadmapTab = "path" | "achievements" | "stats";

type ModuleVisualTone = {
  accent: string;
  tintDark: string;
  tintLight: string;
};

const MODULE_TONES: readonly ModuleVisualTone[] = [
  { accent: "#EF4444", tintDark: "rgba(239, 68, 68, 0.085)", tintLight: "rgba(239, 68, 68, 0.045)" },
  { accent: "#F97316", tintDark: "rgba(249, 115, 22, 0.085)", tintLight: "rgba(249, 115, 22, 0.045)" },
  { accent: "#EAB308", tintDark: "rgba(234, 179, 8, 0.085)", tintLight: "rgba(234, 179, 8, 0.05)" },
  { accent: "#8B5CF6", tintDark: "rgba(139, 92, 246, 0.085)", tintLight: "rgba(139, 92, 246, 0.05)" },
  { accent: "#14B8A6", tintDark: "rgba(20, 184, 166, 0.085)", tintLight: "rgba(20, 184, 166, 0.05)" },
  { accent: "#38BDF8", tintDark: "rgba(56, 189, 248, 0.085)", tintLight: "rgba(56, 189, 248, 0.05)" },
  { accent: "#F43F5E", tintDark: "rgba(244, 63, 94, 0.085)", tintLight: "rgba(244, 63, 94, 0.05)" },
  { accent: "#84CC16", tintDark: "rgba(132, 204, 22, 0.085)", tintLight: "rgba(132, 204, 22, 0.05)" },
  { accent: "#A855F7", tintDark: "rgba(168, 85, 247, 0.085)", tintLight: "rgba(168, 85, 247, 0.05)" },
];

export function AdultRoadmapView({
  model,
  theme,
  tab,
  session,
  engine,
  onTab,
  onTheme,
  onPlay,
  onFinalBoss,
  extraStageUnlocked = false,
  onExtraStage,
  onClose,
}: {
  model: RoadmapModel;
  theme: ThemeId;
  tab: AdultRoadmapTab;
  session: SessionSnapshot;
  engine: Pick<GameEngine, "clock" | "synth">;
  onTab: (tab: AdultRoadmapTab) => void;
  onTheme?: (next: ThemeId) => void;
  onPlay: (lessonId: string) => void;
  onFinalBoss?: () => void;
  extraStageUnlocked?: boolean;
  onExtraStage?: () => void;
  onClose: () => void;
}) {
  const isDark = getThemeById(theme).colorScheme === "dark";
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [pathFilter, setPathFilter] = useState<"all" | "pegada">("all");
  const [toast, setToast] = useState<string>("");
  const toastTimerRef = useRef<number | null>(null);

  const {
    isPlaying: isAuditioning,
    activeStep: auditionStep,
    error: auditionError,
    start: startAudition,
    stop: stopAudition,
  } = usePatternAudition(engine);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast("");
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  useEffect(
    () => () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    },
    [],
  );

  const selectedLesson = useMemo(
    () => (selectedLessonId ? model.lessons.find((l) => l.id === selectedLessonId) ?? null : null),
    [model.lessons, selectedLessonId],
  );

  // Stop audition whenever drawer closes or lesson selection changes
  useEffect(() => {
    stopAudition();
  }, [selectedLessonId, stopAudition]);

  // Escape closes inspector drawer
  useEffect(() => {
    if (!selectedLessonId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedLessonId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedLessonId]);

  const activeItem = model.boardItems[model.activeBoardIndex] ?? model.boardItems[0] ?? null;
  const board = useHorizontalBoard({
    enabled: tab === "path",
    initialFocusX: activeItem?.adultX ?? null,
    viewportAnchorRatio: 0.34,
  });

  const handleLessonSelect = (lesson: RoadmapLessonNode) => {
    if (board.wasDragged()) return;
    if (!lesson.unlocked) {
      showToast(translate("conclua_as_licoes_anteriores_para_desbloquear_este_modul"));
      return;
    }
    setSelectedLessonId(lesson.id);
  };

  const handleCheckpointSelect = (checkpoint: RoadmapCheckpointNode) => {
    if (board.wasDragged()) return;
    if (!checkpoint.unlocked) {
      showToast(translate("conclua_o_modulo_anterior_para_liberar", { v0: checkpoint.adultTitle }));
      return;
    }
    if (checkpoint.completed) {
      showToast(translate("concluido_com_sucesso", { v0: checkpoint.adultTitle }));
      return;
    }
    if (checkpoint.targetLessonId) {
      const target = model.lessons.find((l) => l.id === checkpoint.targetLessonId);
      if (target?.unlocked) {
        setSelectedLessonId(target.id);
        return;
      }
    }
    showToast(translate("finalize_todas_as_licoes_do_modulo_para_concluir", { v0: checkpoint.code }));
  };

  const handleStartSelected = () => {
    if (!selectedLesson) return;
    stopAudition();
    const id = selectedLesson.id;
    setSelectedLessonId(null);
    onPlay(id);
  };

  const totalAdultStageWidth =
    model.adultStageWidth +
    (onFinalBoss ? 390 : 0) +
    (extraStageUnlocked && onExtraStage ? 360 : 0);

  const rulerMarks = useMemo(() => {
    const count = Math.ceil(totalAdultStageWidth / 100);
    return Array.from({ length: count }, (_, idx) => idx);
  }, [totalAdultStageWidth]);

  const unlockedAchievements = model.achievements.filter((a) => a.unlocked).length;
  const elapsedMin = Math.floor(session.elapsedSec / 60);
  const limitMin = Math.max(1, Math.round(session.minutes));
  const sessionPct = Math.min(100, Math.round((session.elapsedSec / Math.max(1, session.limitSec)) * 100));

  return (
    <div
      className={`adult-rm ${isDark ? "is-dark" : "is-light"}`}
      data-roadmap="adult"
      data-studio-theme={isDark ? "dark" : "light"}
      data-tab={tab}
    >
      {/* 1. Studio Header Bar */}
      <header className="adult-rm-header">
        <div className="adult-rm-header-left">
          <button type="button" className="adult-rm-btn-subtle icon-action-btn" aria-label={COPY.trail.close} title={COPY.trail.close} onClick={onClose}>
            <ArrowLeftIcon size={18} />
          </button>

          <span className="adult-rm-divider" aria-hidden="true" />

          <div className="adult-rm-monogram" aria-hidden="true">
            {model.profileInitials}
          </div>

          <div className="adult-rm-identity" data-tour="learn-header-profile">
            <div className="adult-rm-name-row">
              <h1 className="adult-rm-name">{model.profileName || translate("baterista")}</h1>
              <span className="adult-rm-level-badge">
                {translate("nivel")} {model.stats.levelNumber} • {model.stats.levelLabel}
              </span>
            </div>
            <div className="adult-rm-meta-row">
              <span className="adult-rm-streak-inline" aria-label={COPY.debug.streak(model.stats.streakDays)}>
                <FlameIcon size={12} />
                {COPY.trail.days(model.stats.streakDays)}
              </span>
              <span className="adult-rm-dot">•</span>
              <span>{translate("trilha_de_estudo")}</span>
            </div>
          </div>
        </div>

        <nav className="adult-rm-tabs" aria-label={translate("navegacao_da_trilha")}>
          {(
            [
              ["path", translate("trilha"), LayersIcon],
              ["achievements", translate("conquistas"), AwardIcon],
              ["stats", translate("estatisticas"), BarChartIcon],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              className={`adult-rm-tab${tab === id ? " is-active" : ""}`}
              onClick={() => onTab(id)}
            >
              <Icon size={14} />
              <span className="adult-rm-hide-xs">{label}</span>
            </button>
          ))}
        </nav>

        <div className="adult-rm-header-right">
          <div className="adult-rm-progress-readout">
            <strong>
              {model.stats.completedLessons}/{model.stats.totalLessons} {translate("licoes_2")}
            </strong>
            <span className="adult-rm-dot">•</span>
            <span className="adult-rm-acc-ok">
              {model.stats.totalAttempts > 0 ? translate("precisao_3", { v0: model.stats.avgAccuracy }) : translate("sem_registros")}
            </span>
          </div>

          {onTheme ? (
            <div className="adult-rm-theme-switch" role="group" aria-label={translate("tema_visual")}>
              {getAllThemes().map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={theme === item.id}
                  title={item.label}
                  className={`adult-rm-theme-btn${theme === item.id ? " is-active" : ""}`}
                  onClick={() => onTheme(item.id)}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: "999px",
                      background: item.previewSwatches[0],
                      border: "1px solid rgba(148,163,184,0.5)",
                      flexShrink: 0,
                    }}
                  />
                  <span className="adult-rm-hide-md">{item.label}</span>
                </button>
              ))}
            </div>
          ) : null}

          {tab === "path" ? <TourHelpButton tourId="learn" onBeforeStart={stopAudition} /> : null}
        </div>
      </header>

      {/* 2. Main Tab Body */}
      {tab === "path" ? (
        <main className="adult-rm-main">
          {/* Quick-Jump Module Strip */}
          <div className="adult-rm-modulebar">
            <div className="adult-rm-module-pills" data-tour="learn-chapter-filters">
              <button
                type="button"
                className={`adult-rm-mod-pill${pathFilter === "all" ? " is-active" : ""}`}
                aria-pressed={pathFilter === "all"}
                onClick={() => setPathFilter("all")}
              >
                <span>{COPY.trail.allLessons}</span>
              </button>
              <button
                type="button"
                className={`adult-rm-mod-pill${pathFilter === "pegada" ? " is-active" : ""}`}
                aria-pressed={pathFilter === "pegada"}
                onClick={() => setPathFilter("pegada")}
              >
                <span>{COPY.trail.pegadasOnly}</span>
              </button>
              {model.chapters.map((chapter, idx) => {
                const tone = MODULE_TONES[idx % MODULE_TONES.length];
                return (
                  <button
                    key={chapter.id}
                    type="button"
                    className="adult-rm-mod-pill"
                    onClick={() => board.scrollToX(chapter.lessons[0]?.adultX ?? chapter.adultXStart + 200)}
                  >
                    <span className="adult-rm-mod-dot" style={{ backgroundColor: tone.accent }} />
                    <span>{chapter.pillLabel}</span>
                    <span className="adult-rm-mod-count">
                      {chapter.completedCount}/{chapter.totalCount}
                    </span>
                  </button>
                );
              })}
              {onFinalBoss ? (
                <button
                  type="button"
                  className="adult-rm-mod-pill"
                  style={{ borderColor: "#F59E0B" }}
                  onClick={() => board.scrollToX(model.adultStageWidth + 180)}
                >
                  <span className="adult-rm-mod-dot" style={{ backgroundColor: "#EF4444" }} />
                  <span>{translate("final_boss_3")}</span>
                </button>
              ) : null}
              {extraStageUnlocked && onExtraStage ? (
                <button
                  type="button"
                  className="adult-rm-mod-pill"
                  style={{ borderColor: "#22D3EE" }}
                  onClick={() => board.scrollToX(model.adultStageWidth + 540)}
                >
                  <span className="adult-rm-mod-dot" style={{ backgroundColor: "#8B5CF6" }} />
                  <span>{translate("extra_stage_3")}</span>
                </button>
              ) : null}
            </div>

            <div className="adult-rm-nav-controls">
              <span className="adult-rm-nav-hint">{translate("role_ou_arraste_para_navegar")}</span>
              <button
                type="button"
                className="adult-rm-icon-btn"
                aria-label={translate("rolar_para_a_esquerda")}
                onClick={() => board.scrollBy(-480)}
              >
                <ChevronLeftIcon size={16} />
              </button>
              <button
                type="button"
                className="adult-rm-icon-btn"
                aria-label={translate("rolar_para_a_direita")}
                onClick={() => board.scrollBy(480)}
              >
                <ChevronRightIcon size={16} />
              </button>
            </div>
          </div>

          {/* Horizontal Technical Canvas */}
          <div
            ref={board.containerRef}
            {...board.pointerHandlers}
            className={`adult-rm-viewport${board.isDragging ? " is-dragging" : ""}`}
          >
            <div
              className="adult-rm-stage"
              style={{
                width: totalAdultStageWidth,
                height: model.adultStageHeight,
              }}
            >
              {/* Top Measure / Reference Ruler */}
              <div className="adult-rm-ruler" aria-hidden="true">
                {rulerMarks.map((i) => (
                  <div key={i} className="adult-rm-ruler-tick" style={{ left: i * 100 }}>
                    <span className="adult-rm-ruler-label">
                      {i % 2 === 0 ? translate("comp", { v0: String(i + 1).padStart(2, "0") }) : translate("bpm_6", { v0: 60 + (i % 6) * 8 })}
                    </span>
                    <div className={`adult-rm-ruler-line${i % 2 === 0 ? " is-major" : ""}`} />
                  </div>
                ))}
              </div>

              {/* Horizontal Module Zones */}
              {model.chapters.map((chapter, idx) => {
                const tone = MODULE_TONES[idx % MODULE_TONES.length];
                return (
                  <section
                    key={chapter.id}
                    className="adult-rm-zone"
                    data-unit={chapter.id}
                    data-unlocked={chapter.unlocked ? "1" : "0"}
                    style={{
                      left: chapter.adultXStart,
                      width: chapter.adultXEnd - chapter.adultXStart,
                      background: `linear-gradient(180deg, ${isDark ? tone.tintDark : tone.tintLight} 0%, transparent 48%)`,
                    }}
                  >
                    <div className="adult-rm-zone-head">
                      <span className="adult-rm-zone-code" style={{ backgroundColor: tone.accent }}>
                        MOD {chapter.code}
                      </span>
                      <div>
                        <div className="adult-rm-zone-title-row">
                          <h2>
                            {translate("modulo")} {chapter.code}: {chapter.title}
                          </h2>
                          <span className="adult-rm-zone-count">
                            {chapter.completedCount}/{chapter.totalCount}
                          </span>
                        </div>
                        <p>{chapter.description}</p>
                      </div>
                    </div>
                  </section>
                );
              })}

              {/* SVG Cubic Bezier Connectors — exact 1:1 pixel space shared with all cards */}
              <svg
                width={totalAdultStageWidth}
                height={model.adultStageHeight}
                viewBox={`0 0 ${totalAdultStageWidth} ${model.adultStageHeight}`}
                style={{ width: totalAdultStageWidth, height: model.adultStageHeight }}
                className="adult-rm-edges-svg"
                aria-hidden="true"
              >
                <defs>
                  {MODULE_TONES.map((_, idx) => (
                    <filter key={idx} id={`studio-glow-${idx}`} x="-30%" y="-30%" width="160%" height="160%">
                      <feGaussianBlur stdDeviation="3" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in={translate("sourcegraphic")} />
                      </feMerge>
                    </filter>
                  ))}
                </defs>

                {model.boardItems.slice(0, -1).map((fromItem, idx) => {
                  const toItem = model.boardItems[idx + 1];
                  const toneIdx = fromItem.unitIndex % MODULE_TONES.length;
                  const tone = MODULE_TONES[toneIdx];
                  const d = buildCubicBezierSegment(
                    { x: fromItem.adultX, y: fromItem.adultY },
                    { x: toItem.adultX, y: toItem.adultY },
                  );
                  const fromDone = fromItem.kind === "lesson" ? fromItem.passed : fromItem.completed;
                  const toDone = toItem.kind === "lesson" ? toItem.passed : toItem.completed;
                  const incomingActive = fromDone && !toDone;

                  if (fromDone && toDone) {
                    return (
                      <path
                        key={`${fromItem.id}-${toItem.id}`}
                        d={d}
                        fill="none"
                        stroke={tone.accent}
                        strokeWidth="2.8"
                        filter={isDark ? `url(#studio-glow-${toneIdx})` : undefined}
                      />
                    );
                  }
                  if (incomingActive) {
                    return (
                      <path
                        key={`${fromItem.id}-${toItem.id}`}
                        d={d}
                        fill="none"
                        stroke="#38BDF8"
                        strokeWidth="2.5"
                        strokeDasharray="6 6"
                        className="adult-rm-edge-active"
                      />
                    );
                  }
                  return (
                    <path
                      key={`${fromItem.id}-${toItem.id}`}
                      d={d}
                      fill="none"
                      stroke={isDark ? "rgba(148,163,184,0.22)" : "rgba(15,23,42,0.16)"}
                      strokeWidth="1.5"
                      strokeDasharray="4 5"
                    />
                  );
                })}
              </svg>

              {/* Lesson Cards & Checkpoint Diamonds */}
              {model.boardItems.map((item, idx) => {
                const tone = MODULE_TONES[item.unitIndex % MODULE_TONES.length];
                const isTourActiveStation =
                  idx === model.activeBoardIndex ||
                  (!model.activeLessonId && idx === 0 && item.kind === "lesson");
                const isTourRewardMilestone = item.kind === "checkpoint" && item.unitIndex === 0;

                if (item.kind === "checkpoint") {
                  const cpColor = item.code === "CERT" ? "#38BDF8" : "#8B5CF6";
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`adult-rm-cp-btn is-${item.status}`}
                      data-checkpoint={item.id}
                      data-status={item.status}
                      data-tour={isTourRewardMilestone ? "learn-reward-milestone" : undefined}
                      style={{
                        left: item.adultX,
                        top: item.adultY,
                      }}
                      onClick={() => handleCheckpointSelect(item)}
                    >
                      <div
                        className="adult-rm-diamond"
                        style={{
                          borderColor: item.completed || item.unlocked ? cpColor : undefined,
                          backgroundColor: item.completed ? cpColor : undefined,
                          boxShadow:
                            item.status === "available" && isDark ? `0 0 24px -4px ${cpColor}` : undefined,
                        }}
                      >
                        <div className="adult-rm-diamond-inner">
                          {item.completed ? (
                            <ShieldCheckIcon size={22} className="adult-rm-cp-icon-done" />
                          ) : item.unlocked ? (
                            <AwardIcon size={22} className="adult-rm-cp-icon-open" />
                          ) : (
                            <LockIcon size={18} className="adult-rm-cp-icon-lock" />
                          )}
                          <span className="adult-rm-cp-code">{item.code}</span>
                        </div>
                      </div>

                      <div className="adult-rm-cp-label">
                        <div className="adult-rm-cp-title">{item.adultTitle}</div>
                        <div className="adult-rm-cp-meta">
                          {item.completed
                            ? translate("concluido")
                            : item.unlocked
                            ? translate("modulo_em_progresso")
                            : translate("bloqueado")}
                        </div>
                      </div>
                    </button>
                  );
                }

                const isCurrent = idx === model.activeBoardIndex && !item.passed;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`adult-rm-lesson-btn${item.unlocked ? " is-open" : " is-locked"}${
                      isCurrent ? " is-current" : ""
                    }${item.passed ? " is-done" : ""}${
                      pathFilter === "pegada" && !item.pegada ? " is-dimmed" : ""
                    }${item.pegada ? " is-pegada" : ""}`}
                    data-lesson={item.id}
                    data-tour={isTourActiveStation ? "learn-active-station" : undefined}
                    data-unlocked={item.unlocked ? "1" : "0"}
                    data-earned={item.passed ? "1" : "0"}
                    style={{
                      left: item.adultX,
                      top: item.adultY,
                      borderColor: isCurrent ? "#38BDF8" : item.passed ? `${tone.accent}88` : undefined,
                    }}
                    onClick={() => handleLessonSelect(item)}
                  >
                    <div className="adult-rm-card-top">
                      <div className="adult-rm-card-code-group">
                        <span className="adult-rm-card-code" style={{ color: tone.accent }}>
                          {item.code}
                        </span>
                        <span
                          className={`adult-rm-card-pill${
                            item.passed ? " is-done" : isCurrent ? " is-current" : " is-locked"
                          }`}
                        >
                          {item.passed ? translate("concluida") : isCurrent ? translate("atual") : translate("bloqueada")}
                        </span>
                      </div>
                      <span className="adult-rm-card-bpm">{item.bpmTarget} BPM</span>
                    </div>

                    <h3 className="adult-rm-card-title">{item.title}</h3>
                    {item.pegada ? <span className="adult-rm-pegada-badge">{COPY.trail.pegada}</span> : null}
                    <p className="adult-rm-card-focus">{item.description}</p>

                    <div className="adult-rm-card-staff">
                      <DrumNotationStaff
                        pattern={item.pattern}
                        stepsPerBar={item.stepsPerBar}
                        isDark={isDark}
                      />
                    </div>

                    <div className="adult-rm-card-foot">
                      <div className="adult-rm-voice-tags">
                        {item.pieces.map((pieceId) => {
                          const color = PIECES[pieceId]?.color ?? "#38BDF8";
                          return (
                            <span
                              key={pieceId}
                              className="adult-rm-voice-tag"
                              style={{ backgroundColor: `${color}22`, color }}
                            >
                              <span className="adult-rm-voice-dot" style={{ backgroundColor: color }} />
                              {shortPieceLabel(pieceId)}
                            </span>
                          );
                        })}
                      </div>

                      <div className="adult-rm-card-status">
                        {item.sharp ? (
                          <span
                            className="adult-rm-acc-ok is-platinum"
                            title={translate("afiado_media", { v0: item.consistency.consistencyAvgPercent })}
                          >
                            <PlatinumStar size={18} label={translate("afiado_maestria_comprovada")} />
                            {translate("afiado")}
                          </span>
                        ) : item.passed ? (
                          <span className="adult-rm-card-stars" aria-label={translate("de_3_estrelas_2", { v0: item.stars })}>
                            {[1, 2, 3].map((n) => (
                              <span key={n} className={n <= item.stars ? "is-lit" : ""}>
                                ★
                              </span>
                            ))}
                          </span>
                        ) : item.unlocked ? (
                          <span className="adult-rm-open-tag">
                            <PlayIcon size={11} />
                            {translate("abrir")}
                          </span>
                        ) : (
                          <LockIcon size={13} className="adult-rm-muted-icon" />
                        )}
                      </div>
                    </div>

                    {item.consistency.completedRunsCount > 0 ? (
                      <div
                        className={`adult-rm-card-consistency is-status-${item.consistency.status}`}
                        data-consistency-status={item.consistency.status}
                      >
                        <div className="adult-rm-card-consistency-row">
                          <span className="adult-rm-card-consistency-label">
                            {item.consistency.cardPillLabel}
                          </span>
                          {item.sharp ? (
                            <span className="adult-rm-card-stars is-mini" aria-label={translate("de_3_estrelas_2", { v0: item.stars })}>
                              {"★".repeat(item.stars)}
                            </span>
                          ) : null}
                        </div>
                        <div className="adult-rm-card-consistency-track" aria-hidden="true">
                          <div
                            className="adult-rm-card-consistency-fill"
                            style={{ width: `${item.consistency.consistencyAvgPercent}%` }}
                          />
                        </div>
                      </div>
                    ) : null}
                  </button>
                );
              })}

              {onFinalBoss ? (
                <div
                  style={{
                    position: "absolute",
                    left: model.adultStageWidth + 32,
                    top: "52%",
                    transform: "translateY(-50%)",
                    zIndex: 4,
                  }}
                >
                  <FinalBossCard theme={theme} stage="final-boss" variant="roadmap-node" onLaunch={onFinalBoss} />
                </div>
              ) : null}
              {extraStageUnlocked && onExtraStage ? (
                <div
                  style={{
                    position: "absolute",
                    left: model.adultStageWidth + 382,
                    top: "52%",
                    transform: "translateY(-50%)",
                    zIndex: 4,
                  }}
                >
                  <FinalBossCard theme={theme} stage="extra-stage" variant="roadmap-node" onLaunch={onExtraStage} />
                </div>
              ) : null}
            </div>
          </div>

          {/* Bottom Compact Studio HUD */}
          <footer className="adult-rm-footer" data-tour="learn-footer-next">
            <div className="adult-rm-session-hud">
              <div className="adult-rm-session-icon">
                <ClockIcon size={16} />
              </div>
              <div>
                <div className="adult-rm-session-row">
                  <span>{translate("sessao_atual")}</span>
                  <span className="adult-rm-acc-ok">
                    {elapsedMin} / {limitMin} min
                  </span>
                </div>
                <div className="adult-rm-session-track">
                  <div className="adult-rm-session-fill" style={{ width: `${sessionPct}%` }} />
                </div>
              </div>
            </div>

            {model.nextLesson ? (
              <div className="adult-rm-next-hud">
                <div className="adult-rm-next-meta">
                  <span className="adult-rm-next-kicker">
                    {model.activeLessonId ? translate("proximo_desafio") : translate("trilha_concluida")}
                  </span>
                  <div className="adult-rm-next-name">
                    {model.nextLesson.code} • {model.nextLesson.title}{" "}
                    <span className="adult-rm-muted-mono">({model.nextLesson.bpmTarget} BPM)</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="adult-rm-primary-cta"
                  onClick={() => {
                    if (!model.nextLesson) return;
                    board.scrollToX(model.nextLesson.adultX);
                    setSelectedLessonId(model.nextLesson.id);
                  }}
                >
                  <span>{translate("abrir_licao")}</span>
                  <ArrowRightIcon size={14} />
                </button>
              </div>
            ) : null}
          </footer>
        </main>
      ) : tab === "achievements" ? (
        <main className="adult-rm-subpage">
          <div className="adult-rm-subpage-inner">
            <div className="adult-rm-subhead">
              <div>
                <h2>{translate("conquistas_de_estudio")}</h2>
                <p>{translate("marcos_tecnicos_desbloqueados_conforme_sua_evolucao_real")}</p>
              </div>
              <div className="adult-rm-subbadge">
                {unlockedAchievements} / {model.achievements.length} desbloqueadas
              </div>
            </div>

            <div className="adult-rm-ach-grid">
              {model.achievements.map((ach) => {
                const pct = ach.max > 0 ? Math.min(100, Math.round((ach.current / ach.max) * 100)) : 0;
                return (
                  <article
                    key={ach.id}
                    className={`adult-rm-ach-card${ach.unlocked ? " is-unlocked" : " is-locked"}`}
                  >
                    <div>
                      <div className="adult-rm-ach-top">
                        <GeometricEmblem kind={ach.emblem} color={ach.accent} unlocked={ach.unlocked} isDark={isDark} />
                        <span className={`adult-rm-ach-pill${ach.unlocked ? " is-unlocked" : ""}`}>
                          {ach.unlocked ? translate("desbloqueada") : translate("em_progresso")}
                        </span>
                      </div>
                      <h3>{ach.title}</h3>
                      <p>{ach.condition}</p>
                    </div>

                    <div className="adult-rm-ach-progress">
                      <div className="adult-rm-ach-row">
                        <span className={ach.unlocked ? "adult-rm-acc-ok" : "adult-rm-muted"}>
                          {ach.earnedLabel ?? translate("progresso")}
                        </span>
                        <span className="adult-rm-muted-mono">
                          {ach.current}/{ach.max} ({pct}%)
                        </span>
                      </div>
                      <div className="adult-rm-bar-track">
                        <div
                          className="adult-rm-bar-fill"
                          style={{ width: `${pct}%`, backgroundColor: ach.unlocked ? "#10B981" : ach.accent }}
                        />
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </main>
      ) : (
        <main className="adult-rm-subpage">
          <div className="adult-rm-subpage-inner adult-rm-stats-stack">
            <div className="adult-rm-subhead">
              <div>
                <h2>{translate("estatisticas_de_pratica")}</h2>
                <p>{translate("desempenho_tecnico_real_consistencia_semanal_e_progresso")}</p>
              </div>
            </div>

            {/* 4 KPI Cards */}
            <div className="adult-rm-kpi-grid">
              <div className="adult-rm-kpi-card">
                <div className="adult-rm-kpi-top">
                  <span>{translate("precisao_media")}</span>
                  <TargetIcon size={16} className="adult-rm-kpi-emerald" />
                </div>
                <div className="adult-rm-kpi-val">
                  {model.stats.totalAttempts > 0 ? `${model.stats.avgAccuracy}%` : "—"}
                </div>
              </div>
              <div className="adult-rm-kpi-card">
                <div className="adult-rm-kpi-top">
                  <span>{translate("licoes_concluidas")}</span>
                  <TrendingUpIcon size={16} className="adult-rm-kpi-sky" />
                </div>
                <div className="adult-rm-kpi-val">
                  {model.stats.completedLessons}/{model.stats.totalLessons}
                </div>
              </div>
              <div className="adult-rm-kpi-card">
                <div className="adult-rm-kpi-top">
                  <span>{translate("dias_praticados")}</span>
                  <ClockIcon size={16} className="adult-rm-kpi-violet" />
                </div>
                <div className="adult-rm-kpi-val">{model.stats.totalPracticeDays}</div>
              </div>
              <div className="adult-rm-kpi-card">
                <div className="adult-rm-kpi-top">
                  <span>{translate("sequencia_atual")}</span>
                  <FlameIcon size={16} className="adult-rm-kpi-orange" />
                </div>
                <div className="adult-rm-kpi-val">{COPY.trail.days(model.stats.streakDays)}</div>
              </div>
            </div>

            {/* Weekly Activity + Voice Mastery */}
            <div className="adult-rm-stats-two">
              <section className="adult-rm-panel">
                <div className="adult-rm-panel-head">
                  <div>
                    <h3>{translate("consistencia_semanal")}</h3>
                    <p>{translate("dias_com_pratica_registrada_na_semana_atual_seg_dom")}</p>
                  </div>
                  <ActivityIcon size={16} className="adult-rm-kpi-sky" />
                </div>

                <div className="adult-rm-week-grid">
                  {model.stats.weeklyActivity.map((day) => (
                    <div key={day.isoDate} className="adult-rm-week-col">
                      <span className="adult-rm-week-flag">{day.practiced ? "OK" : "—"}</span>
                      <div
                        className={`adult-rm-week-bar${day.practiced ? " is-done" : ""}${
                          day.isToday ? " is-today" : ""
                        }`}
                        style={{ height: day.practiced ? "78%" : "14%" }}
                      />
                      <span className={`adult-rm-week-day${day.isToday ? " is-today" : ""}`}>
                        {day.label}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="adult-rm-panel">
                <div className="adult-rm-panel-head">
                  <div>
                    <h3>{translate("dominio_por_peca")}</h3>
                    <p>{translate("licoes_concluidas_por_elemento_do_kit")}</p>
                  </div>
                </div>

                <div className="adult-rm-mastery-list">
                  {model.stats.voiceMastery.map((item) => (
                    <div key={item.pieceId} className="adult-rm-mastery-row">
                      <div className="adult-rm-mastery-top">
                        <span className="adult-rm-mastery-name">
                          <span className="adult-rm-voice-dot" style={{ backgroundColor: item.color }} />
                          {item.label}
                        </span>
                        <span className="adult-rm-muted-mono">
                          {item.completedCount}/{item.totalCount} ({item.pct}%)
                        </span>
                      </div>
                      <div className="adult-rm-bar-track">
                        <div
                          className="adult-rm-bar-fill"
                          style={{ width: `${item.pct}%`, backgroundColor: item.color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* Real Practiced Lessons Table (or Elegant Empty State) */}
            <section className="adult-rm-table-card">
              <div className="adult-rm-table-head">
                <h3>{translate("historico_por_licao")}</h3>
                <span className="adult-rm-muted-mono">
                  {model.stats.totalAttempts}{" "}
                  {model.stats.totalAttempts === 1 ? "tentativa" : "tentativas"} registradas
                </span>
              </div>

              {model.stats.practicedRows.length === 0 ? (
                <div className="adult-rm-empty-state">
                  <p>{translate("nenhuma_tentativa_registrada_ainda")}</p>
                  <span>{translate("inicie_sua_primeira_licao_na_aba_trilha_para_acompanhar_")}</span>
                </div>
              ) : (
                <div className="adult-rm-table-wrap">
                  <table className="adult-rm-table">
                    <thead>
                      <tr>
                        <th>{translate("licao_2")}</th>
                        <th>{translate("melhor_bpm")}</th>
                        <th>{translate("precisao")}</th>
                        <th>{translate("tentativas")}</th>
                        <th className="is-right">{translate("status")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {model.stats.practicedRows.map((row) => (
                        <tr key={row.lessonId}>
                          <td>
                            <span className="adult-rm-muted-mono">{row.code}</span>{" "}
                            <strong>{row.title}</strong>
                          </td>
                          <td className="adult-rm-muted-mono">
                            {row.bestBpm > 0 ? translate("bpm_6", { v0: row.bestBpm }) : translate("bpm_6", { v0: row.lastBpm })}
                          </td>
                          <td className="adult-rm-mono-bold">
                            {row.completedRunsCount > 0
                              ? `${row.consistencyAvgPercent}% (${row.completedRunsCount}/${row.minRunsForMastery})`
                              : `${row.bestAccuracy}%`}
                          </td>
                          <td className="adult-rm-muted-mono">{row.attempts}</td>
                          <td className="is-right">
                            <span
                              className={`adult-rm-status-tag${
                                row.sharp
                                  ? " is-mastered"
                                  : row.needsReview
                                    ? " is-rusty"
                                    : row.passed
                                      ? " is-passed"
                                      : " is-review"
                              }`}
                            >
                              {row.sharp
                                ? translate("afiado")
                                : row.needsReview
                                  ? translate("enferrujou_revise")
                                  : row.passed
                                    ? translate("aprovada")
                                    : translate("em_progresso")}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </main>
      )}

      {/* 3. Slide-Over Lesson Inspector Drawer */}
      {selectedLesson ? (
        <div
          className="adult-rm-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={translate("detalhes_da_licao", { v0: selectedLesson.title })}
          onClick={() => setSelectedLessonId(null)}
        >
          <aside className="adult-rm-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="adult-rm-drawer-body">
              <div className="adult-rm-drawer-head">
                <div>
                  <div className="adult-rm-drawer-badges">
                    <span
                      className="adult-rm-zone-code"
                      style={{
                        backgroundColor:
                          MODULE_TONES[selectedLesson.unitIndex % MODULE_TONES.length].accent,
                      }}
                    >
                      {translate("modulo")} {String(selectedLesson.unitIndex + 1).padStart(2, "0")} • {selectedLesson.code}
                    </span>
                    <span className="adult-rm-diff-badge">{roadmapDifficultyLabel(selectedLesson.difficulty)}</span>
                    {selectedLesson.pegada ? <span className="adult-rm-pegada-badge">{COPY.trail.pegada}</span> : null}
                  </div>
                  <h2 className="adult-rm-drawer-title">{selectedLesson.title}</h2>
                </div>

                <button
                  type="button"
                  className="adult-rm-icon-btn"
                  aria-label={translate("fechar_inspetor")}
                  title={translate("fechar_inspetor")}
                  onClick={() => setSelectedLessonId(null)}
                >
                  <CloseIcon size={16} />
                </button>
              </div>

              <p className="adult-rm-drawer-desc">{selectedLesson.description}</p>

              {/* Enlarged 5-Line Notation + Live Real Audio Audition */}
              <div className="adult-rm-audition-box">
                <div className="adult-rm-audition-head">
                  <span className="adult-rm-audition-label">
                    <VolumeIcon size={14} />
                    {translate("partitura_2")} {selectedLesson.meterLabel} • {selectedLesson.bpmTarget} BPM
                  </span>

                  <button
                    type="button"
                    disabled={selectedLesson.pattern.length === 0}
                    className={`adult-rm-audition-btn${isAuditioning ? " is-playing" : ""}`}
                    onClick={() =>
                      isAuditioning
                        ? stopAudition()
                        : startAudition(
                            selectedLesson.pattern,
                            selectedLesson.stepsPerBar,
                            selectedLesson.bpmTarget,
                          )
                    }
                  >
                    {isAuditioning ? (
                      <>
                        <StopSquareIcon size={12} />
                        <span>{translate("parar")}</span>
                      </>
                    ) : (
                      <>
                        <PlayIcon size={12} />
                        <span>{translate("ouvir_padrao")}</span>
                      </>
                    )}
                  </button>
                </div>

                <DrumNotationStaff
                  pattern={selectedLesson.pattern}
                  stepsPerBar={selectedLesson.stepsPerBar}
                  isDark={isDark}
                  enlarged
                  activeStep={auditionStep}
                />
              </div>

              {/* Technical Specs */}
              <div className="adult-rm-specs-grid">
                <div className="adult-rm-spec-box">
                  <span className="adult-rm-spec-label">{translate("bpm_alvo")}</span>
                  <strong className="adult-rm-spec-val">{selectedLesson.bpmTarget}</strong>
                </div>
                <div className="adult-rm-spec-box">
                  <span className="adult-rm-spec-label">{translate("voltas")}</span>
                  <strong className="adult-rm-spec-val">{selectedLesson.targetLaps}</strong>
                </div>
                <div className="adult-rm-spec-box">
                  <span className="adult-rm-spec-label">{translate("consistencia")}</span>
                  <strong className="adult-rm-spec-val">
                    {selectedLesson.consistency.completedRunsCount > 0
                      ? `${selectedLesson.consistency.consistencyAvgPercent}%`
                      : "—"}
                  </strong>
                </div>
              </div>

              {/* Real User History Summary for This Lesson */}
              <div className="adult-rm-history-box">
                <div className="adult-rm-history-title">{translate("seu_historico_nesta_licao")}</div>
                {selectedLesson.attempts === 0 ? (
                  <p className="adult-rm-history-empty">
                    {translate("ainda_nao_praticada_meta_de")} {selectedLesson.targetLaps} {translate("voltas_seguidas_inicia_em")}{" "}
                    {selectedLesson.bpmMin} {translate("bpm_ate")} {selectedLesson.bpmTarget} BPM).
                  </p>
                ) : (
                  <div className="adult-rm-history-metrics">
                    <span>
                      {translate("sessoes_2")} <strong>{selectedLesson.consistency.completedRunsCount}/{selectedLesson.consistency.minRunsForMastery}</strong>
                    </span>
                    <span>
                      {translate("oscilacao")} <strong>±{Math.round(selectedLesson.consistency.avgJitterMs)}ms</strong>
                    </span>
                    <span>
                      {translate("melhor_bpm_2")} <strong>{selectedLesson.bestBpm || selectedLesson.lastBpm}</strong>
                    </span>
                    <span>
                      {selectedLesson.sharp ? (
                        <PlatinumStar size={22} showText text={translate("afiado")} label={translate("afiado_maestria_comprovada")} />
                      ) : selectedLesson.needsReview ? (
                        <strong className="adult-rm-rusty-text">{translate("enferrujou_revise")}</strong>
                      ) : (
                        <>
                          {translate("estrelas")} <strong>{selectedLesson.stars}/3</strong>
                        </>
                      )}
                    </span>
                  </div>
                )}
              </div>

              {/* Required Pieces */}
              <div className="adult-rm-pieces-section">
                <div className="adult-rm-section-label">{translate("pecas_envolvidas")}</div>
                <div className="adult-rm-pieces-list">
                  {selectedLesson.pieces.map((pieceId) => {
                    const piece = PIECES[pieceId];
                    const color = piece?.color ?? "#38BDF8";
                    return (
                      <span
                        key={pieceId}
                        className="adult-rm-piece-chip"
                        style={{ borderColor: `${color}55`, backgroundColor: `${color}18` }}
                      >
                        <span className="adult-rm-voice-dot" style={{ backgroundColor: color }} />
                        {piece?.label ?? pieceId}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="adult-rm-drawer-foot">
              <button type="button" className="adult-rm-start-cta" onClick={handleStartSelected}>
                <PlayIcon size={15} />
                <span>{selectedLesson.passed ? translate("praticar_novamente") : translate("iniciar_licao")}</span>
              </button>
            </div>
          </aside>
        </div>
      ) : null}

      {toast || auditionError ? (
        <div className="adult-rm-toast" role="status" aria-live="polite">
          {toast || auditionError}
        </div>
      ) : null}
    </div>
  );
}

function GeometricEmblem({
  kind,
  color,
  unlocked,
  isDark,
}: {
  kind: RoadmapEmblemKind;
  color: string;
  unlocked: boolean;
  isDark: boolean;
}) {
  const stroke = unlocked ? color : isDark ? "#475569" : "#94A3B8";
  const fill = unlocked ? `${color}22` : "transparent";

  return (
    <svg viewBox="0 0 40 40" width="40" height="40" className="adult-rm-emblem" aria-hidden="true">
      {kind === "hex" ? (
        <polygon points="20,4 34,12 34,28 20,36 6,28 6,12" fill={fill} stroke={stroke} strokeWidth="2" />
      ) : null}
      {kind === "target" ? (
        <>
          <circle cx="20" cy="20" r="15" fill={fill} stroke={stroke} strokeWidth="2" />
          <circle cx="20" cy="20" r="8" fill="none" stroke={stroke} strokeWidth="1.6" />
          <circle cx="20" cy="20" r="2.5" fill={stroke} />
        </>
      ) : null}
      {kind === "shield" ? (
        <path
          d="M20 4 L33 9 V19 C33 27 27 33 20 36 C13 33 7 27 7 19 V9 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="2"
        />
      ) : null}
      {kind === "wave" ? (
        <>
          <rect x="5" y="5" width="30" height="30" rx="8" fill={fill} stroke={stroke} strokeWidth="2" />
          <path
            d="M11 22 L16 14 L21 26 L25 18 L29 22"
            fill="none"
            stroke={stroke}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : null}
      {kind === "diamond" ? (
        <>
          <polygon points="20,4 36,20 20,36 4,20" fill={fill} stroke={stroke} strokeWidth="2" />
          <polygon points="20,12 28,20 20,28 12,20" fill="none" stroke={stroke} strokeWidth="1.5" />
        </>
      ) : null}
      {kind === "pulse" ? (
        <>
          <circle cx="20" cy="20" r="15" fill={fill} stroke={stroke} strokeWidth="2" />
          <path
            d="M10 20 H15 L18 12 L22 28 L25 20 H30"
            fill="none"
            stroke={stroke}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : null}
    </svg>
  );
}
