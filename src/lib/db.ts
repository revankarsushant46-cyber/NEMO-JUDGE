// File-backed JSON store. Suitable for a single-instance demo deployment;
// see README "Known limitations" for the planned Postgres migration.

import fs from "fs";
import os from "os";
import path from "path";
import { AuditTrailEntry, Hackathon, ReproducibilityJob, RequirementProfile, Rubric, Submission } from "@/types";
import { ALL_PROFILES, DEFAULT_REQUIREMENT_PROFILE, DEFAULT_RUBRIC, createDemoSubmissions, createSeedHackathons } from "./profiles";

const STORE_VERSION = 2;

// Serverless hosts (e.g. Vercel) only allow writes to the temp directory.
const DATA_DIR =
  process.env.NEMO_DATA_DIR || (process.env.VERCEL ? path.join(os.tmpdir(), "nemo-judge") : path.join(process.cwd(), "data"));
const STORE_PATH = path.join(DATA_DIR, "store.json");

export interface DatabaseSchema {
  version: number;
  hackathons: Hackathon[];
  submissions: Submission[];
  requirementProfiles: RequirementProfile[];
  rubrics: Rubric[];
  reproducibilityJobs: ReproducibilityJob[];
  auditTrail: AuditTrailEntry[];
}

function seed(): DatabaseSchema {
  return {
    version: STORE_VERSION,
    hackathons: createSeedHackathons(),
    submissions: createDemoSubmissions(),
    requirementProfiles: ALL_PROFILES,
    rubrics: [DEFAULT_RUBRIC],
    reproducibilityJobs: [],
    auditTrail: [
      {
        id: "trail_demo_01",
        submissionId: "sub_demo_ledgerlens",
        actor: "System",
        action: "DEMO_DATA_SEEDED",
        timestamp: "2026-10-30T00:00:00Z",
        details: "Fictional demo submission created to illustrate the interface. No live scan was performed.",
      },
    ],
  };
}

function writeAtomic(data: DatabaseSchema) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${STORE_PATH}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf-8");
  const maxAttempts = 5;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      fs.renameSync(tmp, STORE_PATH);
      return;
    } catch (err: any) {
      const retryable = err?.code === "EPERM" || err?.code === "EACCES" || err?.code === "EBUSY";
      if (!retryable || attempt === maxAttempts) {
        if (retryable) {
          // Windows fallback when another handle/indexer briefly blocks atomic rename over an existing file.
          fs.copyFileSync(tmp, STORE_PATH);
          try { fs.unlinkSync(tmp); } catch {}
          return;
        }
        try { fs.unlinkSync(tmp); } catch {}
        throw err;
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 15 * attempt);
    }
  }
}

