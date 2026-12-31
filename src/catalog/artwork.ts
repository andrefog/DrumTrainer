const ALLOWED_ARTWORK_HOST = /(^|\.)mzstatic\.com$/i;

export function isAllowedArtworkUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    return url.protocol === "https:" && !url.username && !url.password && ALLOWED_ARTWORK_HOST.test(url.hostname);
  } catch {
    return false;
  }
}

/** Same-origin cover URL so COEP pages can paint iTunes artwork. */
export function proxiedArtworkUrl(coverUrl: string | null | undefined): string | null {
  if (!coverUrl) return null;
  if (coverUrl.startsWith("/")) return coverUrl;
  if (!isAllowedArtworkUrl(coverUrl)) return coverUrl;
  return `/api/artwork?u=${encodeURIComponent(coverUrl)}`;
}

export async function handleArtworkProxy(request: Request, fetchImpl: typeof fetch = fetch): Promise<Response> {
  const raw = new URL(request.url).searchParams.get("u") ?? "";
  if (!isAllowedArtworkUrl(raw)) {
    return Response.json({ error: "invalid_artwork" }, { status: 400 });
  }
  const upstream = await fetchImpl(raw, { headers: { Accept: "image/*" } });
  if (!upstream.ok || !upstream.body) {
    return new Response(null, { status: upstream.status === 404 ? 404 : 502 });
  }
  const contentType = upstream.headers.get("content-type") || "image/jpeg";
  if (!contentType.startsWith("image/")) {
    return Response.json({ error: "invalid_artwork" }, { status: 400 });
  }
  return new Response(upstream.body, {
    headers: {
      "content-type": contentType,
      "cache-control": "public, max-age=86400",
      "cross-origin-resource-policy": "same-origin",
    },
  });
}
