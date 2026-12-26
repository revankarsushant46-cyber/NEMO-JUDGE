// Async PostgreSQL repository helpers backed by Neon serverless + Drizzle ORM.
// Used when DATABASE_URL is configured; local dev & unit tests fall back to src/lib/db.ts (JSON file store).

import { desc, eq, sql } from "drizzle-orm";
import { getNeonDb, isPostgresConfigured, schema } from "@/db";
import { ALL_PROFILES, DEFAULT_RUBRIC } from "./profiles";
import type { AuditTrailEntry, Submission } from "@/types";

export { isPostgresConfigured };

/** Verifies live PostgreSQL connectivity and returns latency in ms. */
export async function pingPostgres(): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
  const started = Date.now();
  if (!isPostgresConfigured()) {
    return { ok: false, latencyMs: 0, error: "DATABASE_URL is not set." };
  }
  try {
    const db = getNeonDb();
    await db.execute(sql`SELECT 1`);
    return { ok: true, latencyMs: Date.now() - started };
  } catch (err: any) {
    return { ok: false, latencyMs: Date.now() - started, error: String(err?.message || err) };
  }
}

/** Idempotently seeds versioned requirement profiles and the default rubric into PostgreSQL. */
export async function ensureBaseConfigPg(): Promise<void> {
  const db = getNeonDb();
  for (const profile of ALL_PROFILES) {
    await db
      .insert(schema.requirementProfiles)
      .values({
        id: profile.id,
        name: profile.name,
        version: profile.version,
        description: profile.description,
        criteria: profile.criteria,
      })
      .onConflictDoNothing();
  }
  await db
    .insert(schema.rubrics)
    .values({
      id: DEFAULT_RUBRIC.id,
      name: DEFAULT_RUBRIC.name,
      version: DEFAULT_RUBRIC.version,
      criteria: DEFAULT_RUBRIC.criteria,
    })
    .onConflictDoNothing();
}

/** Lists submission rows ordered newest-first. */
export async function listSubmissionsPg() {
  const db = getNeonDb();
  return db.select().from(schema.submissions).orderBy(desc(schema.submissions.createdAt));
}

/** Fetches one submission row by ID. */
export async function getSubmissionRowPg(id: string) {
  const db = getNeonDb();
  const rows = await db.select().from(schema.submissions).where(eq(schema.submissions.id, id)).limit(1);
  return rows[0] ?? null;
}

/** Upserts a submission record into PostgreSQL. */
export async function upsertSubmissionPg(sub: Submission): Promise<void> {
  const db = getNeonDb();
  await db
    .insert(schema.submissions)
    .values({
      id: sub.id,
      isDemo: sub.isDemo,
      name: sub.name,
      tagline: sub.tagline,
      repoUrl: sub.repoUrl,
      owner: sub.owner,
      repo: sub.repo,
      defaultBranch: sub.defaultBranch,
      analyzedCommit: sub.analyzedCommit ?? null,
      track: sub.track,
      profileId: sub.profileId ?? null,
      claimedTechnologies: sub.claimedTechnologies,
      demoUrl: sub.demoUrl ?? null,
      videoUrl: sub.videoUrl ?? null,
      licenseName: sub.licenseName ?? null,
      licenseSpdx: sub.licenseSpdx ?? null,
      auditStatus: sub.auditStatus,
      evaluationStatus: sub.evaluationStatus,
      judgeNotes: sub.judgeNotes ?? null,
      stats: sub.stats ?? null,
      lastAuditedAt: sub.lastAuditedAt ? new Date(sub.lastAuditedAt) : null,
      createdAt: new Date(sub.createdAt),
      updatedAt: new Date(sub.updatedAt),
    })
    .onConflictDoUpdate({
      target: schema.submissions.id,
      set: {
        name: sub.name,
        tagline: sub.tagline,
        defaultBranch: sub.defaultBranch,
        analyzedCommit: sub.analyzedCommit ?? null,
        track: sub.track,
        demoUrl: sub.demoUrl ?? null,
        videoUrl: sub.videoUrl ?? null,
        licenseName: sub.licenseName ?? null,
        licenseSpdx: sub.licenseSpdx ?? null,
        auditStatus: sub.auditStatus,
        evaluationStatus: sub.evaluationStatus,
        judgeNotes: sub.judgeNotes ?? null,
        stats: sub.stats ?? null,
        lastAuditedAt: sub.lastAuditedAt ? new Date(sub.lastAuditedAt) : null,
        updatedAt: new Date(),
      },
    });
}

/** Appends an immutable audit trail entry into PostgreSQL. */
export async function addAuditTrailPg(entry: Omit<AuditTrailEntry, "id" | "timestamp">): Promise<AuditTrailEntry> {
  const db = getNeonDb();
  const created: AuditTrailEntry = {
    ...entry,
    id: `trail_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
  };
  await db.insert(schema.auditTrail).values({
    id: created.id,
    submissionId: created.submissionId,
    actor: created.actor,
    action: created.action,
    previousValue: created.previousValue ?? null,
    newValue: created.newValue ?? null,
    details: created.details,
    timestamp: new Date(created.timestamp),
  });
  return created;
}

/** Deletes a submission and cascades findings, evidence, runs, jobs, and trail entries. */
export async function deleteSubmissionPg(id: string): Promise<void> {
  const db = getNeonDb();
  await db.delete(schema.submissions).where(eq(schema.submissions.id, id));
}
