import { translate } from "../i18n/runtime";
import { useEffect, useState } from "react";
import { CloseIcon, SaveIcon, TrashIcon } from "../ui/toolIcons";
import { clearGeminiApiKey, hasGeminiApiKey, readGeminiApiKey, saveGeminiApiKey } from "./geminiKeyStorage";
import { GEMINI_SHEET_MODEL } from "./geminiSheet";

export function GeminiKeyModal({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved?: () => void;
}) {
  const [value, setValue] = useState(() => readGeminiApiKey() ?? "");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const saved = hasGeminiApiKey();

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented) return;
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  function handleSave() {
    const result = saveGeminiApiKey(value);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError("");
    onSaved?.();
    onClose();
  }

  function handleRemove() {
    clearGeminiApiKey();
    setValue("");
    setError("");
    onSaved?.();
  }

  return (
    <div
      className="studio-key-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="studio-key-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="gemini-key-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="studio-key-header">
          <h2 id="gemini-key-title">{translate("configurar_chave_gratuita_do_gemini")}</h2>
          <button
            type="button"
            className="studio-btn studio-icon-btn"
            aria-label={translate("fechar")}
            title={translate("fechar")}
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>
        <p className="studio-key-intro">
          {translate("a_chave_e_usada_apenas_pelo_seu_navegador_para_ler_image")}{" "}
          <code>{GEMINI_SHEET_MODEL}</code>{translate("arquivos_json_midi_e_musicxml_funcionam_sem_chave_ela_fi")}
        </p>
        <ol className="studio-key-steps">
          <li>
            {translate("acesse_o")}{" "}
            <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">
              {translate("google_ai_studio")}
            </a>
            .
          </li>
          <li>{translate("faca_login_com_sua_conta_google_clique_em_create_api_key")}</li>
          <li>{translate("copie_a_chave_gerada_comeca_com_aiza_e_cole_no_campo_aba")}</li>
        </ol>
        <label className="studio-key-field">
          {translate("chave_do_gemini")}
          <span className="studio-key-input-row">
            <input
              type={visible ? "text" : "password"}
              value={value}
              autoComplete="off"
              spellCheck={false}
              placeholder={translate("cole_sua_chave_do_google_ai_studio")}
              onChange={(event) => setValue(event.target.value)}
            />
            <button type="button" className="studio-btn" onClick={() => setVisible((current) => !current)}>
              {visible ? translate("ocultar") : translate("mostrar")}
            </button>
          </span>
        </label>
        {error ? (
          <p className="studio-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="studio-key-actions">
          <button type="button" className="studio-btn is-primary" onClick={handleSave}>
            <SaveIcon />
            <span>{translate("salvar_chave")}</span>
          </button>
          {saved ? (
            <button type="button" className="studio-btn is-danger" onClick={handleRemove}>
              <TrashIcon />
              <span>{translate("remover_chave")}</span>
            </button>
          ) : null}
          <button type="button" className="studio-btn" onClick={onClose}>
            {translate("fechar")}
          </button>
        </div>
      </div>
    </div>
  );
}
