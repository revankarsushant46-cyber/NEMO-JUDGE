import test from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";

// Test 1: GitHub URL Validation
function parseGithubUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") {
    return { isValid: false, error: "Empty URL" };
  }
  const match = rawUrl.trim().match(
    /^(?:https?:\/\/github\.com\/|git@github\.com:)([a-zA-Z0-9_.-]+)\/([a-zA-Z0-9_.-]+?)(?:\.git)?(?:\/.*)?$/
  );
  if (!match) return { isValid: false, error: "Invalid URL pattern" };
  return { isValid: true, owner: match[1], repo: match[2].replace(/\.git$/, "") };
}

test("parseGithubUrl validates valid GitHub repository URLs", () => {
  const result1 = parseGithubUrl("https://github.com/apollo-org/apollo-protocol");
  assert.equal(result1.isValid, true);
  assert.equal(result1.owner, "apollo-org");
  assert.equal(result1.repo, "apollo-protocol");

  const result2 = parseGithubUrl("https://github.com/sentinel-ai/nemotron-rag.git");
  assert.equal(result2.isValid, true);
  assert.equal(result2.owner, "sentinel-ai");
  assert.equal(result2.repo, "nemotron-rag");
});

test("parseGithubUrl rejects invalid or non-GitHub URLs", () => {
  assert.equal(parseGithubUrl("").isValid, false);
  assert.equal(parseGithubUrl("https://gitlab.com/org/repo").isValid, false);
  assert.equal(parseGithubUrl("not-a-url").isValid, false);
});

// Test 2: OSI License Validation
const OSI_APPROVED_LICENSES = new Set([
  "mit",
  "apache-2.0",
  "bsd-2-clause",
  "bsd-3-clause",
  "gpl-3.0",
  "mpl-2.0",
]);

function isOsiApproved(spdx) {
  if (!spdx) return false;
  return OSI_APPROVED_LICENSES.has(spdx.toLowerCase());
}

test("isOsiApproved validates recognized SPDX licenses", () => {
  assert.equal(isOsiApproved("MIT"), true);
  assert.equal(isOsiApproved("apache-2.0"), true);
  assert.equal(isOsiApproved("BSD-3-Clause"), true);
  assert.equal(isOsiApproved("Custom-Proprietary-License"), false);
  assert.equal(isOsiApproved(null), false);
});

// Test 3: Rubric Score Calculations
function calculateWeightedRubricScore(criteria, scores) {
  let total = 0;
  for (const c of criteria) {
    const score = scores[c.id] ?? c.suggestedPoints;
    total += (score / c.maxPoints) * c.weight;
  }
  return Math.round(total);
}

test("calculateWeightedRubricScore computes deterministic score out of 100", () => {
  const criteria = [
    { id: "C1", weight: 30, maxPoints: 10, suggestedPoints: 9 },
    { id: "C2", weight: 25, maxPoints: 10, suggestedPoints: 10 },
    { id: "C3", weight: 25, maxPoints: 10, suggestedPoints: 8 },
    { id: "C4", weight: 20, maxPoints: 10, suggestedPoints: 8 },
  ];
  // (9/10)*30 = 27 + (10/10)*25 = 25 + (8/10)*25 = 20 + (8/10)*20 = 16 => 88
  const score = calculateWeightedRubricScore(criteria, { C1: 9, C2: 10, C3: 8, C4: 8 });
  assert.equal(score, 88);
});

// Test 4: Zod Schema Validation for AI Response
const FindingSchema = z.object({
  criterion_id: z.string(),
  status: z.enum(["PASS", "FAIL", "WARN", "NOT_VERIFIED"]),
  severity: z.enum(["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"]),
  confidence: z.number().min(0).max(100),
  summary: z.string(),
});

test("Zod Schema validates structured AI response", () => {
  const validFinding = {
    criterion_id: "REQ-03",
    status: "PASS",
    severity: "LOW",
    confidence: 98,
    summary: "Nemotron client initialized on Nebius API endpoint.",
  };
  assert.doesNotThrow(() => FindingSchema.parse(validFinding));

  const invalidFinding = {
    criterion_id: "REQ-03",
    status: "UNKNOWN_STATUS",
    severity: "LOW",
    confidence: 150, // exceeds max 100
    summary: "Bad",
  };
  assert.throws(() => FindingSchema.parse(invalidFinding));
});
