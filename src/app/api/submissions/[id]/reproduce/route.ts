import { NextRequest, NextResponse } from "next/server";
import { addAuditTrailAsync, getSubmissionByIdAsync, saveReproJobAsync } from "@/lib/db-store";
import { fetchRepoSnapshot, GithubError } from "@/lib/github";
import { planReproducibility } from "@/lib/reproducibility-runner";
import { checkRateLimit, clientIp, rateLimitMessage } from "@/lib/rate-limit";
import { verifySameOrigin } from "@/lib/security";

/** Re-detects the project type and execution plan at the latest commit. Never executes code. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const originErr = verifySameOrigin(req);
  if (originErr) return NextResponse.json({ error: originErr }, { status: 403 });
  const wait = checkRateLimit("reproduce", clientIp(req));
  if (wait) return NextResponse.json({ error: rateLimitMessage(wait) }, { status: 429, headers: { "Retry-After": String(wait) } });
  const { id } = await params;
  const submission = await getSubmissionByIdAsync(id);
  if (!submission) return NextResponse.json({ error: "Submission not found" }, { status: 404 });
  if (submission.isDemo) {
    return NextResponse.json({ error: "Demo submissions cannot be planned. Add a real repository." }, { status: 400 });
  }
  try {
    const snapshot = await fetchRepoSnapshot(submission.owner, submission.repo, submission.defaultBranch);
    const job = planReproducibility({
      submissionId: id,
      commitSha: snapshot.commitSha,
      files: snapshot.files,
      contents: snapshot.contents,
    });
    await saveReproJobAsync(job);
    await addAuditTrailAsync({
      submissionId: id,
      actor: "Reproducibility Lab",
      action: "EXECUTION_PLANNED",
      details: `Detected ${job.projectType} project at ${job.commitSha.slice(0, 7)}. Status: ${job.status}. ${job.statusReason}`,
    });
    return NextResponse.json({ job });
  } catch (err: any) {
    const status = err instanceof GithubError ? (err.code === "NOT_FOUND" ? 404 : err.code === "RATE_LIMITED" ? 429 : 502) : 500;
    return NextResponse.json({ error: err?.message || "Planning failed" }, { status });
  }
}
