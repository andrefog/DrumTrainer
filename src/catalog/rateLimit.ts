import { REQUEST_RATE_LIMIT, REQUEST_RATE_WINDOW_MS } from "./limits";

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export function resetRateLimitForTests(): void {
  buckets.clear();
}

/** Best-effort isolate-local abuse limit for the public request endpoint. */
export function consumeRateLimit(key: string, now = Date.now()): boolean {
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + REQUEST_RATE_WINDOW_MS });
    return true;
  }
  if (current.count >= REQUEST_RATE_LIMIT) return false;
  current.count += 1;
  return true;
}
