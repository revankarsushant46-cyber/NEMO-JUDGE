// Transparent, deterministic rubric scoring.
// score = Σ weight_i × (points_i / maxPoints_i), over a rubric whose weights sum to 100.
// A criterion without points is "not assessed" — it is never treated as zero.

import { Rubric, RubricAssessment } from "@/types";

export interface ScoreResult {
  /** Final score out of 100, only when every criterion is assessed. */
  score: number | null;
  /** Weighted points earned so far (out of assessedWeight). */
  partialPoints: number;
  assessedWeight: number;
  totalWeight: number;
  assessedCount: number;
  complete: boolean;
}

export function computeWeightedScore(
  rubric: Rubric,
  assessments: RubricAssessment[],
  source: "judge" | "suggested" = "judge"
): ScoreResult {
  const byId = new Map(assessments.map((a) => [a.criterionId, a]));
  let partialPoints = 0;
  let assessedWeight = 0;
  let assessedCount = 0;
  const totalWeight = rubric.criteria.reduce((sum, c) => sum + c.weight, 0);

  for (const c of rubric.criteria) {
    const a = byId.get(c.id);
    const pts = source === "judge" ? a?.judgePoints : a?.suggestedPoints;
    if (pts === undefined || pts === null || Number.isNaN(pts)) continue;
    const clamped = Math.min(Math.max(pts, 0), c.maxPoints);
    partialPoints += c.weight * (clamped / c.maxPoints);
    assessedWeight += c.weight;
    assessedCount++;
  }

  const complete = assessedCount === rubric.criteria.length && totalWeight > 0;
  return {
    score: complete ? Math.round((partialPoints / totalWeight) * 1000) / 10 : null,
    partialPoints: Math.round(partialPoints * 10) / 10,
    assessedWeight,
    totalWeight,
    assessedCount,
    complete,
  };
}
