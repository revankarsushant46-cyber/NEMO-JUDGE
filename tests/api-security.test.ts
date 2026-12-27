import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
    delete process.env.NEMOTRON_MODEL;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses the NVIDIA endpoint even when a copied .env includes the Nebius default URL", () => {
    process.env.NEBIUS_API_KEY = "your_nebius_api_key_here";
    process.env.NEBIUS_BASE_URL = "https://api.tokenfactory.nebius.com/v1";
    process.env.NVIDIA_API_KEY = "nvapi-synthetic-nvidia-key";
    process.env.NEMOTRON_MODEL = "nvidia/Nemotron-3-Ultra-550b-a55b";
    expect(getNebiusConfig()).toMatchObject({
      provider: "nvidia-build",
      baseUrl: DEFAULT_NVIDIA_BASE_URL,
      model: "nvidia/nemotron-3-ultra-550b-a55b",
    });
  });

  it("does not use a NVIDIA URL when Nebius wins provider selection", () => {
    process.env.NEBIUS_API_KEY = "synthetic-nebius-key";
    process.env.NVIDIA_API_KEY = "nvapi-synthetic-nvidia-key";
    process.env.NVIDIA_BASE_URL = "https://integrate.api.nvidia.com/v1";
    expect(getNebiusConfig()).toMatchObject({
      provider: "nebius-token-factory",
      baseUrl: "https://api.tokenfactory.nebius.com/v1",
    });
  });

  it("uses an explicit URL only for the selected provider", () => {
    process.env.NVIDIA_API_KEY = "nvapi-synthetic-nvidia-key";
    process.env.NEBIUS_BASE_URL = "https://nebius.example.invalid/v1";
    process.env.NVIDIA_BASE_URL = "https://nvidia.example.invalid/v1/";
    expect(getNebiusConfig().baseUrl).toBe("https://nvidia.example.invalid/v1");
  });

  it("does not consume live AI call allowance when no provider is configured", async () => {
    const fetchSpy = vi.fn(() => Promise.reject(new Error("Unexpected network")));
    vi.stubGlobal("fetch", fetchSpy);
    process.env.NEMO_MAX_AI_CALLS_PER_DAY = "1";
    const { POST } = await import("@/app/api/ai/test-connection/route");
    const request = () => new NextRequest("http://localhost/api/ai/test-connection", {
      method: "POST",
      headers: { "x-real-ip": "198.51.100.37" },
    });
    const first = await POST(request());
    const second = await POST(request());
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(await second.json()).toMatchObject({ configured: false, connected: false });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(checkGlobalDailyAiBudget(Date.now(), false)).toMatchObject({ allowed: true, used: 0 });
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
    expect(cfg.model).toBe("nvidia/nemotron-3.5-super-vl-120b-a12b");

    process.env.NVIDIA_BASE_URL = "http://evil.example.com/v1";
    const unsafe = getNebiusConfig();
    expect(unsafe.isConfigured).toBe(false);
    expect(unsafe.configError).toMatch(/HTTPS/);
  });

  it("disables hidden reasoning tokens on NVIDIA Build so JSON audits do not time out", async () => {
    const bodies: Record<string, unknown>[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        bodies.push(JSON.parse(String(init?.body || "{}")));
        return new Response(
          JSON.stringify({
            id: "chatcmpl-test",
            choices: [{ message: { content: "READY" }, finish_reason: "stop" }],
            usage: { total_tokens: 12 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      })
    );

    const { testNebiusConnection } = await import("@/lib/nebius-nemotron");
    process.env.NVIDIA_API_KEY = "nvapi-real-looking-test-key-12345";
    await testNebiusConnection();
    expect(bodies[0].chat_template_kwargs).toEqual({ enable_thinking: false });

    delete process.env.NVIDIA_API_KEY;
    process.env.NEBIUS_API_KEY = "synthetic-nebius-key-12345";
    await testNebiusConnection();
    expect(bodies[1].chat_template_kwargs).toBeUndefined();
  });

  it("accepts more than 10 cited evidence_ids on rubric suggestions while still validating every ID", async () => {
    const { AIResponseSchema } = await import("@/lib/nebius-nemotron");
    const ids = Array.from({ length: 14 }, (_, i) => `EVD-${String(i + 1).padStart(3, "0")}`);
    const parsed = AIResponseSchema.parse({
      findings: [],
      rubric_suggestions: [{ criterion_id: "RUB-01", suggested_points: 8, explanation: "Strong evidence.", evidence_ids: ids }],
      overall_assessment: "Solid repo.",
    });
    expect(parsed.rubric_suggestions[0].evidence_ids).toHaveLength(14);
  });
});
