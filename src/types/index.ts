// NEMO-JUDGE Core Types

/**
 * Finding status. "Unknown is not passed": anything the system could not
 * establish is NOT_VERIFIED, never VERIFIED.
 */
export type FindingStatus =
  | "VERIFIED"
  | "PARTIAL"
  | "MISSING"
  | "CONTRADICTED"
  | "NOT_VERIFIED"
  | "NOT_APPLICABLE";

export const FINDING_STATUSES: FindingStatus[] = [
  "VERIFIED",
  "PARTIAL",
  "MISSING",
  "CONTRADICTED",
  "NOT_VERIFIED",
  "NOT_APPLICABLE",
];

export type FindingSeverity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO";

export type VerificationMethod = "DETERMINISTIC" | "AI_ASSISTED" | "REPRODUCIBILITY" | "HUMAN";

export type AuditStage =
  | "QUEUED"
  | "FETCHING_REPO"
  | "CHECKING_REQUIREMENTS"
  | "ANALYZING_EVIDENCE"
  | "PREPARING_REPORT"
  | "COMPLETED"
  | "FAILED";

export type ReproducibilityStatus =
  | "NOT_ATTEMPTED"
  | "QUEUED"
  | "RUNNING"
  | "PASSED"
  | "FAILED"
  | "TIMED_OUT"
  | "UNSUPPORTED"
  | "BLOCKED_BY_POLICY"
  | "BLOCKED_BY_CREDENTIALS";

/** Official tracks of the Nebius x NVIDIA Global AI Hackathon 2026. */
export type HackathonTrack =
  | "CODING_AGENTIC_ENGINEERING"
  | "BEST_APPS_AGENTS"
  | "PERSONAL_AI"
  | "PHYSICAL_AI";

export const TRACK_LABELS: Record<HackathonTrack, string> = {
  CODING_AGENTIC_ENGINEERING: "Coding & Agentic Engineering",
  BEST_APPS_AGENTS: "Best Apps & Agents",
  PERSONAL_AI: "Personal AI",
  PHYSICAL_AI: "Physical AI",
};

export const ALL_TRACKS = Object.keys(TRACK_LABELS) as HackathonTrack[];

/** Supported hackathon registration / hosting platforms. */
export type HackathonPlatform = "CUSTOM" | "DEVPOST" | "DORAHACKS" | "DEVFOLIO" | "MLH" | "LUMA";

export const HACKATHON_PLATFORM_LABELS: Record<HackathonPlatform, string> = {
  CUSTOM: "Custom / Manual",
  DEVPOST: "Devpost",
  DORAHACKS: "DoraHacks",
  DEVFOLIO: "Devfolio",
  MLH: "MLH",
  LUMA: "Luma",
};

export const ALL_PLATFORMS = Object.keys(HACKATHON_PLATFORM_LABELS) as HackathonPlatform[];

export type HackathonMode = "PRE_REGISTERED" | "IMPORT_ONLY";

export interface JudgeInviteCode {
  /** SHA-256 hash of the one-time Step-2 judge passcode (never stored plaintext). */
  codeHash: string;
  /** Short masked prefix for organizer audit display only (e.g. "4F8K..."). */
  hint: string;
  label?: string;
  createdAt: string;
  expiresAt: string;
  usedAt?: string;
  usedBy?: string;
}

