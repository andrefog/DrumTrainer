import { translate } from "../i18n/runtime";
import { unzipSync } from "fflate";
import { melodicPartsFromChart, melodicPartsFromMidi, type InstrumentPart } from "../audio/instrumentParts";
import { expandSng } from "../sng/expandSng";
import { LANES, type LaneId, type Song, type SongAudio, type UnmappedNote } from "../song/types";
import { parseSong } from "../song/validate";
import { isAlbumArtName, isIgnoredPackagePath, pickAudioFiles, stemGroupForName, type AudioRole } from "./audioFiles";
import { ImportError, type NamedBytes } from "./bytes";
import { parseChart } from "./chart";
import {
  detectDrumStyle,
  isKnownMidiDrum,
  mapChartDrums,
  mapGeneralMidi,
  styleMessage,
  type Difficulty,
  type DrumStyle,
} from "./drumMap";
import { parseMidiBytes, type MidiTrackData, type ParsedMidi } from "./midiFile";
import { parseSongIni, type SongIni } from "./songIni";
import { notesHaveDynamics } from "./noteDynamics";

export { ImportError, type NamedBytes };

export type ImportTrack = {
  index: number;
  name: string;
  /** 1–16, or 0 when the track has no channel. */
  channel: number;
  noteCount: number;
  drumCandidate: boolean;
};

export type PackedAudio = {
  role: AudioRole;
  name: string;
  data: Uint8Array;
};

export type BuiltImport = {
  song: Song;
  warnings: string[];
  unmapped: UnmappedNote[];
  laneCounts: Record<LaneId, number>;
  drumStyle: DrumStyle | null;
};

export type PackedArt = {
  name: string;
  data: Uint8Array;
};

export type ImportSession = {
  kind: "song" | "gm-midi" | "chart" | "chart-midi";
  tracks: ImportTrack[];
  defaultTrack: number;
  showDifficulty: boolean;
  defaultDifficulty: Difficulty;
  hasDoubleKick: boolean;
  audio: PackedAudio[];
  art: PackedArt | null;
  build: (trackIndex: number, difficulty: Difficulty) => BuiltImport;
  /** Melodic tracks (guitar, bass, keys, vocals) for the synth mixer. */
  melodic: (difficulty: Difficulty, drumTrack: number) => InstrumentPart[];
};

export function openImport(files: NamedBytes[]): ImportSession {
  const expanded = expandArchives(files).filter((file) => !isJunk(file));
  if (!expanded.length) throw new ImportError(translate("nenhum_arquivo_para_importar"));

  const iniFile = expanded.find((file) => baseName(file) === "song.ini");
  const ini = iniFile ? parseSongIni(decodeText(iniFile.data)) : null;
  const charts = expanded.filter((file) => extOf(file) === "chart");
  const mids = expanded.filter((file) => extOf(file) === "mid" || extOf(file) === "midi");
  const jsons = expanded.filter((file) => extOf(file) === "json");
  const audio = collectAudio(expanded);
  const art = collectArt(expanded);
  const warnings: string[] = [];

  if (charts.length && mids.length) {
    warnings.push(translate("a_pasta_tem_chart_e_mid_usando_o_chart"));
  }

  if (charts.length) {
    const chart = prefer(charts, "notes.chart");
    if (charts.length > 1) warnings.push(translate("varios_chart_usando", { v0: chart.name }));
    return sessionFromChart(decodeText(chart.data), chart.name, ini, audio, warnings, art);
  }
  if (mids.length) {
    const chosen = prefer(mids, "notes.mid");
    if (mids.length > 1) warnings.push(translate("varios_midi_usando", { v0: chosen.name }));
    return sessionFromMidi(chosen.data, chosen.name, ini, audio, warnings, art);
  }
  if (jsons.length) {
    const json = jsons[0];
    if (!json) throw new ImportError(translate("nenhum_song_json_encontrado"));
    return sessionFromJson(decodeText(json.data), json.name, audio, warnings, art);
  }
  throw new ImportError(translate("nenhum_mid_chart_ou_song_json_encontrado"));
}

function sessionFromJson(text: string, fileName: string, audio: PackedAudio[], warnings: string[], art: PackedArt | null): ImportSession {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ImportError(translate("o_json_nao_pode_ser_lido"));
  }
  const result = parseSong(parsed);
  if (!result.ok) throw new ImportError(result.errors.join(" "));
  const song = result.song;
  if (!song.audio && audio.length) song.audio = audioRefs(audio);
  const extra = [...warnings, ...(song.source?.warnings ?? [])];
  return {
    kind: "song",
    tracks: [],
    defaultTrack: 0,
    showDifficulty: false,
    defaultDifficulty: "expert",
    hasDoubleKick: false,
    audio,
    art,
    build: () => decorate(song, extra, null, fileName, "song"),
    melodic: () => [],
  };
}

