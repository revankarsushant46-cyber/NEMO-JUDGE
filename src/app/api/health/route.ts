import { NextResponse } from "next/server";
import { getDatabase } from "@/lib/db";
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
    const db = getDatabase();
    const ai = getNebiusConfig();
    const storage = getStorageStatus();
    return NextResponse.json({
      ok: true,
      service: "nemo-judge",
      status: "healthy",
      uptimeSeconds: Math.floor((Date.now() - STARTED_AT) / 1000),
      submissionsCount: db.submissions.length,
      realSubmissionsCount: db.submissions.filter((s) => !s.isDemo).length,
      storage,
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
