import { translate } from "../i18n/runtime";
import { useEffect, useMemo, useRef, useState } from "react";
import { ThemeBackdrop } from "../theme/ThemeBackdrop";
import { useTheme } from "../theme/useTheme";
import { useTour } from "../tour/TourContext";
import { TourHelpButton } from "../tour/TourHelpButton";
import {
  BackIcon,
  CopyEditIcon,
  ExportIcon,
  ImportIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  TrashIcon,
} from "../ui/toolIcons";
import { LoopIcon, NoteIcon } from "../ui/transportIcons";
import { downloadChart } from "./chartIo";
import { GeminiKeyModal } from "./GeminiKeyModal";
import { hasGeminiApiKey } from "./geminiKeyStorage";
import { isSheetImageFile } from "./importFile";
import { libraryEditButtonState, resolveLibraryEditMode } from "./libraryEdit";
import {
  canExportSong,
  canManageSong,
} from "./permissions";
import {
  ORIGIN_LABELS,
  type LibraryFilter,
  type LibrarySong,
  type SongVisibility,
  type StudioProfile,
} from "./types";

const FILTERS: ReadonlyArray<{ id: LibraryFilter; label: string }> = [
  { id: "all", get label() { return translate("todas"); } },
  { id: "mine", get label() { return translate("minhas_criacoes"); } },
  { id: "adjusted", get label() { return translate("ajustadas"); } },
  { id: "public-others", get label() { return translate("publicas_outros_perfis"); } },
];

type Props = {
  profile: StudioProfile;
  experienceMode?: "kids" | "adult";
  songs: readonly LibrarySong[];
  filter: LibraryFilter;
  error: string;
  onFilter: (filter: LibraryFilter) => void;
  onClose: () => void;
  onCreate: () => void;
  onImport: (file: File, visibility: SongVisibility) => Promise<void>;
  onPlay: (song: LibrarySong, loop: boolean) => void;
  onEdit: (song: LibrarySong) => void;
  onFork: (song: LibrarySong) => void;
  onToggleVisibility: (song: LibrarySong) => void;
  onDelete: (song: LibrarySong) => void;
};

