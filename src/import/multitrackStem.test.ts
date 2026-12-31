import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { ChartImport } from "./ChartImport";
import { stemGroupForName } from "./audioFiles";
import { fixtureBytes } from "./testUtil";
import { openImport } from "./session";

function zipPack(files: Record<string, Uint8Array>): Uint8Array {
  return zipSync(files);
}

describe("multitrack stem import", () => {
  it("classifies an RB3/Chart Manager pack as 1 drums stem and 4 backing stems, never vocals only", () => {
    const packed = zipPack({
      "Song Folder/drums.ogg": new Uint8Array([1]),
      "Song Folder/guitar.ogg": new Uint8Array([2]),
      "Song Folder/rhythm.ogg": new Uint8Array([3]),
      "Song Folder/song.ogg": new Uint8Array([4]),
      "Song Folder/vocals.ogg": new Uint8Array([5]),
      "Song Folder/album.png": new Uint8Array([137, 80, 78, 71]),
      "Song Folder/notes.mid": fixtureBytes("rb-tempo-triplet.mid"),
      "Song Folder/song.ini": strToU8(`[song]
name = RB3 Pack
artist = Chart Manager
delay = 0.25
pro_drums = True
`),
      "__MACOSX/._vocals.ogg": new Uint8Array([0]),
      "Song Folder/.hidden.ogg": new Uint8Array([9]),
    });

    const session = openImport([{ name: "rb3.zip", data: packed }]);
    const names = session.audio.map((file) => file.name).sort();
    expect(names).toEqual(["drums.ogg", "guitar.ogg", "rhythm.ogg", "song.ogg", "vocals.ogg"]);
    expect(session.audio).toHaveLength(5);
    expect(session.audio.filter((file) => stemGroupForName(file.name) === "drums")).toHaveLength(1);
    expect(session.audio.filter((file) => stemGroupForName(file.name) === "backing")).toHaveLength(4);
    expect(names).not.toEqual(["vocals.ogg"]);

    const built = session.build(session.defaultTrack, "expert");
    expect(built.song.title).toBe("RB3 Pack");
    expect(built.song.artist).toBe("Chart Manager");
    expect(built.song.offsetMs).toBe(250);
    expect(built.song.notes.length).toBeGreaterThan(0);
    expect(built.drumStyle).toBe("pro");
    expect(built.song.audio?.stems?.map((stem) => stem.name).sort()).toEqual(names);
    expect(session.art?.name).toBe("album.png");

    const importer = new ChartImport((data, name) => `blob:${name}:${data[0] ?? 0}`);
    importer.load([{ name: "rb3.zip", data: packed }]);
    const playback = importer.playback();
    expect(playback.layers?.map((layer) => layer.name).sort()).toEqual(names);
    expect(playback.layers).toHaveLength(5);
    expect(playback.layers?.some((layer) => layer.name === "vocals.ogg")).toBe(true);
    expect(playback.layers?.some((layer) => layer.name === "guitar.ogg")).toBe(true);
    expect(playback.layers?.some((layer) => layer.name === "rhythm.ogg")).toBe(true);
    expect(playback.layers?.some((layer) => layer.name === "song.ogg")).toBe(true);
    expect(playback.layers?.some((layer) => layer.name === "drums.ogg")).toBe(true);
    expect(importer.artUrl).toBe("blob:album.png:137");
  });

  it("sends split drums_1..4 to the drums group, guitar/bass to backing, and ignores preview.ogg", () => {
    const packed = zipPack({
      "notes.mid": fixtureBytes("rb-tempo-triplet.mid"),
      "song.ini": strToU8("[song]\nname = Split Kit\nartist = Layers\n"),
      "drums_1.ogg": new Uint8Array([1]),
      "drums_2.ogg": new Uint8Array([2]),
      "drums_3.ogg": new Uint8Array([3]),
      "drums_4.ogg": new Uint8Array([4]),
      "guitar.ogg": new Uint8Array([5]),
      "bass.ogg": new Uint8Array([6]),
      "preview.ogg": new Uint8Array([7]),
    });
    const session = openImport([{ name: "split.zip", data: packed }]);
    const drums = session.audio.filter((file) => stemGroupForName(file.name) === "drums").map((file) => file.name).sort();
    const backing = session.audio.filter((file) => stemGroupForName(file.name) === "backing").map((file) => file.name).sort();
    expect(drums).toEqual(["drums_1.ogg", "drums_2.ogg", "drums_3.ogg", "drums_4.ogg"]);
    expect(backing).toEqual(["bass.ogg", "guitar.ogg"]);
    expect(session.audio.some((file) => file.name === "preview.ogg")).toBe(false);

    const importer = new ChartImport((data, name) => `blob:${name}:${data[0] ?? 0}`);
    importer.load([{ name: "split.zip", data: packed }]);
    const layers = importer.playback().layers ?? [];
    expect(layers.filter((layer) => layer.bus === "drums").map((layer) => layer.name).sort()).toEqual(drums);
    expect(layers.filter((layer) => layer.bus !== "drums").map((layer) => layer.name).sort()).toEqual(backing);
  });

  it("keeps a single song.ogg inside a zip subfolder as a full mix", () => {
    const packed = zipPack({
      "Album/Disc/notes.mid": fixtureBytes("rb-tempo-triplet.mid"),
      "Album/Disc/song.ogg": new Uint8Array([1, 2, 3, 4]),
      "Album/Disc/song.ini": strToU8("[song]\nname = Single Mix\nartist = Folder\n"),
    });
    const session = openImport([{ name: "single.zip", data: packed }]);
    expect(session.audio).toHaveLength(1);
    expect(session.audio[0]?.name).toBe("song.ogg");
    expect(session.audio[0]?.role).toBe("mix");

    const importer = new ChartImport((data, name) => `blob:${name}:${data.byteLength}`);
    importer.load([{ name: "single.zip", data: packed }]);
    const playback = importer.playback();
    expect(playback.layers).toBeUndefined();
    expect(playback.backing).toBe("blob:song.ogg:4");
    expect(playback.other).toBe("blob:song.ogg:4");
    expect(playback.drums).toBeNull();
  });
});
