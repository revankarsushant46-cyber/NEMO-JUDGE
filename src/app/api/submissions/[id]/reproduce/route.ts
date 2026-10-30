import { NextRequest, NextResponse } from "next/server";
import { getSubmissionById, saveReproducibilityJob, addAuditTrail } from "@/lib/db";
import { fetchRepoSnapshot, GithubError } from "@/lib/github";
import { planReproducibility } from "@/lib/reproducibility-runner";

/** Re-detects the project type and execution plan at the latest commit. Never executes code. */
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const submission = getSubmissionById(id);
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
    saveReproducibilityJob(job);
    addAuditTrail({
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
