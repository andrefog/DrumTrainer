import { translate } from "../../i18n/runtime";
import {
  classifyTimingStability,
  formatConsistencyEvolution,
  type LessonConsistencyEvaluation,
} from "../../engine/consistency";
import {
  CALL_RESPONSE_PAUSE_IDS,
  CALL_RESPONSE_PAUSE_LABEL,
  PRACTICE_START_MODE_HINT,
  PRACTICE_START_MODE_IDS,
  PRACTICE_START_MODE_LABEL,
  WAIT_CHORD_MODE_HINT,
  WAIT_CHORD_MODE_IDS,
  WAIT_CHORD_MODE_LABEL,
  type CallResponsePauseId,
  type PracticeStartMode,
  type WaitCallPhase,
  type WaitChallengeProgress,
  type WaitChordMode,
  type WaitStatus,
} from "../../engine/waitMode";
import { STAR_RULES } from "../../learn/stars";
import type { ExperienceMode } from "../../theme/types";
import { playMascotArt, playMascotLabel } from "../mascot/art";
import type { MascotExpression, PlayMascotId } from "../mascot/mood";
import { PlatinumStar } from "../PlatinumStar";
import { BackIcon } from "../toolIcons";

/**
 * Compact Mini-Game HUD bar rendered cleanly between the header and the dual rolling stage.
 * Displays loop/lap progress, real-time accuracy bar with 30/60/90/100% star markers,
 * combo streak, and (exclusively in `kids` experienceMode) the animated mascot reaction.
 */
