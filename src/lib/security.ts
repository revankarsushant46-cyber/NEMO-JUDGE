// Centralized anti-bypass, secret-redaction, CSRF/origin, and constant-time auth guards.

import crypto from "crypto";
import { NextRequest } from "next/server";

/** Strips active API keys, Bearer tokens, nvapi-/sk- keys, and JWT-like tokens from error strings. */
export function redactSecrets(input: string, activeKey?: string): string {
  let out = input || "";
  if (activeKey && activeKey.length >= 6) {
    out = out.split(activeKey).join("[REDACTED]");
  }
  return out
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]")
    .replace(/\bnvapi-[A-Za-z0-9_-]{8,}\b/g, "nvapi-[REDACTED]")
    .replace(/\bsk-[A-Za-z0-9_-]{8,}\b/g, "sk-[REDACTED]")
    .replace(/\bgh[pousr]_[A-Za-z0-9_]{10,}\b/g, "gh_[REDACTED]")
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, "[JWT_REDACTED]");
}

/** Constant-time string comparison preventing timing side-channels. */
export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

/**
 * Verifies same-origin for mutating browser requests to stop cross-site credit-drain (CSRF).
 * Allows non-browser calls that omit Origin (e.g., server tests/curl) while blocking
 * requests with a mismatched Origin header or explicit Sec-Fetch-Site: cross-site.
 */
export function verifySameOrigin(req: NextRequest): string | null {
  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") {
    return "Cross-site request blocked.";
  }
  const origin = req.headers.get("origin");
  if (!origin) return null;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const hostHeader = (req.headers.get("x-forwarded-host") || req.headers.get("host") || req.nextUrl.host)
      .split(",")[0]
      .trim()
      .toLowerCase();
    if (originHost && hostHeader && originHost !== hostHeader) {
      return "Origin mismatch — request blocked.";
    }
    return null;
  } catch {
    return "Invalid Origin header.";
  }
}

/**
 * Optional server-side admin token check (active when NEMO_ADMIN_TOKEN is set).
 * Never falls back to client-supplied identities.
 */
export function verifyAdminToken(req: NextRequest): { ok: boolean; enabled: boolean; error?: string } {
  const expected = process.env.NEMO_ADMIN_TOKEN?.trim();
  if (!expected) return { ok: true, enabled: false };
  const provided = req.headers.get("x-nemo-admin-token")?.trim() || "";
  if (!provided || !safeEqual(provided, expected)) {
    return { ok: false, enabled: true, error: "Valid admin token required for this action." };
  }
  return { ok: true, enabled: true };
}
