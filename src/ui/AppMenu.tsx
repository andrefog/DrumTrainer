import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { LocalChart } from "../charts/library";
import type { DrumChartHit } from "../enchor/map";
import type { NamedBytes } from "../import/bytes";
import type { SavedSongEntry } from "../songs/shelf";
import type { Song } from "../song/types";
import { getThemeById, type ExperienceMode, type ThemeId } from "../theme/themes";
import { MenuArchiveIcon, MenuCardIcon } from "./MenuArt";
import type { MenuCardIconId } from "./menuCardIcons";
import { SongSearch } from "./SongSearch";
import { FavoriteStarIcon, SongShelfPanel, type ShelfTab } from "./SongShelfPanel";
import { ThemePickerButton } from "./ThemePickerButton";
import { MidiUnsupportedBanner } from "./MidiUnsupportedNotice";
import { BackIcon, CloseIcon } from "./toolIcons";
import { useTour } from "../tour/TourContext";
import { TourHelpButton } from "../tour/TourHelpButton";

const CHART_ACCEPT = ".sng,.chart,.mid,.midi,.zip,.json,.ini";

export function AppMenu({
  busy,
  experienceMode = "adult",
  theme,
  error,
  onClose,
  onFile,
  onPackage,
  onDrills,
  onMapping,
  onSettings,
  onTheme,
  onProfiles,
  onLearn,
  onStudio,
  onAchievements,
  learnLabel,
  localCharts,
  onOpenLocal,
  onRenameLocal,
  onRemoveLocal,
  historySongs,
  favoriteSongs,
  shelfBusyId,
  isSongFavorite,
  onOpenSavedSong,
  onToggleSavedFavorite,
}: {
  busy: boolean;
  experienceMode?: ExperienceMode;
  theme: ThemeId;
  error: string;
  onClose: () => void;
  onFile: (file: File) => void;
  onPackage: (file: NamedBytes, hit?: DrumChartHit) => void;
  onDrills: () => void;
  onMapping: () => void;
  onSettings: () => void;
  onTheme: (theme: ThemeId) => void;
  onProfiles: () => void;
  onLearn: () => void;
  onStudio: () => void;
  onAchievements?: () => void;
  learnLabel: string;
  localCharts: readonly LocalChart[];
  onOpenLocal: (song: Song, chartId?: string) => void;
  onRenameLocal: (id: string, label: string) => void;
  onRemoveLocal: (id: string) => void;
  historySongs: readonly SavedSongEntry[];
  favoriteSongs: readonly SavedSongEntry[];
  shelfBusyId: string | null;
  isSongFavorite: (id: string) => boolean;
  onOpenSavedSong: (entry: SavedSongEntry) => void;
  onToggleSavedFavorite: (entry: SavedSongEntry) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [resultsHost, setResultsHost] = useState<HTMLDivElement | null>(null);
  const [shelfTab, setShelfTab] = useState<ShelfTab | null>(null);
  const [searchActive, setSearchActive] = useState(false);
  const [subviewState, setSubviewState] = useState<{ theme: ThemeId; view: "root" | "settings" }>({
    theme,
    view: "root",
  });
  const themeDef = getThemeById(theme);
  const isKidsMode = experienceMode === "kids";
  const subview = subviewState.theme === theme && isKidsMode ? subviewState.view : "root";
  const setSubview = (view: "root" | "settings") => setSubviewState({ theme, view });
  const tour = useTour();
  const tourRef = useRef(tour);
  tourRef.current = tour;

  useEffect(() => {
    return () => {
      if (tourRef.current?.activeTourId === "menu") {
        tourRef.current.closeTour();
      }
    };
  }, []);

  const kidsHeroCards: ReadonlyArray<{
    icon: MenuCardIconId;
    tourId: string;
    label: string;
    color: string;
    onClick: () => void;
  }> = [
    { icon: "learn", tourId: "menu-learn", label: learnLabel, color: "#F59E0B", onClick: onLearn },
    { icon: "drills", tourId: "menu-drills", label: "Treinos", color: "#EC4899", onClick: onDrills },
  ];

  const kidsCompactCards: ReadonlyArray<{
    icon: MenuCardIconId;
    tourId: string;
    label: string;
    color: string;
    onClick: () => void;
  }> = [
    { icon: "studio", tourId: "menu-studio", label: "Estúdio", color: "#2563EB", onClick: onStudio },
    {
      icon: "achievements",
      tourId: "menu-achievements",
      label: "Conquistas",
      color: "#FBBF24",
      onClick: () => onAchievements?.(),
    },
    {
      icon: "switch-profile",
      tourId: "menu-switch-profile",
      label: "Trocar perfil",
      color: "#8B5CF6",
      onClick: onProfiles,
    },
    {
      icon: "settings",
      tourId: "menu-settings",
      label: "Ajustes",
      color: "#64748B",
      onClick: () => setSubview("settings"),
    },
  ];

  const adultCards: ReadonlyArray<{
    icon: MenuCardIconId;
    tourId: string;
    label: string;
    color: string;
    onClick: () => void;
  }> = [
    { icon: "learn", tourId: "menu-learn", label: learnLabel, color: "#F59E0B", onClick: onLearn },
    { icon: "drills", tourId: "menu-drills", label: "Treinos", color: "#EC4899", onClick: onDrills },
    { icon: "studio", tourId: "menu-studio", label: "Estúdio", color: "#2563EB", onClick: onStudio },
    {
      icon: "achievements",
      tourId: "menu-achievements",
      label: "Conquistas",
      color: "#FBBF24",
      onClick: () => onAchievements?.(),
    },
    { icon: "device", tourId: "menu-device", label: "Dispositivo", color: "#38BDF8", onClick: onMapping },
    { icon: "settings", tourId: "menu-settings", label: "Configurações", color: "#94A3B8", onClick: onSettings },
    {
      icon: "switch-profile",
      tourId: "menu-switch-profile",
      label: "Trocar perfil",
      color: "#8B5CF6",
      onClick: onProfiles,
    },
  ];

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="menu-layer" data-screen="menu">
      <button type="button" className="menu-scrim" aria-label="Fechar menu" onClick={onClose} />
      <nav
        className={`menu-drawer is-mode-${experienceMode} is-scheme-${themeDef.colorScheme}`}
        data-experience-mode={experienceMode}
        data-menu-layout={experienceMode}
        role="dialog"
        aria-label="Menu principal"
      >
        {subview === "root" || !isKidsMode ? (
          <>
            <MidiUnsupportedBanner />
            <div className="menu-drawer-head">
              <span className="menu-drawer-title">Menu</span>
              <div className="menu-drawer-actions">
                <TourHelpButton tourId="menu" />
                <button
                  type="button"
                  className="menu-close-btn icon-action-btn"
                  aria-label="Fechar menu"
                  title="Fechar menu"
                  onClick={onClose}
                >
                  <CloseIcon />
                </button>
              </div>
            </div>
            <SongSearch
              disabled={busy}
              experienceMode={experienceMode}
              theme={theme}
              resultsHost={resultsHost}
              local={localCharts}
              onPick={onPackage}
              onOpenLocal={onOpenLocal}
              onRenameLocal={onRenameLocal}
              onRemoveLocal={onRemoveLocal}
              onQueryActive={(active) => {
                setSearchActive(active);
                if (active) setShelfTab(null);
              }}
              trailing={
                <>
                  <button
                    type="button"
                    className={`menu-file-btn${isKidsMode ? " candy-pill-white" : ""}`}
                    data-tour="menu-file"
                    aria-label="Abrir arquivo"
                    title="Abrir arquivo"
                    onClick={() => fileRef.current?.click()}
                  >
                    <MenuArchiveIcon />
                    <span>Arquivo</span>
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    hidden
                    accept={CHART_ACCEPT}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (file) onFile(file);
                    }}
                  />
                </>
              }
            />
            {error ? <p className="menu-error" role="alert">{error}</p> : null}

            <div className="menu-shelf-tabs" role="group" aria-label="Listas de músicas">
              <button
                type="button"
                className={`menu-shelf-tab${shelfTab === "history" && !searchActive ? " is-on" : ""}${isKidsMode ? " candy-pill-white" : ""}`}
                data-tour="menu-history"
                aria-pressed={shelfTab === "history" && !searchActive}
                onClick={() => setShelfTab((cur) => (cur === "history" ? null : "history"))}
              >
                <HistoryClockIcon />
                <span>Histórico</span>
                <span className="menu-shelf-badge">{historySongs.length}</span>
              </button>
              <button
                type="button"
                className={`menu-shelf-tab${shelfTab === "favorites" && !searchActive ? " is-on" : ""}${isKidsMode ? " candy-pill-white" : ""}`}
                data-tour="menu-favorites"
                aria-pressed={shelfTab === "favorites" && !searchActive}
                onClick={() => setShelfTab((cur) => (cur === "favorites" ? null : "favorites"))}
              >
                <FavoriteStarIcon filled={shelfTab === "favorites" && !searchActive} size={15} />
                <span>Favoritos</span>
                <span className="menu-shelf-badge">{favoriteSongs.length}</span>
              </button>
              <button
                type="button"
                className={`menu-shelf-tab${isKidsMode ? " candy-pill-white" : ""}`}
                data-tour="menu-my-songs"
                onClick={onStudio}
              >
                <span>Minhas Músicas</span>
              </button>
            </div>

            {isKidsMode ? (
              <div className="menu-infantil-stack">
                <div className="menu-grid-infantil-hero">
                  {kidsHeroCards.map((card) => (
                    <button
                      key={card.icon}
                      type="button"
                      className="menu-card-infantil is-hero"
                      data-tour={card.tourId}
                      style={{ "--menu-color": card.color } as CSSProperties}
                      onClick={card.onClick}
                    >
                      <MenuCardIcon id={card.icon} variant="kids-hero" />
                      <span className="menu-card-title label-stroke-sm">{card.label}</span>
                    </button>
                  ))}
                </div>

                <div className="menu-grid-infantil-row">
                  {kidsCompactCards.map((card) => (
                    <button
                      key={card.icon}
                      type="button"
                      className="menu-card-infantil is-compact"
                      data-tour={card.tourId}
                      style={{ "--menu-color": card.color } as CSSProperties}
                      onClick={card.onClick}
                    >
                      <MenuCardIcon id={card.icon} variant="kids-compact" />
                      <span className="menu-card-label label-stroke-sm">{card.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="menu-adult-stack">
                <div className="menu-grid-adult">
                  {adultCards.map((card) => (
                    <button
                      key={card.icon}
                      type="button"
                      className="menu-card-dark"
                      data-tour={card.tourId}
                      style={{ "--menu-color": card.color } as CSSProperties}
                      onClick={card.onClick}
                    >
                      <MenuCardIcon id={card.icon} variant="adult" />
                      <span className="menu-card-dark-label">{card.label}</span>
                    </button>
                  ))}
                </div>

                <div className="menu-theme" role="group" aria-label="Tema" data-tour="menu-theme">
                  <span className="menu-theme-label">Tema</span>
                  <ThemePickerButton
                    value={theme}
                    previewScope="root"
                    placement="up"
                    align="right"
                    ariaLabel="Tema"
                    onChange={onTheme}
                  />
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="menu-settings-subview">
            <div className="menu-subview-head">
              <button
                type="button"
                className="menu-back-btn candy-pill-white icon-action-btn"
                aria-label="Voltar"
                title="Voltar"
                onClick={() => setSubview("root")}
              >
                <BackIcon />
              </button>
              <span className="menu-subview-title">Configurações</span>
              <span className="menu-adult-badge">Adulto</span>
            </div>

            <button
              type="button"
              className="menu-card-infantil is-wide"
              style={{ "--menu-color": "#38BDF8" } as CSSProperties}
              onClick={onMapping}
            >
              <MenuCardIcon id="device" variant="kids-wide" />
              <div className="menu-card-copy">
                <div className="menu-card-title label-stroke-sm">Dispositivo / MIDI</div>
                <div className="menu-card-sub label-stroke-sm">Mapear pads e restaurar cores</div>
              </div>
            </button>

            <button
              type="button"
              className="menu-card-infantil is-wide"
              style={{ "--menu-color": "#64748B" } as CSSProperties}
              onClick={onSettings}
            >
              <MenuCardIcon id="settings" variant="kids-wide" />
              <div className="menu-card-copy">
                <div className="menu-card-title label-stroke-sm">Preferências &amp; Áudio</div>
                <div className="menu-card-sub label-stroke-sm">Latência, cores e volume guia</div>
              </div>
            </button>
          </div>
        )}
      </nav>
      <div ref={setResultsHost} className="menu-results-host" />
      {shelfTab && !searchActive && (subview === "root" || !isKidsMode) ? (
        <SongShelfPanel
          tab={shelfTab}
          experienceMode={experienceMode}
          theme={theme}
          host={resultsHost}
          items={shelfTab === "favorites" ? favoriteSongs : historySongs}
          busyId={shelfBusyId}
          isFavorite={isSongFavorite}
          onOpen={onOpenSavedSong}
          onToggleFavorite={onToggleSavedFavorite}
          onClose={() => setShelfTab(null)}
        />
      ) : null}
    </div>
  );
}

function HistoryClockIcon() {
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  );
}
