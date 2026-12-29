-- NEMO-JUDGE Production PostgreSQL Schema (PostgreSQL 16+ / Neon Postgres / Supabase)
-- Preserves core invariants:
--   1. AI suggestions are stored separately from official judge points.
--   2. Missing/unassessed points stay NULL (never coerced to 0).
--   3. Every audit run is pinned to an exact commit SHA and profile version.
--   4. Demo records are explicitly flagged (is_demo = true).

CREATE TABLE IF NOT EXISTS requirement_profiles (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  version     TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  criteria    JSONB NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rubrics (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  version     TEXT NOT NULL,
  criteria    JSONB NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS submissions (
  id                     TEXT PRIMARY KEY,
  is_demo                BOOLEAN NOT NULL DEFAULT FALSE,
  name                   TEXT NOT NULL,
  tagline                TEXT NOT NULL DEFAULT '',
  repo_url               TEXT NOT NULL,
  owner                  TEXT NOT NULL,
  repo                   TEXT NOT NULL,
  default_branch         TEXT NOT NULL DEFAULT 'main',
  analyzed_commit        CHAR(40),
  track                  TEXT NOT NULL,
  profile_id             TEXT REFERENCES requirement_profiles(id) ON DELETE SET NULL,
  claimed_technologies   JSONB NOT NULL DEFAULT '[]'::jsonb,
  demo_url               TEXT,
  video_url              TEXT,
  license_name           TEXT,
  license_spdx           TEXT,
  audit_status           TEXT NOT NULL DEFAULT 'NEVER_AUDITED',
  evaluation_status      TEXT NOT NULL DEFAULT 'NOT_EVALUATED',
  judge_notes            TEXT,
  stats                  JSONB,
  last_audited_at        TIMESTAMPTZ,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Prevent duplicate registrations of the same real public repository.
CREATE UNIQUE INDEX IF NOT EXISTS idx_submissions_unique_repo
  ON submissions (LOWER(owner), LOWER(repo))
  WHERE is_demo = FALSE;

CREATE INDEX IF NOT EXISTS idx_submissions_track ON submissions (track);
CREATE INDEX IF NOT EXISTS idx_submissions_audit_status ON submissions (audit_status);
CREATE INDEX IF NOT EXISTS idx_submissions_created_at ON submissions (created_at DESC);

CREATE TABLE IF NOT EXISTS audit_runs (
  id               TEXT PRIMARY KEY,
  submission_id    TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  stage            TEXT NOT NULL,
  profile_id       TEXT NOT NULL,
  profile_version  TEXT NOT NULL,
  requested_ref    TEXT,
  commit_sha       CHAR(40),
  branch           TEXT,
  previous_run_id  TEXT REFERENCES audit_runs(id) ON DELETE SET NULL,
  files_in_tree    INTEGER,
  files_scanned    INTEGER,
  duration_seconds NUMERIC(8,2),
  changes          JSONB,
  ai_record        JSONB,
  error            TEXT,
  started_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at     TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_audit_runs_submission ON audit_runs (submission_id, started_at DESC);

CREATE TABLE IF NOT EXISTS audit_findings (
  id                    TEXT NOT NULL,
  submission_id         TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  run_id                TEXT REFERENCES audit_runs(id) ON DELETE SET NULL,
  criterion_id          TEXT NOT NULL,
  title                 TEXT NOT NULL,
  status                TEXT NOT NULL,
  severity              TEXT NOT NULL,
  summary               TEXT NOT NULL,
  reasoning_summary     TEXT NOT NULL,
  verification_method   TEXT NOT NULL,
  ai_confidence         SMALLINT CHECK (ai_confidence IS NULL OR (ai_confidence >= 0 AND ai_confidence <= 100)),
  uncertainties         TEXT,
  recommended_action    TEXT NOT NULL,
  requires_human_review BOOLEAN NOT NULL DEFAULT FALSE,
  human_review_status   TEXT NOT NULL DEFAULT 'PENDING',
  human_review_note     TEXT,
  reviewed_by           TEXT,
  reviewed_at           TIMESTAMPTZ,
  PRIMARY KEY (submission_id, id)
);

CREATE INDEX IF NOT EXISTS idx_findings_criterion ON audit_findings (criterion_id, status);
CREATE INDEX IF NOT EXISTS idx_findings_review_queue
  ON audit_findings (submission_id)
  WHERE requires_human_review = TRUE AND human_review_status = 'PENDING';

CREATE TABLE IF NOT EXISTS evidence_records (
  id            TEXT NOT NULL,
  submission_id TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  finding_id    TEXT NOT NULL,
  kind          TEXT NOT NULL,
  file_path     TEXT,
  start_line    INTEGER,
  end_line      INTEGER,
  snippet       TEXT,
  url           TEXT,
  description   TEXT NOT NULL,
  PRIMARY KEY (submission_id, finding_id, id),
  FOREIGN KEY (submission_id, finding_id) REFERENCES audit_findings(submission_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS rubric_assessments (
  submission_id          TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  criterion_id           TEXT NOT NULL,
  -- Judge points stay NULL until explicitly recorded (never coerced to 0).
  judge_points           NUMERIC(5,2) CHECK (judge_points IS NULL OR (judge_points >= 0 AND judge_points <= 100)),
  judge_note             TEXT,
  -- Provisional AI suggestions are stored separately from official judge scores.
  suggested_points       NUMERIC(5,2) CHECK (suggested_points IS NULL OR (suggested_points >= 0 AND suggested_points <= 100)),
  suggested_explanation  TEXT,
  suggested_evidence_ids JSONB,
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (submission_id, criterion_id)
);

CREATE TABLE IF NOT EXISTS reproducibility_jobs (
  id             TEXT PRIMARY KEY,
  submission_id  TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  commit_sha     CHAR(40) NOT NULL,
  project_type   TEXT NOT NULL,
  status         TEXT NOT NULL,
  plan           JSONB NOT NULL DEFAULT '[]'::jsonb,
  logs           JSONB NOT NULL DEFAULT '[]'::jsonb,
  exit_code      INTEGER,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_repro_submission ON reproducibility_jobs (submission_id, created_at DESC);

CREATE TABLE IF NOT EXISTS audit_trail (
  id             TEXT PRIMARY KEY,
  submission_id  TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  actor          TEXT NOT NULL,
  action         TEXT NOT NULL,
  previous_value TEXT,
  new_value      TEXT,
  details        TEXT NOT NULL,
  timestamp      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_trail_submission ON audit_trail (submission_id, timestamp DESC);

-- Auto-maintain updated_at timestamps.
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_submissions_updated_at ON submissions;
CREATE TRIGGER trg_submissions_updated_at
  BEFORE UPDATE ON submissions FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_rubric_assessments_updated_at ON rubric_assessments;
CREATE TRIGGER trg_rubric_assessments_updated_at
  BEFORE UPDATE ON rubric_assessments FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Persistent per-row JSONB entity tables for Neon Serverless Postgres (matches db/migrations/0001_neon_persistence.sql).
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
