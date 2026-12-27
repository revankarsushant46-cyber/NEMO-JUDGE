// Bounded, observable audit workflow:
// 1 record run → 2 fetch repo at a pinned commit → 3 deterministic checks →
// 4 evidence-indexed Nemotron analysis → 5 validate → 6 merge (AI never
// overrides deterministic results) → 7 save report and reproducibility plan.

import { AuditFinding, AuditRun, AuditStage, EvidenceRecord, Submission } from "@/types";
import { fetchRepoSnapshot, GithubError, RepoSnapshot } from "./github";
import { aggregateStats, runDeterministicChecks } from "./checks";
import { runNemotronAnalysis, AI_LIMITS } from "./nebius-nemotron";
import {
  addAuditTrailAsync,
  getProfileForSubmission,
  getSubmissionByIdAsync,
  listRubrics,
  mutateSubmissionAsync,
  saveReproJobAsync,
} from "./db-store";
import { planReproducibility } from "./reproducibility-runner";
import { probeUrl, UrlProbe } from "./url-probe";

export class AuditRequestError extends Error {
  constructor(message: string, public httpStatus: number) {
    super(message);
  }
}

/** A run older than this is considered abandoned and may be restarted. */
const STALE_RUN_MS = 5 * 60 * 1000;

async function setStage(submissionId: string, runId: string, stage: AuditStage, patch: Partial<AuditRun> = {}) {
  await mutateSubmissionAsync(submissionId, (s) => {
    const run = s.auditRuns.find((r) => r.id === runId);
    if (run) Object.assign(run, { stage }, patch);
  });
}

/** Builds extra evidence for the model: README and the most relevant source excerpts. */
function collectContextEvidence(snapshot: RepoSnapshot, startIndex: number): EvidenceRecord[] {
  const out: EvidenceRecord[] = [];
  let n = startIndex;
  const id = () => `EVD-${String(++n).padStart(3, "0")}`;
  if (snapshot.readmePath) {
    const text = snapshot.contents[snapshot.readmePath] || "";
    const lines = text.split(/\r?\n/);
    const excerpt = text.slice(0, AI_LIMITS.maxReadmeChars);
    out.push({
      id: id(),
      kind: "FILE_EXCERPT",
      filePath: snapshot.readmePath,
      startLine: 1,
      endLine: Math.min(lines.length, excerpt.split(/\r?\n/).length),
      snippet: excerpt,
      description: "README (claims and documentation).",
    });
  }
  const sourcePaths = Object.keys(snapshot.contents)
    .filter((p) => p !== snapshot.readmePath && !/\.(md|txt|rst)$/i.test(p) && !/lock/.test(p))
    .slice(0, 12);
  for (const p of sourcePaths) {
    const lines = (snapshot.contents[p] || "").split(/\r?\n/).slice(0, 60);
    out.push({
      id: id(),
      kind: "FILE_EXCERPT",
      filePath: p,
      startLine: 1,
      endLine: lines.length,
      snippet: lines.join("\n"),
      description: `First ${lines.length} lines of ${p}.`,
    });
  }
  out.push({
    id: id(),
    kind: "REPO_METADATA",
    description: `File tree (${snapshot.files.length} files${snapshot.treeTruncated ? ", truncated" : ""}). First 150 paths listed.`,
    snippet: snapshot.files.slice(0, 150).join("\n"),
  });
  return out;
}

/** Allowed explicit refs: branch names or commit SHAs. */
export const REF_PATTERN = /^(?!.*\.\.)[A-Za-z0-9._/-]{1,100}$/;

/** Per-criterion status changes between two finding sets. */
export function diffFindings(previous: AuditFinding[], next: AuditFinding[]) {
  const before = new Map(previous.map((f) => [f.criterionId, f.status]));
  return next
    .filter((f) => before.get(f.criterionId) !== f.status)
    .map((f) => ({ criterionId: f.criterionId, from: before.get(f.criterionId) ?? null, to: f.status }));
}

