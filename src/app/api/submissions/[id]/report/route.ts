import { NextRequest, NextResponse } from "next/server";
import { getAuditTrail, getProfileFor, getRubrics, getSubmissionById } from "@/lib/db";
import { buildMarkdownReport } from "@/lib/report";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sub = getSubmissionById(id);
  if (!sub) return NextResponse.json({ error: "Submission not found" }, { status: 404 });
  const md = buildMarkdownReport(sub, getProfileFor(sub), getRubrics()[0], getAuditTrail(id));
  const filename = `nemo-judge-${sub.owner}-${sub.repo}`.replace(/[^A-Za-z0-9._-]/g, "_");
  return new NextResponse(md, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}.md"`,
    },
  });
}
