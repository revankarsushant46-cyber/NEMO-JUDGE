import { NextRequest, NextResponse } from "next/server";
import { testNebiusConnection } from "@/lib/nebius-nemotron";
import { checkRateLimit, clientIp, rateLimitMessage } from "@/lib/rate-limit";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const wait = checkRateLimit("aiTest", clientIp(req));
  if (wait) return NextResponse.json({ connected: false, message: rateLimitMessage(wait) }, { status: 429 });
  const result = await testNebiusConnection();
  return NextResponse.json(result);
}
