import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSubmissionAsync, findSubmissionByRepoAsync, getHackathonByIdAsync, mutateSubmissionAsync } from "@/lib/db-store";
import { executeSubmissionAudit, AuditRequestError } from "@/lib/audit-engine";
import { fetchRepoMetadata, GithubError, parseGithubUrl } from "@/lib/github";
import { checkGlobalDailyAiBudget, checkRateLimit, clientIp, rateLimitMessage } from "@/lib/rate-limit";
import { getNebiusConfig } from "@/lib/nebius-nemotron";
import { verifySameOrigin } from "@/lib/security";
import { isPastDeadline } from "@/lib/auth";
import { ALL_PLATFORMS, ALL_TRACKS, ConnectedAccount, HackathonPlatform, HackathonTrack } from "@/types";

export const maxDuration = 120;

const optionalHttpUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => !v || /^https?:\/\//i.test(v), "Must start with http(s)://")
  .optional()
  .or(z.literal("").transform(() => undefined));

const CheckSchema = z.object({
  hackathonId: z.string().trim().min(1).max(80),
  repoUrl: z.string().trim().min(1).max(300),
  teamName: z.string().trim().max(120).optional(),
  track: z.enum(ALL_TRACKS as [HackathonTrack, ...HackathonTrack[]]).optional(),
  demoUrl: optionalHttpUrl,
  videoUrl: optionalHttpUrl,
  submittedByEmail: z.string().trim().email().max(160).optional().or(z.literal("").transform(() => undefined)),
  linkedEmail: z.string().trim().email().max(160).optional().or(z.literal("").transform(() => undefined)),
  linkedAccounts: z
    .array(
      z.object({
        provider: z.enum(["GMAIL", "GITHUB", "DEVPOST", "DORAHACKS", "DEVFOLIO", "MLH", "LUMA"]),
        handle: z.string().trim().min(1).max(200),
        url: z.string().trim().max(400).optional(),
        mode: z.enum(["verified-public", "profile-link", "email-link", "oauth"]),
        connectedAt: z.string().max(64),
      })
    )
    .max(10)
    .optional(),
  submittedVia: z.enum(ALL_PLATFORMS as [HackathonPlatform, ...HackathonPlatform[]]).optional(),
  externalSubmissionUrl: optionalHttpUrl,
});

/**
 * Participant self-check endpoint.
 * Runs the real deterministic + Nemotron audit engine against the chosen hackathon's
 * guidelines, returning warnings and suggested corrections WITHOUT exposing private
 * judge scores, judge notes, or internal review trails.
 */
