import { translate } from "../i18n/runtime";
import { useEffect } from "react";
import type { UnsavedLeaveChoice } from "./editorReturn";

type Props = {
  saving?: boolean;
  onChoice: (choice: UnsavedLeaveChoice) => void;
};

/**
 * Compact, touch-friendly confirmation popup displayed when pressing Voltar
 * in the Editor with unsaved changes.
 */
export function UnsavedChangesModal({ saving = false, onChoice }: Props) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) {
        event.preventDefault();
        onChoice("cancel");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onChoice, saving]);

  return (
    <div
      className="studio-unsaved-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !saving) onChoice("cancel");
      }}
    >
      <div
        className="studio-unsaved-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="studio-unsaved-title"
        aria-describedby="studio-unsaved-desc"
      >
        <h2 id="studio-unsaved-title">{translate("alteracoes_nao_salvas")}</h2>
        <p id="studio-unsaved-desc">
          {translate("voce_alterou_esta_musica_deseja_salvar_as_alteracoes_ant")}
        </p>
        <div className="studio-unsaved-actions">
          <button
            type="button"
            className="studio-btn is-primary studio-unsaved-btn"
            disabled={saving}
            onClick={() => onChoice("save")}
          >
            {saving ? translate("salvando") : translate("sim")}
          </button>
          <button
            type="button"
            className="studio-btn is-danger studio-unsaved-btn"
            disabled={saving}
            onClick={() => onChoice("discard")}
          >
            {translate("nao")}
          </button>
          <button
            type="button"
            className="studio-btn studio-unsaved-btn"
            disabled={saving}
            onClick={() => onChoice("cancel")}
          >
            {translate("cancelar")}
          </button>
        </div>
      </div>
    </div>
  );
}
