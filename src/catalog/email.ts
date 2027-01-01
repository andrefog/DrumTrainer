import type { ChartRequestRecord } from "./types";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildRequestEmail(request: ChartRequestRecord): { subject: string; html: string; text: string } {
  const title = escapeHtml(request.title);
  const artist = escapeHtml(request.artist);
  const album = request.album ? escapeHtml(request.album) : "";
  const track = escapeHtml(request.externalTrackId);
  const subject = `DrumMaster request: ${request.title} — ${request.artist}`;
  const html = `<p>New drum chart request.</p>
<ul>
<li>Title: ${title}</li>
<li>Artist: ${artist}</li>
${album ? `<li>Album: ${album}</li>` : ""}
<li>Track: ${track}</li>
<li>Count: ${request.requestCount}</li>
</ul>`;
  const text = [
    "New drum chart request.",
    `Title: ${request.title}`,
    `Artist: ${artist}`,
    request.album ? `Album: ${request.album}` : "",
    `Track: ${request.externalTrackId}`,
    `Count: ${request.requestCount}`,
  ]
    .filter(Boolean)
    .join("\n");
  return { subject, html, text };
}

/** Optional notice. Missing secrets skip the send and never throw to the caller. */
export async function notifyDrumMasterOfRequest(
  request: ChartRequestRecord,
  env: { RESEND_API_KEY?: string; DRUMMASTER_EMAIL?: string },
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const apiKey = env.RESEND_API_KEY?.trim();
  const to = env.DRUMMASTER_EMAIL?.trim();
  if (!apiKey || !to) return;
  const email = buildRequestEmail(request);
  try {
    await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "DrumTrainer <noreply@drumtrainer.pages.dev>",
        to: [to],
        subject: email.subject,
        html: email.html,
        text: email.text,
      }),
    });
  } catch {
    /* Optional email must not fail the request. */
  }
}
