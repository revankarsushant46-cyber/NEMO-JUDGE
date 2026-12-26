// Hardened in-memory rate limiter with anti-spoof IP extraction and a global
// daily AI budget cap so rotating IPs cannot drain paid NVIDIA/Nebius credits.
// For strict limits across multiple serverless instances, pair with Upstash Redis.

import { NextRequest } from "next/server";

const buckets = new Map<string, { count: number; resetAt: number }>();
let dailyAiBudget = { day: "", count: 0 };

export const RATE_LIMITS = {
  audit: { max: 10, windowMs: 60 * 60 * 1000 },
  create: { max: 20, windowMs: 60 * 60 * 1000 },
  aiTest: { max: 6, windowMs: 60 * 60 * 1000 },
  reproduce: { max: 15, windowMs: 60 * 60 * 1000 },
  review: { max: 120, windowMs: 60 * 60 * 1000 },
} as const;

const MAX_BUCKETS = 500;

function pruneExpired(now: number) {
  if (buckets.size <= MAX_BUCKETS) return;
  for (const [id, b] of buckets) {
    if (now >= b.resetAt) buckets.delete(id);
  }
}

/**
 * Prefers proxy-stamped non-client-spoofable headers (Cloudflare / Vercel / reverse proxy).
 * Falls back to the rightmost X-Forwarded-For entry (nearest proxy) rather than the spoofable leftmost value.
 */
export function clientIp(req: NextRequest): string {
  const cf = req.headers.get("cf-connecting-ip")?.trim();
  if (cf) return cf;
  const vercelFwd = req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if (vercelFwd) return vercelFwd;
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const parts = xff.split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }
  return "local";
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

export function getMaxDailyAiCalls(): number {
  const raw = Number(process.env.NEMO_MAX_AI_CALLS_PER_DAY);
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 40;
}

/** Global daily circuit-breaker protecting API credits even against rotating IPs. */
export function checkGlobalDailyAiBudget(now = Date.now(), consume = true): { allowed: boolean; used: number; limit: number } {
  const day = new Date(now).toISOString().slice(0, 10);
  const limit = getMaxDailyAiCalls();
  if (dailyAiBudget.day !== day) {
    dailyAiBudget = { day, count: 0 };
  }
  if (dailyAiBudget.count >= limit) {
    return { allowed: false, used: dailyAiBudget.count, limit };
  }
  if (consume) dailyAiBudget.count++;
  return { allowed: true, used: dailyAiBudget.count, limit };
}

export function getDailyAiBudgetStatus(now = Date.now()) {
  const day = new Date(now).toISOString().slice(0, 10);
  const limit = getMaxDailyAiCalls();
  const used = dailyAiBudget.day === day ? dailyAiBudget.count : 0;
  return { day, used, limit, remaining: Math.max(0, limit - used) };
}

export function getRateLimitBucketCount(): number {
  return buckets.size;
}

export function rateLimitMessage(seconds: number): string {
  return `Too many requests. Try again in ${Math.ceil(seconds / 60)} min.`;
}

export function _resetDailyBudgetForTest() {
  dailyAiBudget = { day: "", count: 0 };
}
