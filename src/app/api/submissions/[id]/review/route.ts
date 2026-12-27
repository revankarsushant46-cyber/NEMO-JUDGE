import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { addAuditTrailAsync, listRubrics, mutateSubmissionAsync } from "@/lib/db-store";
import { checkRateLimit, clientIp, rateLimitMessage } from "@/lib/rate-limit";
import { verifySameOrigin } from "@/lib/security";

// No authentication exists yet (see README "Known limitations"): the reviewer
// name is self-declared and recorded as such in the audit trail.
const reviewer = z.string().trim().min(1).max(80);

const ReviewSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("finding"),
    reviewer,
    findingId: z.string().max(40),
    decision: z.enum(["ACCEPTED", "REJECTED", "UNRESOLVED", "NEEDS_EVIDENCE", "PENDING"]),
    note: z.string().trim().max(2000).optional(),
  }),
  z.object({
    type: z.literal("rubric"),
    reviewer,
    criterionId: z.string().max(20),
    points: z.number().min(0).max(100).nullable(),
    note: z.string().trim().max(2000).optional(),
  }),
  z.object({ type: z.literal("notes"), reviewer, notes: z.string().max(10000) }),
  z.object({ type: z.literal("status"), reviewer, status: z.enum(["NOT_EVALUATED", "IN_REVIEW", "REVIEW_COMPLETE"]) }),
]);

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const originErr = verifySameOrigin(req);
  if (originErr) return NextResponse.json({ error: originErr }, { status: 403 });
  const wait = checkRateLimit("review", clientIp(req));
  if (wait) return NextResponse.json({ error: rateLimitMessage(wait) }, { status: 429, headers: { "Retry-After": String(wait) } });
  const { id } = await params;
  const parsed = ReviewSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues.map((i) => i.message).join("; ") }, { status: 400 });
  }
  const input = parsed.data;
  if (input.type === "finding" && (input.decision === "REJECTED" || input.decision === "NEEDS_EVIDENCE") && !input.note) {
    return NextResponse.json({ error: "A note is required when rejecting a finding or requesting evidence." }, { status: 400 });
  }

  let trail: { action: string; details: string; previousValue?: string; newValue?: string } | null = null;
  let error: string | null = null;

  const updated = await mutateSubmissionAsync(id, (s) => {
    if (input.type === "finding") {
      const f = s.latestFindings.find((x) => x.id === input.findingId);
      if (!f) return void (error = "Finding not found.");
      const prev = f.humanReviewStatus;
      f.humanReviewStatus = input.decision;
      f.humanReviewNote = input.note || undefined;
      f.reviewedBy = input.reviewer;
      f.reviewedAt = new Date().toISOString();
      trail = {
        action: `FINDING_${input.decision}`,
        details: `${f.id} (${f.title})${input.note ? ` — ${input.note}` : ""}`,
        previousValue: prev,
        newValue: input.decision,
      };
    } else if (input.type === "rubric") {
      const criterion = listRubrics()[0]?.criteria.find((c) => c.id === input.criterionId);
      if (!criterion) return void (error = "Rubric criterion not found.");
      if (input.points !== null && input.points > criterion.maxPoints) {
        return void (error = `Points must be between 0 and ${criterion.maxPoints}.`);
      }
      let a = s.rubricAssessments.find((x) => x.criterionId === input.criterionId);
      if (!a) {
        a = { criterionId: input.criterionId };
        s.rubricAssessments.push(a);
      }
      const prev = a.judgePoints;
      a.judgePoints = input.points === null ? undefined : input.points;
      if (input.note !== undefined) a.judgeNote = input.note;
      if (s.evaluationStatus === "NOT_EVALUATED") s.evaluationStatus = "IN_REVIEW";
      trail = {
        action: "RUBRIC_SCORED",
        details: `${criterion.name}${input.note ? ` — ${input.note}` : ""}`,
        previousValue: prev === undefined ? "not assessed" : String(prev),
        newValue: a.judgePoints === undefined ? "not assessed" : String(a.judgePoints),
      };
    } else if (input.type === "notes") {
      s.judgeNotes = input.notes;
      trail = { action: "NOTES_UPDATED", details: `Review notes updated (${input.notes.length} characters).` };
    } else {
      const prev = s.evaluationStatus;
      s.evaluationStatus = input.status;
      trail = { action: "REVIEW_STATUS_CHANGED", details: "Review status changed.", previousValue: prev, newValue: input.status };
    }
  });

  if (!updated) return NextResponse.json({ error: "Submission not found" }, { status: 404 });
  if (error) return NextResponse.json({ error }, { status: 400 });
  if (trail) await addAuditTrailAsync({ submissionId: id, actor: input.reviewer, ...(trail as any) });
  return NextResponse.json({ submission: updated });
}
