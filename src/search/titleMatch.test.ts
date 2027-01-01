import { describe, expect, it } from "vitest";
import { matchRank, matchSongRank, rankSongs, rankTitles } from "./titleMatch";

const TITLES = [
  { title: "Samba de Uma Nota Só" },
  { title: "Kisses To You" },
  { title: "Together" },
  { title: "Stone Temple" },
  { title: "Essa Tal Felicidade" },
  { title: "Toxicity" },
  { title: "Me And You Together" },
];

describe("title matching", () => {
  it("keeps a single letter to titles that start with it", () => {
    const titles = rankTitles("S", TITLES).map((item) => item.title);
    expect(titles).toEqual(["Samba de Uma Nota Só", "Stone Temple"]);
    expect(matchRank("S", "Kisses To You")).toBeNull();
    expect(matchRank("SA", "Samba de Uma Nota Só")).toBe(0);
  });

  it("matches a whole inner word and never a word prefix", () => {
    expect(matchRank("TO", "Toxicity")).toBe(0);
    expect(matchRank("TO", "Together")).toBe(0);
    expect(matchRank("TO", "Kisses To You")).toBe(1);
    expect(matchRank("TO", "Me And You Together")).toBeNull();
    expect(matchRank("TO", "Stone Temple")).toBeNull();
    expect(matchRank("TO", "Essa Tal Felicidade")).toBeNull();
  });

  it("ranks a title prefix before an inner word and ignores accents", () => {
    const ranked = rankTitles("to", TITLES).map((item) => item.title);
    expect(ranked.indexOf("Together")).toBeLessThan(ranked.indexOf("Kisses To You"));
    expect(ranked.indexOf("Toxicity")).toBeLessThan(ranked.indexOf("Kisses To You"));
    expect(ranked).not.toContain("Me And You Together");
    expect(ranked).not.toContain("Stone Temple");
    expect(matchRank("sao", "São Paulo")).toBe(0);
    expect(matchRank("nova", "Canção Nova")).toBe(1);
  });
});

describe("title or artist matching", () => {
  const songs = [
    { title: "Crystal Mountain", artist: "Death" },
    { title: "Death to All", artist: "Death" },
    { title: "Death Magnetic", artist: "Metallica" },
    { title: "Together", artist: "Death Cab for Cutie" },
    { title: "Alive", artist: "Pearl Jam" },
    { title: "Show Me How to Live", artist: "Audioslave" },
  ];

  it("matches artist prefix and whole artist words with the same folding rules", () => {
    expect(matchSongRank("Death", "Crystal Mountain", "Death")).toBe(1);
    expect(matchSongRank("audioslave", "Show Me How to Live", "Audioslave")).toBe(1);
    expect(matchSongRank("sao", "Canção", "São Paulo")).toBe(1);
    expect(matchSongRank("cutie", "Together", "Death Cab for Cutie")).toBe(1);
    expect(matchSongRank("get", "Alive", "Together Band")).toBeNull();
    expect(matchSongRank("ea", "Crystal Mountain", "Death")).toBeNull();
  });

  it("ranks prefix titles, then artist matches, then whole-word titles", () => {
    const ranked = rankSongs("Death", songs).map((song) => `${song.artist} — ${song.title}`);
    expect(ranked).toEqual([
      "Metallica — Death Magnetic",
      "Death — Death to All",
      "Death — Crystal Mountain",
      "Death Cab for Cutie — Together",
    ]);
    expect(ranked).not.toContain("Pearl Jam — Alive");
  });

  it("keeps Audioslave songs when the query is the artist name", () => {
    expect(rankSongs("Audioslave", songs)).toEqual([
      { title: "Show Me How to Live", artist: "Audioslave" },
    ]);
  });

  it("finds Metallica Enter Sandman when artist and title words are split", () => {
    const metallica = [
      { title: "Enter Sandman", artist: "Metallica" },
      { title: "Enter Sandman (Live)", artist: "Metallica" },
      { title: "Master of Puppets", artist: "Metallica" },
      { title: "Sad But True", artist: "Metallica" },
      { title: "Alive", artist: "Pearl Jam" },
    ];
    expect(matchSongRank("metallica enter", "Enter Sandman", "Metallica")).toBe(1);
    expect(matchSongRank("enter metallica", "Enter Sandman", "Metallica")).toBe(1);
    expect(matchSongRank("enter sandman", "Enter Sandman", "Metallica")).toBe(0);
    expect(matchSongRank("metallica", "Enter Sandman", "Metallica")).toBe(1);
    expect(matchSongRank("metallica puppets", "Enter Sandman", "Metallica")).toBeNull();
    expect(matchSongRank("to metallica", "Me And You Together", "Metallica")).toBeNull();
    expect(rankSongs("metallica enter", metallica).map((song) => song.title)).toEqual([
      "Enter Sandman",
      "Enter Sandman (Live)",
    ]);
    expect(rankSongs("enter metallica", metallica).map((song) => song.title)).toEqual([
      "Enter Sandman",
      "Enter Sandman (Live)",
    ]);
    expect(rankSongs("enter sandman", metallica).map((song) => song.title)).toEqual([
      "Enter Sandman",
      "Enter Sandman (Live)",
    ]);
    expect(rankSongs("metallica", metallica).map((song) => `${song.artist} — ${song.title}`)).toEqual([
      "Metallica — Enter Sandman",
      "Metallica — Enter Sandman (Live)",
      "Metallica — Master of Puppets",
      "Metallica — Sad But True",
    ]);
  });
});
