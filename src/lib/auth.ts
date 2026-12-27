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

// --- Hackathon 2-Step Verification Helpers (Hackathon Code + One-Time Judge PIN) ---

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const PORTAL_COOKIE_NAME = "nemo_portal";

export interface PortalSession {
  role: "participant" | "judge" | "organizer";
  hackathonId?: string;
  /** Multiple hackathons accessible in this judge/organizer session. */
  allowedHackathonIds?: string[];
  displayName: string;
  linkedEmail?: string;
  exp: number;
}

function randomFromAlphabet(len: number): string {
  const bytes = crypto.randomBytes(len);
  let out = "";
  for (let i = 0; i < len; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

/** Generates a human-friendly Step-1 Hackathon Code (e.g. NEMO-7K4M). */
export function generateHackathonCode(): string {
  return `NEMO-${randomFromAlphabet(4)}`;
}

/** Generates a single-use Step-2 Judge Passcode (e.g. 4F8K-2M9Q) or Organizer Master Key. */
export function generateOneTimePin(prefix?: string): string {
  const body = `${randomFromAlphabet(4)}-${randomFromAlphabet(4)}`;
  return prefix ? `${prefix}-${body}` : body;
}

/** Computes a SHA-256 hex digest for storing invite codes / organizer secrets safely. */
export function hashAccessSecret(raw: string): string {
  const normalized = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
  return crypto.createHash("sha256").update(normalized).digest("hex");
}

/** Constant-time check against a stored SHA-256 hash. */
export function verifyAccessSecret(raw: string, expectedHash?: string): boolean {
  if (!raw || !expectedHash) return false;
  return safeEqual(hashAccessSecret(raw), expectedHash);
}

function getPortalSigningKey(): string {
  // Prefer dedicated NEMO_AUTH_SECRET; fallback keeps 2-step hackathon sessions working in zero-config dev.
  const explicit = process.env.NEMO_AUTH_SECRET?.trim();
  if (explicit && explicit.length >= 16) return explicit;
  return crypto
    .createHash("sha256")
    .update(`nemo-portal:${process.env.NVIDIA_API_KEY || process.env.NEBIUS_API_KEY || "local-dev-salt"}`)
    .digest("hex");
}

export function signPortalSession(payload: Omit<PortalSession, "exp">, ttlSeconds = 60 * 60 * 24 * 7, now = Date.now()): string {
  const full: PortalSession = {
    role: payload.role,
    hackathonId: payload.hackathonId,
    allowedHackathonIds: payload.allowedHackathonIds,
    displayName: payload.displayName,
    linkedEmail: payload.linkedEmail,
    exp: Math.floor(now / 1000) + ttlSeconds,
  };
  const body = Buffer.from(JSON.stringify(full)).toString("base64url");
  const sig = crypto.createHmac("sha256", getPortalSigningKey()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyPortalSession(token?: string | null, now = Date.now()): PortalSession | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto.createHmac("sha256", getPortalSigningKey()).update(body).digest("base64url");
  if (!safeEqual(sig, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf-8")) as PortalSession;
    if (!parsed?.role || !["participant", "judge", "organizer"].includes(parsed.role)) return null;
    if (typeof parsed.exp !== "number" || parsed.exp <= Math.floor(now / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** True only when the incoming request arrived over HTTPS (avoids dropping cookies on local `next start` HTTP). */
export function isSecureRequest(req: Request): boolean {
  const xfProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  if (xfProto) return xfProto === "https";
  try {
    return new URL(req.url).protocol === "https:";
  } catch {
    return process.env.NODE_ENV === "production";
  }
}

/** Auto-checks whether a timestamp is past the hosting site's submission deadline. */
export function isPastDeadline(deadline?: string, now = Date.now()): boolean {
  if (!deadline) return false;
  const ms = Date.parse(deadline);
  if (Number.isNaN(ms)) return false;
  return now > ms;
}
