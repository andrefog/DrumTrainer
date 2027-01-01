import { afterEach, describe, expect, it, vi } from "vitest";
import { resetAppleMusicTokenForTests } from "./appleMusic";
import { lookupItunesSongs, normalizeItunesResults } from "./itunes";

const audioslavePayload = {
  resultCount: 1,
  results: [
    {
      trackId: 208294773,
      trackName: "Show Me How to Live",
      artistName: "Audioslave",
      collectionName: "Audioslave",
      artworkUrl100: "https://example.com/cover.jpg",
    },
  ],
};

describe("iTunes lookup", () => {
  afterEach(() => {
    resetAppleMusicTokenForTests();
  });

  it("normalizes a title-case song payload", () => {
    expect(normalizeItunesResults(audioslavePayload)).toEqual([
      {
        externalTrackId: "itunes:208294773",
        title: "Show Me How to Live",
        artist: "Audioslave",
        album: "Audioslave",
        coverUrl: "https://example.com/cover.jpg",
      },
    ]);
  });

  it("retries a transient iTunes failure and then returns hits", async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(new Response("nope", { status: 503 }))
      .mockImplementation(async () =>
        new Response(JSON.stringify(audioslavePayload), {
          status: 200,
          headers: { "content-type": "text/javascript" },
        }),
      );
    const hits = await lookupItunesSongs("Show Me How to Live", fetchImpl as unknown as typeof fetch);
    expect(fetchImpl.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(hits[0]?.artist).toBe("Audioslave");
    expect(hits[0]?.title).toBe("Show Me How to Live");
    const requested = String(fetchImpl.mock.calls[0]?.[0]);
    expect(requested).toContain("term=Show+Me+How+to+Live");
  });

  it("does not retry an iTunes 429", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("itunes.apple.com")) return new Response("slow down", { status: 429 });
      return new Response("blocked", { status: 403 });
    });
    await expect(lookupItunesSongs("Show Me How to Live", fetchImpl as unknown as typeof fetch)).rejects.toThrow(
      "itunes_http_429",
    );
    expect(fetchImpl.mock.calls.filter((call) => String(call[0]).includes("itunes.apple.com"))).toHaveLength(1);
  });

  it("falls back to the Apple Music catalog when iTunes rate-limits the Worker", async () => {
    const payload = btoa(JSON.stringify({ iss: "AMPWebPlay", exp: 2_000_000_000 }))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/g, "");
    const token = `eyJhbGciOiJFUzI1NiJ9.${payload}.sig`;
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("itunes.apple.com")) return new Response("slow down", { status: 429 });
      if (url === "https://music.apple.com/us/browse") {
        return new Response('<html><script src="/assets/index~test.js"></script></html>', { status: 200 });
      }
      if (url === "https://music.apple.com/assets/index~test.js") {
        return new Response(`token="${token}"`, { status: 200 });
      }
      if (url.startsWith("https://amp-api.music.apple.com/v1/catalog/us/search")) {
        return Response.json({
          results: {
            songs: {
              data: [
                {
                  id: "208294773",
                  attributes: {
                    name: "Show Me How to Live",
                    artistName: "Audioslave",
                    albumName: "Audioslave",
                  },
                },
              ],
            },
          },
        });
      }
      return new Response("missing", { status: 404 });
    });
    const hits = await lookupItunesSongs("Show Me How to Live", fetchImpl as unknown as typeof fetch);
    expect(hits[0]).toMatchObject({ title: "Show Me How to Live", artist: "Audioslave" });
  });

  it("gives up after repeated iTunes failures", async () => {
    const fetchImpl = vi.fn(async (_input: RequestInfo | URL) => new Response("blocked", { status: 403 }));
    await expect(lookupItunesSongs("Show Me How to Live", fetchImpl as unknown as typeof fetch)).rejects.toThrow(
      "itunes_http_403",
    );
    expect(fetchImpl.mock.calls.filter((call) => String(call[0]).includes("itunes.apple.com"))).toHaveLength(3);
  });

  it("adds songs by a matching artist when the title search misses that band", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("entity=musicArtist")) {
        return new Response(JSON.stringify({
          results: [{ wrapperType: "artist", artistId: 17249530, artistName: "Death" }],
        }), { status: 200 });
      }
      if (url.includes("/lookup?")) {
        return new Response(JSON.stringify({
          results: [
            { wrapperType: "artist", artistId: 17249530, artistName: "Death" },
            {
              trackId: 214477832,
              trackName: "Crystal Mountain",
              artistName: "Death",
              collectionName: "Symbolic",
              artworkUrl100: "https://example.com/death.jpg",
            },
          ],
        }), { status: 200 });
      }
      return new Response(JSON.stringify({
        results: [
          {
            trackId: 1,
            trackName: "Death",
            artistName: "C418",
            collectionName: "Death",
            artworkUrl100: "https://example.com/c418.jpg",
          },
        ],
      }), { status: 200 });
    });
    const hits = await lookupItunesSongs("Death", fetchImpl as unknown as typeof fetch);
    expect(hits.map((hit) => `${hit.artist} — ${hit.title}`)).toEqual([
      "C418 — Death",
      "Death — Crystal Mountain",
    ]);
  });
});
