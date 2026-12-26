import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { redactSecrets, safeEqual, verifyAdminToken, verifySameOrigin } from "@/lib/security";
import { _resetDailyBudgetForTest, checkGlobalDailyAiBudget, clientIp } from "@/lib/rate-limit";
import { DEFAULT_NVIDIA_BASE_URL, getNebiusConfig } from "@/lib/nebius-nemotron";

describe("API key security & anti-bypass guards", () => {
  beforeEach(() => {
    _resetDailyBudgetForTest();
    delete process.env.NEBIUS_API_KEY;
    delete process.env.NVIDIA_API_KEY;
    delete process.env.NEBIUS_BASE_URL;
    delete process.env.NVIDIA_BASE_URL;
    delete process.env.NEMO_ADMIN_TOKEN;
    delete process.env.NEMO_MAX_AI_CALLS_PER_DAY;
  });

  it("redacts active keys, nvapi-, sk-, gh_, Bearer tokens, and JWTs from error strings", () => {
    const raw =
      "Error using Bearer supersecret123 nvapi-abc123def456 sk-xyz987654321 ghp_1234567890abcdef my-active-key-xyz eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c";
    const scrubbed = redactSecrets(raw, "my-active-key-xyz");
    expect(scrubbed).not.toContain("supersecret123");
    expect(scrubbed).not.toContain("nvapi-abc123def456");
    expect(scrubbed).not.toContain("sk-xyz987654321");
    expect(scrubbed).not.toContain("ghp_1234567890abcdef");
    expect(scrubbed).not.toContain("my-active-key-xyz");
    expect(scrubbed).not.toContain("SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c");
    expect(scrubbed).toContain("[REDACTED]");
  });

  it("supports constant-time comparison and optional NEMO_ADMIN_TOKEN guard", () => {
    expect(safeEqual("secret", "secret")).toBe(true);
    expect(safeEqual("secret", "secreX")).toBe(false);
    expect(safeEqual("short", "muchlonger")).toBe(false);

    const openReq = new NextRequest("http://localhost/api/ai/test-connection", { method: "POST" });
    expect(verifyAdminToken(openReq)).toEqual({ ok: true, enabled: false });

    process.env.NEMO_ADMIN_TOKEN = "admin-pass-999";
    expect(verifyAdminToken(openReq).ok).toBe(false);
    const badReq = new NextRequest("http://localhost/api/ai/test-connection", {
      method: "POST",
      headers: { "x-nemo-admin-token": "wrong-pass" },
    });
    expect(verifyAdminToken(badReq).ok).toBe(false);
    const goodReq = new NextRequest("http://localhost/api/ai/test-connection", {
      method: "POST",
      headers: { "x-nemo-admin-token": "admin-pass-999" },
    });
    expect(verifyAdminToken(goodReq)).toEqual({ ok: true, enabled: true });
  });

  it("blocks cross-site CSRF requests while allowing same-origin", () => {
    const crossSite = new NextRequest("https://nemo.example.com/api/ai/test-connection", {
      method: "POST",
      headers: { host: "nemo.example.com", origin: "https://evil.example.net" },
    });
    expect(verifySameOrigin(crossSite)).not.toBeNull();

    const fetchCross = new NextRequest("https://nemo.example.com/api/ai/test-connection", {
      method: "POST",
      headers: { "sec-fetch-site": "cross-site" },
    });
    expect(verifySameOrigin(fetchCross)).not.toBeNull();

    const same = new NextRequest("https://nemo.example.com/api/ai/test-connection", {
      method: "POST",
      headers: { host: "nemo.example.com", origin: "https://nemo.example.com", "sec-fetch-site": "same-origin" },
    });
    expect(verifySameOrigin(same)).toBeNull();
  });

  it("prefers trusted edge IP headers and resists leftmost X-Forwarded-For spoofing", () => {
    const cfReq = new NextRequest("https://app.example.com/api/test", {
      headers: { "cf-connecting-ip": "203.0.113.5", "x-forwarded-for": "1.2.3.4, 203.0.113.5" },
    });
    expect(clientIp(cfReq)).toBe("203.0.113.5");

    const spoofedXff = new NextRequest("https://app.example.com/api/test", {
      headers: { "x-forwarded-for": "9.9.9.9, 198.51.100.42" },
    });
    expect(clientIp(spoofedXff)).toBe("198.51.100.42");
  });

  it("enforces global daily AI budget cap even across rotating IPs", () => {
    process.env.NEMO_MAX_AI_CALLS_PER_DAY = "3";
    const day = Date.parse("2026-12-26T12:00:00Z");
    expect(checkGlobalDailyAiBudget(day).allowed).toBe(true);
    expect(checkGlobalDailyAiBudget(day).allowed).toBe(true);
    expect(checkGlobalDailyAiBudget(day).allowed).toBe(true);
    expect(checkGlobalDailyAiBudget(day).allowed).toBe(false);
    // Next UTC day resets budget cleanly
    expect(checkGlobalDailyAiBudget(day + 24 * 60 * 60 * 1000).allowed).toBe(true);
  });

  it("supports NVIDIA_API_KEY (NVIDIA Build) and rejects insecure non-HTTPS remote base URLs", () => {
    process.env.NVIDIA_API_KEY = "nvapi-real-looking-test-key-12345";
    const cfg = getNebiusConfig();
    expect(cfg.isConfigured).toBe(true);
    expect(cfg.provider).toBe("nvidia-build");
    expect(cfg.baseUrl).toBe(DEFAULT_NVIDIA_BASE_URL);
    expect(cfg.model).toBe("nvidia/nemotron-3-ultra-550b-a55b");

    process.env.NVIDIA_BASE_URL = "http://evil.example.com/v1";
    const unsafe = getNebiusConfig();
    expect(unsafe.isConfigured).toBe(false);
    expect(unsafe.configError).toMatch(/HTTPS/);
  });
});
