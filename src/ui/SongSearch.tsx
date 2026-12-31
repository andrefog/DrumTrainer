import { translate } from "../i18n/runtime";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { editedLabel, matchingLocalCharts, type LocalChart } from "../charts/library";
import { proxiedArtworkUrl } from "../catalog/artwork";
import { downloadCatalogChart, isStorageUnavailable, lookupMusic, searchCatalog, submitChartRequest } from "../catalog/client";
import { localRequestState, readLocalRequests, rememberLocalRequest } from "../catalog/requestStore";
import { emptySearchNotice, searchThreeLayers, type ChartSearchHit } from "../catalog/searchOrchestration";
import type { CatalogChart, MusicLookupHit } from "../catalog/types";
import { downloadChart, EnchorError, searchDrumCharts } from "../enchor/client";
import { ENCHOR_SITE } from "../enchor/links";
import { sngFileName, type DrumChartHit } from "../enchor/map";
import type { NamedBytes } from "../import/bytes";
import type { Song } from "../song/types";
import { getThemeById, type ExperienceMode, type ThemeId } from "../theme/themes";

type SearchState = {
  query: string;
  charts: ChartSearchHit[];
  lookup: MusicLookupHit[];
  error: string;
};

const EMPTY_SEARCH: SearchState = { query: "", charts: [], lookup: [], error: "" };