export async function executeSubmissionAudit(submissionId: string, ref?: string): Promise<Submission> {
  if (ref && !REF_PATTERN.test(ref)) throw new AuditRequestError("Invalid branch or commit.", 400);
  const submission = await getSubmissionByIdAsync(submissionId);
  if (!submission) throw new AuditRequestError("Submission not found.", 404);
  if (submission.isDemo) {
    throw new AuditRequestError("Demo submissions are sample data and cannot be audited. Add a real public repository instead.", 400);
  }
  const running = submission.auditRuns.find((r) => !["COMPLETED", "FAILED"].includes(r.stage));
  if (running && Date.now() - new Date(running.startedAt).getTime() < STALE_RUN_MS) {
    throw new AuditRequestError("An audit is already running for this submission.", 409);
  }

  const profile = getProfileForSubmission(submission);
  const rubric = listRubrics()[0];
  const run: AuditRun = {
    id: `run_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    stage: "FETCHING_REPO",
    startedAt: new Date().toISOString(),
    profileId: profile.id,
    profileVersion: profile.version,
    requestedRef: ref,
  };
  await mutateSubmissionAsync(submissionId, (s) => {
    const stale = s.auditRuns.find((r) => !["COMPLETED", "FAILED"].includes(r.stage));
    if (stale) stale.stage = "FAILED";
    s.auditRuns = [run, ...s.auditRuns].slice(0, 20);
    s.auditStatus = "IN_PROGRESS";
  });

  const started = Date.now();
  try {
    const snapshot = await fetchRepoSnapshot(submission.owner, submission.repo, ref || submission.defaultBranch);
    await setStage(submissionId, run.id, "CHECKING_REQUIREMENTS", {
      commitSha: snapshot.commitSha,
      branch: snapshot.branch,
      filesInTree: snapshot.files.length,
      filesScanned: Object.keys(snapshot.contents).length,
    });

    const probe = async (url?: string): Promise<UrlProbe | undefined> =>
      url && /^https?:\/\//i.test(url) ? probeUrl(url) : undefined;
    const [demo, video] = await Promise.all([probe(submission.demoUrl), probe(submission.videoUrl)]);
    const det = runDeterministicChecks(snapshot, submission, profile, { demo, video });
    await setStage(submissionId, run.id, "ANALYZING_EVIDENCE");

    const aiCriteria = profile.criteria.filter(
      (c) => c.verificationMethod === "AI_ASSISTED" && c.applicableTracks.includes(submission.track)
    );
    const contextEvidence = collectContextEvidence(snapshot, det.evidence.length);
    const ai = await runNemotronAnalysis({
      repoName: snapshot.fullName,
      track: submission.track,
      evidence: [...det.evidence, ...contextEvidence],
      aiCriteria,
      rubric,
      deterministicSummary: det.findings.map((f) => `${f.criterionId} ${f.status}: ${f.title}`).join("\n"),
    });
    await setStage(submissionId, run.id, "PREPARING_REPORT", { ai: ai.record });

    // AI may only answer AI-assisted criteria; anything unanswered stays NOT_VERIFIED.
    const aiFindings: AuditFinding[] = [...ai.findings];
    for (const c of aiCriteria) {
      if (!aiFindings.some((f) => f.criterionId === c.id)) {
        aiFindings.push({
          id: `FND-${c.id}`,
          criterionId: c.id,
          title: `${c.name}: AI analysis ${ai.record.status === "COMPLETED" ? "gave no result" : "unavailable"}`,
          status: "NOT_VERIFIED",
          severity: "LOW",
          summary:
            ai.record.status === "COMPLETED"
              ? "The model did not return a valid, evidence-backed finding for this criterion."
              : `AI analysis did not run: ${ai.record.reason}`,
          reasoningSummary: "Unknown is not passed. This criterion needs human review.",
          evidence: [],
          verificationMethod: "AI_ASSISTED",
          recommendedAction: "Review the README and source manually, or configure NEBIUS_API_KEY and re-run the audit.",
          requiresHumanReview: true,
          humanReviewStatus: "PENDING",
        });
      }
    }
    const findings = [...det.findings, ...aiFindings];

    const job = planReproducibility({
      submissionId,
      commitSha: snapshot.commitSha,
      files: snapshot.files,
      contents: snapshot.contents,
    });
    await saveReproJobAsync(job);

    const durationSeconds = Math.round((Date.now() - started) / 100) / 10;
    const updated = await mutateSubmissionAsync(submissionId, (s) => {
      const r = s.auditRuns.find((x) => x.id === run.id);
      if (r) Object.assign(r, { stage: "COMPLETED", completedAt: new Date().toISOString(), durationSeconds });
      s.analyzedCommit = snapshot.commitSha;
      if (!ref) s.defaultBranch = snapshot.branch;
      const prev = s.auditRuns.find((x) => x.id !== run.id && x.stage === "COMPLETED");
      if (r && prev && s.latestFindings.length) {
        r.previousRunId = prev.id;
        r.changes = diffFindings(s.latestFindings, findings);
      }
      s.licenseName = snapshot.license?.name;
      s.licenseSpdx = snapshot.license?.spdxId;
      s.latestFindings = findings;
      s.stats = aggregateStats(findings);
      s.auditStatus = "AUDIT_COMPLETE";
      s.lastAuditedAt = new Date().toISOString();
      // Keep judge points; refresh provisional AI suggestions.
      const byId = new Map(s.rubricAssessments.map((a) => [a.criterionId, a]));
      for (const sug of ai.rubricSuggestions) {
        const a = byId.get(sug.criterionId) || { criterionId: sug.criterionId };
        a.suggestedPoints = sug.points;
        a.suggestedExplanation = sug.explanation;
        a.suggestedEvidenceIds = sug.evidenceIds;
        byId.set(sug.criterionId, a);
      }
      s.rubricAssessments = [...byId.values()];
    });

    await addAuditTrailAsync({
      submissionId,
      actor: "Audit engine",
      action: "AUDIT_COMPLETED",
      details: `Audited commit ${snapshot.commitSha.slice(0, 7)} against ${profile.name} v${profile.version}. ${findings.length} findings. AI analysis: ${ai.record.status}${ai.record.status === "COMPLETED" ? ` (${ai.record.model}, ${ai.record.totalTokens ?? "?"} tokens)` : ""}.`,
    });
    return updated!;
  } catch (err: any) {
    const message = err instanceof GithubError ? err.message : `Audit failed: ${String(err?.message || err)}`;
    await mutateSubmissionAsync(submissionId, (s) => {
      const r = s.auditRuns.find((x) => x.id === run.id);
      if (r) Object.assign(r, { stage: "FAILED", error: message, completedAt: new Date().toISOString() });
      s.auditStatus = "AUDIT_FAILED";
    });
    await addAuditTrailAsync({ submissionId, actor: "Audit engine", action: "AUDIT_FAILED", details: message });
    const status = err instanceof GithubError ? (err.code === "NOT_FOUND" ? 404 : err.code === "RATE_LIMITED" ? 429 : 502) : 500;
    throw new AuditRequestError(message, status);
  }
}