export function MySongsLibrary({
  profile,
  experienceMode = "adult",
  songs,
  filter,
  error,
  onFilter,
  onClose,
  onCreate,
  onImport,
  onPlay,
  onEdit,
  onFork,
  onToggleVisibility,
  onDelete,
}: Props) {
  const { theme } = useTheme();
  const fileRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);
  const [importVisibility, setImportVisibility] = useState<SongVisibility>("private");
  const [pendingDelete, setPendingDelete] = useState<LibrarySong | null>(null);
  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [pendingImage, setPendingImage] = useState<File | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const isKids = experienceMode === "kids";
  const tour = useTour();
  const tourRef = useRef(tour);
  tourRef.current = tour;

  useEffect(() => {
    return () => {
      if (tourRef.current?.activeTourId === "studio-library") {
        tourRef.current.closeTour();
      }
    };
  }, []);

  const visible = useMemo(() => songs, [songs]);
  const selectedSongs = useMemo(
    () => visible.filter((song) => selectedIds.includes(song.id)),
    [visible, selectedIds],
  );
  const editState = libraryEditButtonState(profile, selectedSongs);

  function toggleSelected(songId: string) {
    setSelectedIds((current) => (current.includes(songId) ? current.filter((id) => id !== songId) : [...current, songId]));
  }

  function editSelected() {
    if (!editState.enabled || selectedSongs.length !== 1) return;
    const song = selectedSongs[0];
    if (editState.mode === "edit") onEdit(song);
    else onFork(song);
  }

  async function handleFile(file: File) {
    if (isSheetImageFile(file) && !hasGeminiApiKey()) {
      setPendingImage(file);
      setKeyModalOpen(true);
      return;
    }
    await onImport(file, importVisibility);
  }

  function openImageImport() {
    if (!hasGeminiApiKey()) {
      setKeyModalOpen(true);
      return;
    }
    imageRef.current?.click();
  }

  return (
    <div className="studio-screen studio-library" data-screen="studio-library" data-experience-mode={experienceMode}>
      <ThemeBackdrop theme={theme} variant="gameplay" />
      <header className="studio-top">
        <button type="button" className="studio-btn studio-icon-btn" aria-label={translate("voltar")} title={translate("voltar")} onClick={onClose}>
          <BackIcon />
        </button>
        <h1>{isKids ? translate("minhas_musicas") : translate("estudio_minhas_musicas")}</h1>
        <div className="studio-top-help">
          <TourHelpButton tourId="studio-library" />
        </div>
      </header>

      <div className="studio-actions">
        <button
          type="button"
          className="studio-btn studio-icon-btn is-primary"
          data-tour="studio-lib-create"
          aria-label={translate("adicionar_musica")}
          title={translate("adicionar_musica")}
          onClick={onCreate}
        >
          <PlusIcon />
        </button>
        <button
          type="button"
          className="studio-btn studio-icon-btn"
          aria-label={translate("editar")}
          title={editState.title}
          disabled={!editState.enabled}
          onClick={editSelected}
        >
          <PencilIcon />
        </button>
        <div className="studio-import-group" data-tour="studio-lib-import">
          <button type="button" className="studio-btn studio-icon-btn" aria-label={translate("importar")} title={translate("importar")} onClick={() => fileRef.current?.click()}>
            <ImportIcon />
          </button>
          <button type="button" className="studio-btn" onClick={openImageImport}>
            {translate("importar_imagem_de_partitura")}
          </button>
          <button type="button" className="studio-btn" onClick={() => setKeyModalOpen(true)}>
            {translate("configurar_chave")}
          </button>
          <label className="studio-inline studio-import-visibility">
            <span>{translate("importar_como")}</span>
            <select value={importVisibility} onChange={(event) => setImportVisibility(event.target.value as SongVisibility)}>
              <option value="private">{translate("privada")}</option>
              <option value="public">{translate("publica")}</option>
            </select>
          </label>
        </div>
        <input
          ref={fileRef}
          type="file"
          hidden
          accept=".json,.mid,.midi,.musicxml,.xml,application/json,audio/midi"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void handleFile(file);
          }}
        />
        <input
          ref={imageRef}
          type="file"
          hidden
          accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void handleFile(file);
          }}
        />
      </div>

      <div className="studio-filters" role="tablist" aria-label={translate("filtros_de_minhas_musicas")} data-tour="studio-lib-filters">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={filter === item.id}
            className={`studio-filter${filter === item.id ? " is-on" : ""}`}
            onClick={() => onFilter(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error ? (
        <p className="studio-error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="studio-cards" data-tour={visible.length > 0 ? "studio-lib-list" : undefined}>
        {visible.length === 0 ? (
          filter === "public-others" ? (
            <div className="studio-empty-state is-public-empty" role="status">
              <p className="studio-empty-copy">{translate("nao_ha_publicacoes_dos_outros_usuarios_desse_dispositivo")}</p>
            </div>
          ) : (
            <div className="studio-empty-state" role="status">
              <span className="studio-empty-icon" aria-hidden="true">
                <NoteIcon size={28} />
              </span>
              <p className="studio-empty-copy">
                {translate("nenhuma_musica_salva_ainda_crie_do_zero_edite_uma_musica")}
              </p>
              <div className="studio-empty-actions">
                <button type="button" className="studio-btn is-primary" onClick={onCreate}>
                  <PlusIcon />
                  <span>{translate("nova_musica")}</span>
                </button>
                <button type="button" className="studio-btn" onClick={() => fileRef.current?.click()}>
                  <ImportIcon />
                  <span>{translate("importar_json")}</span>
                </button>
              </div>
            </div>
          )
        ) : null}
        {visible.map((song) => (
          <SongCard
            key={song.id}
            song={song}
            profile={profile}
            selected={selectedIds.includes(song.id)}
            onToggleSelected={() => toggleSelected(song.id)}
            onPlay={onPlay}
            onEdit={onEdit}
            onFork={onFork}
            onToggleVisibility={onToggleVisibility}
            onDelete={() => setPendingDelete(song)}
          />
        ))}
      </div>

      {keyModalOpen ? (
        <GeminiKeyModal
          onClose={() => setKeyModalOpen(false)}
          onSaved={() => {
            if (pendingImage && hasGeminiApiKey()) {
              const file = pendingImage;
              setPendingImage(null);
              void onImport(file, importVisibility);
            }
          }}
        />
      ) : null}

      {pendingDelete ? (
        <div className="studio-confirm" role="dialog" aria-label={translate("confirmar_exclusao")}>
          <p>{translate("excluir_2")}{pendingDelete.title}{translate("esta_acao_nao_pode_ser_desfeita")}</p>
          <button
            type="button"
            className="studio-btn studio-icon-btn is-danger"
            aria-label={translate("excluir")}
            title={translate("excluir")}
            onClick={() => {
              onDelete(pendingDelete);
              setPendingDelete(null);
            }}
          >
            <TrashIcon />
          </button>
          <button type="button" className="studio-btn" onClick={() => setPendingDelete(null)}>
            {translate("cancelar")}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function SongCard({
  song,
  profile,
  selected,
  onToggleSelected,
  onPlay,
  onEdit,
  onFork,
  onToggleVisibility,
  onDelete,
}: {
  song: LibrarySong;
  profile: StudioProfile;
  selected: boolean;
  onToggleSelected: () => void;
  onPlay: (song: LibrarySong, loop: boolean) => void;
  onEdit: (song: LibrarySong) => void;
  onFork: (song: LibrarySong) => void;
  onToggleVisibility: (song: LibrarySong) => void;
  onDelete: () => void;
}) {
  const ownedByOther = !song.official && song.ownerProfileId !== profile.id;
  const editMode = resolveLibraryEditMode(profile, song);
  return (
    <article className={`studio-card${selected ? " is-selected" : ""}`}>
      <label className="studio-card-select">
        <input
          type="checkbox"
          checked={selected}
          aria-label={translate("selecionar_2", { v0: song.title })}
          title={translate("selecionar_2", { v0: song.title })}
          onChange={onToggleSelected}
        />
        <span>{translate("selecionar")}</span>
      </label>
      <h3>{song.title}</h3>
      <p className="studio-card-meta">
        {song.bpm} {translate("bpm_3")} {song.barCount} {song.barCount === 1 ? translate("compasso") : translate("compassos")}
      </p>
      <p className="studio-badges">
        {song.origin ? <span className="studio-badge">{ORIGIN_LABELS[song.origin]}</span> : <span className="studio-badge">{translate("oficial")}</span>}
        <span className="studio-badge">{song.visibility === "public" ? translate("publica") : translate("privada")}</span>
        {ownedByOther ? <span className="studio-badge">de {song.ownerName}</span> : null}
      </p>
      {song.sourceSongId ? (
        <p className="studio-source">
          {translate("baseada_em")} {song.sourceTitle || song.sourceOwnerNameSnapshot || translate("outra_musica")}
          {song.sourceOwnerNameSnapshot ? ` · ${song.sourceOwnerNameSnapshot}` : ""}
        </p>
      ) : null}
      <div className="studio-card-actions">
        <button type="button" className="studio-btn studio-icon-btn" aria-label={translate("tocar")} title={translate("tocar")} onClick={() => onPlay(song, false)}>
          <PlayIcon />
        </button>
        <button type="button" className="studio-btn studio-icon-btn" aria-label={translate("treinar_em_loop")} title={translate("treinar_em_loop")} onClick={() => onPlay(song, true)}>
          <LoopIcon size={18} />
        </button>
        {editMode ? (
          <button
            type="button"
            className="studio-btn studio-icon-btn"
            aria-label={editMode === "fork" ? translate("editar_copia") : translate("editar")}
            title={editMode === "fork" ? translate("editar_copia") : translate("editar")}
            onClick={() => (editMode === "fork" ? onFork(song) : onEdit(song))}
          >
            {editMode === "fork" ? <CopyEditIcon /> : <PencilIcon />}
          </button>
        ) : null}
        {canExportSong(profile, song) ? (
          <button type="button" className="studio-btn studio-icon-btn" aria-label={translate("exportar_json")} title={translate("exportar_json")} onClick={() => downloadChart(song.chart)}>
            <ExportIcon />
          </button>
        ) : null}
        {canManageSong(profile, song) ? (
          <>
            <button type="button" className="studio-btn" onClick={() => onToggleVisibility(song)}>
              Alternar Privada/Pública
            </button>
            <button type="button" className="studio-btn studio-icon-btn is-danger" aria-label={translate("excluir")} title={translate("excluir")} onClick={onDelete}>
              <TrashIcon />
            </button>
          </>
        ) : null}
      </div>
    </article>
  );
}
