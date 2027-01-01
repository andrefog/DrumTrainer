import { exerciseLevelLabel } from "../../i18n/labels";
import { translate } from "../../i18n/runtime";
import { useMemo, useState } from "react";
import { formatStickingSequence } from "../../notation/sticking";
import type { PieceColors } from "../../pieces/colors";
import { TourHelpButton } from "../../tour/TourHelpButton";
import type { ExerciseCategory, ExerciseLevel } from "../../train/library";
import { PlatinumStar } from "../PlatinumStar";
import { DrillStaffPreview } from "./DrillStaffPreview";
import { BackIcon } from "../toolIcons";
import type { DrillsNavContext } from "../navigationStack";
import {
  DRILL_CATEGORIES_META,
  DRILL_CATEGORY_ORDER,
  availableMeters,
  countDrillsByCategory,
  filterDrills,
  groupDrillsBySubFamily,
  type DrillItem,
  type DrillStatusFilter,
} from "./drillsModel";
import "./drills-adult.css";

const DIFFICULTIES: readonly (ExerciseLevel | "all")[] = ["all", "Fácil", "Médio", "Difícil"];
const STATUSES: readonly { id: DrillStatusFilter; label: string }[] = [
  { id: "all", get label() { return translate("todos"); } },
  { id: "pending", get label() { return translate("pendentes"); } },
  { id: "mastered", get label() { return translate("dominados"); } },
];

