import { NextRequest, NextResponse } from "next/server";
import { getHackathonById } from "@/lib/db";
import { isPastDeadline, PORTAL_COOKIE_NAME, verifyPortalSession } from "@/lib/auth";
import { verifySameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = verifyPortalSession(req.cookies.get(PORTAL_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ active: false, session: null, hackathon: null });
  }
  const h = session.hackathonId ? getHackathonById(session.hackathonId) : undefined;
  const publicHack = h
    ? {
        id: h.id,
        name: h.name,
        organizerName: h.organizerName,
        hackathonCode: session.role === "organizer" ? h.hackathonCode : undefined,
        platform: h.platform,
        platformUrl: h.platformUrl,
        mode: h.mode,
        deadline: h.deadline,
        deadlinePassed: isPastDeadline(h.deadline),
        isSample: Boolean(h.isSample),
      }
    : null;

  return NextResponse.json({
    active: true,
    session: {
      role: session.role,
      displayName: session.displayName,
      hackathonId: session.hackathonId,
      linkedEmail: session.linkedEmail,
    },
    hackathon: publicHack,
  });
}

export async function DELETE(req: NextRequest) {
  const originErr = verifySameOrigin(req);
  if (originErr) return NextResponse.json({ error: originErr }, { status: 403 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(PORTAL_COOKIE_NAME, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return res;
}
