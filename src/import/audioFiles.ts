/**
 * Clone Hero / YARG / Rock Band audio file names shared by zip folders and `.sng` packages.
 * Classification is by basename, case-insensitive, including files nested in zip subfolders.
 */

import type { StemId } from "../types/score";

export type AudioRole = "mix" | "drums" | "backing" | "no_drums" | "bass" | "vocals" | "other";

export type StemGroup = "drums" | "backing";

const AUDIO_EXT = new Set(["mp3", "ogg", "wav", "flac", "m4a", "aac", "opus", "webm"]);

const ALBUM_EXT = new Set(["png", "jpg", "jpeg", "webp"]);

export function fileBase(name: string): string {
  const slash = name.replace(/\\/g, "/");
  return (slash.split("/").pop() || name).toLowerCase();
}

export function fileStem(name: string): string {
  const base = fileBase(name);
  const dot = base.lastIndexOf(".");
  return dot >= 0 ? base.slice(0, dot) : base;
}

export function fileExt(name: string): string {
  const base = fileBase(name);
  const dot = base.lastIndexOf(".");
  return dot >= 0 ? base.slice(dot + 1) : "";
}

/** `__MACOSX/`, dotfiles, and OS junk never enter chart or audio import. */
export function isIgnoredPackagePath(path: string): boolean {
  const normalized = path.replace(/\\/g, "/");
  const parts = normalized.split("/").filter(Boolean);
  if (parts.some((part) => part === "__MACOSX" || part.startsWith("."))) return true;
  const base = (parts[parts.length - 1] || "").toLowerCase();
  return base === "desktop.ini" || base.startsWith("._");
}

export function isAlbumArtName(name: string): boolean {
  const stem = fileStem(name);
  return (stem === "album" || stem === "cover" || stem === "albumart") && ALBUM_EXT.has(fileExt(name));
}

export function isAudioFileName(name: string): boolean {
  return AUDIO_EXT.has(fileExt(name));
}

function isPreviewStem(stem: string): boolean {
  return stem === "preview" || stem.startsWith("preview");
}

function isCrowdStem(stem: string): boolean {
  return stem === "crowd" || stem.startsWith("crowd");
}

function isDrumStem(stem: string): boolean {
  return stem === "drums" || stem === "drum" || /^drums?[_-]?\d+$/.test(stem);
}

function isBassStem(stem: string): boolean {
  return stem === "bass" || /^bass[_-]?\d+$/.test(stem);
}

function isVocalStem(stem: string): boolean {
  return stem === "vocals" || stem === "vocal" || /^vocals?[_-]?\d+$/.test(stem);
}

function isMixStem(stem: string): boolean {
  return stem === "song" || stem === "mix" || stem === "full" || stem === "audio";
}

/**
 * Role of a song-folder audio file, or null for charts, art, video, previews, and crowd.
 * Unknown musical stems with a supported audio extension map to `other` so they stay in the backing group.
 */
export function audioRoleForName(name: string): AudioRole | null {
  if (!isAudioFileName(name)) return null;
  const stem = fileStem(name);
  if (isPreviewStem(stem) || isCrowdStem(stem)) return null;
  if (isMixStem(stem)) return "mix";
  if (isDrumStem(stem)) return "drums";
  if (stem === "no_drums" || stem === "nodrums" || stem === "drumless" || stem === "without_drums") return "no_drums";
  if (stem === "backing") return "backing";
  if (isBassStem(stem)) return "bass";
  if (isVocalStem(stem)) return "vocals";
  if (stem === "guitar" || stem === "rhythm" || stem === "keys" || /^guitar[_-]?\d+$/.test(stem) || /^keys[_-]?\d+$/.test(stem)) {
    return "other";
  }
  return "other";
}

/** Drums vs backing. Preview and crowd are excluded from playback. */
export function stemGroupForName(name: string): StemGroup | null {
  const role = audioRoleForName(name);
  if (!role) return null;
  return role === "drums" ? "drums" : "backing";
}

/** Mixer bus for a classified stem. Guitar, rhythm, keys, song, and leftover musical stems share `other`. */
export function stemBusForName(name: string): StemId | null {
  const role = audioRoleForName(name);
  if (!role) return null;
  if (role === "drums") return "drums";
  if (role === "bass") return "bass";
  if (role === "vocals") return "vocals";
  return "other";
}

/** Lower sorts first. Numbered layers lose to the unsuffixed stem of the same role. */
export function audioRank(name: string): number {
  const stem = fileStem(name);
  if (
    stem === "song" ||
    stem === "drums" ||
    stem === "guitar" ||
    stem === "bass" ||
    stem === "vocals" ||
    stem === "no_drums" ||
    stem === "backing"
  ) {
    return 0;
  }
  if (/^drums[_-]?\d+$/.test(stem) || /^vocals[_-]?\d+$/.test(stem) || stem === "rhythm" || stem === "keys") return 1;
  return 2;
}

/**
 * True when the package has an isolated drum stem plus accompaniment that is not
 * only a lone full mix. Two or more playable stems always count as a multitrack set.
 */
export function isDrumStemSet(roles: readonly AudioRole[]): boolean {
  if (roles.length >= 2 && roles.includes("drums")) return true;
  if (!roles.includes("drums")) return false;
  if (roles.includes("bass") || roles.includes("vocals") || roles.includes("other")) return true;
  const drumless = roles.includes("no_drums") || roles.includes("backing");
  return drumless && !roles.includes("mix");
}

export function isMultitrackRoles(roles: readonly AudioRole[]): boolean {
  return roles.length >= 2;
}

/**
 * Every playable stem, including numbered drum layers and every backing file.
 * Preview and crowd stay out. Callers that still need one URL per mixer bus
 * pick from this list; they must not drop the extra files.
 */
export function pickAudioFiles<T extends { name: string; path?: string }>(files: readonly T[]): { file: T; role: AudioRole }[] {
  const ranked = files
    .filter((file) => !isIgnoredPackagePath(file.path || file.name))
    .map((file) => ({ file, role: audioRoleForName(file.path || file.name) }))
    .filter((item): item is { file: T; role: AudioRole } => item.role !== null);
  ranked.sort((a, b) => audioRank(a.file.name) - audioRank(b.file.name) || fileBase(a.file.path || a.file.name).localeCompare(fileBase(b.file.path || b.file.name)));
  return ranked;
}
