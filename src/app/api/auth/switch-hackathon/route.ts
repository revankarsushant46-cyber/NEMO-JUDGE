import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getHackathonByIdAsync } from "@/lib/db-store";
import { isSecureRequest, PORTAL_COOKIE_NAME, signPortalSession, verifyPortalSession } from "@/lib/auth";
import { verifySameOrigin } from "@/lib/security";

const DEFAULT_DEMO_ID = "hack_nebius_nvidia_2026";
const Schema = z.object({ hackathonId: z.string().trim().min(1).max(80) });

/** Switches the active hackathon among the judge's joined hackathons (plus the default demo event). */
export async function POST(req: NextRequest) {
  const originErr = verifySameOrigin(req);
  if (originErr) return NextResponse.json({ error: originErr }, { status: 403 });

  const body = await req.json().catch(() => null);
  const parsed = Schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid hackathonId." }, { status: 400 });

  const target = await getHackathonByIdAsync(parsed.data.hackathonId);
  if (!target) return NextResponse.json({ error: "Hackathon not found." }, { status: 404 });

  const prev = verifyPortalSession(req.cookies.get(PORTAL_COOKIE_NAME)?.value);
  const allowed = new Set([
    DEFAULT_DEMO_ID,
    ...(prev?.allowedHackathonIds || []),
    ...(prev?.hackathonId ? [prev.hackathonId] : []),
  ]);

  if (!allowed.has(target.id)) {
    return NextResponse.json({ error: "Verify access with the Hackathon Code & Judge PIN first." }, { status: 403 });
  }

  const token = signPortalSession({
    role: prev?.role || "organizer",
    hackathonId: target.id,
    allowedHackathonIds: Array.from(allowed),
    displayName: prev?.displayName || "Demo Showcase",
    linkedEmail: prev?.linkedEmail,
  });

  const res = NextResponse.json({ ok: true, hackathonId: target.id, name: target.name });
  res.cookies.set(PORTAL_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(req),
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}
