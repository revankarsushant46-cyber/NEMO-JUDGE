import { NextRequest, NextResponse } from "next/server";
import { executeSubmissionAudit, AuditRequestError } from "@/lib/audit-engine";
import { checkGlobalDailyAiBudget, checkRateLimit, clientIp, rateLimitMessage } from "@/lib/rate-limit";
import { getNebiusConfig } from "@/lib/nebius-nemotron";
import { verifyAdminToken, verifySameOrigin } from "@/lib/security";

// GitHub fetch, link checks and one or two model calls; keep within serverless limits.
export const maxDuration = 120;

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const originErr = verifySameOrigin(req);
  if (originErr) return NextResponse.json({ error: originErr }, { status: 403 });

  const admin = verifyAdminToken(req);
  if (!admin.ok) return NextResponse.json({ error: admin.error }, { status: 401 });

  const { id } = await params;
  const wait = checkRateLimit("audit", clientIp(req));
  if (wait) return NextResponse.json({ error: rateLimitMessage(wait) }, { status: 429, headers: { "Retry-After": String(wait) } });

  // Only consume global daily AI budget when a live provider key is configured.
  if (getNebiusConfig().isConfigured) {
    const budget = checkGlobalDailyAiBudget();
    if (!budget.allowed) {
      return NextResponse.json(
        { error: `Daily AI audit budget reached (${budget.used}/${budget.limit}). Resets at 00:00 UTC.` },
        { status: 429 }
      );
    }
  }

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
