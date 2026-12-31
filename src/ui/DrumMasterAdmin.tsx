import { translate } from "../i18n/runtime";
import { useEffect, useState } from "react";
import { proxiedArtworkUrl } from "../catalog/artwork";
import { isStorageUnavailable, listAdminRequests, uploadAdminChart } from "../catalog/client";
import { readAdminToken, writeAdminToken } from "../catalog/adminSession";
import type { ChartRequestRecord } from "../catalog/types";

export function DrumMasterAdmin({ onClose }: { onClose: () => void }) {
  const [token, setToken] = useState(() => readAdminToken());
  const [draft, setDraft] = useState(token);
  const [requests, setRequests] = useState<ChartRequestRecord[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [standaloneTitle, setStandaloneTitle] = useState("");
  const [standaloneArtist, setStandaloneArtist] = useState("");

  async function refresh(nextToken = token) {
    if (!nextToken) return;
    setBusy(true);
    setError("");
    try {
      setRequests(await listAdminRequests(nextToken));
    } catch {
      setError(translate("drummaster_token_invalido"));
      setRequests([]);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (token) void refresh(token);
  }, [token]);

  async function saveToken() {
    writeAdminToken(draft);
    setToken(draft.trim());
  }

  async function uploadFor(request: ChartRequestRecord | null, file: File, title: string, artist: string) {
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      await uploadAdminChart(token, {
        file,
        title,
        artist,
        album: request?.album ?? undefined,
        coverUrl: request?.coverUrl ?? undefined,
        requestId: request?.id,
        externalTrackId: request?.externalTrackId,
      });
      await refresh();
    } catch (err) {
      setError(isStorageUnavailable(err) ? translate("armazenamento_charts_indisponivel") : translate("drummaster_upload_falhou"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="gset-backdrop" role="dialog" aria-modal="true" aria-labelledby="drummaster-admin-title">
      <div className="gset-dialog drummaster-admin">
        <header className="gset-header">
          <div>
            <h2 id="drummaster-admin-title" className="gset-title">{translate("drummaster_admin_titulo")}</h2>
            <p className="gset-subtitle">{translate("drummaster_admin_subtitulo")}</p>
          </div>
          <button type="button" className="gset-close" aria-label={translate("fechar")} onClick={onClose}>✕</button>
        </header>
        <div className="gset-body">
          <label className="gset-field">
            <span className="gset-field-label">{translate("drummaster_token")}</span>
            <input
              className="gset-select"
              type="password"
              autoComplete="off"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
          </label>
          <button type="button" className="gset-btn is-accent" onClick={() => void saveToken()}>
            {translate("drummaster_entrar")}
          </button>
          {error ? <p className="menu-error" role="alert">{error}</p> : null}
          {token ? (
            <>
              <section className="gset-card">
                <h3 className="gset-card-title">{translate("drummaster_upload_avulso")}</h3>
                <input
                  className="gset-select"
                  placeholder={translate("titulo")}
                  value={standaloneTitle}
                  onChange={(event) => setStandaloneTitle(event.target.value)}
                />
                <input
                  className="gset-select"
                  placeholder={translate("artista")}
                  value={standaloneArtist}
                  onChange={(event) => setStandaloneArtist(event.target.value)}
                />
                <input
                  type="file"
                  accept=".zip,.sng"
                  aria-label={translate("drummaster_escolher_arquivo")}
                  disabled={busy}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file && standaloneTitle && standaloneArtist) {
                      void uploadFor(null, file, standaloneTitle, standaloneArtist);
                    }
                  }}
                />
              </section>
              <ul className="drummaster-request-list">
                {requests.map((request) => (
                  <li key={request.id} className="drummaster-request">
                    {request.coverUrl ? <img src={proxiedArtworkUrl(request.coverUrl) ?? undefined} alt="" /> : <span className="menu-hit-cover" />}
                    <div>
                      <strong>{request.title}</strong>
                      <span>{request.artist}</span>
                      <span>{translate("drummaster_contador_pedidos", { count: request.requestCount })}</span>
                      <span>{request.status}</span>
                    </div>
                    {request.status === "pending" ? (
                      <label className="btn tiny drummaster-upload-label">
                        {translate("drummaster_enviar_chart")}
                        <input
                          type="file"
                          accept=".zip,.sng"
                          disabled={busy}
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (file) void uploadFor(request, file, request.title, request.artist);
                          }}
                        />
                      </label>
                    ) : null}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