export function getDatabase(): DatabaseSchema {
  if (fs.existsSync(STORE_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, "utf-8"));
      if (parsed?.version === STORE_VERSION) {
        // Add profiles introduced after the store was created, without touching existing versions.
        for (const p of ALL_PROFILES) if (!parsed.requirementProfiles.some((x: RequirementProfile) => x.id === p.id)) parsed.requirementProfiles.push(p);
        // Backfill hackathons array non-destructively for existing store.json files.
        let migrated = false;
        if (!Array.isArray(parsed.hackathons)) {
          parsed.hackathons = createSeedHackathons();
          migrated = true;
        } else {
          // Ensure all 5 public-catalog hackathons exist and keep canonical codes for seeded events.
          const seeds = createSeedHackathons();
          const seedById = new Map(seeds.map((s) => [s.id, s]));
          for (const h of parsed.hackathons) {
            const canonical = seedById.get(h.id);
            if (canonical && h.isSample && h.hackathonCode !== canonical.hackathonCode) {
              h.hackathonCode = canonical.hackathonCode;
              migrated = true;
            }
            if (!h.hackathonCode) {
              h.hackathonCode = canonical?.hackathonCode || `NEMO-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
              migrated = true;
            }
            if (!Array.isArray(h.judgeCodes)) {
              h.judgeCodes = [];
              migrated = true;
            }
            if (!h.mode) {
              h.mode = "PRE_REGISTERED";
              migrated = true;
            }
          }
          for (const seedHack of seeds) {
            if (!parsed.hackathons.some((x: Hackathon) => x.id === seedHack.id)) {
              parsed.hackathons.push(seedHack);
              migrated = true;
            }
          }
        }
        // Keep the demo showcase submission linked to the default Nebius x NVIDIA hackathon.
        const demoSub = parsed.submissions?.find((s: Submission) => s.id === "sub_demo_ledgerlens");
        if (demoSub && !demoSub.hackathonId) {
          demoSub.hackathonId = "hack_nebius_nvidia_2026";
          migrated = true;
        }
        if (migrated) writeAtomic(parsed);
        return parsed;
      }
      console.warn("store.json has an older schema; reseeding.");
    } catch (err) {
      console.error("store.json is unreadable; reseeding.", err);
    }
  }
  const data = seed();
  writeAtomic(data);
  return data;
}

export function saveDatabase(data: DatabaseSchema): void {
  writeAtomic(data);
}

export function getSubmissions(): Submission[] {
  return getDatabase().submissions;
}

export function getSubmissionById(id: string): Submission | undefined {
  return getDatabase().submissions.find((s) => s.id === id);
}

export function findSubmissionByRepo(owner: string, repo: string, hackathonId?: string): Submission | undefined {
  return getDatabase().submissions.find(
    (s) =>
      !s.isDemo &&
      s.owner.toLowerCase() === owner.toLowerCase() &&
      s.repo.toLowerCase() === repo.toLowerCase() &&
      (hackathonId ? s.hackathonId === hackathonId : true)
  );
}

export function getHackathons(): Hackathon[] {
  return getDatabase().hackathons;
}

export function getHackathonById(id: string): Hackathon | undefined {
  return getDatabase().hackathons.find((h) => h.id === id || h.slug === id);
}

export function getHackathonByCode(code: string): Hackathon | undefined {
  const norm = code.trim().toUpperCase();
  if (!norm) return undefined;
  return getDatabase().hackathons.find((h) => h.hackathonCode?.toUpperCase() === norm);
}

export function createHackathon(input: Omit<Hackathon, "id" | "createdAt" | "updatedAt">): Hackathon {
  const db = getDatabase();
  const now = new Date().toISOString();
  const created: Hackathon = {
    ...input,
    id: `hack_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: now,
    updatedAt: now,
  };
  db.hackathons.unshift(created);
  saveDatabase(db);
  return created;
}

export function updateHackathon(id: string, fn: (h: Hackathon) => void): Hackathon | null {
  const db = getDatabase();
  const h = db.hackathons.find((x) => x.id === id);
  if (!h) return null;
  fn(h);
  h.updatedAt = new Date().toISOString();
  saveDatabase(db);
  return h;
}

export function deleteHackathon(id: string): boolean {
  const db = getDatabase();
  const idx = db.hackathons.findIndex((h) => h.id === id);
  if (idx === -1) return false;
  db.hackathons.splice(idx, 1);
  saveDatabase(db);
  return true;
}

export function createSubmission(sub: Omit<Submission, "id" | "createdAt" | "updatedAt">): Submission {
  const db = getDatabase();
  const now = new Date().toISOString();
  const created: Submission = {
    ...sub,
    id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: now,
    updatedAt: now,
  };
  db.submissions.unshift(created);
  db.auditTrail.unshift({
    id: `trail_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    submissionId: created.id,
    actor: "Participant",
    action: "CREATE_SUBMISSION",
    timestamp: now,
    details: `Created submission for ${sub.repoUrl}`,
  });
  saveDatabase(db);
  return created;
}

/** Reads the latest store, applies fn to one submission and saves. Returns null if not found. */
export function mutateSubmission(id: string, fn: (s: Submission, db: DatabaseSchema) => void): Submission | null {
  const db = getDatabase();
  const sub = db.submissions.find((s) => s.id === id);
  if (!sub) return null;
  fn(sub, db);
  sub.updatedAt = new Date().toISOString();
  saveDatabase(db);
  return sub;
}

export function deleteSubmission(id: string): boolean {
  const db = getDatabase();
  const idx = db.submissions.findIndex((s) => s.id === id);
  if (idx === -1) return false;
  db.submissions.splice(idx, 1);
  db.reproducibilityJobs = db.reproducibilityJobs.filter((j) => j.submissionId !== id);
  saveDatabase(db);
  return true;
}

export function getRequirementProfiles(): RequirementProfile[] {
  return getDatabase().requirementProfiles;
}

export function getRubrics(): Rubric[] {
  return getDatabase().rubrics;
}

export function getReproducibilityJobs(submissionId?: string): ReproducibilityJob[] {
  const jobs = getDatabase().reproducibilityJobs;
  return submissionId ? jobs.filter((j) => j.submissionId === submissionId) : jobs;
}

export function saveReproducibilityJob(job: ReproducibilityJob): void {
  const db = getDatabase();
  const idx = db.reproducibilityJobs.findIndex((j) => j.id === job.id);
  if (idx !== -1) db.reproducibilityJobs[idx] = job;
  else db.reproducibilityJobs.unshift(job);
  db.reproducibilityJobs = db.reproducibilityJobs.slice(0, 200);
  const sub = db.submissions.find((s) => s.id === job.submissionId);
  if (sub) sub.reproducibilityJobId = job.id;
  saveDatabase(db);
}

export function addAuditTrail(entry: Omit<AuditTrailEntry, "id" | "timestamp">): AuditTrailEntry {
  const db = getDatabase();
  const created: AuditTrailEntry = {
    ...entry,
    id: `trail_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
  };
  db.auditTrail.unshift(created);
  saveDatabase(db);
  return created;
}

export function getAuditTrail(submissionId?: string): AuditTrailEntry[] {
  const trail = getDatabase().auditTrail;
  return submissionId ? trail.filter((t) => t.submissionId === submissionId) : trail;
}

/** The profile a submission is audited against (falls back to the default hackathon profile). */
export function getProfileFor(sub: Pick<Submission, "profileId">): RequirementProfile {
  const profiles = getRequirementProfiles();
  return profiles.find((p) => p.id === sub.profileId) || profiles.find((p) => p.id === DEFAULT_REQUIREMENT_PROFILE.id) || profiles[0];
}
