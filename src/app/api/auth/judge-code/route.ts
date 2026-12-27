import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getHackathonByIdAsync, updateHackathonAsync } from "@/lib/db-store";
import { generateOneTimePin, hashAccessSecret, PORTAL_COOKIE_NAME, verifyPortalSession } from "@/lib/auth";
import { verifySameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";

const CreateSchema = z.object({
  label: z.string().trim().max(80).optional(),
  ttlHours: z.number().min(1).max(168).optional().default(24),
});

function requireOrganizer(req: NextRequest) {
  const session = verifyPortalSession(req.cookies.get(PORTAL_COOKIE_NAME)?.value);
  if (!session || session.role !== "organizer" || !session.hackathonId) {
    return null;
  }
  return session;
}

export async function GET(req: NextRequest) {
  const session = requireOrganizer(req);
  if (!session) return NextResponse.json({ error: "Organizer access required." }, { status: 403 });

  const h = await getHackathonByIdAsync(session.hackathonId!);
  if (!h) return NextResponse.json({ error: "Hackathon not found." }, { status: 404 });

  return NextResponse.json({
    hackathonCode: h.hackathonCode,
    hackathonName: h.name,
    codes: (h.judgeCodes || []).map((c) => ({
      hint: c.hint,
      label: c.label,
      createdAt: c.createdAt,
      expiresAt: c.expiresAt,
      usedAt: c.usedAt,
      usedBy: c.usedBy,
      status: c.usedAt ? "USED" : Date.parse(c.expiresAt) <= Date.now() ? "EXPIRED" : "ACTIVE",
    })),
  });
}

export async function POST(req: NextRequest) {
  const originErr = verifySameOrigin(req);
  if (originErr) return NextResponse.json({ error: originErr }, { status: 403 });

  const session = requireOrganizer(req);
  if (!session) return NextResponse.json({ error: "Only the hackathon organizer can generate one-time Judge PINs." }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const parsed = CreateSchema.safeParse(body);
  const label = parsed.success ? parsed.data.label : undefined;
  const ttlHours = parsed.success ? parsed.data.ttlHours : 24;

  const pin = generateOneTimePin();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlHours * 3600 * 1000).toISOString();

  const updated = await updateHackathonAsync(session.hackathonId!, (h) => {
    if (!Array.isArray(h.judgeCodes)) h.judgeCodes = [];
    h.judgeCodes.unshift({
      codeHash: hashAccessSecret(pin),
      hint: `${pin.slice(0, 4)}-****`,
      label,
      createdAt: now.toISOString(),
      expiresAt,
    });
    h.judgeCodes = h.judgeCodes.slice(0, 50);
  });

  if (!updated) return NextResponse.json({ error: "Hackathon not found." }, { status: 404 });

  return NextResponse.json({
    hackathonCode: updated.hackathonCode,
    oneTimePin: pin,
    expiresAt,
    label,
  });
}