export function AdultDrillsView({
  catalog,
  warmupDrills,
  colors,
  isDark,
  useUniversalStickingNotation,
  leftHanded = false,
  previewDrillId,
  onTogglePreview,
  onOpenTrainer,
  onStartWarmup,
  navContext,
  onNavContextChange,
  onStopPreview,
  onBack,
}: {
  catalog: readonly DrillItem[];
  warmupDrills: readonly DrillItem[];
  colors: PieceColors;
  isDark: boolean;
  useUniversalStickingNotation: boolean;
  leftHanded?: boolean;
  previewDrillId: string | null;
  onTogglePreview: (drill: DrillItem) => void;
  onOpenTrainer: (drill: DrillItem) => void;
  onStartWarmup: (drills: readonly DrillItem[]) => void;
  navContext?: DrillsNavContext;
  onNavContextChange?: (patch: Partial<DrillsNavContext>) => void;
  onStopPreview?: () => void;
  onBack: () => void;
}) {
  const [localCategory, setLocalCategory] = useState<ExerciseCategory>(navContext?.category ?? "grooves");
  const [localDifficulty, setLocalDifficulty] = useState<ExerciseLevel | "all">(navContext?.difficulty ?? "all");
  const [localMeter, setLocalMeter] = useState<string | "all">(navContext?.meter ?? "all");
  const [localStatus, setLocalStatus] = useState<DrillStatusFilter>(navContext?.status ?? "all");
  const [localQuery, setLocalQuery] = useState(navContext?.query ?? "");
  const [warmupOpen, setWarmupOpen] = useState(false);

  const category = navContext ? navContext.category : localCategory;
  const difficulty = navContext ? navContext.difficulty : localDifficulty;
  const meter = navContext ? navContext.meter : localMeter;
  const status = navContext ? navContext.status : localStatus;
  const query = navContext ? navContext.query : localQuery;

  const setCategory = (next: ExerciseCategory) => {
    setLocalCategory(next);
    onNavContextChange?.({ category: next });
  };
  const setDifficulty = (next: ExerciseLevel | "all") => {
    setLocalDifficulty(next);
    onNavContextChange?.({ difficulty: next });
  };
  const setMeter = (next: string | "all") => {
    setLocalMeter(next);
    onNavContextChange?.({ meter: next });
  };
  const setStatus = (next: DrillStatusFilter) => {
    setLocalStatus(next);
    onNavContextChange?.({ status: next });
  };
  const setQuery = (next: string) => {
    setLocalQuery(next);
    onNavContextChange?.({ query: next });
  };

  const counts = useMemo(() => countDrillsByCategory(catalog), [catalog]);
  const meters = useMemo(() => availableMeters(catalog), [catalog]);

  const filtered = useMemo(
    () => filterDrills(catalog, { category, difficulty, meter, status, query }),
    [catalog, category, difficulty, meter, status, query],
  );
  const grouped = useMemo(() => groupDrillsBySubFamily(filtered), [filtered]);

  const hasExtraFilters = difficulty !== "all" || meter !== "all" || status !== "all" || query.trim() !== "";

  const resetFilters = () => {
    setDifficulty("all");
    setMeter("all");
    setStatus("all");
    setQuery("");
  };

  return (
    <div
      className={`adult-drills${isDark ? " is-dark" : " is-light"}${previewDrillId ? " has-dock" : ""}`}
      data-screen="drills"
    >
      {/* Compact Edge-to-Edge Studio Header: Back + Title left | Search + Quick Warmup right */}
      <header className="adult-drills-header">
        <div className="adult-drills-header-inner">
          <div className="adult-drills-header-left">
            <button type="button" className="adult-drills-back icon-action-btn" aria-label={translate("voltar")} title={translate("voltar")} onClick={onBack}>
              <BackIcon />
            </button>

            <div className="adult-drills-heading">
              <h1>{translate("practice_lab_treinos")}</h1>
              <span className="adult-total-pill">{catalog.length}</span>
            </div>
          </div>

          <div className="adult-drills-header-right">
            <div className="adult-search-wrap">
              <SearchIcon />
              <input
                type="search"
                className="adult-search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={translate("buscar_nome_estilo_compasso")}
                aria-label={translate("buscar_treinos")}
              />
              {query ? (
                <button
                  type="button"
                  className="adult-search-clear"
                  aria-label={translate("limpar_busca")}
                  onClick={() => setQuery("")}
                >
                  ✕
                </button>
              ) : null}
            </div>

            <button
              type="button"
              className="adult-warmup-btn"
              disabled={warmupDrills.length === 0}
              onClick={() => setWarmupOpen(true)}
            >
              <span aria-hidden="true">⚡</span>
              <span>{translate("aquecimento_rapido")}</span>
            </button>

            <TourHelpButton tourId="train" onBeforeStart={onStopPreview} />
          </div>
        </div>

        {/* Compact Touch-First Horizontal Filter Strip */}
        <div className="adult-filter-strip" aria-label={translate("filtros_de_treinos")}>
          <div className="adult-cat-tabs" data-tour="train-categories" role="tablist" aria-label={translate("categorias_tecnicas")}>
            {DRILL_CATEGORY_ORDER.map((catId) => {
              const meta = DRILL_CATEGORIES_META[catId];
              const active = category === catId;
              return (
                <button
                  key={catId}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`adult-cat-tab${active ? " is-active" : ""}`}
                  onClick={() => setCategory(catId)}
                >
                  <span>{meta.adultLabel}</span>
                  <span className="adult-cat-count">{counts[catId]}</span>
                </button>
              );
            })}
          </div>

          <div className="adult-filter-pills-row">
            <div className="adult-pill-group" role="group" aria-label={translate("formula_de_compasso")}>
              <span className="adult-pill-label">{translate("compasso")}</span>
              <button
                type="button"
                className={`adult-pill${meter === "all" ? " is-active" : ""}`}
                aria-pressed={meter === "all"}
                onClick={() => setMeter("all")}
              >
                {translate("todos")}
              </button>
              {meters.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`adult-pill is-mono${meter === m ? " is-active" : ""}`}
                  aria-pressed={meter === m}
                  onClick={() => setMeter(m)}
                >
                  {m}
                </button>
              ))}
            </div>

            <span className="adult-filter-sep" aria-hidden="true" />

            <div className="adult-pill-group" role="group" aria-label={translate("dificuldade")}>
              <span className="adult-pill-label">{translate("nivel")}</span>
              {DIFFICULTIES.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  className={`adult-pill${difficulty === lvl ? " is-active" : ""}`}
                  aria-pressed={difficulty === lvl}
                  onClick={() => setDifficulty(lvl)}
                >
                  {lvl === "all" ? translate("todos") : exerciseLevelLabel(lvl)}
                </button>
              ))}
            </div>

            <span className="adult-filter-sep" aria-hidden="true" />

            <div className="adult-pill-group" role="group" aria-label={translate("status_de_dominio")}>
              <span className="adult-pill-label">{translate("status")}</span>
              {STATUSES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  className={`adult-pill${status === st.id ? " is-active" : ""}`}
                  aria-pressed={status === st.id}
                  onClick={() => setStatus(st.id)}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {hasExtraFilters ? (
              <button type="button" className="adult-reset-link" onClick={resetFilters}>
                {translate("limpar_filtros")}
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <main className="adult-drills-main">
        <div className="adult-drills-container">
          {grouped.length === 0 ? (
            <div className="adult-empty-state">
              <p>{translate("nenhum_exercicio_encontrado_para_os_filtros_aplicados")}</p>
              <button type="button" className="adult-empty-btn" onClick={resetFilters}>
                {translate("redefinir_filtros")}
              </button>
            </div>
          ) : (
            <div className="adult-groups" data-tour="train-exercise-list">
              {grouped.map((group) => (
                <section key={group.subFamily} className="adult-group">
                  <div className="adult-group-header">
                    <h2>{group.subFamily}</h2>
                    <span className="adult-group-count">
                      {group.items.length} {group.items.length === 1 ? translate("exercicio_2") : translate("exercicios")}
                    </span>
                  </div>

                  <div className="adult-cards-grid">
                    {group.items.map((drill) => {
                      const isPreviewing = previewDrillId === drill.id;
                      return (
                        <article
                          key={drill.id}
                          className={`adult-drill-card${isPreviewing ? " is-playing" : ""}`}
                          onClick={() => onOpenTrainer(drill)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              onOpenTrainer(drill);
                            }
                          }}
                          tabIndex={0}
                          role="button"
                          aria-label={translate("abrir_treino_em_tela_cheia", { v0: drill.title })}
                        >
                          <div className="adult-card-head">
                            <div className="adult-card-title-wrap">
                              <h3 className="adult-card-title">{drill.title}</h3>
                              <div className="adult-card-specs">
                                <span className="is-mono">{drill.meterLabel}</span>
                                <span>•</span>
                                <span className="is-mono">{drill.bpm} BPM</span>
                                <span>•</span>
                                <span className={`adult-diff-dot is-${levelSlug(drill.difficulty)}`}>
                                  {exerciseLevelLabel(drill.difficulty)}
                                </span>
                              </div>
                            </div>

                            <span className="adult-card-open-badge" aria-hidden="true">
                              ↗
                            </span>
                          </div>

                          <div className="adult-card-staff">
                            <DrillStaffPreview
                              notes={drill.barNotes}
                              quarters={drill.quarters}
                              colors={colors}
                              isDark={isDark}
                              useUniversalStickingNotation={useUniversalStickingNotation}
                              leftHanded={leftHanded}
                              showSticking={drill.category === "rudiments"}
                            />
                            {drill.barSticking.length > 0 ? (
                              <div className="adult-card-sticking" aria-label={translate("manulacao_do_exercicio")}>
                                {formatStickingSequence(drill.barSticking, {
                                  useUniversalNotation: useUniversalStickingNotation,
                                  leftHanded,
                                })}
                              </div>
                            ) : null}
                          </div>

                          <div className="adult-card-foot">
                            <MasteryBadge drill={drill} />

                            <button
                              type="button"
                              className={`adult-listen-btn${isPreviewing ? " is-playing" : ""}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                onTogglePreview(drill);
                              }}
                            >
                              <span aria-hidden="true">{isPreviewing ? "■" : "▶"}</span>
                              <span>{isPreviewing ? translate("parar") : translate("ouvir")}</span>
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Quick Warmup Modal */}
      {warmupOpen ? (
        <div
          className="adult-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="warmup-modal-title"
          onClick={() => setWarmupOpen(false)}
        >
          <div className="adult-modal" onClick={(e) => e.stopPropagation()}>
            <div className="adult-modal-head">
              <div>
                <h2 id="warmup-modal-title">{translate("aquecimento_rapido_2")}</h2>
                <p>{translate("sequencia_equilibrada_gerada_a_partir_do_catalogo_maos_p")}</p>
              </div>
              <button
                type="button"
                className="adult-modal-close"
                aria-label={translate("fechar")}
                onClick={() => setWarmupOpen(false)}
              >
                ✕
              </button>
            </div>

            <ol className="adult-warmup-list">
              {warmupDrills.map((item, idx) => (
                <li key={item.id} className="adult-warmup-item">
                  <span className="adult-warmup-step">{idx + 1}</span>
                  <div className="adult-warmup-info">
                    <strong>{item.title}</strong>
                    <span>
                      {DRILL_CATEGORIES_META[item.category].adultLabel} • {item.meterLabel} • {item.bpm} BPM
                    </span>
                  </div>
                  <span className="adult-warmup-level">{exerciseLevelLabel(item.difficulty)}</span>
                </li>
              ))}
            </ol>

            <div className="adult-modal-actions">
              <button type="button" className="adult-modal-cancel" onClick={() => setWarmupOpen(false)}>
                {translate("cancelar")}
              </button>
              <button
                type="button"
                className="adult-modal-start"
                onClick={() => {
                  setWarmupOpen(false);
                  onStartWarmup(warmupDrills);
                }}
              >
                {translate("iniciar_aquecimento")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function MasteryBadge({ drill }: { drill: DrillItem }) {
  if (drill.platinum) {
    return (
      <span className="adult-mastery is-mastered is-platinum" title={translate("platina_100_de_acerto")}>
        <PlatinumStar size={20} showText />
        {drill.bestBpm != null ? translate("bpm_2", { v0: Math.round(drill.bestBpm) }) : ""}
      </span>
    );
  }
  if (drill.status === "mastered") {
    const details =
      drill.bestAccuracy != null && drill.bestBpm != null
        ? translate("bpm_7", { v0: Math.round(drill.bestAccuracy), v1: Math.round(drill.bestBpm) })
        : drill.bestAccuracy != null
          ? `${Math.round(drill.bestAccuracy)}%`
          : translate("dominado");
    return <span className="adult-mastery is-mastered">✓ {details}</span>;
  }

  if (drill.status === "in_progress") {
    const details =
      drill.bestAccuracy != null
        ? `${Math.round(drill.bestAccuracy)}%${drill.bestBpm ? translate("bpm_2", { v0: Math.round(drill.bestBpm) }) : ""}`
        : `★ ${drill.stars}/3`;
    return <span className="adult-mastery is-progress">{details}</span>;
  }

  return <span className="adult-mastery is-new">{translate("novo")}</span>;
}

function levelSlug(level: ExerciseLevel): string {
  if (level === "Fácil") return "easy";
  if (level === "Médio") return "medium";
  return "hard";
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" className="adult-search-icon" aria-hidden="true">
      <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M20 20l-3.8-3.8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
