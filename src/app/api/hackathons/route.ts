import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createHackathon, getHackathons, getSubmissions, getRequirementProfiles } from "@/lib/db";
import { ALL_PLATFORMS, ALL_TRACKS, HackathonPlatform, HackathonTrack } from "@/types";
import { verifySameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";

const CreateHackathonSchema = z.object({
  name: z.string().trim().min(3).max(120),
  tagline: z.string().trim().max(240).optional().default(""),
  organizerName: z.string().trim().min(2).max(100),
  platform: z.enum(ALL_PLATFORMS as [HackathonPlatform, ...HackathonPlatform[]]).default("CUSTOM"),
  platformUrl: z
    .string()
    .trim()
    .max(400)
    .refine((v) => !v || /^https?:\/\//i.test(v), "Platform URL must start with http(s)://")
    .optional()
    .or(z.literal("").transform(() => undefined)),
  description: z.string().trim().max(1500).optional().default(""),
  guidelines: z.array(z.string().trim().min(2).max(400)).max(20).optional().default([]),
  deadline: z.string().trim().max(64).optional().or(z.literal("").transform(() => undefined)),
  tracks: z
    .array(z.enum(ALL_TRACKS as [HackathonTrack, ...HackathonTrack[]]))
    .min(1)
    .optional(),
  profileId: z.string().trim().max(80).optional(),
  status: z.enum(["OPEN", "JUDGING", "CLOSED"]).optional().default("OPEN"),
});

function toSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || `event-${Date.now()}`
  );
}

export async function GET() {
  const hackathons = getHackathons();
  const submissions = getSubmissions();
  const profiles = getRequirementProfiles();

  const enriched = hackathons.map((h) => {
    const subs = submissions.filter((s) => s.hackathonId === h.id);
    const auditedCount = subs.filter((s) => s.auditStatus === "AUDIT_COMPLETE").length;
    const reviewedCount = subs.filter((s) => s.evaluationStatus === "REVIEW_COMPLETE").length;
    const profile = profiles.find((p) => p.id === h.profileId);
    return {
      ...h,
      profileName: profile?.name ?? h.profileId,
      criteriaCount: profile?.criteria.length ?? 0,
      submissionCount: subs.length,
      auditedCount,
      reviewedCount,
    };
  });

  return NextResponse.json({ hackathons: enriched });
}

export async function POST(req: NextRequest) {
  const originErr = verifySameOrigin(req);
  if (originErr) return NextResponse.json({ error: originErr }, { status: 403 });

  const body = await req.json().catch(() => null);
  const parsed = CreateHackathonSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") },
      { status: 400 }
    );
  }

  const profiles = getRequirementProfiles();
  const profileId =
    parsed.data.profileId && profiles.some((p) => p.id === parsed.data.profileId)
      ? parsed.data.profileId
      : profiles[0]?.id || "prof_nebius_nvidia_2026";

  const created = createHackathon({
    slug: `${toSlug(parsed.data.name)}-${Math.random().toString(36).slice(2, 5)}`,
    name: parsed.data.name,
    tagline: parsed.data.tagline,
    organizerName: parsed.data.organizerName,
    platform: parsed.data.platform,
    platformUrl: parsed.data.platformUrl,
    description: parsed.data.description,
    guidelines: parsed.data.guidelines,
    deadline: parsed.data.deadline,
    tracks: parsed.data.tracks || ALL_TRACKS,
    profileId,
    status: parsed.data.status,
    isSample: false,
  });

  return NextResponse.json({ hackathon: created }, { status: 201 });
}
