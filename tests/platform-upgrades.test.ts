import { beforeEach, describe, expect, it } from "vitest";
import {
  hasRequiredRole,
  isAuthEnabled,
  signSession,
  verifyRolePassword,
  verifySession,
} from "@/lib/auth";
import { isRedisRateLimitConfigured } from "@/lib/rate-limit-redis";

describe("HMAC judge authentication & RBAC", () => {
  beforeEach(() => {
    delete process.env.NEMO_AUTH_SECRET;
    delete process.env.NEMO_JUDGE_PASSWORD;
    delete process.env.NEMO_ORGANIZER_PASSWORD;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  });

  it("stays disabled cleanly when NEMO_AUTH_SECRET is unset", () => {
    expect(isAuthEnabled()).toBe(false);
    expect(verifySession("anything.sig")).toBeNull();
    expect(() => signSession({ sub: "judge-1", role: "judge" })).toThrow(/NEMO_AUTH_SECRET/);
  });

  it("signs, verifies, rejects tampering, and enforces expiration", () => {
    process.env.NEMO_AUTH_SECRET = "super-long-random-hmac-secret-123456";
    expect(isAuthEnabled()).toBe(true);

    const now = 1_700_000_000_000;
    const token = signSession({ sub: "judge-alice", role: "judge" }, 60, now);
    const ok = verifySession(token, now + 10_000);
    expect(ok).toMatchObject({ sub: "judge-alice", role: "judge" });

    // Tampered payload must fail HMAC verification
    const [body, sig] = token.split(".");
    const tamperedBody = Buffer.from(JSON.stringify({ sub: "evil", role: "organizer", exp: Math.floor(now / 1000) + 9999 })).toString("base64url");
    expect(verifySession(`${tamperedBody}.${sig}`, now)).toBeNull();
    expect(verifySession(`${body}.wrongsig`, now)).toBeNull();

    // Expired token must fail
    expect(verifySession(token, now + 120_000)).toBeNull();
  });

  it("enforces role hierarchy and verifies configured role passwords", () => {
    expect(hasRequiredRole("organizer", "judge")).toBe(true);
    expect(hasRequiredRole("judge", "viewer")).toBe(true);
    expect(hasRequiredRole("judge", "organizer")).toBe(false);
    expect(hasRequiredRole("viewer", "judge")).toBe(false);

    process.env.NEMO_ORGANIZER_PASSWORD = "org-password-xyz";
    process.env.NEMO_JUDGE_PASSWORD = "judge-password-abc";
    expect(verifyRolePassword("org-password-xyz")).toBe("organizer");
    expect(verifyRolePassword("judge-password-abc")).toBe("judge");
    expect(verifyRolePassword("bad")).toBeNull();
  });
});

describe("Upstash Redis distributed rate limiter config", () => {
  it("requires HTTPS URL and token before activating", () => {
    expect(isRedisRateLimitConfigured()).toBe(false);
    process.env.UPSTASH_REDIS_REST_URL = "http://insecure.example.com";
    process.env.UPSTASH_REDIS_REST_TOKEN = "valid-long-token-123";
    expect(isRedisRateLimitConfigured()).toBe(false);

    process.env.UPSTASH_REDIS_REST_URL = "https://abc.upstash.io";
    expect(isRedisRateLimitConfigured()).toBe(true);
  });
});
