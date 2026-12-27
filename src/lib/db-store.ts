// Unified async persistence adapter for NEMO-JUDGE.
// - When DATABASE_URL is configured (Neon / PostgreSQL): stores each entity in its own
//   indexed row (nemo_hackathons, nemo_submissions, nemo_repro_jobs, nemo_audit_trail)
//   so concurrent serverless invocations never overwrite unrelated records.
// - When DATABASE_URL is unset: delegates cleanly to src/lib/db.ts (local JSON store).

import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import type {
  AuditTrailEntry,
  Hackathon,
  ReproducibilityJob,
  RequirementProfile,
  Rubric,
  Submission,
} from "@/types";
import { isPostgresConfigured } from "@/db";
import * as fileDb from "./db";
import { ALL_PROFILES, createDemoSubmissions, createSeedHackathons, DEFAULT_REQUIREMENT_PROFILE, DEFAULT_RUBRIC } from "./profiles";

export { isPostgresConfigured };

let _sql: NeonQueryFunction<false, false> | null = null;
let _sqlUrl: string | null = null;
let _initPromise: Promise<void> | null = null;
let _initializedForUrl: string | null = null;

function getSql(): NeonQueryFunction<false, false> {
  const url = process.env.DATABASE_URL?.trim();
  if (!url || url.includes("placeholder")) {
    throw new Error("DATABASE_URL is not configured.");
  }
  if (!_sql || _sqlUrl !== url) {
    _sql = neon(url);
    _sqlUrl = url;
  }
  return _sql;
}

function repoKey(owner: string, repo: string): string {
  return `${owner.toLowerCase()}/${repo.toLowerCase()}`;
}

/**
 * Idempotently creates the 4 Neon tables and seeds the 5 public-catalog hackathons
 * plus the default demo showcase submission (`sub_demo_ledgerlens`) on first cold start.
 */
export async function ensureStoreReady(): Promise<void> {
  if (!isPostgresConfigured()) return;
  const url = process.env.DATABASE_URL!.trim();
  if (_initializedForUrl === url) return;
  if (_initPromise) return _initPromise;

  _initPromise = (async () => {
    const sql = getSql();
    await sql`
      CREATE TABLE IF NOT EXISTS nemo_hackathons (
        id TEXT PRIMARY KEY,
        hackathon_code TEXT UNIQUE NOT NULL,
        data JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS nemo_submissions (
        id TEXT PRIMARY KEY,
        hackathon_id TEXT,
        repo_key TEXT NOT NULL,
        is_demo BOOLEAN NOT NULL DEFAULT FALSE,
        data JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_nemo_submissions_hackathon ON nemo_submissions (hackathon_id)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_nemo_submissions_repo ON nemo_submissions (repo_key)`;
    await sql`
      CREATE TABLE IF NOT EXISTS nemo_repro_jobs (
        id TEXT PRIMARY KEY,
        submission_id TEXT NOT NULL,
        data JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_nemo_repro_jobs_submission ON nemo_repro_jobs (submission_id)`;
    await sql`
      CREATE TABLE IF NOT EXISTS nemo_audit_trail (
        id TEXT PRIMARY KEY,
        submission_id TEXT NOT NULL,
        timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        data JSONB NOT NULL
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_nemo_audit_trail_submission ON nemo_audit_trail (submission_id)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_nemo_audit_trail_ts ON nemo_audit_trail (timestamp DESC)`;

    // Idempotent seed: never overwrites organizer-edited events or real submissions.
    for (const h of createSeedHackathons()) {
      await sql`
        INSERT INTO nemo_hackathons (id, hackathon_code, data, created_at, updated_at)
        VALUES (${h.id}, ${h.hackathonCode.toUpperCase()}, ${JSON.stringify(h)}::jsonb, ${h.createdAt}, ${h.updatedAt})
        ON CONFLICT (id) DO NOTHING
      `;
    }
    for (const s of createDemoSubmissions()) {
      await sql`
        INSERT INTO nemo_submissions (id, hackathon_id, repo_key, is_demo, data, created_at, updated_at)
        VALUES (
          ${s.id},
          ${s.hackathonId ?? null},
          ${repoKey(s.owner, s.repo)},
          ${s.isDemo},
          ${JSON.stringify(s)}::jsonb,
          ${s.createdAt},
          ${s.updatedAt}
        )
        ON CONFLICT (id) DO NOTHING
      `;
    }
    const seedTrail: AuditTrailEntry = {
      id: "trail_demo_01",
      submissionId: "sub_demo_ledgerlens",
      actor: "System",
      action: "DEMO_DATA_SEEDED",
      timestamp: "2026-10-30T00:00:00Z",
      details: "Fictional demo submission created to illustrate the interface. No live scan was performed.",
    };
    await sql`
      INSERT INTO nemo_audit_trail (id, submission_id, timestamp, data)
      VALUES (${seedTrail.id}, ${seedTrail.submissionId}, ${seedTrail.timestamp}, ${JSON.stringify(seedTrail)}::jsonb)
      ON CONFLICT (id) DO NOTHING
    `;
    _initializedForUrl = url;
  })();

  try {
    await _initPromise;
  } catch (err) {
    _initPromise = null;
    throw err;
  }
}

