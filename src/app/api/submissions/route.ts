import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSubmissionAsync, findSubmissionByRepoAsync, listSubmissionsAsync } from "@/lib/db-store";
import { parseGithubUrl, fetchRepoMetadata, GithubError } from "@/lib/github";
import { ALL_PLATFORMS, ALL_TRACKS, HackathonPlatform, HackathonTrack } from "@/types";
import { checkRateLimit, clientIp, rateLimitMessage } from "@/lib/rate-limit";
import { verifySameOrigin } from "@/lib/security";

const httpUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => /^https?:\/\//i.test(v), "Must be an http(s) URL")
  .optional()
  .or(z.literal("").transform(() => undefined));

const CreateSchema = z.object({
  repoUrl: z.string().trim().min(1).max(300),
  track: z.enum(ALL_TRACKS as [HackathonTrack, ...HackathonTrack[]]),
  name: z.string().trim().max(120).optional(),
  tagline: z.string().trim().max(1000).optional(),
  demoUrl: httpUrl,
  videoUrl: httpUrl,
  claimedTechnologies: z.array(z.string().trim().max(60)).max(20).optional(),
  profileId: z.enum(["prof_nebius_nvidia_2026", "prof_oss_readiness"]).optional(),
  hackathonId: z.string().trim().max(80).optional(),
  teamName: z.string().trim().max(120).optional(),
  submittedByEmail: z.string().trim().email().max(160).optional().or(z.literal("").transform(() => undefined)),
  submittedVia: z.enum(ALL_PLATFORMS as [HackathonPlatform, ...HackathonPlatform[]]).optional(),
  externalSubmissionUrl: httpUrl,
});

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const track = searchParams.get("track");
  const status = searchParams.get("status");
  const hackathonId = searchParams.get("hackathonId");
  const search = searchParams.get("search")?.toLowerCase();

  let submissions = await listSubmissionsAsync();
  if (hackathonId && hackathonId !== "ALL") submissions = submissions.filter((s) => s.hackathonId === hackathonId);
  if (track && track !== "ALL") submissions = submissions.filter((s) => s.track === track);
  if (status && status !== "ALL") submissions = submissions.filter((s) => s.auditStatus === status);
  if (search) {
    submissions = submissions.filter(
      (s) => s.name.toLowerCase().includes(search) || `${s.owner}/${s.repo}`.toLowerCase().includes(search)
    );
  }
  return NextResponse.json({ submissions });
}

export async function POST(req: NextRequest) {
  const originErr = verifySameOrigin(req);
  if (originErr) return NextResponse.json({ error: originErr }, { status: 403 });
  const wait = checkRateLimit("create", clientIp(req));
  if (wait) return NextResponse.json({ error: rateLimitMessage(wait) }, { status: 429, headers: { "Retry-After": String(wait) } });
  const body = await req.json().catch(() => null);
  const input = CreateSchema.safeParse(body);
  if (!input.success) {
    return NextResponse.json({ error: input.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") }, { status: 400 });
  }
  const parsed = parseGithubUrl(input.data.repoUrl);
  if (!parsed.isValid) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const existing = await findSubmissionByRepoAsync(parsed.owner, parsed.repo, input.data.hackathonId);
  if (existing) {
    return NextResponse.json(
      { error: `${parsed.owner}/${parsed.repo} is already registered.`, submissionId: existing.id },
      { status: 409 }
    );
  }

  try {
    const meta = await fetchRepoMetadata(parsed.owner, parsed.repo);
    if (meta.isPrivate) {
      return NextResponse.json({ error: "Private repositories are not supported yet. Make the repository public." }, { status: 400 });
    }
    const submission = await createSubmissionAsync({
      isDemo: false,
      name: input.data.name || meta.name,
      tagline: input.data.tagline || meta.description || "",
      repoUrl: `https://github.com/${parsed.owner}/${parsed.repo}`,
      owner: parsed.owner,
      repo: parsed.repo,
      defaultBranch: parsed.branch || meta.defaultBranch,
      track: input.data.track,
      profileId: input.data.profileId,
      hackathonId: input.data.hackathonId,
      teamName: input.data.teamName,
      submittedByEmail: input.data.submittedByEmail,
      submittedVia: input.data.submittedVia,
      externalSubmissionUrl: input.data.externalSubmissionUrl,
      claimedTechnologies: input.data.claimedTechnologies || [],
      demoUrl: input.data.demoUrl,
      videoUrl: input.data.videoUrl,
      licenseName: meta.license?.name,
      licenseSpdx: meta.license?.spdxId,
      auditStatus: "NEVER_AUDITED",
      latestFindings: [],
      auditRuns: [],
      rubricAssessments: [],
      evaluationStatus: "NOT_EVALUATED",
    });
    return NextResponse.json({ submission }, { status: 201 });
  } catch (err: any) {
    if (err instanceof GithubError) {
      const status = err.code === "NOT_FOUND" ? 404 : err.code === "RATE_LIMITED" ? 429 : 502;
      return NextResponse.json({ error: err.message }, { status });
    }
    return NextResponse.json({ error: "Could not create the submission." }, { status: 500 });
  }
}
