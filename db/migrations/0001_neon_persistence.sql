-- Additive migration: persistent per-row JSONB entity tables for Neon Serverless Postgres.
-- Safe to run multiple times (IF NOT EXISTS). Paired with runtime auto-init in src/lib/db-store.ts.

CREATE TABLE IF NOT EXISTS nemo_hackathons (
  id TEXT PRIMARY KEY,
  hackathon_code TEXT UNIQUE NOT NULL,
  data JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nemo_submissions (
  id TEXT PRIMARY KEY,
  hackathon_id TEXT,
  repo_key TEXT NOT NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  data JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_nemo_submissions_hackathon ON nemo_submissions (hackathon_id);
CREATE INDEX IF NOT EXISTS idx_nemo_submissions_repo ON nemo_submissions (repo_key);

CREATE TABLE IF NOT EXISTS nemo_repro_jobs (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL,
  data JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_nemo_repro_jobs_submission ON nemo_repro_jobs (submission_id);

CREATE TABLE IF NOT EXISTS nemo_audit_trail (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  data JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_nemo_audit_trail_submission ON nemo_audit_trail (submission_id);
CREATE INDEX IF NOT EXISTS idx_nemo_audit_trail_ts ON nemo_audit_trail (timestamp DESC);
