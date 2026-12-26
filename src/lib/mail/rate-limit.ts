/**
 * Einfacher In-Memory-Token-Bucket pro Nutzer+Aktion.
 * Annahme: eine Next.js-Instanz (Self-Hosted-Standard). Bei Scale-out
 * nach PG verlagern (siehe Plan, Risiko 5).
 */

type Bucket = { tokens: number; lastRefill: number };

const buckets = new Map<string, Bucket>();

const LIMITS: Record<string, { capacity: number; refillPerMinute: number }> = {
  send: { capacity: 30, refillPerMinute: 30 },
  search: { capacity: 60, refillPerMinute: 60 },
  default: { capacity: 120, refillPerMinute: 120 },
};

export function checkRateLimit(userId: string, action: "send" | "search" | "default"): boolean {
  const limit = LIMITS[action] ?? LIMITS.default;
  const key = `${userId}:${action}`;
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket) {
    bucket = { tokens: limit.capacity, lastRefill: now };
    buckets.set(key, bucket);
  }
  const elapsedMinutes = (now - bucket.lastRefill) / 60_000;
  bucket.tokens = Math.min(limit.capacity, bucket.tokens + elapsedMinutes * limit.refillPerMinute);
  bucket.lastRefill = now;
  if (bucket.tokens < 1) return false;
  bucket.tokens -= 1;
  return true;
}
