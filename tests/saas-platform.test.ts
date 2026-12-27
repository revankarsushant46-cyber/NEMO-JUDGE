import { beforeEach, describe, expect, it } from "vitest";
import { parseSpreadsheetRows } from "@/lib/sheet-import";
import {
  generateHackathonCode,
  generateOneTimePin,
  hashAccessSecret,
  hasRequiredRole,
  isPastDeadline,
  signPortalSession,
  signSession,
  verifyAccessSecret,
  verifyPortalSession,
  verifySession,
} from "@/lib/auth";
import { createSeedHackathons } from "@/lib/profiles";
import { csvCell } from "@/lib/report";

describe("SaaS multi-role, 2-step auth, 5 real hackathons & sheet import", () => {
  beforeEach(() => {
    delete process.env.NEMO_AUTH_SECRET;
  });

  it("parses quoted CSV rows exported from Excel / Google Sheets", () => {
    const csv = [
      'repoUrl,name,teamName,track,demoUrl,videoUrl,email',
      '"https://github.com/org/alpha","Alpha, v2","Team A",Coding & Agentic Engineering,https://alpha.app,https://youtu.be/1,a@example.com',
      'https://github.com/org/beta,Beta App,Team B,PHYSICAL_AI,,,b@example.com',
    ].join("\r\n");

    const rows = parseSpreadsheetRows(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      repoUrl: "https://github.com/org/alpha",
      name: "Alpha, v2",
      teamName: "Team A",
      track: "CODING_AGENTIC_ENGINEERING",
      demoUrl: "https://alpha.app",
      submittedByEmail: "a@example.com",
    });
    expect(rows[1]).toMatchObject({
      repoUrl: "https://github.com/org/beta",
      name: "Beta App",
      track: "PHYSICAL_AI",
    });
  });

  it("parses tab-separated Excel pastes and headerless GitHub URL lists", () => {
    const tsv = "repoUrl\tname\tteam\nhttps://github.com/foo/bar\tBar App\tSquad 1";
    const rows = parseSpreadsheetRows(tsv);
    expect(rows).toEqual([
      {
        repoUrl: "https://github.com/foo/bar",
        name: "Bar App",
        teamName: "Squad 1",
        track: undefined,
        demoUrl: undefined,
        videoUrl: undefined,
        externalSubmissionUrl: undefined,
        submittedByEmail: undefined,
      },
    ]);
    const bare = "https://github.com/one/two\nhttps://github.com/three/four";
    expect(parseSpreadsheetRows(bare)).toHaveLength(2);
  });

  it("supports participant RBAC role with HMAC session tokens", () => {
    expect(hasRequiredRole("participant", "judge")).toBe(false);
    expect(hasRequiredRole("judge", "participant")).toBe(true);
    expect(hasRequiredRole("organizer", "participant")).toBe(true);

    process.env.NEMO_AUTH_SECRET = "saas-test-hmac-secret-1234567890";
    const token = signSession({ sub: "dev@example.com", role: "participant", displayName: "Dev" });
    expect(verifySession(token)).toMatchObject({ sub: "dev@example.com", role: "participant", displayName: "Dev" });
  });

  it("generates and hashes 2-step Hackathon Codes and single-use Judge PINs", () => {
    const code = generateHackathonCode();
    expect(code).toMatch(/^NEMO-[A-Z0-9]{4}$/);

    const pin = generateOneTimePin();
    const orgSecret = generateOneTimePin("ORG");
    const pinHash = hashAccessSecret(pin);
    const orgHash = hashAccessSecret(orgSecret);

    expect(verifyAccessSecret(pin, pinHash)).toBe(true);
    expect(verifyAccessSecret(pin.toLowerCase(), pinHash)).toBe(true);
    expect(verifyAccessSecret("WRONG-CODE", pinHash)).toBe(false);
    expect(verifyAccessSecret(orgSecret, orgHash)).toBe(true);
    expect(pinHash).not.toContain(pin);

    const token = signPortalSession({ role: "judge", hackathonId: "hack_1", displayName: "Priya" });
    expect(verifyPortalSession(token)).toMatchObject({ role: "judge", hackathonId: "hack_1", displayName: "Priya" });
    expect(verifyPortalSession(`${token}x`)).toBeNull();
  });

  it("auto-flags submissions after hosting-site deadline", () => {
    const past = "2025-01-01T00:00:00Z";
    const future = "2099-01-01T00:00:00Z";
    expect(isPastDeadline(past)).toBe(true);
    expect(isPastDeadline(future)).toBe(false);
    expect(isPastDeadline(undefined)).toBe(false);
  });

  it("seeds 5 real public-catalog hackathons with unique Hackathon Codes and escapes CSV formulas", () => {
    const seeded = createSeedHackathons();
    expect(seeded).toHaveLength(5);
    expect(new Set(seeded.map((h) => h.hackathonCode)).size).toBe(5);
    expect(seeded.every((h) => h.platformUrl && h.guidelines.length >= 3)).toBe(true);
    expect(csvCell("=CMD|' /C calc'!A0")).toMatch(/^"'=/);
  });
});
