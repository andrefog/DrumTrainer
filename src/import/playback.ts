import { translate } from "../i18n/runtime";
import type { ScoreAudio, ScoreStemLayer, StemId } from "../types/score";
import { isDrumStemSet, isMultitrackRoles, stemBusForName, type AudioRole } from "./audioFiles";

export type { AudioRole };

export type AudioChoice = "none" | "stems" | AudioRole | "file";

export type LiveStemFile = {
  role: AudioRole;
  name: string;
  url: string;
};

/**
 * What the player should hear.
 * A lone full mix stays the default single-track path.
 * Two or more stems play together; song/guitar/rhythm/vocals are backing layers, not a last-file overwrite.
 */
export function scoreAudioFromChoice(
  urls: Partial<Record<AudioRole, string>>,
  choice: AudioChoice,
  fileUrl?: string | null,
): ScoreAudio {
  const empty: ScoreAudio = { drums: null, backing: null, other: null, bass: null, vocals: null };
  if (choice === "none") return empty;
  if (choice === "stems") return stemPackageAudio(urls);
  const selected = choice === "file" ? fileUrl : urls[choice];
  if (!selected) return empty;
  if (choice === "drums") {
    return { drums: null, backing: selected, other: selected, bass: null, vocals: null };
  }
  return {
    drums: urls.drums ?? null,
    backing: selected,
    other: selected,
    bass: null,
    vocals: null,
  };
}

/** Build playback URLs from every live stem. Multitrack keeps every file as its own layer. */
export function scoreAudioFromLiveFiles(
  files: readonly LiveStemFile[],
  choice: AudioChoice,
  fileUrl?: string | null,
): ScoreAudio {
  if (choice === "file" && fileUrl) {
    return { drums: null, backing: fileUrl, other: fileUrl, bass: null, vocals: null };
  }
  const playable = files.filter((file) => file.url);
  if (!playable.length || choice === "none") {
    return { drums: null, backing: null, other: null, bass: null, vocals: null };
  }
  if (playable.length === 1 || !isMultitrackRoles(playable.map((file) => file.role))) {
    const urls: Partial<Record<AudioRole, string>> = {};
    for (const file of playable) {
      if (!urls[file.role]) urls[file.role] = file.url;
    }
    const only = playable[0]!;
    if (playable.length === 1) {
      return scoreAudioFromChoice({ ...urls, [only.role]: only.url }, choice === "stems" ? only.role : choice, fileUrl);
    }
    return scoreAudioFromChoice(urls, choice, fileUrl);
  }
  return multitrackScoreAudio(playable);
}

export function multitrackScoreAudio(files: readonly LiveStemFile[]): ScoreAudio {
  const layers: ScoreStemLayer[] = [];
  const first: Partial<Record<StemId, string>> = {};
  for (const file of files) {
    if (!file.url) continue;
    const bus = stemBusForName(file.name) ?? (file.role === "drums" ? "drums" : file.role === "bass" ? "bass" : file.role === "vocals" ? "vocals" : "other");
    layers.push({ name: file.name, bus, url: file.url });
    if (!first[bus]) first[bus] = file.url;
  }
  return {
    drums: first.drums ?? null,
    bass: first.bass ?? null,
    vocals: first.vocals ?? null,
    other: first.other ?? null,
    backing: null,
    layers,
  };
}

/**
 * Isolated stems play on their own buses. The full mix, when it is a different
 * file, is the backing URL so the mixer can offer Mix completo without doubling drums.
 */
export function stemPackageAudio(urls: Partial<Record<AudioRole, string>>): ScoreAudio {
  const guitar = urls.other ?? null;
  const drumless = urls.no_drums ?? urls.backing ?? null;
  const accompaniment = guitar ?? drumless;
  const mix = urls.mix ?? null;
  return {
    drums: urls.drums ?? null,
    bass: urls.bass ?? null,
    vocals: urls.vocals ?? null,
    other: accompaniment,
    backing: mix && mix !== accompaniment ? mix : null,
  };
}

/** Drum stem plus a real accompaniment bus, not the full mix played as "other". */
export function isSeparateStemAudio(audio: ScoreAudio): boolean {
  if (audio.layers && audio.layers.length >= 2) {
    const drums = audio.layers.some((layer) => layer.bus === "drums");
    const backing = audio.layers.some((layer) => layer.bus !== "drums");
    return drums && backing ? true : audio.layers.length >= 2;
  }
  if (!audio.drums) return false;
  const otherIsFullMix = Boolean(audio.other && audio.backing && audio.other === audio.backing);
  if (audio.bass || audio.vocals) return true;
  return Boolean(audio.other) && !otherIsFullMix;
}

export function defaultAudioChoice(roles: AudioRole[]): AudioChoice {
  if (isMultitrackRoles(roles) || isDrumStemSet(roles)) return "stems";
  if (roles.includes("mix")) return "mix";
  if (roles.includes("backing")) return "backing";
  if (roles.includes("no_drums")) return "no_drums";
  if (roles.includes("other")) return "other";
  if (roles.includes("bass")) return "bass";
  if (roles.includes("vocals")) return "vocals";
  if (roles.includes("drums")) return "drums";
  return "none";
}

export const AUDIO_ROLE_LABELS: Record<AudioRole, string> = {
  get mix() { return translate("mix_completo"); },
  get backing() { return translate("playback"); },
  get no_drums() { return translate("sem_bateria"); },
  get drums() { return translate("so_a_bateria"); },
  get bass() { return translate("baixo"); },
  get vocals() { return translate("voz"); },
  get other() { return translate("guitarra_ritmo"); },
};
