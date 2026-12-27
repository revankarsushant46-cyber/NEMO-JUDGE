import { NextRequest, NextResponse } from "next/server";
import { getHackathonByIdAsync, listHackathonsAsync } from "@/lib/db-store";
import { isPastDeadline, PORTAL_COOKIE_NAME, verifyPortalSession } from "@/lib/auth";
import { verifySameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";

const DEFAULT_DEMO_ID = "hack_nebius_nvidia_2026";

export async function GET(req: NextRequest) {
  const session = verifyPortalSession(req.cookies.get(PORTAL_COOKIE_NAME)?.value);
  const all = await listHackathonsAsync();

  // Always include the default Nebius x NVIDIA demo hackathon for showcase.
  const allowedIds = Array.from(
    new Set([
      ...(session?.allowedHackathonIds || []),
      ...(session?.hackathonId ? [session.hackathonId] : []),
      DEFAULT_DEMO_ID,
    ])
  );

  const joined = allowedIds
    .map((id) => all.find((h) => h.id === id))
    .filter((h): h is NonNullable<typeof h> => Boolean(h))
    .map((h) => ({
      id: h.id,
      name: h.name,
      platform: h.platform,
      isSample: Boolean(h.isSample),
      deadlinePassed: isPastDeadline(h.deadline),
    }));

  const activeId = session?.hackathonId || DEFAULT_DEMO_ID;
  const h = (await getHackathonByIdAsync(activeId)) || all.find((x) => x.id === DEFAULT_DEMO_ID);
  const publicHack = h
    ? {
        id: h.id,
        name: h.name,
        organizerName: h.organizerName,
        hackathonCode: session?.role === "organizer" || h.id === DEFAULT_DEMO_ID ? h.hackathonCode : undefined,
        platform: h.platform,
        platformUrl: h.platformUrl,
        mode: h.mode,
        deadline: h.deadline,
        deadlinePassed: isPastDeadline(h.deadline),
        isSample: Boolean(h.isSample),
      }
    : null;

  return NextResponse.json({
    active: Boolean(session),
    isDefaultDemo: !session,
    session: session
      ? {
          role: session.role,
          displayName: session.displayName,
          hackathonId: activeId,
          linkedEmail: session.linkedEmail,
        }
      : {
          role: "organizer",
          displayName: "Demo Showcase",
          hackathonId: DEFAULT_DEMO_ID,
        },
    hackathon: publicHack,
    joinedHackathons: joined,
  });
}

export async function DELETE(req: NextRequest) {
  const originErr = verifySameOrigin(req);
  if (originErr) return NextResponse.json({ error: originErr }, { status: 403 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(PORTAL_COOKIE_NAME, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return res;
}