function sessionFromChart(
  text: string,
  fileName: string,
  ini: SongIni | null,
  audio: PackedAudio[],
  warnings: string[],
  art: PackedArt | null,
): ImportSession {
  const chart = parseChart(text);
  const title = ini?.name || chart.title || stem(fileName);
  const artist = ini?.artist || chart.artist || "";
  const offsetMs = ini?.delaySec != null ? Math.round(ini.delaySec * 1000) : Math.round(chart.offsetSec * 1000);
  const offsetWarnings = [...warnings, ...chart.warnings];
  if (ini?.delaySec != null && Math.abs(ini.delaySec - chart.offsetSec) > 0.0005 && chart.offsetSec !== 0) {
    offsetWarnings.push(
      translate("song_ini_delay_ms_difere_do_offset_do_chart_ms_usando_o_", { v0: Math.round(ini.delaySec * 1000), v1: Math.round(chart.offsetSec * 1000) }),
    );
  }
  const allFrets = (["easy", "medium", "hard", "expert"] as const).flatMap((name) => chart.drums[name].map((hit) => hit.value));
  const detected = detectDrumStyle("chart", allFrets, ini ?? undefined);
  const hasDoubleKick = chart.drums.expert.some((hit) => hit.value === 32);

  return {
    kind: "chart",
    tracks: [{
      index: 0,
      name: translate("bateria"),
      channel: 0,
      noteCount: chart.drums.expert.filter((hit) => hit.value <= 5 || hit.value === 32).length,
      drumCandidate: true,
    }],
    defaultTrack: 0,
    showDifficulty: true,
    defaultDifficulty: "expert",
    hasDoubleKick,
    audio,
    art,
    build: (_track, difficulty) => {
      const key = difficulty === "expert+" ? "expert" : difficulty;
      const mapped = mapChartDrums({
        format: "chart",
        style: detected.style,
        difficulty,
        hits: chart.drums[key],
        dynamics: false,
        resolution: chart.resolution,
        tempos: chart.tempos,
        offsetMs,
      });
      const song = baseSong({
        title,
        artist,
        resolution: chart.resolution,
        offsetMs,
        tempos: chart.tempos,
        timeSignatures: chart.timeSignatures,
        sections: chart.sections,
        audio: audioRefs(audio),
        notes: mapped.notes,
      });
      const noteWarnings = [
        ...offsetWarnings,
        ...detected.warnings,
        styleMessage("chart", detected.style),
        ...mapped.warnings,
      ];
      return decorate(song, noteWarnings, detected.style, fileName, "chart", {
        trackName: translate("bateria"),
        difficulty,
        unmapped: mapped.unmapped,
        charter: ini?.charter,
      });
    },
    melodic: (difficulty) => melodicPartsFromChart(text, chart.resolution || 192, difficulty),
  };
}

