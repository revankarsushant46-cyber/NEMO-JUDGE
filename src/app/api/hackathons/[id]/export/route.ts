import { NextRequest, NextResponse } from "next/server";
import { getHackathonByIdAsync, listRubrics, listSubmissionsAsync } from "@/lib/db-store";
import { computeWeightedScore } from "@/lib/scoring";
import { csvCell } from "@/lib/report";
import { HACKATHON_PLATFORM_LABELS, TRACK_LABELS } from "@/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const hackathon = await getHackathonByIdAsync(id);
  if (!hackathon) return NextResponse.json({ error: "Hackathon not found." }, { status: 404 });

  const format = (new URL(req.url).searchParams.get("format") || "csv").toLowerCase();
  const submissions = (await listSubmissionsAsync()).filter((s) => s.hackathonId === hackathon.id);
  const rubric = listRubrics()[0];
  const safeSlug = hackathon.slug.replace(/[^a-z0-9-_]/gi, "-");

  const records = submissions.map((s) => {
    const score = rubric ? computeWeightedScore(rubric, s.rubricAssessments, "judge") : null;
    const lastRun = s.auditRuns[0];
    const warnings = s.latestFindings
      .filter((f) => f.status === "MISSING" || f.status === "CONTRADICTED" || f.status === "PARTIAL")
      .map((f) => `${f.criterionId}:${f.status}`);
    return {
      id: s.id,
      hackathon: hackathon.name,
      platform: HACKATHON_PLATFORM_LABELS[hackathon.platform],
      teamName: s.teamName ?? "",
      linkedEmail: s.linkedEmail || s.submittedByEmail || "",
      linkedAccounts: (s.linkedAccounts || []).map((a) => `${a.provider}:${a.handle}`).join(" | "),
      lateSubmission: s.isLate ? "YES (Late)" : "On time",
      name: s.name,
      repoUrl: s.repoUrl,
      track: TRACK_LABELS[s.track],
      auditStatus: s.auditStatus,
      commitSha: s.analyzedCommit ?? "",
      licenseSpdx: s.licenseSpdx ?? "",
      verified: s.stats?.requirementsVerified ?? 0,
      applicable: s.stats?.requirementsApplicable ?? 0,
      needsAttention: s.stats?.needsAttention ?? 0,
      unresolved: s.stats?.unresolved ?? 0,
      aiStatus: lastRun?.ai?.status ?? "NOT_RUN",
      aiModel: lastRun?.ai?.model ?? "",
      evaluationStatus: s.evaluationStatus,
      weightedJudgeScore: score?.complete ? score.score : "",
      rubricAssessed: score && rubric ? `${score.assessedCount}/${rubric.criteria.length}` : "",
      warnings: warnings.join("; "),
      judgeNotes: s.judgeNotes ?? "",
      demoUrl: s.demoUrl ?? "",
      videoUrl: s.videoUrl ?? "",
      externalSubmissionUrl: s.externalSubmissionUrl ?? "",
      lastAuditedAt: s.lastAuditedAt ?? "",
    };
  });

  if (format === "json") {
    return new NextResponse(JSON.stringify({ hackathon, exportedAt: new Date().toISOString(), count: records.length, results: records }, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeSlug}-results.json"`,
        "Cache-Control": "no-store",
      },
    });
  }

  if (format === "md" || format === "markdown") {
    const lines = [
      `# ${hackathon.name} — Evaluated Results`,
      ``,
      `- **Platform:** ${HACKATHON_PLATFORM_LABELS[hackathon.platform]}`,
      `- **Organizer:** ${hackathon.organizerName}`,
      `- **Exported:** ${new Date().toISOString()}`,
      `- **Submissions:** ${records.length}`,
      ``,
      `| Project | Team | Linked Account | Late | Track | Verified | Attention | Judge Score | AI Status | Warnings |`,
      `| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |`,
      ...records.map(
        (r) =>
          `| [${r.name.replace(/\|/g, "\\|")}](${r.repoUrl}) | ${r.teamName.replace(/\|/g, "\\|")} | ${(r.linkedEmail || r.linkedAccounts || "—").replace(/\|/g, "\\|")} | ${r.lateSubmission} | ${r.track} | ${r.verified}/${r.applicable} | ${r.needsAttention} | ${r.weightedJudgeScore === "" ? "Unassessed" : r.weightedJudgeScore} | ${r.aiStatus} | ${r.warnings.replace(/\|/g, "\\|") || "None"} |`
      ),
      ``,
    ];
    return new NextResponse(lines.join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeSlug}-results.md"`,
        "Cache-Control": "no-store",
      },
    });
  }

  // Excel-compatible CSV (UTF-8 BOM so Microsoft Excel detects UTF-8 automatically).
  const headers = [
    "ID",
    "Hackathon",
    "Platform",
    "Team",
    "Linked Email",
    "Linked Accounts",
    "Late Submission",
    "Project",
    "Repository",
    "Track",
    "Audit Status",
    "Commit SHA",
    "License SPDX",
    "Verified",
    "Applicable",
    "Need Attention",
    "Unresolved",
    "AI Status",
    "AI Model",
    "Review Status",
    "Weighted Judge Score",
    "Rubric Assessed",
    "Warnings",
    "Judge Notes",
    "Demo URL",
    "Video URL",
    "External Submission URL",
    "Last Audited At",
  ];
  const csvRows = records.map((r) =>
    [
      r.id,
      r.hackathon,
      r.platform,
      r.teamName,
      r.linkedEmail,
      r.linkedAccounts,
      r.lateSubmission,
      r.name,
      r.repoUrl,
      r.track,
      r.auditStatus,
      r.commitSha,
      r.licenseSpdx,
      r.verified,
      r.applicable,
      r.needsAttention,
      r.unresolved,
      r.aiStatus,
      r.aiModel,
      r.evaluationStatus,
      r.weightedJudgeScore,
      r.rubricAssessed,
      r.warnings,
      r.judgeNotes,
      r.demoUrl,
      r.videoUrl,
      r.externalSubmissionUrl,
      r.lastAuditedAt,
    ]
      .map(csvCell)
      .join(",")
  );
  const csv = "\uFEFF" + [headers.map(csvCell).join(","), ...csvRows].join("\r\n") + "\r\n";
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeSlug}-results.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
