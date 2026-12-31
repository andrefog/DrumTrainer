import { beforeEach, describe, expect, it } from "vitest";
import { handleAdminListRequests, handleAdminUploadChart, handleCatalogFile, handleCreateRequest, handleMusicLookup } from "./handlers";
import { resetRateLimitForTests } from "./rateLimit";
import { authorizeAdmin, tokensMatch } from "./token";
import type { CatalogEnv, D1DatabaseLike, D1PreparedLike } from "./types";

type RequestRow = {
  id: string;
  external_track_id: string;
  title: string;
  artist: string;
  album: string | null;
  cover_url: string | null;
  request_count: number;
  status: string;
  fulfilled_chart_id: string | null;
  created_at: string;
  updated_at: string;
};

class FakeD1 implements D1DatabaseLike {
  requests: RequestRow[] = [];

  prepare(sql: string): D1PreparedLike {
    const db = this;
    let bound: unknown[] = [];
    const statement: D1PreparedLike = {
      bind: (...values: unknown[]) => {
        bound = values;
        return statement;
      },
      first: async <T>() => {
        if (sql.includes("FROM chart_requests WHERE external_track_id")) {
          return (db.requests.find((row) => row.external_track_id === bound[0]) ?? null) as T | null;
        }
        if (sql.includes("FROM chart_requests WHERE id")) {
          return (db.requests.find((row) => row.id === bound[0]) ?? null) as T | null;
        }
        return null;
      },
      all: async <T>() => ({ results: db.requests as T[] }),
      run: async () => {
        if (sql.includes("INSERT INTO chart_requests")) {
          db.requests.push({
            id: String(bound[0]),
            external_track_id: String(bound[1]),
            title: String(bound[2]),
            artist: String(bound[3]),
            album: (bound[4] as string | null) ?? null,
            cover_url: (bound[5] as string | null) ?? null,
            request_count: 1,
            status: "pending",
            fulfilled_chart_id: null,
            created_at: String(bound[6]),
            updated_at: String(bound[7]),
          });
        }
        if (sql.includes("UPDATE chart_requests") && sql.includes("request_count = request_count + 1")) {
          const row = db.requests.find((item) => item.external_track_id === bound[5]);
          if (row) {
            row.request_count += 1;
            row.title = String(bound[0]);
            row.artist = String(bound[1]);
            row.updated_at = String(bound[4]);
          }
        }
        return {};
      },
    };
    return statement;
  }
}

describe("chart request dedupe", () => {
  beforeEach(() => resetRateLimitForTests());

  it("creates once and increments request_count for the same external_track_id", async () => {
    const env: CatalogEnv = { DRUM_DB: new FakeD1() };
    const body = {
      externalTrackId: "itunes:99",
      title: "Song",
      artist: "Artist",
      album: "Album",
      coverUrl: "https://example.com/cover.jpg",
    };
    const first = await handleCreateRequest(
      new Request("https://drumtrainer.test/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
      env,
    );
    const second = await handleCreateRequest(
      new Request("https://drumtrainer.test/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
      env,
    );
    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    const created = (await first.json()) as { request: { requestCount: number; id: string } };
    const updated = (await second.json()) as { request: { requestCount: number; id: string } };
    expect(created.request.requestCount).toBe(1);
    expect(updated.request.requestCount).toBe(2);
    expect(updated.request.id).toBe(created.request.id);
  });
});

describe("admin token validation", () => {
  it("accepts only the matching bearer token", async () => {
    expect(await tokensMatch("secret-token", "secret-token")).toBe(true);
    expect(await tokensMatch("secret-token", "other-token")).toBe(false);
    const request = new Request("https://drumtrainer.test/api/admin/requests", {
      headers: { Authorization: "Bearer secret-token" },
    });
    expect(await authorizeAdmin(request, "secret-token")).toBe(true);
    expect(await authorizeAdmin(request, "nope")).toBe(false);
    const denied = await handleAdminListRequests(request, { DRUMMASTER_ADMIN_TOKEN: "nope", DRUM_DB: new FakeD1() });
    expect(denied.status).toBe(401);
    const allowed = await handleAdminListRequests(request, { DRUMMASTER_ADMIN_TOKEN: "secret-token", DRUM_DB: new FakeD1() });
    expect(allowed.status).toBe(200);
  });
});

describe("missing chart storage", () => {
  it("returns storage_unavailable for download and upload when the R2 binding is absent", async () => {
    const env = { DRUM_DB: new FakeD1(), DRUMMASTER_ADMIN_TOKEN: "secret-token" };
    const download = await handleCatalogFile(
      new Request("https://drumtrainer.test/api/catalog/11111111-1111-4111-8111-111111111111/file"),
      env,
      "11111111-1111-4111-8111-111111111111",
    );
    expect(download.status).toBe(503);
    expect(await download.json()).toEqual({ error: "storage_unavailable" });

    const form = new FormData();
    form.set("file", new File([new Uint8Array([1, 2, 3])], "chart.sng"));
    form.set("title", "Song");
    form.set("artist", "Artist");
    const upload = await handleAdminUploadChart(
      new Request("https://drumtrainer.test/api/admin/charts", {
        method: "POST",
        headers: { Authorization: "Bearer secret-token" },
        body: form,
      }),
      env,
    );
    expect(upload.status).toBe(503);
    expect(await upload.json()).toEqual({ error: "storage_unavailable" });
  });
});

describe("music lookup handler", () => {
  it("returns Audioslave hits for the title-case query", async () => {
    const fetchImpl = async () =>
      new Response(
        JSON.stringify({
          results: [
            {
              trackId: 208294773,
              trackName: "Show Me How to Live",
              artistName: "Audioslave",
              collectionName: "Audioslave",
              artworkUrl100: "https://example.com/cover.jpg",
            },
          ],
        }),
        { status: 200, headers: { "content-type": "text/javascript" } },
      );
    const response = await handleMusicLookup(
      new Request("https://drumtrainer.test/api/music-lookup?q=Show%20Me%20How%20to%20Live"),
      fetchImpl as typeof fetch,
    );
    expect(response.status).toBe(200);
    const payload = (await response.json()) as { hits: Array<{ title: string; artist: string }> };
    expect(payload.hits[0]).toMatchObject({ title: "Show Me How to Live", artist: "Audioslave" });
  });

  it("returns lookup_unavailable when iTunes keeps failing", async () => {
    const fetchImpl = async () => new Response("blocked", { status: 403 });
    const response = await handleMusicLookup(
      new Request("https://drumtrainer.test/api/music-lookup?q=Show%20Me%20How%20to%20Live"),
      fetchImpl as typeof fetch,
    );
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "lookup_unavailable" });
  });
});
