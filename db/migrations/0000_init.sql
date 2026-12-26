CREATE TABLE "audit_findings" (
	"id" text NOT NULL,
	"submission_id" text NOT NULL,
	"run_id" text,
	"criterion_id" text NOT NULL,
	"title" text NOT NULL,
	"status" text NOT NULL,
	"severity" text NOT NULL,
	"summary" text NOT NULL,
	"reasoning_summary" text NOT NULL,
	"verification_method" text NOT NULL,
	"ai_confidence" smallint,
	"uncertainties" text,
	"recommended_action" text NOT NULL,
	"requires_human_review" boolean DEFAULT false NOT NULL,
	"human_review_status" text DEFAULT 'PENDING' NOT NULL,
	"human_review_note" text,
	"reviewed_by" text,
	"reviewed_at" timestamp with time zone,
	CONSTRAINT "audit_findings_submission_id_id_pk" PRIMARY KEY("submission_id","id")
);
--> statement-breakpoint
CREATE TABLE "audit_runs" (
	"id" text PRIMARY KEY NOT NULL,
	"submission_id" text NOT NULL,
	"stage" text NOT NULL,
	"profile_id" text NOT NULL,
	"profile_version" text NOT NULL,
	"requested_ref" text,
	"commit_sha" char(40),
	"branch" text,
	"previous_run_id" text,
	"files_in_tree" integer,
	"files_scanned" integer,
	"duration_seconds" numeric(8, 2),
	"changes" jsonb,
	"ai_record" jsonb,
	"error" text,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "audit_trail" (
	"id" text PRIMARY KEY NOT NULL,
	"submission_id" text NOT NULL,
	"actor" text NOT NULL,
	"action" text NOT NULL,
	"previous_value" text,
	"new_value" text,
	"details" text NOT NULL,
	"timestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "evidence_records" (
	"id" text NOT NULL,
	"submission_id" text NOT NULL,
	"finding_id" text NOT NULL,
	"kind" text NOT NULL,
	"file_path" text,
	"start_line" integer,
	"end_line" integer,
	"snippet" text,
	"url" text,
	"description" text NOT NULL,
	CONSTRAINT "evidence_records_submission_id_finding_id_id_pk" PRIMARY KEY("submission_id","finding_id","id")
);
--> statement-breakpoint
CREATE TABLE "reproducibility_jobs" (
	"id" text PRIMARY KEY NOT NULL,
	"submission_id" text NOT NULL,
	"commit_sha" char(40) NOT NULL,
	"project_type" text NOT NULL,
	"status" text NOT NULL,
	"plan" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"logs" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"exit_code" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "requirement_profiles" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"version" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"criteria" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rubric_assessments" (
	"submission_id" text NOT NULL,
	"criterion_id" text NOT NULL,
	"judge_points" numeric(5, 2),
	"judge_note" text,
	"suggested_points" numeric(5, 2),
	"suggested_explanation" text,
	"suggested_evidence_ids" jsonb,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rubric_assessments_submission_id_criterion_id_pk" PRIMARY KEY("submission_id","criterion_id")
);
--> statement-breakpoint
CREATE TABLE "rubrics" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"version" text NOT NULL,
	"criteria" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "submissions" (
	"id" text PRIMARY KEY NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL,
	"name" text NOT NULL,
	"tagline" text DEFAULT '' NOT NULL,
	"repo_url" text NOT NULL,
	"owner" text NOT NULL,
	"repo" text NOT NULL,
	"default_branch" text DEFAULT 'main' NOT NULL,
	"analyzed_commit" char(40),
	"track" text NOT NULL,
	"profile_id" text,
	"claimed_technologies" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"demo_url" text,
	"video_url" text,
	"license_name" text,
	"license_spdx" text,
	"audit_status" text DEFAULT 'NEVER_AUDITED' NOT NULL,
	"evaluation_status" text DEFAULT 'NOT_EVALUATED' NOT NULL,
	"judge_notes" text,
	"stats" jsonb,
	"last_audited_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "audit_findings" ADD CONSTRAINT "audit_findings_submission_id_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_findings" ADD CONSTRAINT "audit_findings_run_id_audit_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."audit_runs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_runs" ADD CONSTRAINT "audit_runs_submission_id_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_trail" ADD CONSTRAINT "audit_trail_submission_id_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence_records" ADD CONSTRAINT "evidence_records_submission_id_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reproducibility_jobs" ADD CONSTRAINT "reproducibility_jobs_submission_id_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rubric_assessments" ADD CONSTRAINT "rubric_assessments_submission_id_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_profile_id_requirement_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."requirement_profiles"("id") ON DELETE set null ON UPDATE no action;