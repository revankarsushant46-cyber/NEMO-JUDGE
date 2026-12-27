import { NextResponse } from "next/server";
import { listRubrics, listSubmissionsAsync } from "@/lib/db-store";
import { computeWeightedScore } from "@/lib/scoring";
import { csvCell } from "@/lib/report";
import { TRACK_LABELS } from "@/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const submissions = await listSubmissionsAsync();
  const rubric = listRubrics()[0];

  const headers = [
    "ID",
    "Name",
    "Repository",
    "Demo Data",
    "Track",
    "Audit Status",
    "Commit SHA",
    "License SPDX",
    "Verified",
    "Applicable",
    "Need Attention",
    "Unresolved",
    "Review Status",
    "Weighted Judge Score",
    "Rubric Assessed",
    "Demo URL",
    "Video URL",
    "Last Audited At",
  ];

  const rows = submissions.map((s) => {
    const score = rubric ? computeWeightedScore(rubric, s.rubricAssessments, "judge") : null;
    return [
      s.id,
      s.name,
      s.repoUrl,
      s.isDemo ? "yes" : "no",
      TRACK_LABELS[s.track],
      s.auditStatus,
      s.analyzedCommit ?? "",
      s.licenseSpdx ?? "",
      s.stats?.requirementsVerified ?? "",
      s.stats?.requirementsApplicable ?? "",
      s.stats?.needsAttention ?? "",
      s.stats?.unresolved ?? "",
      s.evaluationStatus,
      score?.complete ? score.score : "",
      score && rubric ? `${score.assessedCount}/${rubric.criteria.length}` : "",
      s.demoUrl ?? "",
      s.videoUrl ?? "",
      s.lastAuditedAt ?? "",
    ].map(csvCell).join(",");
  });

  const csv = [headers.map(csvCell).join(","), ...rows].join("\r\n") + "\r\n";
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="nemo-judge-submissions.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
