import { translate } from "../i18n/runtime";
import {
  EXTRA_STAGE_ADULT_SONG,
  EXTRA_STAGE_BPM,
  EXTRA_STAGE_KIDS_SONG,
  EXTRA_STAGE_TITLE,
  FINAL_BOSS_ADULT_SONG,
  FINAL_BOSS_BPM,
  FINAL_BOSS_KIDS_SONG,
  FINAL_BOSS_TITLE,
} from "../score/finalBoss";
import { getThemeById, type ExperienceMode, type ThemeId } from "../theme/themes";
import "./finalBoss.css";

export function FinalBossCard({
  theme,
  experienceMode,
  stage = "final-boss",
  variant = "banner",
  bestStars = 0,
  bestAccuracy = 0,
  onLaunch,
}: {
  theme: ThemeId;
  experienceMode?: ExperienceMode;
  stage?: "final-boss" | "extra-stage";
  variant?: "banner" | "roadmap-node";
  bestStars?: number;
  bestAccuracy?: number;
  onLaunch: () => void;
}) {
  const themeDef = getThemeById(theme);
  const isKids = (experienceMode ?? (themeDef.category === "kids" ? "kids" : "adult")) === "kids";
  const isKidsVisual = themeDef.category === "kids";
  const isExtra = stage === "extra-stage";
  const song = isExtra
    ? isKids
      ? EXTRA_STAGE_KIDS_SONG
      : EXTRA_STAGE_ADULT_SONG
    : isKids
      ? FINAL_BOSS_KIDS_SONG
      : FINAL_BOSS_ADULT_SONG;
  const title = isExtra ? EXTRA_STAGE_TITLE() : FINAL_BOSS_TITLE();
  const bpm = isExtra ? EXTRA_STAGE_BPM : FINAL_BOSS_BPM;
  const sectionCount = song.sections?.length ?? 0;

  return (
    <article
      className={`fb-card is-scheme-${themeDef.colorScheme}${isKidsVisual ? " is-kids-visual" : ""} is-${variant}${isExtra ? " is-extra-stage" : ""}`}
      data-final-boss={isExtra ? undefined : "1"}
      data-extra-stage={isExtra ? "1" : undefined}
    >
      <div className="fb-head">
        <span className={`fb-badge${isExtra ? " is-extra" : ""}`}>
          <span aria-hidden="true">{isExtra ? "⚡" : "👑"}</span>
          <span>{isExtra ? translate("extra_stage") : translate("final_boss")}</span>
        </span>
        <span className="fb-tag">{isKids ? translate("versao_kids_drumless") : translate("bpm_drumless", { bpm })}</span>
      </div>

      <div className="fb-body">
        <div className="fb-copy">
          <h3 className="fb-title">{title}</h3>
          <p className="fb-desc">
            {isExtra
              ? isKids
                ? translate("fase_secreta_desbloqueada_desafio_relampago_de_rock_com_")
                : translate("fase_secreta_desbloqueada_por_100_perfeito_secoes_tecnic", { sectionCount })
              : isKids
                ? translate("desafio_final_com_banda_de_rock_de_verdade_grooves_virad")
                : translate("desafio_final_completo_com_audio_drumless_secoes_e_manul", { sectionCount })}
          </p>
          <div className="fb-meta">
            <span>{translate("banda_sem_bateria_2")}</span>
            <span>⚡ {bpm} BPM</span>
            {bestStars > 0 ? (
              <span>
                {"★".repeat(bestStars)}
                {bestAccuracy > 0 ? translate("msg_7884c81b", { bestAccuracy }) : ""}
              </span>
            ) : (
              <span>🥁 {song.notes.length} notas</span>
            )}
          </div>
        </div>

        <button
          type="button"
          className={`fb-cta${isExtra ? " is-extra" : ""}`}
          onClick={onLaunch}
          aria-label={isExtra ? translate("jogar_extra_stage_2", { title }) : translate("enfrentar_final_boss_2", { title })}
        >
          <span aria-hidden="true">{isExtra ? "⚡" : "🔥"}</span>
          <span>
            {isExtra
              ? isKids
                ? translate("tocar_extra_stage")
                : translate("jogar_extra_stage")
              : isKids
                ? translate("tocar_final_boss")
                : translate("enfrentar_final_boss")}
          </span>
        </button>
      </div>
    </article>
  );
}
