// Type-safe Drizzle ORM schema matching db/schema.sql (PostgreSQL 16+ / Neon Postgres).
// Keeps AI suggestions separate from judge points and leaves unassessed points NULL.

import {
  boolean,
  char,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import type {
  AiRunRecord,
  AuditStage,
  FindingSeverity,
  FindingStatus,
  HackathonTrack,
  RequirementCriterion,
  ReproducibilityJob,
  ReproducibilityStatus,
  RubricCriterion,
  SubmissionStats,
  VerificationMethod,
} from "@/types";

export const requirementProfiles = pgTable("requirement_profiles", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  version: text("version").notNull(),
  description: text("description").notNull().default(""),
  criteria: jsonb("criteria").$type<RequirementCriterion[]>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const rubrics = pgTable("rubrics", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  version: text("version").notNull(),
  criteria: jsonb("criteria").$type<RubricCriterion[]>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const submissions = pgTable("submissions", {
  id: text("id").primaryKey(),
  isDemo: boolean("is_demo").notNull().default(false),
  name: text("name").notNull(),
  tagline: text("tagline").notNull().default(""),
  repoUrl: text("repo_url").notNull(),
  owner: text("owner").notNull(),
  repo: text("repo").notNull(),
  defaultBranch: text("default_branch").notNull().default("main"),
  analyzedCommit: char("analyzed_commit", { length: 40 }),
  track: text("track").$type<HackathonTrack>().notNull(),
  profileId: text("profile_id").references(() => requirementProfiles.id, { onDelete: "set null" }),
  claimedTechnologies: jsonb("claimed_technologies").$type<string[]>().notNull().default([]),
  demoUrl: text("demo_url"),
  videoUrl: text("video_url"),
  licenseName: text("license_name"),
  licenseSpdx: text("license_spdx"),
  auditStatus: text("audit_status").notNull().default("NEVER_AUDITED"),
  evaluationStatus: text("evaluation_status").notNull().default("NOT_EVALUATED"),
  judgeNotes: text("judge_notes"),
  stats: jsonb("stats").$type<SubmissionStats | null>(),
  lastAuditedAt: timestamp("last_audited_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const auditRuns = pgTable("audit_runs", {
  id: text("id").primaryKey(),
  submissionId: text("submission_id")
    .notNull()
    .references(() => submissions.id, { onDelete: "cascade" }),
  stage: text("stage").$type<AuditStage>().notNull(),
  profileId: text("profile_id").notNull(),
  profileVersion: text("profile_version").notNull(),
  requestedRef: text("requested_ref"),
  commitSha: char("commit_sha", { length: 40 }),
  branch: text("branch"),
  previousRunId: text("previous_run_id"),
  filesInTree: integer("files_in_tree"),
  filesScanned: integer("files_scanned"),
  durationSeconds: numeric("duration_seconds", { precision: 8, scale: 2 }),
  changes: jsonb("changes").$type<{ criterionId: string; from: FindingStatus | null; to: FindingStatus }[]>(),
  aiRecord: jsonb("ai_record").$type<AiRunRecord>(),
  error: text("error"),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

export const auditFindings = pgTable(
  "audit_findings",
  {
    id: text("id").notNull(),
    submissionId: text("submission_id")
      .notNull()
      .references(() => submissions.id, { onDelete: "cascade" }),
    runId: text("run_id").references(() => auditRuns.id, { onDelete: "set null" }),
    criterionId: text("criterion_id").notNull(),
    title: text("title").notNull(),
    status: text("status").$type<FindingStatus>().notNull(),
    severity: text("severity").$type<FindingSeverity>().notNull(),
    summary: text("summary").notNull(),
    reasoningSummary: text("reasoning_summary").notNull(),
    verificationMethod: text("verification_method").$type<VerificationMethod>().notNull(),
    aiConfidence: smallint("ai_confidence"),
    uncertainties: text("uncertainties"),
    recommendedAction: text("recommended_action").notNull(),
    requiresHumanReview: boolean("requires_human_review").notNull().default(false),
    humanReviewStatus: text("human_review_status").notNull().default("PENDING"),
    humanReviewNote: text("human_review_note"),
    reviewedBy: text("reviewed_by"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  },
  (t) => [primaryKey({ columns: [t.submissionId, t.id] })]
);

export const evidenceRecords = pgTable(
  "evidence_records",
  {
    id: text("id").notNull(),
    submissionId: text("submission_id")
      .notNull()
      .references(() => submissions.id, { onDelete: "cascade" }),
    findingId: text("finding_id").notNull(),
    kind: text("kind").notNull(),
    filePath: text("file_path"),
    startLine: integer("start_line"),
    endLine: integer("end_line"),
    snippet: text("snippet"),
    url: text("url"),
    description: text("description").notNull(),
  },
  (t) => [primaryKey({ columns: [t.submissionId, t.findingId, t.id] })]
);

export const rubricAssessments = pgTable(
  "rubric_assessments",
  {
    submissionId: text("submission_id")
      .notNull()
      .references(() => submissions.id, { onDelete: "cascade" }),
    criterionId: text("criterion_id").notNull(),
    judgePoints: numeric("judge_points", { precision: 5, scale: 2 }),
    judgeNote: text("judge_note"),
    suggestedPoints: numeric("suggested_points", { precision: 5, scale: 2 }),
    suggestedExplanation: text("suggested_explanation"),
    suggestedEvidenceIds: jsonb("suggested_evidence_ids").$type<string[]>(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.submissionId, t.criterionId] })]
);

export const reproducibilityJobs = pgTable("reproducibility_jobs", {
  id: text("id").primaryKey(),
  submissionId: text("submission_id")
    .notNull()
    .references(() => submissions.id, { onDelete: "cascade" }),
  commitSha: char("commit_sha", { length: 40 }).notNull(),
  projectType: text("project_type").notNull(),
  status: text("status").$type<ReproducibilityStatus>().notNull(),
  plan: jsonb("plan").$type<ReproducibilityJob["plan"]>().notNull().default([]),
  logs: jsonb("logs").$type<ReproducibilityJob["logs"]>().notNull().default([]),
  exitCode: integer("exit_code"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const auditTrail = pgTable("audit_trail", {
  id: text("id").primaryKey(),
  submissionId: text("submission_id")
    .notNull()
    .references(() => submissions.id, { onDelete: "cascade" }),
  actor: text("actor").notNull(),
  action: text("action").notNull(),
  previousValue: text("previous_value"),
  newValue: text("new_value"),
  details: text("details").notNull(),
  timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
});
