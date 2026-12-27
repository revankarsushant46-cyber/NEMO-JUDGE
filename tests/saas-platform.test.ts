import { beforeEach, describe, expect, it } from "vitest";
import { parseSpreadsheetRows } from "@/lib/sheet-import";
import { hasRequiredRole, signSession, verifySession } from "@/lib/auth";
import { createSeedHackathons } from "@/lib/profiles";
import { csvCell } from "@/lib/report";

describe("SaaS multi-role & spreadsheet import helpers", () => {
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
    expect(rows).toEqual([{ repoUrl: "https://github.com/foo/bar", name: "Bar App", teamName: "Squad 1", track: undefined, demoUrl: undefined, videoUrl: undefined, externalSubmissionUrl: undefined, submittedByEmail: undefined }]);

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

  it("seeds clearly labeled example hackathons and escapes CSV formula payloads", () => {
    const seeded = createSeedHackathons();
    expect(seeded.length).toBeGreaterThanOrEqual(2);
    expect(seeded.every((h) => h.isSample === true)).toBe(true);
    expect(csvCell("=CMD|' /C calc'!A0")).toMatch(/^"'=/);
  });
});
