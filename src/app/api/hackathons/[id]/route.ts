import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { deleteHackathonAsync, getHackathonByIdAsync, listSubmissionsAsync, updateHackathonAsync } from "@/lib/db-store";
import { verifySameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";

const PatchSchema = z.object({
  name: z.string().trim().min(3).max(120).optional(),
  tagline: z.string().trim().max(240).optional(),
  status: z.enum(["OPEN", "JUDGING", "CLOSED"]).optional(),
  deadline: z.string().trim().max(64).optional(),
  guidelines: z.array(z.string().trim().min(2).max(400)).max(20).optional(),
  platformUrl: z
    .string()
    .trim()
    .max(400)
    .refine((v) => !v || /^https?:\/\//i.test(v), "Platform URL must start with http(s)://")
    .optional(),
});

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const hackathon = await getHackathonByIdAsync(id);
  if (!hackathon) return NextResponse.json({ error: "Hackathon not found." }, { status: 404 });
  const submissions = (await listSubmissionsAsync()).filter((s) => s.hackathonId === hackathon.id);
  return NextResponse.json({ hackathon, submissions });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const originErr = verifySameOrigin(req);
  if (originErr) return NextResponse.json({ error: originErr }, { status: 403 });

  const { id } = await params;
  const body = await req.json().catch(() => null);
  const parsed = PatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues.map((i) => i.message).join("; ") }, { status: 400 });
  }

  const updated = await updateHackathonAsync(id, (h) => {
    if (parsed.data.name !== undefined) h.name = parsed.data.name;
    if (parsed.data.tagline !== undefined) h.tagline = parsed.data.tagline;
    if (parsed.data.status !== undefined) h.status = parsed.data.status;
    if (parsed.data.deadline !== undefined) h.deadline = parsed.data.deadline || undefined;
    if (parsed.data.guidelines !== undefined) h.guidelines = parsed.data.guidelines;
    if (parsed.data.platformUrl !== undefined) h.platformUrl = parsed.data.platformUrl || undefined;
  });
  if (!updated) return NextResponse.json({ error: "Hackathon not found." }, { status: 404 });
  return NextResponse.json({ hackathon: updated });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const originErr = verifySameOrigin(req);
  if (originErr) return NextResponse.json({ error: originErr }, { status: 403 });

  const { id } = await params;
  const ok = await deleteHackathonAsync(id);
  if (!ok) return NextResponse.json({ error: "Hackathon not found." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