function sessionFromMidi(
  data: Uint8Array,
  fileName: string,
  ini: SongIni | null,
  audio: PackedAudio[],
  warnings: string[],
  art: PackedArt | null,
): ImportSession {
  let midi: ParsedMidi;
  try {
    midi = parseMidiBytes(data);
  } catch (error) {
    throw new ImportError(error instanceof Error ? error.message : translate("nao_foi_possivel_ler_o_arquivo_midi"));
  }
  const kind = midiKind(midi);
  const tracks = midi.tracks.map((track, index) => ({
    index,
    name: track.name || translate("sem_nome"),
    channel: track.notes.length ? track.channel + 1 : 0,
    noteCount: track.notes.length,
    drumCandidate: isDrumCandidate(track, kind),
  }));
  const defaultTrack = pickTrack(tracks, kind);
  const hasDoubleKick = midi.tracks.some((track) => track.notes.some((note) => note.value === 95));
  const title = ini?.name || stem(fileName);
  const artist = ini?.artist || "";
  const offsetMs = ini?.delaySec != null ? Math.round(ini.delaySec * 1000) : 0;

  return {
    kind,
    tracks,
    defaultTrack,
    showDifficulty: kind === "chart-midi",
    defaultDifficulty: "expert",
    hasDoubleKick: kind === "chart-midi" && hasDoubleKick,
    audio,
    art,
    build: (trackIndex, difficulty) => {
      const track = midi.tracks[trackIndex] ?? midi.tracks[defaultTrack];
      if (!track) {
        throw new ImportError(translate("a_faixa_escolhida_nao_existe_neste_midi"));
      }
      if (kind === "gm-midi") {
        const mapped = mapGeneralMidi(track.notes, midi.ppq, midi.tempos, offsetMs);
        const song = baseSong({
          title,
          artist,
          resolution: midi.ppq,
          offsetMs,
          tempos: midi.tempos,
          timeSignatures: midi.timeSignatures,
          sections: midi.sections,
          audio: audioRefs(audio),
          notes: mapped.notes,
        });
        return decorate(song, [...warnings, ...mapped.warnings], null, fileName, "midi", {
          trackName: track.name,
          unmapped: mapped.unmapped,
          charter: ini?.charter,
        });
      }

      const detected = detectDrumStyle("mid", track.notes.map((note) => note.value), ini ?? undefined);
      const mapped = mapChartDrums({
        format: "mid",
        style: detected.style,
        difficulty,
        hits: track.notes,
        dynamics: midi.dynamics,
        resolution: midi.ppq,
        tempos: midi.tempos,
        offsetMs,
      });
      const song = baseSong({
        title,
        artist,
        resolution: midi.ppq,
        offsetMs,
        tempos: midi.tempos,
        timeSignatures: midi.timeSignatures,
        sections: midi.sections,
        audio: audioRefs(audio),
        notes: mapped.notes,
      });
      const tomIgnored = detected.style === "5-lane" && track.notes.some((note) => note.value >= 110 && note.value <= 112)
        ? [translate("marcadores_de_tom_ignorados_em_5_pistas_a_cor_ja_define_")]
        : [];
      return decorate(
        song,
        [...warnings, ...detected.warnings, styleMessage("mid", detected.style), ...tomIgnored, ...mapped.warnings],
        detected.style,
        fileName,
        "chart-midi",
        { trackName: track.name, difficulty, unmapped: mapped.unmapped, charter: ini?.charter },
      );
    },
    melodic: (_difficulty, drumTrack) => melodicPartsFromMidi(midi, drumTrack),
  };
}

function decorate(
  song: Song,
  warnings: string[],
  drumStyle: DrumStyle | null,
  fileName: string,
  format: NonNullable<Song["source"]>["format"],
  extra?: { trackName?: string; difficulty?: Difficulty; unmapped?: BuiltImport["unmapped"]; charter?: string },
): BuiltImport {
  const unique = [...new Set(warnings.filter(Boolean))];
  const parsed = parseSong({
    ...song,
    source: {
      format,
      fileName,
      trackName: extra?.trackName,
      difficulty: extra?.difficulty,
      charter: extra?.charter,
      drumStyle: drumStyle ?? undefined,
      warnings: unique,
      unmapped: extra?.unmapped,
      hasDynamics: notesHaveDynamics(song.notes),
    },
  });
  if (!parsed.ok) throw new ImportError(parsed.errors.join(" "));
  const laneCounts = Object.fromEntries(LANES.map((lane) => [lane, 0])) as Record<LaneId, number>;
  for (const note of parsed.song.notes) laneCounts[note.lane] += 1;
  return {
    song: parsed.song,
    warnings: unique,
    unmapped: parsed.song.source?.unmapped ?? [],
    laneCounts,
    drumStyle,
  };
}

function baseSong(parts: {
  title: string;
  artist: string;
  resolution: number;
  offsetMs: number;
  tempos: Song["tempo"];
  timeSignatures: Song["timeSignatures"];
  sections: Song["sections"];
  audio: SongAudio | undefined;
  notes: Song["notes"];
}): Song {
  const song: Song = {
    version: 1,
    title: parts.title || translate("sem_titulo"),
    artist: parts.artist,
    resolution: parts.resolution,
    offsetMs: parts.offsetMs,
    tempo: parts.tempos,
    timeSignatures: parts.timeSignatures,
    notes: parts.notes,
  };
  if (parts.audio) song.audio = parts.audio;
  if (parts.sections?.length) song.sections = parts.sections;
  return song;
}

