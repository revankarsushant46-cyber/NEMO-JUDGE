import fs from "fs";
import path from "path";
import { getTableName } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { getNeonDb, isPostgresConfigured, schema } from "@/db";

describe("Neon Postgres & Drizzle schema layer", () => {
  it("stays safe to import without DATABASE_URL and throws clearly only on query access", () => {
    const prev = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    try {
      expect(isPostgresConfigured()).toBe(false);
      expect(() => getNeonDb()).toThrow(/DATABASE_URL/);
    } finally {
      if (prev !== undefined) process.env.DATABASE_URL = prev;
    }
  });

  it("keeps every Drizzle table name in sync with db/schema.sql", () => {
    const sqlText = fs.readFileSync(path.join(process.cwd(), "db", "schema.sql"), "utf-8");
    const tables = [
      schema.requirementProfiles,
      schema.rubrics,
      schema.submissions,
      schema.auditRuns,
      schema.auditFindings,
      schema.evidenceRecords,
      schema.rubricAssessments,
      schema.reproducibilityJobs,
      schema.auditTrail,
    ];
    for (const tbl of tables) {
      const name = getTableName(tbl);
      expect(sqlText, `missing CREATE TABLE for ${name} in db/schema.sql`).toMatch(
        new RegExp(`CREATE TABLE IF NOT EXISTS ${name}\\b`)
      );
    }
  });

  it("includes additive Neon SaaS tables migration and falls back cleanly without DATABASE_URL", async () => {
    const migPath = path.join(process.cwd(), "db", "migrations", "0001_neon_persistence.sql");
    const migSql = fs.readFileSync(migPath, "utf-8");
    for (const tbl of ["nemo_hackathons", "nemo_submissions", "nemo_repro_jobs", "nemo_audit_trail"]) {
      expect(migSql).toMatch(new RegExp(`CREATE TABLE IF NOT EXISTS ${tbl}\\b`));
    }
    const prev = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    try {
      const { pingStore, listHackathonsAsync } = await import("@/lib/db-store");
      const ping = await pingStore();
      expect(ping).toMatchObject({ ok: true, mode: "json-file" });
      const hacks = await listHackathonsAsync();
      expect(hacks.length).toBeGreaterThanOrEqual(5);
    } finally {
      if (prev !== undefined) process.env.DATABASE_URL = prev;
    }
  });
});
