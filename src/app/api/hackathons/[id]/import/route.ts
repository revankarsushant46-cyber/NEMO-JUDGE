import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSubmissionAsync, findSubmissionByRepoAsync, getHackathonByIdAsync } from "@/lib/db-store";
import { fetchRepoMetadata, GithubError, parseGithubUrl } from "@/lib/github";
import { ALL_TRACKS, HackathonTrack } from "@/types";
import { verifySameOrigin } from "@/lib/security";

export const maxDuration = 60;

const optionalHttpUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => !v || /^https?:\/\//i.test(v), "Must start with http(s)://")
  .optional()
  .or(z.literal("").transform(() => undefined));

const ImportRowSchema = z.object({
  repoUrl: z.string().trim().min(1).max(300),
  name: z.string().trim().max(120).optional(),
  teamName: z.string().trim().max(120).optional(),
  track: z.enum(ALL_TRACKS as [HackathonTrack, ...HackathonTrack[]]).optional(),
  demoUrl: optionalHttpUrl,
  videoUrl: optionalHttpUrl,
  externalSubmissionUrl: optionalHttpUrl,
  submittedByEmail: z.string().trim().email().max(160).optional().or(z.literal("").transform(() => undefined)),
});

const ImportPayloadSchema = z.object({
  rows: z.array(ImportRowSchema).min(1).max(50),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const originErr = verifySameOrigin(req);
  if (originErr) return NextResponse.json({ error: originErr }, { status: 403 });

  const { id } = await params;
  const hackathon = await getHackathonByIdAsync(id);
  if (!hackathon) return NextResponse.json({ error: "Hackathon not found." }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = ImportPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") },
      { status: 400 }
    );
  }

  const results: { row: number; repoUrl: string; status: "added" | "duplicate" | "error"; id?: string; message: string }[] = [];
  let added = 0;
  let duplicate = 0;
  let errors = 0;

  for (let i = 0; i < parsed.data.rows.length; i++) {
    const row = parsed.data.rows[i];
    const urlInfo = parseGithubUrl(row.repoUrl);
    if (!urlInfo.isValid) {
      errors++;
      results.push({ row: i + 1, repoUrl: row.repoUrl, status: "error", message: urlInfo.error || "Invalid GitHub URL" });
      continue;
    }

    const existing = await findSubmissionByRepoAsync(urlInfo.owner, urlInfo.repo, hackathon.id);
    if (existing) {
      duplicate++;
      results.push({ row: i + 1, repoUrl: row.repoUrl, status: "duplicate", id: existing.id, message: "Already in this hackathon" });
      continue;
    }

    try {
      const meta = await fetchRepoMetadata(urlInfo.owner, urlInfo.repo);
      if (meta.isPrivate) {
        errors++;
        results.push({ row: i + 1, repoUrl: row.repoUrl, status: "error", message: "Repository is private" });
        continue;
      }
      const created = await createSubmissionAsync({
        isDemo: false,
        hackathonId: hackathon.id,
        profileId: hackathon.profileId,
        name: row.name || meta.name,
        teamName: row.teamName,
        tagline: meta.description || "",
        repoUrl: `https://github.com/${urlInfo.owner}/${urlInfo.repo}`,
        owner: urlInfo.owner,
        repo: urlInfo.repo,
        defaultBranch: urlInfo.branch || meta.defaultBranch,
        track: row.track && hackathon.tracks.includes(row.track) ? row.track : hackathon.tracks[0] || "CODING_AGENTIC_ENGINEERING",
        claimedTechnologies: [],
        demoUrl: row.demoUrl,
        videoUrl: row.videoUrl,
        externalSubmissionUrl: row.externalSubmissionUrl,
        submittedByEmail: row.submittedByEmail,
        submittedVia: hackathon.platform,
        licenseName: meta.license?.name,
        licenseSpdx: meta.license?.spdxId,
        auditStatus: "NEVER_AUDITED",
        latestFindings: [],
        auditRuns: [],
        rubricAssessments: [],
        evaluationStatus: "NOT_EVALUATED",
      });
      added++;
      results.push({ row: i + 1, repoUrl: row.repoUrl, status: "added", id: created.id, message: `${created.owner}/${created.repo}` });
    } catch (err: any) {
      errors++;
      const msg = err instanceof GithubError ? err.message : "Could not fetch repository metadata.";
      results.push({ row: i + 1, repoUrl: row.repoUrl, status: "error", message: msg });
    }
  }

  return NextResponse.json({
    summary: { total: parsed.data.rows.length, added, duplicate, errors },
    results,
  });
}
