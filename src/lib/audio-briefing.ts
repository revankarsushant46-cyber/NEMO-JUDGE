// Builds concise, evidence-grounded narration scripts for ElevenLabs Executive Audio Briefings.
import type { Submission } from "@/types";

export function buildExecutiveBriefingScript(sub: Submission): string {
  const stats = sub.stats;
  const missing = (sub.latestFindings || []).filter((f) => f.status === "MISSING" || f.status === "CONTRADICTED");
  const lastAi = sub.auditRuns?.[0]?.ai;
  const parts = [
    `Executive audit briefing for ${sub.name}.`,
    `Repository: ${sub.owner} slash ${sub.repo}. License: ${sub.licenseSpdx || "not detected"}.`,
    stats && stats.requirementsApplicable > 0
      ? `${stats.requirementsVerified} of ${stats.requirementsApplicable} applicable requirements are verified, with ${stats.needsAttention} needing attention and ${stats.unresolved} unresolved.`
      : "This repository has not been fully audited yet.",
    sub.isLate ? "Warning: this submission was flagged as late against the hosting deadline." : "",
    missing.length > 0
      ? `Items needing attention: ${missing.slice(0, 5).map((m) => m.title).join(". ")}.`
      : "No missing or contradicted requirements were flagged.",
    lastAi?.overallAssessment ? `AI-assisted advisory summary: ${lastAi.overallAssessment.slice(0, 600)}` : "",
    lastAi?.judgeQuestions?.[0] ? `Suggested question for the team: ${lastAi.judgeQuestions[0]}` : "",
    "All AI conclusions remain advisory. Human judges make the final decision.",
  ];
  return parts.filter(Boolean).join(" ").slice(0, 2200);
}
