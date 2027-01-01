import { afterEach, describe, expect, it, vi } from "vitest";
import {
  extractAppleMusicScriptPath,
  extractAppleMusicToken,
  lookupAppleMusicSongs,
  normalizeAppleMusicSongs,
  resetAppleMusicTokenForTests,
} from "./appleMusic";

function fakeJwt(iss: string): string {
  const payload = btoa(JSON.stringify({ iss, exp: 2_000_000_000 }))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
  return `eyJhbGciOiJFUzI1NiJ9.${payload}.sig`;
}

afterEach(() => {
  resetAppleMusicTokenForTests();
});

describe("Apple Music catalog fallback", () => {
  it("reads the web-player script and AMPWebPlay token", () => {
    expect(extractAppleMusicScriptPath('<script src="/assets/index~CWTSFbAeD8.js">')).toBe(
      "/assets/index~CWTSFbAeD8.js",
    );
    const token = fakeJwt("AMPWebPlay");
    expect(extractAppleMusicToken(` other ${fakeJwt("OTHER")} ${token} `)).toBe(token);
  });

  it("normalizes catalog songs to iTunes track ids", () => {
    expect(
      normalizeAppleMusicSongs({
        results: {
          songs: {
            data: [
              {
                id: "1572051818",
                attributes: {
                  name: "Enter Sandman",
                  artistName: "Metallica",
                  albumName: "Metallica",
                  artwork: { url: "https://is1-ssl.mzstatic.com/image/thumb/example/{w}x{h}bb.jpg" },
                },
              },
            ],
          },
        },
      }),
    ).toEqual([
      {
        externalTrackId: "itunes:1572051818",
        title: "Enter Sandman",
        artist: "Metallica",
        album: "Metallica",
        coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/example/100x100bb.jpg",
      },
    ]);
  });

  it("searches the catalog with a scraped developer token", async () => {
    const token = fakeJwt("AMPWebPlay");
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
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
                  id: "1572051818",
                  attributes: { name: "Enter Sandman", artistName: "Metallica", albumName: "Metallica" },
                },
              ],
            },
          },
        });
      }
      return new Response("missing", { status: 404 });
    });
    const hits = await lookupAppleMusicSongs("enter sandman", fetchImpl as unknown as typeof fetch);
    expect(hits[0]).toMatchObject({ title: "Enter Sandman", artist: "Metallica", externalTrackId: "itunes:1572051818" });
  });
});