export function SongSearch({
  disabled,
  experienceMode = "adult",
  theme = "studio-dark",
  resultsHost = null,
  local,
  onPick,
  onOpenLocal,
  onRenameLocal,
  onRemoveLocal,
  onQueryActive,
  trailing,
}: {
  disabled?: boolean;
  experienceMode?: ExperienceMode;
  theme?: ThemeId;
  resultsHost?: HTMLElement | null;
  local: readonly LocalChart[];
  onPick: (file: NamedBytes, hit?: DrumChartHit) => void;
  onOpenLocal: (song: Song, chartId?: string) => void;
  onRenameLocal: (id: string, label: string) => void;
  onRemoveLocal: (id: string) => void;
  onQueryActive?: (active: boolean) => void;
  /** Optional sibling button placed on the right of the search input (e.g. Arquivo). */
  trailing?: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<SearchState>(EMPTY_SEARCH);
  const [downloadError, setDownloadError] = useState("");
  const [busy, setBusy] = useState("");
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [localRequests, setLocalRequests] = useState(() => readLocalRequests());

  const trimmed = query.trim();

  useEffect(() => {
    onQueryActive?.(Boolean(trimmed));
  }, [trimmed, onQueryActive]);

  useEffect(() => {
    if (!trimmed) return;
    let alive = true;
    const handle = window.setTimeout(() => {
      void searchThreeLayers(trimmed, {
        searchEnchor: async (value) => {
          const page = await searchDrumCharts(value, 1);
          const seen = new Set<string>();
          return page.hits.filter((hit) => {
            if (seen.has(hit.md5)) return false;
            seen.add(hit.md5);
            return true;
          });
        },
        searchCatalog,
        lookupMusic,
      })
        .then((page) => {
          if (!alive) return;
          const notice = emptySearchNotice(page);
          setResult({
            query: trimmed,
            charts: page.charts,
            lookup: page.lookup,
            error: notice === "lookup"
              ? translate("nao_foi_possivel_buscar")
              : notice === "enchor"
                ? page.enchorError || translate("nao_foi_possivel_buscar")
                : notice === "not_found"
                  ? translate("nenhuma_musica_encontrada_para_esse_titulo")
                  : "",
          });
        })
        .catch((err: unknown) => {
          if (!alive) return;
          setResult({
            query: trimmed,
            charts: [],
            lookup: [],
            error: err instanceof Error ? err.message : translate("nao_foi_possivel_buscar"),
          });
        });
    }, 280);
    return () => {
      alive = false;
      window.clearTimeout(handle);
    };
  }, [trimmed]);

  async function loadEnchor(hit: DrumChartHit) {
    setBusy(hit.md5);
    setDownloadError("");
    try {
      const data = await downloadChart(hit, () => {});
      onPick({ name: sngFileName(hit), data }, hit);
    } catch (err) {
      const link = err instanceof EnchorError ? err.directUrl : hit.downloadUrl;
      const msg = err instanceof Error ? err.message : translate("nao_foi_possivel_baixar");
      setDownloadError(link ? translate("msg_11a87741", { msg, link }) : msg);
    } finally {
      setBusy("");
    }
  }

  async function loadCatalog(hit: CatalogChart) {
    setBusy(hit.id);
    setDownloadError("");
    try {
      onPick(await downloadCatalogChart(hit));
    } catch (err) {
      setDownloadError(
        isStorageUnavailable(err)
          ? translate("armazenamento_charts_indisponivel")
          : err instanceof Error ? err.message : translate("nao_foi_possivel_baixar"),
      );
    } finally {
      setBusy("");
    }
  }

  async function requestSong(hit: MusicLookupHit) {
    setBusy(hit.externalTrackId);
    setDownloadError("");
    try {
      await submitChartRequest(hit);
      setLocalRequests(rememberLocalRequest(hit));
    } catch {
      setDownloadError(translate("nao_foi_possivel_pedir_chart"));
    } finally {
      setBusy("");
    }
  }

  function clearSearch() {
    setQuery("");
    setResult(EMPTY_SEARCH);
    setDownloadError("");
  }

  const searching = Boolean(trimmed) && result.query !== trimmed;
  const visible = trimmed && result.query === trimmed ? result.charts : [];
  const lookup = trimmed && result.query === trimmed ? result.lookup : [];
  const edited = trimmed ? matchingLocalCharts(trimmed, local) : [];
  const totalCount = edited.length + visible.length + lookup.length;
  const message = downloadError || (trimmed && !searching && totalCount === 0 ? result.error : "");
  const themeDef = getThemeById(theme);
  const themeClass = `is-mode-${experienceMode} is-scheme-${themeDef.colorScheme}`;
  const catalogCharts = visible.filter((row): row is { source: "catalog"; hit: CatalogChart } => row.source === "catalog");

  const resultsPanel = trimmed ? (
    <aside
      className={`menu-results-panel ${themeClass}`}
      role="region"
      aria-label={translate("resultados_da_busca")}
    >
      <div className="menu-results-head">
        <div className="menu-results-title">
          <span>{translate("resultados")}</span>
          <span className="menu-results-count">
            {searching ? translate("buscando") : translate("msg_da4ac274", { totalCount, v1: totalCount === 1 ? translate("musica_2") : translate("musicas") })}
          </span>
        </div>
        <button
          type="button"
          className="menu-results-close"
          aria-label={translate("fechar_resultados")}
          onClick={clearSearch}
        >
          ✕
        </button>
      </div>

      <div className="menu-results-body">
        {searching && edited.length === 0 ? (
          <p className="menu-results-status">{translate("buscando_no_enchor_us")}</p>
        ) : null}

        {message ? <p className="menu-error" role="alert">{message}</p> : null}

        {edited.length + visible.length > 0 ? (
          <ul className="menu-hits">
            {edited.map((chart) => (
              <li key={chart.id} data-edited="yes" className="menu-hit-local">
                {renameId === chart.id ? (
                  <form
                    className="menu-rename"
                    onSubmit={(event) => {
                      event.preventDefault();
                      onRenameLocal(chart.id, renameValue);
                      setRenameId(null);
                    }}
                  >
                    <input aria-label={translate("novo_nome")} value={renameValue} onChange={(event) => setRenameValue(event.target.value)} />
                    <button type="submit" className="btn tiny">{translate("salvar")}</button>
                  </form>
                ) : (
                  <button type="button" className="menu-hit-btn" disabled={Boolean(busy)} onClick={() => onOpenLocal(chart.song, chart.id)}>
                    <AlbumCover src={null} local />
                    <span className="menu-hit-body">
                      <strong>{editedLabel(chart)}</strong>
                      {chart.artist ? <span className="menu-hit-artist">{chart.artist}</span> : null}
                      <span className="menu-hit-meta">{translate("editada_localmente")}</span>
                    </span>
                  </button>
                )}
                <span className="menu-local-actions">
                  <button
                    type="button"
                    className="btn tiny"
                    onClick={() => {
                      setRenameId(chart.id);
                      setRenameValue(chart.label);
                    }}
                  >
                    {translate("renomear")}
                  </button>
                  <button type="button" className="btn tiny" onClick={() => onRemoveLocal(chart.id)}>
                    {translate("apagar")}
                  </button>
                </span>
              </li>
            ))}

            {visible.map((row, index) => {
              if (row.source === "catalog") {
                const hit = row.hit;
                return (
                  <li key={`catalog-${hit.id}`}>
                    <button
                      type="button"
                      className="menu-hit-btn"
                      disabled={Boolean(busy)}
                      onClick={() => void loadCatalog(hit)}
                    >
                      <AlbumCover src={proxiedArtworkUrl(hit.coverUrl)} />
                      <span className="menu-hit-body">
                        <strong>{hit.title}</strong>
                        {hit.artist ? <span className="menu-hit-artist">{hit.artist}</span> : null}
                        <span className="menu-hit-meta catalog-badge">{translate("biblioteca_propria")}</span>
                      </span>
                      <span className="menu-hit-action" aria-hidden="true">
                        {busy === hit.id ? "…" : "→"}
                      </span>
                    </button>
                  </li>
                );
              }
              const hit = row.hit;
              const loadingThis = busy === hit.md5;
              const metaParts = [hit.charter, hit.durationLabel !== "—" ? hit.durationLabel : ""].filter(Boolean);
              return (
                <li key={`${hit.md5}-${index}`}>
                  <button
                    type="button"
                    className="menu-hit-btn"
                    disabled={Boolean(busy)}
                    onClick={() => void loadEnchor(hit)}
                  >
                    <AlbumCover src={hit.albumArtUrl} />
                    <span className="menu-hit-body">
                      <strong>{hit.title}</strong>
                      {hit.artist ? <span className="menu-hit-artist">{hit.artist}</span> : null}
                      {metaParts.length > 0 ? <span className="menu-hit-meta">{metaParts.join(" · ")}</span> : null}
                    </span>
                    <span className="menu-hit-action" aria-hidden="true">
                      {loadingThis ? "…" : "→"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}

        {lookup.length > 0 ? (
          <section className="catalog-lookup" aria-label={translate("musicas_sem_chart")}>
            <h3 className="catalog-lookup-title">{translate("musicas_sem_chart")}</h3>
            <ul className="menu-hits">
              {lookup.map((hit) => {
                const available = catalogCharts.some(
                  (row) =>
                    row.hit.externalTrackId === hit.externalTrackId
                    || (row.hit.title.toLowerCase() === hit.title.toLowerCase()
                      && row.hit.artist.toLowerCase() === hit.artist.toLowerCase()),
                );
                const requested = localRequestState(hit.externalTrackId, localRequests) === "requested";
                return (
                  <li key={hit.externalTrackId} className="catalog-lookup-card">
                    <AlbumCover src={proxiedArtworkUrl(hit.coverUrl)} />
                    <span className="menu-hit-body">
                      <strong>{hit.title}</strong>
                      <span className="menu-hit-artist">{hit.artist}</span>
                      <span className="menu-hit-meta">{translate("chart_de_bateria_nao_encontrado")}</span>
                    </span>
                    {available ? (
                      <span className="catalog-state">{translate("disponivel_na_biblioteca")}</span>
                    ) : requested ? (
                      <span className="catalog-state">{translate("pedido_enviado")}</span>
                    ) : (
                      <button
                        type="button"
                        className="btn catalog-request-btn"
                        disabled={Boolean(busy)}
                        onClick={() => void requestSong(hit)}
                      >
                        {translate("request_to_drummaster")}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
      </div>

      <div className="menu-results-credit">
        <span>{translate("catalogo_de_musicas_por")}</span>
        <a href={ENCHOR_SITE} target="_blank" rel="noopener noreferrer">
          {translate("enchor_us")}
        </a>
      </div>
    </aside>
  ) : null;

  return (
    <div className="menu-search">
      <div className="menu-search-row">
        <div className="menu-search-field">
          <svg
            className="menu-search-icon"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <line x1="16.5" y1="16.5" x2="21" y2="21" />
          </svg>
          <input
            type="text"
            value={query}
            placeholder={translate("buscar_musica")}
            aria-label={translate("buscar_musica")}
            disabled={disabled || Boolean(busy)}
            onChange={(event) => {
              setQuery(event.target.value);
              setDownloadError("");
            }}
          />
          {query ? (
            <button
              type="button"
              className="menu-search-clear"
              aria-label={translate("limpar_busca")}
              onClick={clearSearch}
            >
              ✕
            </button>
          ) : null}
        </div>
        {trailing}
      </div>
      {resultsPanel ? (resultsHost ? createPortal(resultsPanel, resultsHost) : resultsPanel) : null}
    </div>
  );
}

function AlbumCover({ src, local = false }: { src: string | null; local?: boolean }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImg = Boolean(src) && failedSrc !== src;
  return (
    <span className={`menu-hit-cover${local ? " is-local" : ""}`} aria-hidden="true">
      {showImg ? (
        <img
          src={src!}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" opacity="0.35" />
          <path d="M9 16V8l7-2v8" />
          <circle cx="7.5" cy="16" r="1.8" fill="currentColor" />
          <circle cx="14.5" cy="14" r="1.8" fill="currentColor" />
        </svg>
      )}
    </span>
  );
}
