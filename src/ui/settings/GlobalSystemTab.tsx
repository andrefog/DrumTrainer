import { translate } from "../../i18n/runtime";
import { useRef, useState } from "react";
import { formatBuildStamp } from "../../buildInfo";
import {
  SUPPORTED_LOCALES,
  type AppLocale,
  type GlobalSystemSettings,
} from "../../prefs/globalSettings";

export function GlobalSystemTab({
  settings,
  profileCount,
  onChange,
  onExportBackup,
  onImportBackup,
  onClearCache,
  onOpenDrumMasterAdmin,
}: {
  settings: GlobalSystemSettings;
  profileCount: number;
  onChange: (patch: Partial<GlobalSystemSettings>) => void;
  onExportBackup: () => void;
  onImportBackup: (rawJson: string) => { ok: boolean; message: string };
  onClearCache: () => Promise<{ clearedStems: boolean; clearedModel: boolean }>;
  onOpenDrumMasterAdmin?: () => void;
}) {
  const importRef = useRef<HTMLInputElement>(null);
  const [statusMsg, setStatusMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  async function handleFileChange(file: File) {
    try {
      const text = await file.text();
      const result = onImportBackup(text);
      setStatusMsg({ tone: result.ok ? "ok" : "error", text: result.message });
    } catch {
      setStatusMsg({ tone: "error", text: translate("nao_foi_possivel_ler_o_arquivo_selecionado") });
    }
  }

  async function handleClearCache() {
    setClearing(true);
    try {
      const result = await onClearCache();
      setConfirmClear(false);
      setStatusMsg({
        tone: "ok",
        text:
          result.clearedStems || result.clearedModel
            ? translate("cache_local_de_separacao_de_audio_limpo_com_sucesso")
            : translate("nenhum_item_de_cache_encontrado_para_limpar"),
      });
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className="gset-panel" data-tab="system">
      <section className="gset-card">
        <h3 className="gset-card-title">{translate("home_language")}</h3>
        <p className="gset-card-sub">{translate("home_language_hint")}</p>
        <label className="gset-field">
          <span className="gset-field-label">{translate("home_language")}</span>
          <select
            className="gset-select"
            aria-label={translate("home_language")}
            value={settings.locale}
            onChange={(event) => onChange({ locale: event.target.value as AppLocale })}
          >
            {SUPPORTED_LOCALES.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.endonym}
              </option>
            ))}
          </select>
        </label>
      </section>

      <section className="gset-card">
        <h3 className="gset-card-title">{translate("backup_e_restauracao")}</h3>
        <p className="gset-card-sub">
          {translate("exporte_ou_restaure_todos_os_perfis")}{profileCount}{translate("progresso_de_aulas_treinos_e_configuracoes_globais_em_um")} <code>.json</code>.
        </p>

        <div className="gset-action-row">
          <button
            type="button"
            className="gset-btn is-accent"
            onClick={() => {
              onExportBackup();
              setStatusMsg({ tone: "ok", text: translate("backup_json_exportado_com_sucesso") });
            }}
          >
            {translate("exportar_backup_json")}
          </button>

          <button
            type="button"
            className="gset-btn"
            onClick={() => importRef.current?.click()}
          >
            {translate("restaurar_backup_json")}
          </button>

          <input
            ref={importRef}
            type="file"
            hidden
            accept=".json,application/json"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void handleFileChange(file);
            }}
          />
        </div>
      </section>

      <section className="gset-card">
        <h3 className="gset-card-title">{translate("armazenamento_local")}</h3>
        <p className="gset-card-sub">
          {translate("status_2")} <strong className="is-ok">{translate("local_no_navegador_offline_first")}</strong>
        </p>
        <p className="gset-card-sub" data-build-stamp>
          {translate("versao_instalada")} <code>{formatBuildStamp()}</code>
        </p>

        <div className="gset-divider" />

        <div className="gset-card-row">
          <div>
            <h4 className="gset-sub-title">{translate("cache_de_separacao_de_faixas")}</h4>
            <p className="gset-card-sub">{translate("remove_arquivos_temporarios_de_audio_separado_sem_apagar")}</p>
          </div>
          {confirmClear ? (
            <div className="gset-confirm-row">
              <button
                type="button"
                className="gset-btn is-danger"
                disabled={clearing}
                onClick={() => void handleClearCache()}
              >
                {clearing ? translate("limpando") : translate("confirmar_limpeza")}
              </button>
              <button type="button" className="gset-btn" onClick={() => setConfirmClear(false)}>
                {translate("cancelar")}
              </button>
            </div>
          ) : (
            <button type="button" className="gset-btn" onClick={() => setConfirmClear(true)}>
              {translate("limpar_cache")}
            </button>
          )}
        </div>
      </section>

      {onOpenDrumMasterAdmin ? (
        <section className="gset-card">
          <button type="button" className="gset-btn" onClick={onOpenDrumMasterAdmin}>
            {translate("drummaster_abrir_painel")}
          </button>
        </section>
      ) : null}

      {statusMsg ? (
        <p className={`gset-feedback is-${statusMsg.tone}`} role="status">
          {statusMsg.text}
        </p>
      ) : null}
    </div>
  );
}
