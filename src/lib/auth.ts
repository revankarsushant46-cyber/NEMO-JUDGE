// Optional, zero-dependency HMAC-SHA256 session auth with RBAC roles.
// Activated only when NEMO_AUTH_SECRET is configured on the server; otherwise
// local single-user dev stays frictionless without login walls.

import crypto from "crypto";
import { safeEqual } from "./security";

export type UserRole = "viewer" | "participant" | "judge" | "organizer";

export const ROLE_RANK: Record<UserRole, number> = {
  viewer: 1,
  participant: 1,
  judge: 2,
  organizer: 3,
};

export interface SessionPayload {
  sub: string;
  role: UserRole;
  displayName?: string;
  exp: number;
}

export const SESSION_COOKIE_NAME = "nemo_session";
export const WORKSPACE_COOKIE_NAME = "nemo_workspace_mode";

function getSecret(): string | null {
  const s = process.env.NEMO_AUTH_SECRET?.trim();
  return s && s.length >= 16 ? s : null;
}

export function isAuthEnabled(): boolean {
  return Boolean(getSecret());
}

/** Signs a compact base64url payload.hmac session token. */
export function signSession(payload: Omit<SessionPayload, "exp">, ttlSeconds = 60 * 60 * 24 * 7, now = Date.now()): string {
  const secret = getSecret();
  if (!secret) throw new Error("NEMO_AUTH_SECRET (16+ chars) is required to sign sessions.");
  const full: SessionPayload = {
    sub: payload.sub,
    role: payload.role,
    displayName: payload.displayName,
    exp: Math.floor(now / 1000) + ttlSeconds,
  };
  const body = Buffer.from(JSON.stringify(full)).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${sig}`;
}

/** Verifies HMAC signature in constant time and enforces expiration. */
export function verifySession(token?: string | null, now = Date.now()): SessionPayload | null {
  const secret = getSecret();
  if (!secret || !token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto.createHmac("sha256", secret).update(body).digest("base64url");
  if (!safeEqual(sig, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf-8")) as SessionPayload;
    if (!parsed?.sub || !parsed?.role || !(parsed.role in ROLE_RANK)) return null;
    if (typeof parsed.exp !== "number" || parsed.exp <= Math.floor(now / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function hasRequiredRole(actual: UserRole, required: UserRole): boolean {
  return ROLE_RANK[actual] >= ROLE_RANK[required];
}

/** Verifies an organizer or judge password configured via env vars using constant-time comparison. */
export function verifyRolePassword(password: string): UserRole | null {
  const orgPass = process.env.NEMO_ORGANIZER_PASSWORD?.trim();
  const judgePass = process.env.NEMO_JUDGE_PASSWORD?.trim();
  if (orgPass && safeEqual(password, orgPass)) return "organizer";
  if (judgePass && safeEqual(password, judgePass)) return "judge";
  return null;
}
