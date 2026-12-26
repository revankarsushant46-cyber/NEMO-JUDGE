import { NextRequest, NextResponse } from "next/server";
import { getNebiusConfig, testNebiusConnection } from "@/lib/nebius-nemotron";
import { checkGlobalDailyAiBudget, checkRateLimit, clientIp, rateLimitMessage } from "@/lib/rate-limit";
import { verifyAdminToken, verifySameOrigin } from "@/lib/security";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const originErr = verifySameOrigin(req);
  if (originErr) return NextResponse.json({ connected: false, message: originErr }, { status: 403 });

  const admin = verifyAdminToken(req);
  if (!admin.ok) return NextResponse.json({ connected: false, message: admin.error }, { status: 401 });

  const wait = checkRateLimit("aiTest", clientIp(req));
  if (wait) return NextResponse.json({ connected: false, message: rateLimitMessage(wait) }, { status: 429, headers: { "Retry-After": String(wait) } });

  // Without configured credentials this endpoint only reports configuration status.
  if (!getNebiusConfig().isConfigured) return NextResponse.json(await testNebiusConnection());

  const budget = checkGlobalDailyAiBudget();
  if (!budget.allowed) {
    return NextResponse.json(
      { connected: false, message: `Daily AI call budget reached (${budget.used}/${budget.limit}). Try again tomorrow or raise NEMO_MAX_AI_CALLS_PER_DAY.` },
      { status: 429 }
    );
  }

  const result = await testNebiusConnection();
  return NextResponse.json(result);
}
