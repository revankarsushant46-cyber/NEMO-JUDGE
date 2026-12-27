import { NextRequest, NextResponse } from "next/server";
import { isAuthEnabled, SESSION_COOKIE_NAME, verifySession, WORKSPACE_COOKIE_NAME } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const authEnabled = isAuthEnabled();
  if (authEnabled) {
    const session = verifySession(req.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!session) {
      return NextResponse.json({
        authenticated: false,
        authEnabled: true,
        mode: "enforced",
        role: null,
        displayName: null,
      });
    }
    return NextResponse.json({
      authenticated: true,
      authEnabled: true,
      mode: "enforced",
      role: session.role,
      displayName: session.displayName || session.sub,
      sub: session.sub,
    });
  }

  // Demo / local single-user workspace mode (UX role switcher only, not cryptographic auth).
  const raw = req.cookies.get(WORKSPACE_COOKIE_NAME)?.value;
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed?.role === "participant" || parsed?.role === "organizer") {
        return NextResponse.json({
          authenticated: true,
          authEnabled: false,
          mode: "workspace-demo",
          role: parsed.role,
          displayName: typeof parsed.displayName === "string" ? parsed.displayName : parsed.role === "organizer" ? "Organizer" : "Participant",
          email: typeof parsed.email === "string" ? parsed.email : undefined,
        });
      }
    } catch {
      // Ignore malformed UX cookie
    }
  }

  return NextResponse.json({
    authenticated: false,
    authEnabled: false,
    mode: "workspace-demo",
    role: null,
    displayName: null,
  });
}
