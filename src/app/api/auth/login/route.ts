import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  isAuthEnabled,
  isSecureRequest,
  SESSION_COOKIE_NAME,
  signSession,
  UserRole,
  verifyRolePassword,
  WORKSPACE_COOKIE_NAME,
} from "@/lib/auth";
import { verifySameOrigin } from "@/lib/security";

const LoginSchema = z.object({
  mode: z.enum(["participant", "organizer"]),
  displayName: z.string().trim().max(80).optional(),
  email: z.string().trim().email().max(160).optional().or(z.literal("").transform(() => undefined)),
  password: z.string().max(200).optional(),
});

export async function POST(req: NextRequest) {
  const originErr = verifySameOrigin(req);
  if (originErr) return NextResponse.json({ error: originErr }, { status: 403 });

  const body = await req.json().catch(() => null);
  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid login payload." }, { status: 400 });
  }

  const { mode, displayName, email, password } = parsed.data;
  const authEnabled = isAuthEnabled();
  const isProd = isSecureRequest(req);

  if (authEnabled) {
    let role: UserRole = "participant";
    if (mode === "organizer") {
      const matched = verifyRolePassword(password || "");
      if (!matched) {
        return NextResponse.json({ error: "Invalid organizer or judge password." }, { status: 401 });
      }
      role = matched;
    }
    const label = displayName || email || (role === "participant" ? "Participant" : role === "judge" ? "Judge" : "Organizer");
    const token = signSession({ sub: email || label, role, displayName: label });
    const res = NextResponse.json({ ok: true, mode: "enforced", role, displayName: label, email });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isProd,
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  }

  // Local / preview workspace mode (UX routing only).
  const label = displayName || email || (mode === "organizer" ? "Organizer" : "Participant");
  const res = NextResponse.json({
    ok: true,
    mode: "workspace-demo",
    role: mode,
    displayName: label,
    email,
  });
  res.cookies.set(
    WORKSPACE_COOKIE_NAME,
    JSON.stringify({ role: mode, displayName: label, email }),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: isProd,
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    }
  );
  return res;
}