export async function POST(req: NextRequest) {
  const originErr = verifySameOrigin(req);
  if (originErr) return NextResponse.json({ error: originErr }, { status: 403 });

  const wait = checkRateLimit("audit", clientIp(req));
  if (wait) return NextResponse.json({ error: rateLimitMessage(wait) }, { status: 429, headers: { "Retry-After": String(wait) } });

  const body = await req.json().catch(() => null);
  const parsed = CheckSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") },
      { status: 400 }
    );
  }

  const hackathon = await getHackathonByIdAsync(parsed.data.hackathonId);
  if (!hackathon) return NextResponse.json({ error: "Selected hackathon was not found." }, { status: 404 });

  const urlInfo = parseGithubUrl(parsed.data.repoUrl);
  if (!urlInfo.isValid) return NextResponse.json({ error: urlInfo.error || "Invalid GitHub URL." }, { status: 400 });

  if (getNebiusConfig().isConfigured) {
    const budget = checkGlobalDailyAiBudget();
    if (!budget.allowed) {
      return NextResponse.json(
        { error: `Daily AI audit budget reached (${budget.used}/${budget.limit}). Resets at 00:00 UTC.` },
        { status: 429 }
      );
    }
  }

  try {
    let sub = await findSubmissionByRepoAsync(urlInfo.owner, urlInfo.repo, hackathon.id);
    const chosenTrack =
      parsed.data.track && hackathon.tracks.includes(parsed.data.track)
        ? parsed.data.track
        : hackathon.tracks[0] || "CODING_AGENTIC_ENGINEERING";

    const isLate = isPastDeadline(hackathon.deadline);
    const linkedEmail = parsed.data.linkedEmail || parsed.data.submittedByEmail;
    const linkedAccounts = (parsed.data.linkedAccounts || []) as ConnectedAccount[];

    if (!sub) {
      const meta = await fetchRepoMetadata(urlInfo.owner, urlInfo.repo);
      if (meta.isPrivate) {
        return NextResponse.json({ error: "Private repositories cannot be scanned yet. Please make the repo public." }, { status: 400 });
      }
      sub = await createSubmissionAsync({
        isDemo: false,
        hackathonId: hackathon.id,
        profileId: hackathon.profileId,
        name: meta.name,
        teamName: parsed.data.teamName,
        tagline: meta.description || "",
        repoUrl: `https://github.com/${urlInfo.owner}/${urlInfo.repo}`,
        owner: urlInfo.owner,
        repo: urlInfo.repo,
        defaultBranch: urlInfo.branch || meta.defaultBranch,
        track: chosenTrack,
        claimedTechnologies: [],
        demoUrl: parsed.data.demoUrl,
        videoUrl: parsed.data.videoUrl,
        submittedByEmail: linkedEmail,
        linkedEmail,
        linkedAccounts,
        isLate,
        submittedVia: parsed.data.submittedVia || hackathon.platform,
        externalSubmissionUrl: parsed.data.externalSubmissionUrl,
        licenseName: meta.license?.name,
        licenseSpdx: meta.license?.spdxId,
        auditStatus: "NEVER_AUDITED",
        latestFindings: [],
        auditRuns: [],
        rubricAssessments: [],
        evaluationStatus: "NOT_EVALUATED",
      });
    } else {
      await mutateSubmissionAsync(sub.id, (s) => {
        s.track = chosenTrack;
        s.isLate = isLate;
        if (parsed.data.teamName !== undefined) s.teamName = parsed.data.teamName || undefined;
        if (parsed.data.demoUrl !== undefined) s.demoUrl = parsed.data.demoUrl || undefined;
        if (parsed.data.videoUrl !== undefined) s.videoUrl = parsed.data.videoUrl || undefined;
        if (linkedEmail) {
          s.linkedEmail = linkedEmail;
          s.submittedByEmail = linkedEmail;
        }
        if (linkedAccounts.length > 0) s.linkedAccounts = linkedAccounts;
        if (parsed.data.externalSubmissionUrl !== undefined) s.externalSubmissionUrl = parsed.data.externalSubmissionUrl || undefined;
        if (parsed.data.submittedVia) s.submittedVia = parsed.data.submittedVia;
      });
    }

    const audited = await executeSubmissionAudit(sub.id, urlInfo.branch);
    const applicable = audited.stats?.requirementsApplicable || 0;
    const verified = audited.stats?.requirementsVerified || 0;
    const readinessPercent = applicable > 0 ? Math.round((verified / applicable) * 100) : null;
    const lastRun = audited.auditRuns[0];

    const warnings = audited.latestFindings
      .filter((f) => f.status !== "VERIFIED" && f.status !== "NOT_APPLICABLE")
      .map((f) => ({
        criterionId: f.criterionId,
        title: f.title,
        status: f.status,
        severity: f.severity,
        summary: f.summary,
        suggestedFix: f.recommendedAction,
        verificationMethod: f.verificationMethod,
        evidenceLocations: f.evidence
          .filter((e) => e.filePath)
          .slice(0, 4)
          .map((e) => `${e.filePath}${e.startLine ? `:${e.startLine}` : ""}`),
      }));

    const passedChecks = audited.latestFindings
      .filter((f) => f.status === "VERIFIED")
      .map((f) => ({
        criterionId: f.criterionId,
        title: f.title,
        verificationMethod: f.verificationMethod,
        summary: f.summary,
      }));

    return NextResponse.json({
      result: {
        submissionId: audited.id,
        hackathonName: hackathon.name,
        repoUrl: audited.repoUrl,
        commitSha: audited.analyzedCommit,
        isLate: Boolean(audited.isLate),
        deadline: hackathon.deadline,
        linkedEmail: audited.linkedEmail,
        readinessPercent,
        stats: audited.stats,
        warnings,
        passedChecks,
        aiSummary: lastRun?.ai
          ? {
              status: lastRun.ai.status,
              model: lastRun.ai.model,
              overallAssessment: lastRun.ai.overallAssessment,
              discrepancies: lastRun.ai.discrepancies || [],
              questionsToPrepare: lastRun.ai.judgeQuestions || [],
              reason: lastRun.ai.reason,
            }
          : null,
      },
    });
  } catch (err: any) {
    if (err instanceof GithubError) {
      const status = err.code === "NOT_FOUND" ? 404 : err.code === "RATE_LIMITED" ? 429 : 502;
      return NextResponse.json({ error: err.message }, { status });
    }
    if (err instanceof AuditRequestError) {
      return NextResponse.json({ error: err.message }, { status: err.httpStatus });
    }
    return NextResponse.json({ error: err?.message || "Self-check audit failed." }, { status: 500 });
  }
}
