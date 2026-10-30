import { NextRequest, NextResponse } from "next/server";
import { executeSubmissionAudit, AuditRequestError } from "@/lib/audit-engine";
import { checkRateLimit, clientIp, rateLimitMessage } from "@/lib/rate-limit";

// GitHub fetch, link checks and one or two model calls; keep within serverless limits.
export const maxDuration = 120;

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const wait = checkRateLimit("audit", clientIp(req));
  if (wait) return NextResponse.json({ error: rateLimitMessage(wait) }, { status: 429, headers: { "Retry-After": String(wait) } });
  const body = await req.json().catch(() => ({}));
  const ref = typeof body?.ref === "string" && body.ref.trim() ? body.ref.trim() : undefined;
  try {
    const submission = await executeSubmissionAudit(id, ref);
    return NextResponse.json({ submission });
  } catch (err: any) {
    const status = err instanceof AuditRequestError ? err.httpStatus : 500;
    return NextResponse.json({ error: err?.message || "Audit failed" }, { status });
  }
}
