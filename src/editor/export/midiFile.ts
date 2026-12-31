import { translate } from "../../i18n/runtime";
import { encodeMidi } from "../../import/encodeMidi";
import { laneMidiNote } from "../../song/lanes";
import type { Song, SongNote } from "../../song/types";

/** SMF with a tempo map and channel-10 General MIDI drums. */
export function songToMidi(song: Song): Uint8Array {
  const notes = song.notes
    .filter((note) => note.tick != null)
    .map((note) => ({
      tick: Math.max(0, Math.round(note.tick ?? 0)),
      durationTicks: 1,
      note: gmNote(note),
      velocity: Math.max(1, Math.min(127, Math.round(note.velocity))),
      channel: 9,
    }));
  return encodeMidi({
    ppq: song.resolution > 0 ? song.resolution : 480,
    format: 0,
    tempos: song.tempo.map((event) => ({ tick: event.tick, bpm: event.bpm })),
    timeSignatures: song.timeSignatures.map((event) => ({
      tick: event.tick,
      numerator: event.numerator,
      denominator: event.denominator,
    })),
    texts: (song.sections ?? []).map((section) => ({ tick: section.tick, text: translate("section", { v0: section.name }) })),
    tracks: [{ name: translate("drums"), notes }],
  });
}

function gmNote(note: SongNote): number {
  return laneMidiNote(note.lane, note.flags);
}
