// Seeds an isolated local DEV testing database in ./data-dev/store.json
// without touching production or default ./data/store.json.
// Usage:
//   pnpm run db:seed:dev
//   $env:NEMO_DATA_DIR="./data-dev"; pnpm dev

import fs from "fs";
import path from "path";

const targetDir = process.env.NEMO_DATA_DIR || path.join(process.cwd(), "data-dev");
const storePath = path.join(targetDir, "store.json");
const reset = process.argv.includes("--reset");

if (reset && fs.existsSync(storePath)) {
  fs.unlinkSync(storePath);
  console.log(`Removed existing dev store: ${storePath}`);
}

fs.mkdirSync(targetDir, { recursive: true });

const now = new Date().toISOString();
const devStore = {
  version: 2,
  submissions: [
    {
      id: "sub_dev_pulseagent",
      isDemo: true,
      name: "PulseAgent (dev seed)",
      tagline: "Dev fixture: compliant multi-agent workflow built with Nemotron 3 Ultra on Nebius Token Factory.",
      repoUrl: "https://github.com/dev-fixture/pulse-agent",
      owner: "dev-fixture",
      repo: "pulse-agent",
      defaultBranch: "main",
      analyzedCommit: "1111111111111111111111111111111111111111",
      track: "BEST_APPS_AGENTS",
      profileId: "prof_nebius_nvidia_2026",
      claimedTechnologies: ["NVIDIA Nemotron 3 Ultra", "Nebius Token Factory", "Next.js"],
      demoUrl: "https://example.com/pulse-agent",
      videoUrl: "https://example.com/pulse-agent-video",
      licenseName: "MIT License",
      licenseSpdx: "MIT",
      auditStatus: "AUDIT_COMPLETE",
      evaluationStatus: "IN_REVIEW",
      stats: { requirementsApplicable: 13, requirementsVerified: 11, needsAttention: 1, unresolved: 1 },
      latestFindings: [
        {
          id: "FND-DEV-01",
          criterionId: "REQ-05",
          title: "NVIDIA open model referenced in source code",
          status: "VERIFIED",
          severity: "INFO",
          summary: "Dev fixture confirming Nemotron 3 Ultra reference.",
          reasoningSummary: "Static fixture for UI & filter testing.",
          evidence: [{ id: "EVD-DEV-01", kind: "FILE_EXCERPT", filePath: "src/agent.ts", startLine: 12, endLine: 12, snippet: 'const MODEL = "nvidia/Nemotron-3-Ultra-550b-a55b";', description: "Model ID reference." }],
          verificationMethod: "DETERMINISTIC",
          recommendedAction: "No action needed.",
          requiresHumanReview: false,
          humanReviewStatus: "ACCEPTED",
          reviewedBy: "Dev Judge",
          reviewedAt: now,
        },
        {
          id: "FND-DEV-02",
          criterionId: "REQ-14",
          title: "Streaming claim needs verification",
          status: "NOT_VERIFIED",
          severity: "MEDIUM",
          summary: "Dev fixture requiring human decision in Evaluation Workbench.",
          reasoningSummary: "Pending judge confirmation.",
          evidence: [],
          verificationMethod: "AI_ASSISTED",
          recommendedAction: "Verify token streaming in demo video.",
          requiresHumanReview: true,
          humanReviewStatus: "PENDING",
        },
      ],
      auditRuns: [],
      rubricAssessments: [
        { criterionId: "RUB-01", judgePoints: 8, suggestedPoints: 8, suggestedExplanation: "Clean dev fixture architecture." },
        { criterionId: "RUB-02", judgePoints: 9, suggestedPoints: 7, suggestedExplanation: "Responsive UI." },
        { criterionId: "RUB-03", suggestedPoints: 8, suggestedExplanation: "Pending judge input." },
        { criterionId: "RUB-04", judgePoints: 7, suggestedPoints: 7, suggestedExplanation: "Solid concept." },
      ],
      lastAuditedAt: now,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "sub_dev_osslib",
      isDemo: true,
      name: "TraceKit OSS (dev seed)",
      tagline: "Dev fixture for testing the Open-Source Release Readiness profile.",
      repoUrl: "https://github.com/dev-fixture/tracekit",
      owner: "dev-fixture",
      repo: "tracekit",
      defaultBranch: "main",
      track: "CODING_AGENTIC_ENGINEERING",
      profileId: "prof_oss_readiness",
      claimedTechnologies: ["TypeScript", "Vitest"],
      licenseName: "Apache License 2.0",
      licenseSpdx: "Apache-2.0",
      auditStatus: "NEVER_AUDITED",
      evaluationStatus: "NOT_EVALUATED",
      latestFindings: [],
      auditRuns: [],
      rubricAssessments: [],
      createdAt: now,
      updatedAt: now,
    },
  ],
  requirementProfiles: [],
  rubrics: [],
  reproducibilityJobs: [],
  auditTrail: [
    {
      id: "trail_dev_seed",
      submissionId: "sub_dev_pulseagent",
      actor: "Dev Seed Script",
      action: "DEV_DB_SEEDED",
      timestamp: now,
      details: "Isolated dev database seeded in data-dev/store.json. Default profiles & rubric auto-attach on first app load.",
    },
  ],
};

// Note: getDatabase() automatically merges ALL_PROFILES and DEFAULT_RUBRIC on load.
fs.writeFileSync(storePath, JSON.stringify(devStore, null, 2), "utf-8");
console.log(`Seeded isolated dev DB at ${storePath} (2 dev fixtures).`);
console.log(`Start app against dev DB with:  $env:NEMO_DATA_DIR="${targetDir}"; pnpm dev`);
