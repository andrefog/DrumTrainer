import { describe, expect, it, vi } from "vitest";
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
      .mockResolvedValueOnce(
        new Response(JSON.stringify(audioslavePayload), {
          status: 200,
          headers: { "content-type": "text/javascript" },
        }),
      );
    const hits = await lookupItunesSongs("Show Me How to Live", fetchImpl as unknown as typeof fetch);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(hits[0]?.artist).toBe("Audioslave");
    expect(hits[0]?.title).toBe("Show Me How to Live");
    const requested = String(fetchImpl.mock.calls[0]?.[0]);
    expect(requested).toContain("term=Show+Me+How+to+Live");
  });

  it("gives up after repeated iTunes failures", async () => {
    const fetchImpl = vi.fn(async () => new Response("blocked", { status: 403 }));
    await expect(lookupItunesSongs("Show Me How to Live", fetchImpl as unknown as typeof fetch)).rejects.toThrow(
      "itunes_http_403",
    );
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });
});
