// In-memory fixed-window rate limiter per client IP. Protects provider credits
// and GitHub quota on a public deployment. Per instance only; a shared store
// (e.g. Redis) is needed for strict limits across serverless instances.

import { NextRequest } from "next/server";

const buckets = new Map<string, { count: number; resetAt: number }>();

export const RATE_LIMITS = {
  audit: { max: 10, windowMs: 60 * 60 * 1000 },
  create: { max: 20, windowMs: 60 * 60 * 1000 },
  aiTest: { max: 10, windowMs: 60 * 60 * 1000 },
} as const;

export function clientIp(req: NextRequest): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
}

const MAX_BUCKETS = 500;

function pruneExpired(now: number) {
  if (buckets.size <= MAX_BUCKETS) return;
  for (const [id, b] of buckets) {
    if (now >= b.resetAt) buckets.delete(id);
  }
}

/** Returns null if allowed, or the seconds until the window resets. */
export function checkRateLimit(key: keyof typeof RATE_LIMITS, ip: string, now = Date.now()): number | null {
  pruneExpired(now);
  const { max, windowMs } = RATE_LIMITS[key];
  const id = `${key}:${ip}`;
  const b = buckets.get(id);
  if (!b || now >= b.resetAt) {
    buckets.set(id, { count: 1, resetAt: now + windowMs });
    return null;
  }
  if (b.count >= max) return Math.ceil((b.resetAt - now) / 1000);
  b.count++;
  return null;
}

export function getRateLimitBucketCount(): number {
  return buckets.size;
}

export function rateLimitMessage(seconds: number): string {
  return `Too many requests. Try again in ${Math.ceil(seconds / 60)} min.`;
}
