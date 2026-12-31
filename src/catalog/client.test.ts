import { describe, expect, it, vi } from "vitest";
import { lookupMusic } from "./client";

const itunesPayload = {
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

describe("music lookup client", () => {
  it("returns Worker hits for a title-case query", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      expect(String(input)).toBe("/api/music-lookup?q=Show%20Me%20How%20to%20Live");
      return Response.json({
        hits: [
          {
            externalTrackId: "itunes:208294773",
            title: "Show Me How to Live",
            artist: "Audioslave",
            album: "Audioslave",
            coverUrl: "https://example.com/cover.jpg",
          },
        ],
      });
    });
    const hits = await lookupMusic("Show Me How to Live", fetchImpl as unknown as typeof fetch);
    expect(hits).toHaveLength(1);
    expect(hits[0]?.artist).toBe("Audioslave");
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it("falls back to iTunes in the browser when the Worker lookup returns 502", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith("/api/music-lookup")) {
        return Response.json({ error: "lookup_unavailable" }, { status: 502 });
      }
      expect(url).toContain("https://itunes.apple.com/");
      if (url.includes("/search?")) expect(url).toContain("term=Show+Me+How+to+Live");
      const headers = new Headers(init?.headers);
      expect(headers.get("Authorization")).toBeNull();
      return new Response(JSON.stringify(itunesPayload), {
        status: 200,
        headers: { "content-type": "text/javascript" },
      });
    });
    const hits = await lookupMusic("Show Me How to Live", fetchImpl as unknown as typeof fetch);
    expect(hits[0]).toMatchObject({ title: "Show Me How to Live", artist: "Audioslave" });
    expect(fetchImpl.mock.calls.some((call) => String(call[0]).includes("itunes.apple.com"))).toBe(true);
  });

  it("throws when both the Worker and iTunes lookup fail", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).startsWith("/api/music-lookup")) {
        return Response.json({ error: "lookup_unavailable" }, { status: 502 });
      }
      return new Response("blocked", { status: 403 });
    });
    await expect(lookupMusic("Show Me How to Live", fetchImpl as unknown as typeof fetch)).rejects.toThrow();
  });
});