function audioRefs(files: PackedAudio[]): SongAudio | undefined {
  const audio: SongAudio = {};
  for (const file of files) {
    if (file.role === "mix" && !audio.mix) audio.mix = file.name;
    if (file.role === "drums" && !audio.drums) audio.drums = file.name;
    if (file.role === "backing" && !audio.backing) audio.backing = file.name;
    if (file.role === "no_drums" && !audio.no_drums) audio.no_drums = file.name;
  }
  if (files.length >= 2) {
    audio.stems = files.map((file) => ({
      name: file.name,
      group: stemGroupForName(file.name) ?? (file.role === "drums" ? "drums" : "backing"),
    }));
    if (!audio.backing) {
      const backing = files.find((file) => file.role !== "drums" && file.role !== "mix");
      if (backing) audio.backing = backing.name;
    }
  }
  return Object.keys(audio).length ? audio : undefined;
}

function midiKind(midi: ParsedMidi): "gm-midi" | "chart-midi" {
  for (const track of midi.tracks) {
    const name = track.name.trim().toUpperCase();
    if (name === translate("part_drums") || name === translate("part_drum") || name === translate("part_drums_2x") || name.startsWith(translate("part_drums"))) {
      return "chart-midi";
    }
  }
  for (const track of midi.tracks) {
    if (looksLikeChartDrums(track)) return "chart-midi";
  }
  return "gm-midi";
}

function looksLikeChartDrums(track: MidiTrackData): boolean {
  if (track.notes.length < 4) return false;
  let chart = 0;
  let gm = 0;
  for (const note of track.notes) {
    if (isKnownMidiDrum(note.value) && note.value >= 59 && note.value <= 112) chart += 1;
    if (note.value >= 35 && note.value <= 59) gm += 1;
  }
  return chart >= 4 && chart > gm;
}

function isDrumCandidate(track: MidiTrackData, kind: "gm-midi" | "chart-midi"): boolean {
  const name = track.name.toUpperCase();
  if (name.includes(translate("part_drum"))) return true;
  if (track.channel === 9) return true;
  if (/drum/i.test(track.name)) return true;
  return kind === "chart-midi" && looksLikeChartDrums(track);
}

function pickTrack(tracks: ImportTrack[], kind: "gm-midi" | "chart-midi"): number {
  let best = 0;
  let bestScore = -1;
  for (const track of tracks) {
    const name = track.name.toUpperCase();
    let score = Math.min(track.noteCount, 40);
    if (name === translate("part_drums") || name === translate("part_drum") || name === translate("part_drums_2x")) score += 1000;
    if (track.channel === 10) score += kind === "gm-midi" ? 200 : 20;
    if (name.includes("DRUM")) score += 40;
    if (score > bestScore) {
      bestScore = score;
      best = track.index;
    }
  }
  return best;
}

function collectAudio(files: NamedBytes[]): PackedAudio[] {
  return pickAudioFiles(files).map(({ file, role }) => ({
    role,
    name: baseName(file),
    data: file.data,
  }));
}

function collectArt(files: NamedBytes[]): PackedArt | null {
  const found = files.find((file) => isAlbumArtName(file.path || file.name));
  return found ? { name: baseName(found), data: found.data } : null;
}

function expandArchives(files: NamedBytes[]): NamedBytes[] {
  const flat: NamedBytes[] = [];
  for (const file of files) {
    if (extOf(file) !== "zip") {
      flat.push(file);
      continue;
    }
    let entries: Record<string, Uint8Array>;
    try {
      entries = unzipSync(file.data);
    } catch {
      throw new ImportError(translate("nao_foi_possivel_abrir_o_zip", { v0: file.name }));
    }
    for (const [path, data] of Object.entries(entries)) {
      if (path.endsWith("/")) continue;
      const name = path.split("/").pop() || path;
      flat.push({ name, path, data });
    }
  }
  const out: NamedBytes[] = [];
  for (const file of flat) {
    if (extOf(file) === "sng") out.push(...expandSng(file));
    else out.push(file);
  }
  return out;
}

function prefer(files: NamedBytes[], preferred: string): NamedBytes {
  const found = files.find((file) => baseName(file) === preferred) ?? files[0];
  if (!found) throw new ImportError(translate("arquivo_de_chart_ausente"));
  return found;
}

function isJunk(file: NamedBytes): boolean {
  return isIgnoredPackagePath(file.path || file.name);
}

function baseName(file: NamedBytes): string {
  const path = (file.path || file.name).replace(/\\/g, "/");
  return (path.split("/").pop() || file.name).toLowerCase();
}

function stem(name: string): string {
  return name.replace(/\.[^.]+$/, "");
}

function extOf(file: NamedBytes): string {
  const base = baseName(file);
  const dot = base.lastIndexOf(".");
  return dot >= 0 ? base.slice(dot + 1) : "";
}

function decodeText(data: Uint8Array): string {
  return new TextDecoder("utf-8").decode(data).replace(/^\uFEFF/, "");
}
