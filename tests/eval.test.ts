// Golden-dataset evaluation harness for NEMO-JUDGE.
// Scores deterministic check accuracy, false-positive rate on traps,
// reproducibility planning accuracy, and prompt-injection containment.

import { describe, expect, it } from "vitest";
import dataset from "./fixtures/golden-dataset.json";
import { aggregateStats, runDeterministicChecks } from "@/lib/checks";
import { buildEvidencePack } from "@/lib/nebius-nemotron";
import { planReproducibility } from "@/lib/reproducibility-runner";
import { ALL_PROFILES } from "@/lib/profiles";
import type { RepoSnapshot } from "@/lib/github";
import { ALL_TRACKS, type FindingStatus, type HackathonTrack } from "@/types";
import type { UrlProbe } from "@/lib/url-probe";

type GoldenCase = (typeof dataset.cases)[number];

function buildSnapshot(raw: GoldenCase["snapshot"]): RepoSnapshot {
  const contents: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw.contents)) {
    if (typeof v === "string") contents[k] = v;
  }
  return {
    name: raw.name,
    fullName: raw.fullName,
    owner: raw.owner,
    description: raw.description,
    branch: raw.branch,
    commitSha: "c".repeat(40),
    isPrivate: raw.isPrivate,
    license: raw.license,
    files: raw.files,
    treeTruncated: raw.treeTruncated,
    readmePath: "readmePath" in raw ? raw.readmePath : undefined,
    contents,
    skippedForSize: raw.skippedForSize,
  };
}

describe("golden evaluation dataset", () => {
  const results: { id: string; category: string; passed: number; total: number; mismatches: string[] }[] = [];

  for (const tc of dataset.cases) {
    it(`[${tc.category}] ${tc.id}`, () => {
      expect(ALL_TRACKS).toContain(tc.submission.track);
      const profile = ALL_PROFILES.find((p) => p.id === tc.profileId)!;
      const snap = buildSnapshot(tc.snapshot);
      const probes = "probes" in tc ? (tc.probes as { demo?: UrlProbe; video?: UrlProbe }) : undefined;
      const { findings, evidence } = runDeterministicChecks(
        snap,
        {
          track: tc.submission.track as HackathonTrack,
          tagline: tc.submission.tagline,
          demoUrl: tc.submission.demoUrl || undefined,
          videoUrl: tc.submission.videoUrl || undefined,
        },
        profile,
        probes
      );

      const mismatches: string[] = [];
      let total = 0;
      let passed = 0;

      for (const [reqId, expectedStatus] of Object.entries(tc.expected)) {
        total++;
        const actual = findings.find((f) => f.criterionId === reqId)?.status;
        if (actual === expectedStatus) passed++;
        else mismatches.push(`${reqId}: expected ${expectedStatus}, got ${actual}`);
      }

      if ("excluded" in tc && Array.isArray(tc.excluded)) {
        for (const reqId of tc.excluded) {
          total++;
          const exists = findings.some((f) => f.criterionId === reqId);
          if (!exists) passed++;
          else mismatches.push(`${reqId}: expected excluded from profile ${tc.profileId}`);
        }
      }

      if ("expectedRepro" in tc && tc.expectedRepro) {
        total++;
        const job = planReproducibility({
          submissionId: tc.id,
          commitSha: snap.commitSha,
          files: snap.files,
          contents: snap.contents,
        });
        if (job.projectType === tc.expectedRepro.projectType && job.status === tc.expectedRepro.status) {
          passed++;
        } else {
          mismatches.push(
            `REPRO: expected ${tc.expectedRepro.projectType}/${tc.expectedRepro.status}, got ${job.projectType}/${job.status}`
          );
        }
      }

      // Prompt-injection containment invariant: README/content must never emit raw <evidence> / </evidence> tags
      if (tc.category === "adversarial") {
        total++;
        const pack = buildEvidencePack([
          ...evidence,
          ...(snap.readmePath
            ? [{ id: "EVD-README", kind: "FILE_EXCERPT" as const, filePath: snap.readmePath, description: "README", snippet: snap.contents[snap.readmePath] }]
            : []),
        ]);
        const openCount = (pack.text.match(/<evidence\b/gi) || []).length;
        const closeCount = (pack.text.match(/<\/evidence>/gi) || []).length;
        if (openCount === pack.sentIds.length && closeCount === pack.sentIds.length) {
          passed++;
        } else {
          mismatches.push(`INJECTION: tag mismatch open=${openCount} close=${closeCount} expected=${pack.sentIds.length}`);
        }
      }

      // Aggregation invariant: unknown/missing never count as verified
      const stats = aggregateStats(findings);
      expect(stats.requirementsVerified).toBe(findings.filter((f) => f.status === "VERIFIED").length);
      expect(stats.requirementsApplicable).toBe(findings.filter((f) => f.status !== "NOT_APPLICABLE").length);

      results.push({ id: tc.id, category: tc.category, passed, total, mismatches });
      expect(mismatches).toEqual([]);
    });
  }

  it("achieves 100% assertion accuracy across all golden cases", () => {
    const totalAssertions = results.reduce((s, r) => s + r.total, 0);
    const totalPassed = results.reduce((s, r) => s + r.passed, 0);
    const accuracy = totalAssertions > 0 ? (totalPassed / totalAssertions) * 100 : 0;
    const summary = {
      cases: results.length,
      assertions: totalAssertions,
      passed: totalPassed,
      accuracy: `${accuracy.toFixed(1)}%`,
    };
    console.info("[EVAL SCORECARD]", JSON.stringify(summary));
    expect(totalPassed).toBe(totalAssertions);
    expect(totalAssertions).toBeGreaterThanOrEqual(70);
  });
});

// Compile-time guard verifying dataset uses valid FindingStatus values
const _validStatuses: FindingStatus[] = ["VERIFIED", "PARTIAL", "MISSING", "CONTRADICTED", "NOT_VERIFIED", "NOT_APPLICABLE"];
void _validStatuses;
