import { execSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { handleCatalogSearch, handleCreateRequest } from "./handlers";
import { resetRateLimitForTests } from "./rateLimit";
import type { CatalogEnv } from "./types";

describe("wrangler local D1", () => {
  it("applies the catalog migration locally and dedupes requests", async () => {
    execSync("npx wrangler d1 migrations apply DRUM_DB --local", { stdio: "ignore" });
    const { getPlatformProxy } = await import("wrangler");
    const platform = await getPlatformProxy<CatalogEnv>({ remoteBindings: false, persist: true });
    try {
      resetRateLimitForTests();
      const body = {
        externalTrackId: "itunes:4242",
        title: "Local Test Track",
        artist: "DrumTrainer Test",
        coverUrl: "https://example.com/cover.jpg",
      };
      const first = await handleCreateRequest(
        new Request("http://localhost/api/requests", {
          method: "POST",
          headers: { "Content-Type": "application/json", "CF-Connecting-IP": "local-test" },
          body: JSON.stringify(body),
        }),
        platform.env,
      );
      const second = await handleCreateRequest(
        new Request("http://localhost/api/requests", {
          method: "POST",
          headers: { "Content-Type": "application/json", "CF-Connecting-IP": "local-test" },
          body: JSON.stringify(body),
        }),
        platform.env,
      );
      expect(first.status).toBe(201);
      expect(second.status).toBe(200);
      const search = await handleCatalogSearch(
        new Request("http://localhost/api/catalog/search?q=Local"),
        platform.env,
      );
      expect(search.status).toBe(200);
    } finally {
      await platform.env.DRUM_DB?.prepare("DELETE FROM chart_requests WHERE external_track_id = ?")
        .bind("itunes:4242")
        .run();
      await platform.dispose();
    }
  }, 60_000);
});
