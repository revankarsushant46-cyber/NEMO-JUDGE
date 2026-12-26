// Optional Upstash Redis REST distributed rate limiter (zero extra npm dependency).
// Activates automatically when UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are set;
// otherwise callers transparently fall back to the hardened in-memory limiter in rate-limit.ts.

export function isRedisRateLimitConfigured(): boolean {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  return Boolean(url && url.startsWith("https://") && token && token.length >= 10);
}

export interface DistributedLimitResult {
  allowed: boolean;
  count: number;
  limit: number;
  retryAfterSec: number;
}

/**
 * Atomic fixed-window counter via Upstash Redis REST pipeline (INCR + EXPIRE).
 * Safe across all serverless instances on Vercel.
 */
export async function checkRedisRateLimit(
  key: string,
  max: number,
  windowSeconds: number
): Promise<DistributedLimitResult | null> {
  if (!isRedisRateLimitConfigured()) return null;
  const baseUrl = process.env.UPSTASH_REDIS_REST_URL!.trim().replace(/\/+$/, "");
  const token = process.env.UPSTASH_REDIS_REST_TOKEN!.trim();

  try {
    const res = await fetch(`${baseUrl}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", key],
        ["EXPIRE", key, String(windowSeconds), "NX"],
        ["TTL", key],
      ]),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: number }[];
    const count = Number(data?.[0]?.result ?? 0);
    const ttl = Math.max(1, Number(data?.[2]?.result ?? windowSeconds));
    return {
      allowed: count <= max,
      count,
      limit: max,
      retryAfterSec: count > max ? ttl : 0,
    };
  } catch {
    // Degrade gracefully to local in-memory limiter if Redis is momentarily unreachable.
    return null;
  }
}
