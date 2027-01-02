const encoder = new TextEncoder();

async function sha256(value: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return new Uint8Array(digest);
}

function equalBytes(left: Uint8Array, right: Uint8Array): boolean {
  if (left.byteLength !== right.byteLength) return false;
  let diff = 0;
  for (let i = 0; i < left.byteLength; i += 1) diff |= left[i] ^ right[i];
  return diff === 0;
}

/** Compare bearer tokens without leaking length or content through early exits. */
export async function tokensMatch(provided: string, expected: string): Promise<boolean> {
  if (!expected) return false;
  const [left, right] = await Promise.all([sha256(provided), sha256(expected)]);
  return equalBytes(left, right);
}

export function readBearerToken(header: string | null): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match?.[1] ?? null;
}

export async function authorizeAdmin(
  request: Request,
  expectedToken: string | undefined,
): Promise<boolean> {
  const provided = readBearerToken(request.headers.get("Authorization"));
  if (!provided || !expectedToken) return false;
  return tokensMatch(provided, expectedToken);
}
