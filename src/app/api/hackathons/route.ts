import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createHackathonAsync, listHackathonsAsync, listProfiles, listSubmissionsAsync } from "@/lib/db-store";
import {
  generateHackathonCode,
  generateOneTimePin,
  hashAccessSecret,
  isPastDeadline,
  isSecureRequest,
  PORTAL_COOKIE_NAME,
  signPortalSession,
  verifyPortalSession,
} from "@/lib/auth";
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
  mode: z.enum(["PRE_REGISTERED", "IMPORT_ONLY"]).optional().default("PRE_REGISTERED"),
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
  const [hackathons, submissions] = await Promise.all([listHackathonsAsync(), listSubmissionsAsync()]);
  const profiles = listProfiles();

  const enriched = hackathons.map((h) => {
    const subs = submissions.filter((s) => s.hackathonId === h.id);
    const auditedCount = subs.filter((s) => s.auditStatus === "AUDIT_COMPLETE").length;
    const reviewedCount = subs.filter((s) => s.evaluationStatus === "REVIEW_COMPLETE").length;
    const lateCount = subs.filter((s) => s.isLate).length;
    const profile = profiles.find((p) => p.id === h.profileId);
    const deadlinePassed = isPastDeadline(h.deadline);
    // Strip secrets/hashes before returning to client
    const { organizerSecretHash: _s, judgeCodes: _j, ...publicHack } = h;
    return {
      ...publicHack,
      profileName: profile?.name ?? h.profileId,
      criteriaCount: profile?.criteria.length ?? 0,
      submissionCount: subs.length,
      auditedCount,
      reviewedCount,
      lateCount,
      deadlinePassed,
      acceptingStatus: deadlinePassed ? "PAST_DEADLINE" : "ACCEPTING",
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

  const profiles = listProfiles();
  const profileId =
    parsed.data.profileId && profiles.some((p) => p.id === parsed.data.profileId)
      ? parsed.data.profileId
      : profiles[0]?.id || "prof_nebius_nvidia_2026";

  const hackathonCode = generateHackathonCode();
  const organizerSecret = generateOneTimePin("ORG");

  const created = await createHackathonAsync({
    slug: `${toSlug(parsed.data.name)}-${Math.random().toString(36).slice(2, 5)}`,
    hackathonCode,
    organizerSecretHash: hashAccessSecret(organizerSecret),
    judgeCodes: [],
    mode: parsed.data.mode,
    sourceType: "organizer-registered",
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
    status: isPastDeadline(parsed.data.deadline) ? "JUDGING" : "OPEN",
    isSample: false,
  });

  const { organizerSecretHash: _s, judgeCodes: _j, ...publicHack } = created;
  const prev = verifyPortalSession(req.cookies.get(PORTAL_COOKIE_NAME)?.value);
  const allowedHackathonIds = Array.from(
    new Set([created.id, ...(prev?.allowedHackathonIds || []), ...(prev?.hackathonId ? [prev.hackathonId] : [])])
  );
  const portalToken = signPortalSession({
    role: "organizer",
    hackathonId: created.id,
    allowedHackathonIds,
    displayName: parsed.data.organizerName,
  });

  const res = NextResponse.json(
    {
      hackathon: publicHack,
      // Returned ONCE on creation — only SHA-256 hash is persisted.
      credentials: {
        hackathonCode,
        organizerSecret,
      },
    },
    { status: 201 }
  );
  res.cookies.set(PORTAL_COOKIE_NAME, portalToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(req),
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}