export async function pingStore(): Promise<{ ok: boolean; mode: "postgres" | "json-file"; latencyMs: number; error?: string }> {
  const t0 = Date.now();
  if (!isPostgresConfigured()) {
    return { ok: true, mode: "json-file", latencyMs: 0 };
  }
  try {
    await ensureStoreReady();
    const sql = getSql();
    await sql`SELECT 1`;
    return { ok: true, mode: "postgres", latencyMs: Date.now() - t0 };
  } catch (err: any) {
    return { ok: false, mode: "postgres", latencyMs: Date.now() - t0, error: String(err?.message || err) };
  }
}

/* ---------- Profiles & Rubrics (versioned code constants) ---------- */

export function listProfiles(): RequirementProfile[] {
  return isPostgresConfigured() ? ALL_PROFILES : fileDb.getRequirementProfiles();
}

export function listRubrics(): Rubric[] {
  return isPostgresConfigured() ? [DEFAULT_RUBRIC] : fileDb.getRubrics();
}

export function getProfileForSubmission(sub: Pick<Submission, "profileId">): RequirementProfile {
  const profiles = listProfiles();
  return profiles.find((p) => p.id === sub.profileId) || profiles.find((p) => p.id === DEFAULT_REQUIREMENT_PROFILE.id) || profiles[0];
}

/* ---------- Hackathons ---------- */

export async function listHackathonsAsync(): Promise<Hackathon[]> {
  if (!isPostgresConfigured()) return fileDb.getHackathons();
  await ensureStoreReady();
  const sql = getSql();
  const rows = (await sql`SELECT data FROM nemo_hackathons ORDER BY created_at DESC`) as { data: Hackathon }[];
  return rows.map((r) => r.data);
}

export async function getHackathonByIdAsync(id: string): Promise<Hackathon | undefined> {
  if (!isPostgresConfigured()) return fileDb.getHackathonById(id);
  await ensureStoreReady();
  const sql = getSql();
  const rows = (await sql`
    SELECT data FROM nemo_hackathons
    WHERE id = ${id} OR data->>'slug' = ${id}
    LIMIT 1
  `) as { data: Hackathon }[];
  return rows[0]?.data;
}

export async function getHackathonByCodeAsync(code: string): Promise<Hackathon | undefined> {
  const norm = code.trim().toUpperCase();
  if (!norm) return undefined;
  if (!isPostgresConfigured()) return fileDb.getHackathonByCode(norm);
  await ensureStoreReady();
  const sql = getSql();
  const rows = (await sql`SELECT data FROM nemo_hackathons WHERE UPPER(hackathon_code) = ${norm} LIMIT 1`) as { data: Hackathon }[];
  return rows[0]?.data;
}

