import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  addAuditTrailAsync,
  deleteSubmissionAsync,
  getProfileForSubmission,
  getSubmissionByIdAsync,
  listAuditTrailAsync,
  listReproJobsAsync,
  listRubrics,
  mutateSubmissionAsync,
} from "@/lib/db-store";
import { ALL_TRACKS, HackathonTrack } from "@/types";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const submission = await getSubmissionByIdAsync(id);
  if (!submission) return NextResponse.json({ error: "Submission not found" }, { status: 404 });
  const [auditTrail, reproducibilityJobs] = await Promise.all([listAuditTrailAsync(id), listReproJobsAsync(id)]);
  return NextResponse.json({
    submission,
    auditTrail,
    reproducibilityJobs,
    profile: getProfileForSubmission(submission),
    rubric: listRubrics()[0],
  });
}

const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^https?:\/\//i.test(v), "Must be an http(s) URL");

const PatchSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    tagline: z.string().trim().max(1000),
    demoUrl: optionalUrl,
    videoUrl: optionalUrl,
    track: z.enum(ALL_TRACKS as [HackathonTrack, ...HackathonTrack[]]),
  })
  .partial()
  .strict();

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const input = PatchSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: input.error.issues[0]?.message || "Invalid input" }, { status: 400 });

  const changes: string[] = [];
  const updated = await mutateSubmissionAsync(id, (s) => {
    for (const [key, value] of Object.entries(input.data)) {
      const v = value === "" ? undefined : value;
      if ((s as any)[key] !== v) {
        changes.push(`${key}: "${(s as any)[key] ?? ""}" → "${v ?? ""}"`);
        (s as any)[key] = v;
      }
    }
  });
  if (!updated) return NextResponse.json({ error: "Submission not found" }, { status: 404 });
  if (changes.length) {
    await addAuditTrailAsync({ submissionId: id, actor: "Participant", action: "SUBMISSION_UPDATED", details: changes.join("; ") });
  }
  return NextResponse.json({ submission: updated });
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  if (!(await deleteSubmissionAsync(id))) return NextResponse.json({ error: "Submission not found" }, { status: 404 });
  return NextResponse.json({ success: true });
}
