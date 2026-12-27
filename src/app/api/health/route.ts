import { NextResponse } from "next/server";
import { listSubmissionsAsync, pingStore } from "@/lib/db-store";
import { getStorageStatus } from "@/lib/db-config";
import { getNebiusConfig } from "@/lib/nebius-nemotron";
import { isAuthEnabled } from "@/lib/auth";
import { isRedisRateLimitConfigured } from "@/lib/rate-limit-redis";

export const dynamic = "force-dynamic";

const STARTED_AT = Date.now();

/**
 * Lightweight deployment healthcheck endpoint for uptime monitors and tunnels.
 * Exposes readiness flags only — never secrets or tokens.
 */
export async function GET() {
  try {
    const [subs, ping] = await Promise.all([listSubmissionsAsync(), pingStore()]);
    const ai = getNebiusConfig();
    const storage = getStorageStatus();
    return NextResponse.json({
      ok: ping.ok,
      service: "nemo-judge",
      status: ping.ok ? "healthy" : "degraded",
      uptimeSeconds: Math.floor((Date.now() - STARTED_AT) / 1000),
      submissionsCount: subs.length,
      realSubmissionsCount: subs.filter((s) => !s.isDemo).length,
      storage: { ...storage, latencyMs: ping.latencyMs, ...(ping.error ? { error: ping.error } : {}) },
      aiConfigured: ai.isConfigured,
      aiModel: ai.model,
      aiProvider: ai.provider,
      authEnabled: isAuthEnabled(),
      redisRateLimitConfigured: isRedisRateLimitConfigured(),
      githubTokenConfigured: Boolean(process.env.GITHUB_TOKEN && !process.env.GITHUB_TOKEN.startsWith("your_")),
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, service: "nemo-judge", status: "unhealthy", error: String(err?.message || err) },
      { status: 500 }
    );
  }
}