export async function createHackathonAsync(input: Omit<Hackathon, "id" | "createdAt" | "updatedAt">): Promise<Hackathon> {
  if (!isPostgresConfigured()) return fileDb.createHackathon(input);
  await ensureStoreReady();
  const sql = getSql();
  const now = new Date().toISOString();
  const created: Hackathon = {
    ...input,
    id: `hack_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: now,
    updatedAt: now,
  };
  await sql`
    INSERT INTO nemo_hackathons (id, hackathon_code, data, created_at, updated_at)
    VALUES (${created.id}, ${created.hackathonCode.toUpperCase()}, ${JSON.stringify(created)}::jsonb, ${now}, ${now})
  `;
  return created;
}

export async function updateHackathonAsync(id: string, fn: (h: Hackathon) => void): Promise<Hackathon | null> {
  if (!isPostgresConfigured()) return fileDb.updateHackathon(id, fn);
  await ensureStoreReady();
  const sql = getSql();
  const rows = (await sql`SELECT data FROM nemo_hackathons WHERE id = ${id} LIMIT 1`) as { data: Hackathon }[];
  const doc = rows[0]?.data;
  if (!doc) return null;
  fn(doc);
  doc.updatedAt = new Date().toISOString();
  await sql`
    UPDATE nemo_hackathons
    SET hackathon_code = ${doc.hackathonCode.toUpperCase()},
        data = ${JSON.stringify(doc)}::jsonb,
        updated_at = ${doc.updatedAt}
    WHERE id = ${id}
  `;
  return doc;
}

/** Atomically consumes a single-use Judge PIN in Postgres (prevents concurrent replay races). */
export async function consumeJudgePinAsync(hackathonId: string, codeHash: string, usedBy: string): Promise<boolean> {
  if (!isPostgresConfigured()) {
    const nowMs = Date.now();
    let matched = false;
    fileDb.updateHackathon(hackathonId, (doc) => {
      const slot = (doc.judgeCodes || []).find(
        (c) => !c.usedAt && Date.parse(c.expiresAt) > nowMs && c.codeHash === codeHash
      );
      if (slot) {
        slot.usedAt = new Date(nowMs).toISOString();
        slot.usedBy = usedBy;
        matched = true;
      }
    });
    return matched;
  }

  await ensureStoreReady();
  const sql = getSql();
  const nowIso = new Date().toISOString();
  // Conditional atomic UPDATE checks the matching unused & unexpired code inside one SQL statement.
  const rows = (await sql`
    UPDATE nemo_hackathons
    SET data = jsonb_set(
      data,
      '{judgeCodes}',
      (
        SELECT jsonb_agg(
          CASE
            WHEN elem->>'codeHash' = ${codeHash}::text
                 AND (elem->>'usedAt') IS NULL
                 AND (elem->>'expiresAt')::timestamptz > ${nowIso}::timestamptz
            THEN elem || jsonb_build_object('usedAt', ${nowIso}::text, 'usedBy', ${usedBy}::text)
            ELSE elem
          END
        )
        FROM jsonb_array_elements(COALESCE(data->'judgeCodes', '[]'::jsonb)) AS elem
      )
    ),
    updated_at = ${nowIso}::timestamptz
    WHERE id = ${hackathonId}::text
      AND EXISTS (
        SELECT 1
        FROM jsonb_array_elements(COALESCE(data->'judgeCodes', '[]'::jsonb)) AS elem
        WHERE elem->>'codeHash' = ${codeHash}::text
          AND (elem->>'usedAt') IS NULL
          AND (elem->>'expiresAt')::timestamptz > ${nowIso}::timestamptz
      )
    RETURNING id
  `) as { id: string }[];
  return rows.length > 0;
}

export async function deleteHackathonAsync(id: string): Promise<boolean> {
  if (!isPostgresConfigured()) return fileDb.deleteHackathon(id);
  await ensureStoreReady();
  const sql = getSql();
  const rows = (await sql`DELETE FROM nemo_hackathons WHERE id = ${id} RETURNING id`) as { id: string }[];
  return rows.length > 0;
}

/* ---------- Submissions ---------- */

export async function listSubmissionsAsync(): Promise<Submission[]> {
  if (!isPostgresConfigured()) return fileDb.getSubmissions();
  await ensureStoreReady();
  const sql = getSql();
  const rows = (await sql`SELECT data FROM nemo_submissions ORDER BY created_at DESC`) as { data: Submission }[];
  return rows.map((r) => r.data);
}

export async function getSubmissionByIdAsync(id: string): Promise<Submission | undefined> {
  if (!isPostgresConfigured()) return fileDb.getSubmissionById(id);
  await ensureStoreReady();
  const sql = getSql();
  const rows = (await sql`SELECT data FROM nemo_submissions WHERE id = ${id} LIMIT 1`) as { data: Submission }[];
  return rows[0]?.data;
}

export async function findSubmissionByRepoAsync(owner: string, repo: string, hackathonId?: string): Promise<Submission | undefined> {
  if (!isPostgresConfigured()) return fileDb.findSubmissionByRepo(owner, repo, hackathonId);
  await ensureStoreReady();
  const sql = getSql();
  const key = repoKey(owner, repo);
  const rows = (hackathonId
    ? await sql`SELECT data FROM nemo_submissions WHERE is_demo = FALSE AND repo_key = ${key} AND hackathon_id = ${hackathonId} LIMIT 1`
    : await sql`SELECT data FROM nemo_submissions WHERE is_demo = FALSE AND repo_key = ${key} LIMIT 1`) as { data: Submission }[];
  return rows[0]?.data;
}

export async function createSubmissionAsync(sub: Omit<Submission, "id" | "createdAt" | "updatedAt">): Promise<Submission> {
  if (!isPostgresConfigured()) return fileDb.createSubmission(sub);
  await ensureStoreReady();
  const sql = getSql();
  const now = new Date().toISOString();
  const created: Submission = {
    ...sub,
    id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: now,
    updatedAt: now,
  };
  await sql`
    INSERT INTO nemo_submissions (id, hackathon_id, repo_key, is_demo, data, created_at, updated_at)
    VALUES (
      ${created.id},
      ${created.hackathonId ?? null},
      ${repoKey(created.owner, created.repo)},
      ${created.isDemo},
      ${JSON.stringify(created)}::jsonb,
      ${now},
      ${now}
    )
  `;
  await addAuditTrailAsync({
    submissionId: created.id,
    actor: "Participant",
    action: "CREATE_SUBMISSION",
    details: `Created submission for ${sub.repoUrl}`,
  });
  return created;
}

export async function mutateSubmissionAsync(id: string, fn: (s: Submission) => void): Promise<Submission | null> {
  if (!isPostgresConfigured()) return fileDb.mutateSubmission(id, (s) => fn(s));
  await ensureStoreReady();
  const sql = getSql();
  const rows = (await sql`SELECT data FROM nemo_submissions WHERE id = ${id} LIMIT 1`) as { data: Submission }[];
  const doc = rows[0]?.data;
  if (!doc) return null;
  fn(doc);
  doc.updatedAt = new Date().toISOString();
  await sql`
    UPDATE nemo_submissions
    SET hackathon_id = ${doc.hackathonId ?? null},
        repo_key = ${repoKey(doc.owner, doc.repo)},
        data = ${JSON.stringify(doc)}::jsonb,
        updated_at = ${doc.updatedAt}
    WHERE id = ${id}
  `;
  return doc;
}

export async function deleteSubmissionAsync(id: string): Promise<boolean> {
  if (!isPostgresConfigured()) return fileDb.deleteSubmission(id);
  await ensureStoreReady();
  const sql = getSql();
  const rows = (await sql`DELETE FROM nemo_submissions WHERE id = ${id} RETURNING id`) as { id: string }[];
  if (!rows.length) return false;
  await sql`DELETE FROM nemo_repro_jobs WHERE submission_id = ${id}`;
  return true;
}

/* ---------- Reproducibility Jobs ---------- */

export async function listReproJobsAsync(submissionId?: string): Promise<ReproducibilityJob[]> {
  if (!isPostgresConfigured()) return fileDb.getReproducibilityJobs(submissionId);
  await ensureStoreReady();
  const sql = getSql();
  const rows = (submissionId
    ? await sql`SELECT data FROM nemo_repro_jobs WHERE submission_id = ${submissionId} ORDER BY created_at DESC LIMIT 200`
    : await sql`SELECT data FROM nemo_repro_jobs ORDER BY created_at DESC LIMIT 200`) as { data: ReproducibilityJob }[];
  return rows.map((r) => r.data);
}

export async function saveReproJobAsync(job: ReproducibilityJob): Promise<void> {
  if (!isPostgresConfigured()) return fileDb.saveReproducibilityJob(job);
  await ensureStoreReady();
  const sql = getSql();
  const now = new Date().toISOString();
  await sql`
    INSERT INTO nemo_repro_jobs (id, submission_id, data, created_at, updated_at)
    VALUES (${job.id}, ${job.submissionId}, ${JSON.stringify(job)}::jsonb, ${job.createdAt || now}, ${now})
    ON CONFLICT (id) DO UPDATE
    SET data = ${JSON.stringify(job)}::jsonb,
        updated_at = ${now}
  `;
  await mutateSubmissionAsync(job.submissionId, (s) => {
    s.reproducibilityJobId = job.id;
  });
}

/* ---------- Audit Trail ---------- */

export async function listAuditTrailAsync(submissionId?: string): Promise<AuditTrailEntry[]> {
  if (!isPostgresConfigured()) return fileDb.getAuditTrail(submissionId);
  await ensureStoreReady();
  const sql = getSql();
  const rows = (submissionId
    ? await sql`SELECT data FROM nemo_audit_trail WHERE submission_id = ${submissionId} ORDER BY timestamp DESC LIMIT 200`
    : await sql`SELECT data FROM nemo_audit_trail ORDER BY timestamp DESC LIMIT 200`) as { data: AuditTrailEntry }[];
  return rows.map((r) => r.data);
}

export async function addAuditTrailAsync(entry: Omit<AuditTrailEntry, "id" | "timestamp">): Promise<AuditTrailEntry> {
  if (!isPostgresConfigured()) return fileDb.addAuditTrail(entry);
  await ensureStoreReady();
  const sql = getSql();
  const created: AuditTrailEntry = {
    ...entry,
    id: `trail_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
  };
  await sql`
    INSERT INTO nemo_audit_trail (id, submission_id, timestamp, data)
    VALUES (${created.id}, ${created.submissionId}, ${created.timestamp}, ${JSON.stringify(created)}::jsonb)
  `;
  return created;
}
