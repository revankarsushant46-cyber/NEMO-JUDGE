import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getHackathonByCode, updateHackathon } from "@/lib/db";
import {
  hashAccessSecret,
  isSecureRequest,
  PORTAL_COOKIE_NAME,
  signPortalSession,
  verifyAccessSecret,
  verifyPortalSession,
} from "@/lib/auth";
import { verifySameOrigin } from "@/lib/security";

const Schema = z.object({
  hackathonCode: z.string().trim().min(4).max(32),
  accessCode: z.string().trim().min(4).max(64),
  displayName: z.string().trim().min(2).max(80),
});

/**
 * Step 2 of 2-step Organizer/Judge verification.
 * Accepts either:
 *  - Organizer Master Secret (creator access, can issue Judge PINs), OR
 *  - Single-use, unexpired Judge Invite Code issued by the organizer (atomically consumed on use).
 * Public-catalog sample events (no organizerSecretHash) allow preview entry only when accessCode === "DEMO-JUDGE".
 */
export async function POST(req: NextRequest) {
  const originErr = verifySameOrigin(req);
  if (originErr) return NextResponse.json({ error: originErr }, { status: 403 });

  const body = await req.json().catch(() => null);
  const parsed = Schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter Hackathon Code, Passcode, and your name." }, { status: 400 });
  }

  const h = getHackathonByCode(parsed.data.hackathonCode);
  if (!h) {
    return NextResponse.json({ error: "Hackathon not found." }, { status: 404 });
  }

  let grantedRole: "organizer" | "judge" | null = null;

  // 1. Check Organizer Master Secret
  if (h.organizerSecretHash && verifyAccessSecret(parsed.data.accessCode, h.organizerSecretHash)) {
    grantedRole = "organizer";
  } else if (h.isSample && !h.organizerSecretHash && parsed.data.accessCode.trim().toUpperCase() === "DEMO-JUDGE") {
    // Public catalog sample preview room (explicitly labeled sample, no real organizer secret)
    grantedRole = "organizer";
  } else {
    // 2. Check single-use, unexpired Judge Invite Code (atomically consume on match)
    const candidateHash = hashAccessSecret(parsed.data.accessCode);
    const nowMs = Date.now();
    let matched = false;
    updateHackathon(h.id, (doc) => {
      const slot = (doc.judgeCodes || []).find(
        (c) => !c.usedAt && Date.parse(c.expiresAt) > nowMs && c.codeHash === candidateHash
      );
      if (slot) {
        slot.usedAt = new Date(nowMs).toISOString();
        slot.usedBy = parsed.data.displayName;
        matched = true;
      }
    });
    if (matched) grantedRole = "judge";
  }

  if (!grantedRole) {
    return NextResponse.json(
      { error: "Invalid, expired, or already-used Step-2 passcode. Ask the organizer for a fresh one-time code." },
      { status: 401 }
    );
  }

  const prev = verifyPortalSession(req.cookies.get(PORTAL_COOKIE_NAME)?.value);
  const allowedHackathonIds = Array.from(
    new Set([h.id, ...(prev?.allowedHackathonIds || []), ...(prev?.hackathonId ? [prev.hackathonId] : [])])
  );
  const token = signPortalSession({
    role: grantedRole,
    hackathonId: h.id,
    allowedHackathonIds,
    displayName: parsed.data.displayName,
  });

  const res = NextResponse.json({
    ok: true,
    role: grantedRole,
    hackathonId: h.id,
    hackathonName: h.name,
    mode: h.mode,
    displayName: parsed.data.displayName,
  });
  res.cookies.set(PORTAL_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(req),
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}