export function WaitMiniGameHud({
  status,
  cycleIndex,
  challenge,
  callPhase = "off",
  callPauseBeatsLeft = 0,
  callNextTurn = null,
  tempoNotice = null,
  experienceMode,
  mascotId,
  mascotExpression,
  showMascot,
  hideCombo = false,
  onFinishFreeSession,
}: {
  status: WaitStatus;
  cycleIndex: number;
  challenge: WaitChallengeProgress;
  callPhase?: WaitCallPhase;
  callPauseBeatsLeft?: number;
  callNextTurn?: "listen" | "play" | null;
  tempoNotice?: string | null;
  experienceMode: ExperienceMode;
  mascotId: PlayMascotId;
  mascotExpression: MascotExpression;
  showMascot?: boolean;
  /** Hide combo pill when embedded inside PlayStageHud, which already renders the unified combo badge. */
  hideCombo?: boolean;
  onFinishFreeSession?: () => void;
}) {
  const isKids = experienceMode === "kids";
  const showHudMascot = showMascot ?? isKids;
  const hasGoal = challenge.targetCycles != null;
  const currentLap = hasGoal
    ? Math.min(challenge.targetCycles!, Math.max(1, challenge.completedCycles + 1))
    : callPhase !== "off"
      ? Math.floor(cycleIndex / 2) + 1
      : cycleIndex + 1;
  const accuracy = Math.max(0, Math.min(100, challenge.accuracy));
  const canEndFree =
    !hasGoal &&
    challenge.judgedSteps > 0 &&
    status !== "briefing" &&
    status !== "finished" &&
    onFinishFreeSession != null;

  return (
    <div className="wm-minigame-hud" aria-label={translate("progresso_do_mini_game")}>
      <div className="wm-hud-progress">
        {callPhase !== "off" ? (
          <span
            className={`wm-hud-call-pill is-${callPhase}`}
            role="status"
          >
            {callPhase === "listen"
              ? translate("minha_vez_ouca_e_aprenda")
              : callPhase === "pause"
                ? callNextTurn === "play"
                  ? translate("prepare_se_sua_vez_em", { callPauseBeatsLeft })
                  : translate("pausa", { callPauseBeatsLeft })
                : translate("sua_vez_toque_agora")}
          </span>
        ) : null}
        <span className="wm-hud-lap">
          {hasGoal
            ? translate("volta_2", { currentLap, v1: challenge.targetCycles })
            : translate("volta", { currentLap })}
        </span>
        {tempoNotice ? (
          <span className="wm-hud-tempo-note" role="status" title={tempoNotice}>
            {tempoNotice}
          </span>
        ) : challenge.totalGoalSteps != null ? (
          <span className="wm-hud-notes">
            {translate("notas")} {Math.min(challenge.judgedSteps, challenge.totalGoalSteps)} / {challenge.totalGoalSteps}
          </span>
        ) : challenge.judgedSteps > 0 ? (
          <span className="wm-hud-notes">{translate("notas_2")} {challenge.judgedSteps}</span>
        ) : (
          <span className="wm-hud-notes">{translate("loop_continuo")}</span>
        )}
      </div>

      {/* Real-time accuracy meter with 1★ (30%), 2★ (60%), 3★ (90%) and ★ Platina (100%) markers */}
      <div className="wm-hud-meter-wrap" aria-label={translate("precisao_atual", { accuracy })}>
        <div className="wm-hud-meter-track">
          <div
            className={`wm-hud-meter-fill${challenge.platinum && challenge.judgedSteps > 0 ? " is-platinum" : ""}`}
            style={{ width: `${accuracy}%` }}
          />
          <span className="wm-hud-mark" style={{ left: `${STAR_RULES[1]}%` }} title="1★ (30%)">
            <i />
            <b>1★</b>
          </span>
          <span className="wm-hud-mark" style={{ left: `${STAR_RULES[2]}%` }} title="2★ (60%)">
            <i />
            <b>2★</b>
          </span>
          <span className="wm-hud-mark" style={{ left: `${STAR_RULES[3]}%` }} title="3★ (90%)">
            <i />
            <b>3★</b>
          </span>
        </div>
        <div className="wm-hud-meter-value">
          {challenge.platinum && challenge.judgedSteps > 0 ? (
            <PlatinumStar size={20} />
          ) : (
            <span className="wm-hud-stars-mini" aria-hidden="true">
              {[1, 2, 3].map((n) => (
                <span key={n} className={n <= challenge.stars ? "is-lit" : ""}>
                  ★
                </span>
              ))}
            </span>
          )}
          <strong>{challenge.judgedSteps > 0 ? `${accuracy}%` : "—"}</strong>
        </div>
      </div>

      <div className="wm-hud-right">
        {!hideCombo ? (
          <span className={`wm-hud-combo${challenge.combo >= 4 ? " is-hot" : ""}`}>
            {translate("combo")} <strong>×{challenge.combo}</strong>
          </span>
        ) : null}

        {canEndFree ? (
          <button
            type="button"
            className="wm-hud-finish-btn"
            onClick={onFinishFreeSession}
          >
            {translate("encerrar")}
          </button>
        ) : null}

        {showHudMascot ? (
          <div className="wm-hud-mascot" title={playMascotLabel(mascotId, mascotExpression)}>
            <img
              src={playMascotArt(mascotId, mascotExpression)}
              alt={playMascotLabel(mascotId, mascotExpression)}
              width={42}
              height={42}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Clean pre-start Briefing / Rules Card overlaid on the parked dual rolling stage.
 */
export function WaitBriefingCard({
  title,
  barRangeLabel,
  barCount,
  targetCycles,
  bpm,
  targetBpm,
  requireTargetToAdvance = false,
  chordMode,
  startMode,
  callResponse = false,
  callResponsePause = "none",
  adaptiveTempo = false,
  experienceMode,
  mascotId,
  onChordMode,
  onStartMode,
  onToggleCallResponse,
  onCallResponsePause,
  onToggleAdaptiveTempo,
  onBpmDelta,
  onStart,
}: {
  title: string;
  barRangeLabel: string;
  barCount: number;
  targetCycles: number | null;
  bpm: number;
  targetBpm?: number;
  requireTargetToAdvance?: boolean;
  chordMode: WaitChordMode;
  startMode: PracticeStartMode;
  callResponse?: boolean;
  callResponsePause?: CallResponsePauseId;
  adaptiveTempo?: boolean;
  experienceMode: ExperienceMode;
  mascotId: PlayMascotId;
  onChordMode: (next: WaitChordMode) => void;
  onStartMode: (next: PracticeStartMode) => void;
  onToggleCallResponse?: () => void;
  onCallResponsePause?: (next: CallResponsePauseId) => void;
  onToggleAdaptiveTempo?: () => void;
  onBpmDelta: (delta: number) => void;
  onStart: () => void;
}) {
  const isKids = experienceMode === "kids";
  const rangeSummary =
    barCount === 1 ? translate("em_loop", { barRangeLabel }) : translate("em_loop", { barRangeLabel });
  const belowTarget = requireTargetToAdvance && targetBpm != null && bpm < targetBpm;

  return (
    <div className="wm-overlay-backdrop" role="dialog" aria-modal="false" aria-label={translate("regras_do_desafio")}>
      <div className="wm-briefing-card">
        <div className="wm-briefing-head">
          {isKids ? (
            <img
              className="wm-briefing-mascot"
              src={playMascotArt(mascotId, "animated")}
              alt=""
              width={56}
              height={56}
            />
          ) : null}
          <div className="wm-briefing-titles">
            <span className="wm-briefing-badge">{rangeSummary}</span>
            <h2 className="wm-briefing-title">{title}</h2>
          </div>
        </div>

        {/* Challenge rule summary */}
        <div className="wm-briefing-rule">
          {targetCycles != null ? (
            <>
              <p className="wm-briefing-rule-text">
                {isKids
                  ? translate("toque_voltas_seguidas_para_ganhar_estrelas", { targetCycles })
                  : `Meta do desafio: complete ${targetCycles} voltas seguidas do trecho.`}
              </p>
              <div className="wm-briefing-stars">
                <span className="wm-rule-chip">★ 30%</span>
                <span className="wm-rule-chip">★★ 60%</span>
                <span className="wm-rule-chip">★★★ 90%</span>
                <span className="wm-rule-chip is-platinum">{translate("platina_100")}</span>
              </div>
            </>
          ) : (
            <p className="wm-briefing-rule-text">
              {isKids
                ? translate("loop_continuo_sem_parar_pratique_quantas_voltas_quiser_e")
                : translate("loop_infinito_continuo_dos_compassos_selecionados_com_pr")}
            </p>
          )}
        </div>

        {/* Quick touch-friendly (>= 44px) pre-start settings */}
        <div className="wm-briefing-controls">
          <div className="wm-briefing-row">
            <span className="wm-briefing-label">{translate("ritmo")}</span>
            <div className="wm-seg" role="group" aria-label={translate("modo_de_execucao")}>
              {WAIT_CHORD_MODE_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={chordMode === id ? "is-on" : ""}
                  aria-pressed={chordMode === id}
                  title={WAIT_CHORD_MODE_HINT[id]}
                  onClick={() => onChordMode(id)}
                >
                  {WAIT_CHORD_MODE_LABEL[id]}
                </button>
              ))}
            </div>
          </div>

          <div className="wm-briefing-row">
            <span className="wm-briefing-label">{translate("inicio")}</span>
            <div className="wm-seg is-start-mode" role="group" aria-label={translate("modo_de_inicio")}>
              {PRACTICE_START_MODE_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={startMode === id ? "is-on" : ""}
                  aria-pressed={startMode === id}
                  title={PRACTICE_START_MODE_HINT[id]}
                  onClick={() => onStartMode(id)}
                >
                  {id === "count-in" ? translate("contagem_1_2_3_4") : PRACTICE_START_MODE_LABEL[id]}
                </button>
              ))}
            </div>
          </div>

          <div className="wm-briefing-row">
            <span className="wm-briefing-label">{translate("guiado")}</span>
            <div className="wm-seg is-learnkit" role="group" aria-label={translate("recursos_de_treino_guiado")}>
              <button
                type="button"
                className={callResponse ? "is-on" : ""}
                aria-pressed={callResponse}
                title={translate("o_app_toca_a_frase_primeiro_e_depois_e_a_sua_vez")}
                onClick={onToggleCallResponse}
              >
                {translate("ouca_e_repita_2")}
              </button>
              <button
                type="button"
                className={adaptiveTempo ? "is-on" : ""}
                aria-pressed={adaptiveTempo}
                title={translate("aumenta_o_bpm_apos_2_voltas_boas_e_reduz_se_precisar")}
                onClick={onToggleAdaptiveTempo}
              >
                {translate("bpm_auto")}
              </button>
            </div>
          </div>

          {callResponse && onCallResponsePause ? (
            <div className="wm-briefing-row">
              <span className="wm-briefing-label">{translate("pausa_entre_turnos")}</span>
              <div className="wm-seg is-call-pause" role="group" aria-label={translate("pausa_entre_turnos")}>
                {CALL_RESPONSE_PAUSE_IDS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className={callResponsePause === id ? "is-on" : ""}
                    aria-pressed={callResponsePause === id}
                    onClick={() => onCallResponsePause(id)}
                  >
                    {CALL_RESPONSE_PAUSE_LABEL[id]}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="wm-briefing-row">
            <span className="wm-briefing-label">{translate("velocidade")}</span>
            <div className="wm-bpm" role="group" aria-label={translate("bpm_do_treino")}>
              <button
                type="button"
                className="wm-bpm-btn"
                aria-label={translate("diminuir_bpm")}
                onClick={() => onBpmDelta(-5)}
              >
                −
              </button>
              <span className="wm-bpm-val">
                {bpm} <small>BPM</small>
              </span>
              <button
                type="button"
                className="wm-bpm-btn"
                aria-label={translate("aumentar_bpm")}
                onClick={() => onBpmDelta(5)}
              >
                +
              </button>
            </div>
          </div>
        </div>

        {belowTarget && targetBpm != null ? (
          <p className="wm-briefing-bpm-warn" role="status">
            {translate("modo_treino")}{bpm} / {targetBpm} {translate("bpm_para_avancar_na_trilha_conclua_em")}{" "}
            <strong>{targetBpm} BPM</strong>.
          </p>
        ) : null}

        <button type="button" className="wm-briefing-cta" onClick={onStart}>
          {callResponse
            ? translate("comecar_ouca_e_repita")
            : startMode === "first-hit"
              ? translate("comecar_1o_toque")
              : translate("comecar_com_contagem")}
        </button>
      </div>
    </div>
  );
}

export type WaitResultConsistencyFeedback = {
  readonly before: LessonConsistencyEvaluation;
  readonly after: LessonConsistencyEvaluation;
  readonly isPerfectSession: boolean;
  readonly nextLessonTitle?: string | null;
};

/**
 * Mini-game completion / summary card (Learn goal reached or Free Loop ended).
 * Shows session accuracy, timing stability (`jitterMs` + label), consistency evolution,
 * and direct actions to repeat for consistency ("Repetir para firmar") or advance ("Próxima lição").
 */
export function WaitResultCard({
  title,
  result,
  completedBpm,
  bpmBlockedTarget = null,
  experienceMode,
  mascotId,
  consistency = null,
  onReplay,
  onRetryAtTargetBpm,
  onNextLesson,
  onBack,
  backLabel,
}: {
  title: string;
  result: WaitChallengeProgress;
  completedBpm?: number;
  bpmBlockedTarget?: number | null;
  experienceMode: ExperienceMode;
  mascotId: PlayMascotId;
  consistency?: WaitResultConsistencyFeedback | null;
  onReplay: () => void;
  onRetryAtTargetBpm?: () => void;
  onNextLesson?: () => void;
  onBack: () => void;
  backLabel: string;
}) {
  const isKids = experienceMode === "kids";
  const isSharp = Boolean(consistency?.after.isSharp);
  const isPerfectSession = consistency ? consistency.isPerfectSession : result.platinum;
  const stability = classifyTimingStability(result.jitterMs, experienceMode);
  const evolutionText = consistency
    ? formatConsistencyEvolution(consistency.before, consistency.after)
    : null;
  const mascotExpr: MascotExpression =
    isSharp || isPerfectSession
      ? "rock"
      : result.stars >= 2
        ? "animated"
        : result.stars === 1
          ? "normal"
          : "nervous";

  const offsetHint =
    !isKids && result.judgedSteps > result.miss
      ? result.tendency === "adiantado"
        ? translate("adiantando_ms", { v0: result.averageMs })
        : result.tendency === "atrasado"
          ? translate("atrasando_ms", { v0: result.averageMs })
          : translate("no_tempo_2")
      : null;

  return (
    <div className="wm-overlay-backdrop" role="dialog" aria-modal="false" aria-label={translate("resultado_do_desafio")}>
      <div
        className={`wm-result-card${isSharp ? " is-platinum" : ""}${
          consistency?.after.needsReview ? " is-rusty" : ""
        }`}
      >
        {isKids ? (
          <img
            className="wm-result-mascot"
            src={playMascotArt(mascotId, mascotExpr)}
            alt=""
            width={68}
            height={68}
          />
        ) : null}

        <h2 className="wm-result-title">{title}</h2>

        <div className="wm-result-stars">
          {isSharp ? (
            <PlatinumStar
              size={44}
              showText
              text={translate("afiado")}
              label={translate("afiado_maestria_comprovada_por_consistencia")}
            />
          ) : (
            <span className="wm-pass-star-row wm-result-star-row" aria-label={translate("de_3_estrelas_2", { v0: result.stars })}>
              {[1, 2, 3].map((n) => (
                <span key={n} className={n <= result.stars ? "is-lit" : ""}>
                  ★
                </span>
              ))}
            </span>
          )}
        </div>

        {isPerfectSession ? (
          <span className="wm-result-perfect-badge" role="status">
            {translate("sessao_perfeita_2")}
          </span>
        ) : null}

        <div className="wm-result-accuracy">{result.accuracy}%</div>

        {/* Timing stability strip (`jitterMs` + PT-BR label) */}
        <div
          className={`wm-result-stability is-tier-${stability.tier}`}
          aria-label={translate("estabilidade_do_tempo_oscilacao_de_milissegundos", { v0: stability.label, v1: Math.round(result.jitterMs) })}
        >
          <span className="wm-result-stability-label">{stability.label}</span>
          <span className="wm-result-stability-jitter">
            ±{Math.round(result.jitterMs)}ms
            {offsetHint ? translate("msg_1df524af", { offsetHint }) : ""}
          </span>
        </div>

        {/* Multi-session consistency evolution box (Learn mode) */}
        {bpmBlockedTarget != null ? (
          <div className="wm-result-bpm-gate" role="status" data-testid="wait-result-bpm-gate">
            <p className="wm-result-bpm-gate-text">
              {translate("treino_concluido")}{completedBpm != null ? translate("a_bpm", { completedBpm }) : ""}{translate("para_avancar_na_trilha_complete_esta_licao_em")} <strong>{bpmBlockedTarget} BPM</strong>.
            </p>
          </div>
        ) : consistency && evolutionText ? (
          <div
            className={`wm-result-consistency is-status-${consistency.after.status}`}
            data-testid="wait-result-consistency"
          >
            <p className="wm-result-consistency-text">{evolutionText}</p>
            <div className="wm-result-consistency-bar" aria-hidden="true">
              <div
                className="wm-result-consistency-fill"
                style={{ width: `${consistency.after.consistencyAvgPercent}%` }}
              />
              <span
                className="wm-result-consistency-goal"
                style={{ left: `${consistency.after.masteryAccuracyAvg}%` }}
                title={`Meta: ${consistency.after.masteryAccuracyAvg}%`}
              />
            </div>
          </div>
        ) : null}

        <div className="wm-result-grid">
          <div className="wm-result-stat is-perfect">
            <strong>{result.perfect}</strong>
            <span>{isKids ? translate("incrivel") : translate("perfeito")}</span>
          </div>
          <div className="wm-result-stat is-good">
            <strong>{result.good}</strong>
            <span>{translate("bom")}</span>
          </div>
          <div className="wm-result-stat is-poor">
            <strong>{result.poor}</strong>
            <span>{isKids ? translate("quase") : translate("ruim")}</span>
          </div>
          <div className="wm-result-stat is-miss">
            <strong>{result.miss}</strong>
            <span>{isKids ? translate("escapou") : translate("passou")}</span>
          </div>
        </div>

        {result.wrongHits > 0 ? (
          <p className="wm-result-meta is-extra-hits" data-extra-hits={result.wrongHits}>
            {translate("peca_errada_extras")} <strong>{result.wrongHits}</strong>
          </p>
        ) : null}

        <p className="wm-result-meta">
          {translate("voltas_2")} {result.completedCycles}
          {result.targetCycles != null ? ` / ${result.targetCycles}` : ""} {translate("combo_max")}{result.maxCombo}
          {completedBpm != null ? translate("bpm", { completedBpm }) : ""}
        </p>

        <div className={`wm-result-actions${onNextLesson || onRetryAtTargetBpm ? " has-next" : ""}`}>
          {bpmBlockedTarget != null && onRetryAtTargetBpm ? (
            <button type="button" className="wm-briefing-cta" onClick={onRetryAtTargetBpm}>
              {translate("tentar_em")} {bpmBlockedTarget} BPM
            </button>
          ) : null}
          <button
            type="button"
            className={bpmBlockedTarget != null && onRetryAtTargetBpm ? "wm-result-next" : "wm-briefing-cta"}
            onClick={onReplay}
          >
            {consistency ? translate("repetir_para_firmar") : translate("tocar_de_novo")}
          </button>
          {onNextLesson && bpmBlockedTarget == null ? (
            <button
              type="button"
              className="wm-result-next"
              title={
                consistency?.nextLessonTitle
                  ? translate("ir_para", { v0: consistency.nextLessonTitle })
                  : translate("proxima_licao")
              }
              onClick={onNextLesson}
            >
              {translate("proxima_licao_2")}
            </button>
          ) : null}
          <button
            type="button"
            className="wm-result-secondary icon-action-btn"
            aria-label={backLabel.replace(/^[←\s]+/, "").trim() || translate("voltar")}
            title={backLabel.replace(/^[←\s]+/, "").trim() || translate("voltar")}
            onClick={onBack}
          >
            <BackIcon />
          </button>
        </div>
      </div>
    </div>
  );
}