export interface Hackathon {
  id: string;
  slug: string;
  /** Step-1 room code shared with invited judges (e.g. NEMO-7K4M). */
  hackathonCode: string;
  /** SHA-256 hash of the creator's master secret (allows generating one-time Judge PINs). */
  organizerSecretHash?: string;
  /** Single-use Step-2 codes issued by the organizer for judges entering via hackathonCode. */
  judgeCodes: JudgeInviteCode[];
  /** PRE_REGISTERED shows live participant uploads; IMPORT_ONLY prompts Excel/CSV upload. */
  mode: HackathonMode;
  sourceType?: "public-catalog" | "organizer-registered";
  name: string;
  tagline: string;
  organizerName: string;
  platform: HackathonPlatform;
  platformUrl?: string;
  description: string;
  guidelines: string[];
  deadline?: string;
  tracks: HackathonTrack[];
  profileId: string;
  status: "OPEN" | "JUDGING" | "CLOSED";
  /** True for seeded public-catalog events so sample/reference status stays transparent. */
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ConnectedAccount {
  provider: "GMAIL" | "GITHUB" | "DEVPOST" | "DORAHACKS" | "DEVFOLIO" | "MLH" | "LUMA";
  handle: string;
  url?: string;
  mode: "verified-public" | "profile-link" | "email-link" | "oauth";
  connectedAt: string;
}

/** A piece of evidence the system actually collected from the repository or submission. */
export interface EvidenceRecord {
  id: string;
  kind: "FILE" | "FILE_EXCERPT" | "REPO_METADATA" | "SUBMISSION_FIELD" | "ABSENCE";
  filePath?: string;
  startLine?: number;
  endLine?: number;
  snippet?: string;
  description: string;
  url?: string;
}

export type HumanReviewStatus = "PENDING" | "ACCEPTED" | "REJECTED" | "UNRESOLVED" | "NEEDS_EVIDENCE";

export interface AuditFinding {
  id: string;
  criterionId: string;
  title: string;
  status: FindingStatus;
  severity: FindingSeverity;
  summary: string;
  reasoningSummary: string;
  evidence: EvidenceRecord[];
  verificationMethod: VerificationMethod;
  /** 0-100, only for AI-assisted findings. */
  aiConfidence?: number;
  uncertainties?: string;
  recommendedAction: string;
  requiresHumanReview: boolean;
  humanReviewStatus: HumanReviewStatus;
  humanReviewNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export type RequirementCategory =
  | "COMPLETENESS"
  | "DOCUMENTATION"
  | "TECHNICAL_EVIDENCE"
  | "REPRODUCIBILITY"
  | "REQUIREMENT_ALIGNMENT";

export interface RequirementCriterion {
  id: string;
  name: string;
  category: RequirementCategory;
  detailedRequirement: string;
  mandatory: boolean;
  verificationMethod: VerificationMethod;
  applicableTracks: HackathonTrack[];
  severity: FindingSeverity;
  evidenceExpectations: string;
}

export interface RequirementProfile {
  id: string;
  name: string;
  version: string;
  description: string;
  hackathonName: string;
  sourceUrl: string;
  retrievedAt: string;
  criteria: RequirementCriterion[];
  createdAt: string;
}

export interface RubricCriterion {
  id: string;
  name: string;
  description: string;
  guidance: string;
  /** Percentage weight; weights of a rubric sum to 100. */
  weight: number;
  maxPoints: number;
}

export interface Rubric {
  id: string;
  name: string;
  version: string;
  criteria: RubricCriterion[];
}

/** Per-submission assessment of one rubric criterion. */
export interface RubricAssessment {
  criterionId: string;
  /** Provisional AI suggestion; never official. */
  suggestedPoints?: number;
  suggestedExplanation?: string;
  suggestedEvidenceIds?: string[];
  /** Points set by a human judge. Undefined = not assessed (not zero). */
  judgePoints?: number;
  judgeNote?: string;
}

export interface ExecutionLogEntry {
  timestamp: string;
  command?: string;
  text: string;
  type: "stdout" | "stderr" | "info" | "success" | "error";
}

export interface ReproducibilityJob {
  id: string;
  submissionId: string;
  commitSha: string;
  projectType: "node" | "python" | "unknown";
  /** Files the project type was detected from. */
  detectedFrom: string[];
  plan: { step: "install" | "build" | "test"; command: string; source: string }[];
  status: ReproducibilityStatus;
  statusReason: string;
  exitCode?: number;
  durationSeconds?: number;
  logs: ExecutionLogEntry[];
  runner: string | null;
  createdAt: string;
  executedAt?: string;
}

/** Record of one real call (or attempted call) to the model provider. */
export interface AiRunRecord {
  status: "COMPLETED" | "UNAVAILABLE" | "FAILED" | "INVALID_RESPONSE";
  reason?: string;
  provider: "nebius-token-factory" | "nvidia-build";
  baseUrl: string;
  model: string;
  promptVersion: string;
  responseId?: string;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  latencyMs?: number;
  callCount: number;
  evidenceIdsSent: string[];
  rejectedFindings: { reason: string; title: string }[];
  overallAssessment?: string;
  discrepancies?: string[];
  /** Questions the model suggests judges ask the team. Advisory. */
  judgeQuestions?: string[];
  timestamp: string;
}

export interface AuditRun {
  id: string;
  stage: AuditStage;
  startedAt: string;
  completedAt?: string;
  durationSeconds?: number;
  profileId: string;
  profileVersion: string;
  commitSha?: string;
  branch?: string;
  /** Branch or commit explicitly requested for this run, if any. */
  requestedRef?: string;
  /** Status changes per criterion compared with the previous completed run. */
  changes?: { criterionId: string; from: FindingStatus | null; to: FindingStatus }[];
  previousRunId?: string;
  filesInTree?: number;
  filesScanned?: number;
  error?: string;
  ai?: AiRunRecord;
}

export interface SubmissionStats {
  requirementsApplicable: number;
  requirementsVerified: number;
  needsAttention: number;
  unresolved: number;
}

export interface Submission {
  id: string;
  /** True for clearly labelled sample records. Real audits never mix with demo data. */
  isDemo: boolean;
  name: string;
  tagline: string;
  repoUrl: string;
  owner: string;
  repo: string;
  defaultBranch: string;
  analyzedCommit?: string;
  track: HackathonTrack;
  /** Requirement profile used for audits. Defaults to the hackathon profile. */
  profileId?: string;
  /** Optional registered hackathon this submission belongs to. */
  hackathonId?: string;
  teamName?: string;
  submittedByEmail?: string;
  /** Gmail or platform accounts linked by the participant (exported in final results sheet). */
  linkedEmail?: string;
  linkedAccounts?: ConnectedAccount[];
  /** Auto-flagged true when submitted after the hosting site's deadline. */
  isLate?: boolean;
  submittedVia?: HackathonPlatform;
  externalSubmissionUrl?: string;
  claimedTechnologies: string[];
  demoUrl?: string;
  videoUrl?: string;
  licenseName?: string;
  licenseSpdx?: string;
  auditStatus: "NEVER_AUDITED" | "IN_PROGRESS" | "AUDIT_COMPLETE" | "AUDIT_FAILED";
  lastAuditedAt?: string;
  stats?: SubmissionStats;
  latestFindings: AuditFinding[];
  auditRuns: AuditRun[];
  reproducibilityJobId?: string;
  rubricAssessments: RubricAssessment[];
  judgeNotes?: string;
  evaluationStatus: "NOT_EVALUATED" | "IN_REVIEW" | "REVIEW_COMPLETE";
  createdAt: string;
  updatedAt: string;
}

export interface AuditTrailEntry {
  id: string;
  submissionId: string;
  actor: string;
  action: string;
  timestamp: string;
  details: string;
  previousValue?: string;
  newValue?: string;
}
