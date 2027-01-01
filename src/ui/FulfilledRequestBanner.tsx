import { translate } from "../i18n/runtime";
import { useEffect, useState } from "react";
import { downloadCatalogChart, isStorageUnavailable } from "../catalog/client";
import {
  detectFulfilledNotifications,
  markRequestNotified,
  pendingNotificationIds,
  readLocalRequests,
} from "../catalog/requestStore";
import { fetchRequestStatus } from "../catalog/client";
import type { CatalogChart } from "../catalog/types";
import type { NamedBytes } from "../import/bytes";

export function FulfilledRequestBanner({
  active,
  onPlay,
}: {
  active: boolean;
  onPlay: (file: NamedBytes) => void;
}) {
  const [notice, setNotice] = useState<(ReturnType<typeof detectFulfilledNotifications>[number]) | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!active) return;
    let alive = true;
    const local = readLocalRequests();
    const ids = pendingNotificationIds(local);
    if (ids.length === 0) return;
    void fetchRequestStatus(ids).then((hits) => {
      if (!alive) return;
      const next = detectFulfilledNotifications(readLocalRequests(), hits)[0] ?? null;
      setNotice(next);
    });
    return () => {
      alive = false;
    };
  }, [active]);

  if (!notice) return null;

  async function playNow() {
    if (!notice) return;
    setBusy(true);
    setError("");
    try {
      const chart = {
        id: notice.chartId,
        title: notice.title,
        artist: notice.artist,
        album: null,
        coverUrl: notice.coverUrl,
        bpm: null,
        difficulties: null,
        fileFormat: "sng",
        externalTrackId: notice.externalTrackId,
        createdAt: notice.requestedAt,
      } satisfies CatalogChart;
      const file = await downloadCatalogChart(chart);
      markRequestNotified(notice.externalTrackId);
      setNotice(null);
      onPlay(file);
    } catch (err) {
      setError(isStorageUnavailable(err) ? translate("armazenamento_charts_indisponivel") : translate("nao_foi_possivel_baixar"));
    } finally {
      setBusy(false);
    }
  }

  function dismiss() {
    if (!notice) return;
    markRequestNotified(notice.externalTrackId);
    setNotice(null);
  }

  return (
    <div className="catalog-fulfilled-banner" role="status">
      <p>
        {translate("musica_pedida_ja_foi_carregada", { title: notice.title, artist: notice.artist })}
      </p>
      {error ? <p className="menu-error">{error}</p> : null}
      <div className="catalog-fulfilled-actions">
        <button type="button" className="btn" disabled={busy} onClick={() => void playNow()}>
          {translate("tocar_agora")}
        </button>
        <button type="button" className="btn tiny" onClick={dismiss}>
          {translate("dispensar")}
        </button>
      </div>
    </div>
  );
}
