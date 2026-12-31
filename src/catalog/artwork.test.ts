import { describe, expect, it } from "vitest";
import { handleArtworkProxy, isAllowedArtworkUrl, proxiedArtworkUrl } from "./artwork";

describe("iTunes artwork proxy", () => {
  it("allows only https mzstatic hosts and rewrites them same-origin", () => {
    const cover = "https://is1-ssl.mzstatic.com/image/thumb/Features/cover.jpg";
    expect(isAllowedArtworkUrl(cover)).toBe(true);
    expect(isAllowedArtworkUrl("https://evil.example/cover.jpg")).toBe(false);
    expect(isAllowedArtworkUrl("http://is1-ssl.mzstatic.com/cover.jpg")).toBe(false);
    expect(proxiedArtworkUrl(cover)).toBe(`/api/artwork?u=${encodeURIComponent(cover)}`);
  });

  it("rejects a non-allowlisted artwork URL", async () => {
    const response = await handleArtworkProxy(new Request("https://drumtrainer.test/api/artwork?u=https://evil.example/x.jpg"));
    expect(response.status).toBe(400);
  });
});
