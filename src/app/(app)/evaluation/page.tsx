"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Bot, CheckCircle2, Columns3, Gavel, Info } from "lucide-react";
import { AuditTrailEntry, EvidenceRecord, RequirementProfile, Rubric, RubricAssessment, Submission, TRACK_LABELS } from "@/types";
import { computeWeightedScore } from "@/lib/scoring";
import { fetchJson, formatDateTime, REVIEW_STATUS_META, shortSha } from "@/lib/format";
import {
  Badge,
  Button,
  DemoBadge,
  EmptyState,
  ErrorState,
  Modal,
  Notice,
  PageHeader,
  ProgressBar,
  Section,
  SeverityLabel,
  Skeleton,
  StatusBadge,
  cn,
  useReviewerName,
  useToast,
} from "@/components/ui";
import { FindingDrawer } from "@/components/FindingDrawer";
import { RubricRadar } from "@/components/Charts";

type Detail = { submission: Submission; auditTrail: AuditTrailEntry[]; profile: RequirementProfile; rubric: Rubric };

function WorkbenchInner() {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const [subs, setSubs] = useState<Submission[] | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<"review" | "compare">("review");
  const [reviewer, setReviewer] = useReviewerName();
  const [openFinding, setOpenFinding] = useState<string | null>(null);
  const [confirmComplete, setConfirmComplete] = useState(false);
  const [notes, setNotes] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const selectedId = params.get("id");

  const loadList = useCallback(async () => {
    try {
      const { submissions } = await fetchJson<{ submissions: Submission[] }>("/api/submissions");
      setSubs(submissions);
      setError(null);
    } catch (err: any) {
      setError(err.message);
    }
  }, []);

  const loadDetail = useCallback(async (id: string) => {
    try {
      const d = await fetchJson<Detail>(`/api/submissions/${id}`);
      setDetail(d);
      setNotes(d.submission.judgeNotes || "");
    } catch (err: any) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    if (!subs || subs.length === 0) return;
    const target = selectedId && subs.some((s) => s.id === selectedId) ? selectedId : (subs.find((s) => !s.isDemo) || subs[0]).id;
    if (target !== selectedId) router.replace(`/evaluation?id=${target}`);
    else loadDetail(target);
  }, [subs, selectedId, router, loadDetail]);

  const refresh = () => {
    if (selectedId) loadDetail(selectedId);
    loadList();
  };

  async function postReview(body: Record<string, unknown>) {
    if (!reviewer.trim()) {
      toast("Enter your reviewer name at the top of the page first.", "bad");
      throw new Error("no reviewer");
    }
    await fetchJson(`/api/submissions/${selectedId}/review`, { method: "POST", body: JSON.stringify({ reviewer, ...body }) });
  }

  async function saveNotes() {
    setSavingNotes(true);
    try {
      await postReview({ type: "notes", notes });
      toast("Review notes saved.", "ok");
      refresh();
    } catch (err: any) {
      if (err.message !== "no reviewer") toast(err.message, "bad");
    } finally {
      setSavingNotes(false);
    }
  }

  async function setStatus(status: "IN_REVIEW" | "REVIEW_COMPLETE") {
    try {
      await postReview({ type: "status", status });
      toast(status === "REVIEW_COMPLETE" ? "Review marked complete." : "Review reopened.", "ok");
      setConfirmComplete(false);
      refresh();
    } catch (err: any) {
      if (err.message !== "no reviewer") toast(err.message, "bad");
    }
  }

  const sub = detail?.submission.id === selectedId ? detail?.submission : undefined;
  const rubric = detail?.rubric;
  const criteriaMap = useMemo(() => new Map((detail?.profile.criteria || []).map((c) => [c.id, c])), [detail]);
  const evidenceIndex = useMemo(() => {
    const m = new Map<string, EvidenceRecord>();
    sub?.latestFindings.forEach((f) => f.evidence.forEach((e) => m.set(e.id, e)));
    return m;
  }, [sub]);
  const reviewQueue = (sub?.latestFindings || []).filter((f) => f.requiresHumanReview || f.status !== "VERIFIED");
  const judgeScore = rubric && sub ? computeWeightedScore(rubric, sub.rubricAssessments, "judge") : null;
  const aiScore = rubric && sub ? computeWeightedScore(rubric, sub.rubricAssessments, "suggested") : null;
  const selectedFinding = sub?.latestFindings.find((f) => f.id === openFinding) || null;

  return (
    <div className="pb-16">
      <PageHeader
        art="evaluation"
        title="Evaluation Workbench"
        description="Review evidence, record decisions and score against the rubric. AI suggestions are provisional; only judge scores count."
        actions={
          <>
            <input
              className="input w-48"
              placeholder="Your name (reviewer)"
              value={reviewer}
              onChange={(e) => setReviewer(e.target.value)}
              aria-label="Reviewer name"
            />
            <div className="flex rounded border border-line bg-surface p-0.5">
              {(["review", "compare"] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  className={cn("h-7 rounded px-2.5 text-[13px] transition-colors", view === v ? "bg-subtle font-medium text-ink" : "text-muted hover:text-ink")}
                >
                  {v === "review" ? "Review" : "Compare"}
                </button>
              ))}
            </div>
          </>
        }
      />

      <div className="px-4 pt-5 sm:px-8">
        {error && <ErrorState message={error} onRetry={refresh} />}
        {subs && subs.length === 0 && (
          <Section>
            <EmptyState icon={Gavel} title="Nothing to evaluate yet" description="Add and audit a repository first." />
          </Section>
        )}

        {view === "compare" && subs && rubric && <CompareTable subs={subs} rubric={rubric} />}
        {view === "compare" && subs && !rubric && <Skeleton className="h-40" />}

        {view === "review" && subs && subs.length > 0 && (
          <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
            <Section title="Submissions" className="h-fit">
              <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto">
                {subs.map((s) => (
                  <li key={s.id}>
                    <button
                      onClick={() => router.replace(`/evaluation?id=${s.id}`)}
                      className={cn("w-full px-3 py-2.5 text-left transition-colors", s.id === selectedId ? "bg-accent-soft/70" : "hover:bg-subtle/60")}
                    >
                      <div className="flex items-center gap-1.5 text-[13px] font-medium">
                        <span className="truncate">{s.name}</span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        {s.isDemo && <DemoBadge />}
                        <span className="text-2xs text-muted">{REVIEW_STATUS_META[s.evaluationStatus].label}</span>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            </Section>

            {!sub || !rubric ? (
              <div className="space-y-3">
                <Skeleton className="h-24" />
                <Skeleton className="h-64" />
              </div>
            ) : (
              <div className="min-w-0 space-y-4">
                {sub.isDemo && (
                  <Notice tone="warn" icon={Info}>
                    Demo data: decisions cannot be recorded for fictional submissions.
                  </Notice>
                )}
                <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
                  <div className="bento-accent flex flex-col justify-between p-5">
                    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link href={`/submissions/${sub.id}`} className="text-[18px] font-semibold tracking-[-0.015em] hover:text-accent">
                            {sub.name}
                          </Link>
                          <Badge tone={REVIEW_STATUS_META[sub.evaluationStatus].tone}>{REVIEW_STATUS_META[sub.evaluationStatus].label}</Badge>
                        </div>
                        <div className="mt-1 text-[13px] text-muted">
                          <span className="mono">
                            {sub.owner}/{sub.repo} @ {shortSha(sub.analyzedCommit)}
                          </span>{" "}
                          · {TRACK_LABELS[sub.track]}
                          {sub.stats && ` · ${sub.stats.requirementsVerified}/${sub.stats.requirementsApplicable} requirements verified, ${sub.stats.needsAttention} need attention`}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-5">
                        <ScoreBlock label="Judge score" score={judgeScore!} total={rubric.criteria.length} />
                        <ScoreBlock label="AI suggestion" score={aiScore!} total={rubric.criteria.length} provisional />
                      </div>
                    </div>
                  </div>

                  <div className="bento-card flex flex-col items-center justify-center p-4">
                    <div className="label mb-1">Rubric balance</div>
                    <RubricRadar
                      size={190}
                      axes={rubric.criteria.map((c) => {
                        const a = sub.rubricAssessments.find((x) => x.criterionId === c.id);
                        return {
                          label: c.name,
                          short: c.id,
                          max: c.maxPoints,
                          judge: a?.judgePoints,
                          suggested: a?.suggestedPoints,
                        };
                      })}
                    />
                  </div>
                </div>

                <Section title="Rubric" actions={<span className="text-2xs text-muted">{rubric.name}</span>}>
                  <ul className="divide-y divide-line">
                    {rubric.criteria.map((c) => (
                      <RubricRow
                        key={`${sub.id}-${c.id}`}
                        criterion={c}
                        assessment={sub.rubricAssessments.find((a) => a.criterionId === c.id)}
                        evidenceIndex={evidenceIndex}
                        disabled={sub.isDemo}
                        onSave={async (points, note) => {
                          try {
                            await postReview({ type: "rubric", criterionId: c.id, points, note });
                            toast(`${c.name}: ${points === null ? "cleared" : `${points}/${c.maxPoints} saved`}.`, "ok");
                            refresh();
                          } catch (err: any) {
                            if (err.message !== "no reviewer") toast(err.message, "bad");
                          }
                        }}
                      />
                    ))}
                  </ul>
                  <div className="border-t border-line bg-subtle/40 px-4 py-2.5 text-2xs text-muted">
                    Score = Σ weight × (points ÷ max points). A criterion without judge points is <strong>not assessed</strong>, which is not the same as zero. The
                    score is shown only when every criterion is assessed.
                  </div>
                </Section>

                <div className="grid gap-4 xl:grid-cols-2">
                  <Section title="Findings to review" actions={<span className="text-2xs text-muted">{reviewQueue.length}</span>}>
                    {reviewQueue.length === 0 ? (
                      <p className="px-4 py-5 text-center text-[13px] text-muted">{sub.auditStatus === "NEVER_AUDITED" ? "Run an audit first." : "Nothing flagged for review."}</p>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-subtle/30 px-4 py-2 text-2xs text-muted">
                          <span>Review progress:</span>
                          <span className="font-medium text-ink">
                            {reviewQueue.filter((f) => f.humanReviewStatus !== "PENDING").length} / {reviewQueue.length} decided
                          </span>
                          <ProgressBar
                            value={reviewQueue.filter((f) => f.humanReviewStatus !== "PENDING").length}
                            max={Math.max(1, reviewQueue.length)}
                            tone="accent"
                            className="w-28"
                          />
                        </div>
                        <ul className="max-h-[420px] divide-y divide-line overflow-y-auto">
                          {reviewQueue.map((f) => (
                            <li key={f.id}>
                              <button onClick={() => setOpenFinding(f.id)} className="w-full px-4 py-2.5 text-left transition-colors hover:bg-subtle/60">
                                <div className="flex flex-wrap items-center gap-2">
                                  <StatusBadge status={f.status} />
                                  <SeverityLabel severity={f.severity} />
                                  {f.humanReviewStatus !== "PENDING" && <Badge tone="accent">{f.humanReviewStatus.toLowerCase()}</Badge>}
                                </div>
                                <div className="mt-1 text-[13px] font-medium">{f.title}</div>
                                <div className="mono text-[11.5px] text-faint">{f.criterionId}</div>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                  </Section>

                  <Section title="Review notes (private to judges)">
                    <div className="space-y-2 p-4">
                      <textarea
                        className="input h-36 py-2"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Observations, questions for the team, evidence still needed…"
                        disabled={sub.isDemo}
                      />
                      <div className="flex flex-wrap justify-between gap-2">
                        <Button onClick={saveNotes} loading={savingNotes} disabled={sub.isDemo || notes === (sub.judgeNotes || "")}>
                          Save notes
                        </Button>
                        {sub.evaluationStatus === "REVIEW_COMPLETE" ? (
                          <Button onClick={() => setStatus("IN_REVIEW")} disabled={sub.isDemo}>
                            Reopen review
                          </Button>
                        ) : (
                          <Button variant="primary" onClick={() => setConfirmComplete(true)} disabled={sub.isDemo}>
                            <CheckCircle2 className="h-4 w-4" /> Mark review complete
                          </Button>
                        )}
                      </div>
                    </div>
                  </Section>
                </div>

                <Section title="Recent review history" actions={<Link href={`/submissions/${sub.id}`} className="text-2xs text-accent hover:underline">Full history</Link>}>
                  {detail!.auditTrail.length === 0 ? (
                    <p className="px-4 py-4 text-[13px] text-muted">No activity yet.</p>
                  ) : (
                    <ol className="divide-y divide-line">
                      {detail!.auditTrail.slice(0, 6).map((t) => (
                        <li key={t.id} className="flex flex-wrap items-baseline gap-x-2 px-4 py-2 text-[13px]">
                          <span className="font-medium">{t.actor}</span>
                          <span className="mono text-[11.5px] text-muted">{t.action}</span>
                          {t.newValue !== undefined && (
                            <span className="mono text-[11.5px]">
                              {t.previousValue ?? "—"} → {t.newValue}
                            </span>
                          )}
                          <span className="ml-auto text-2xs text-faint">{formatDateTime(t.timestamp)}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </Section>
              </div>
            )}
          </div>
        )}
        {!subs && !error && <Skeleton className="h-64" />}
      </div>

      {sub && (
        <FindingDrawer
          finding={selectedFinding}
          criterion={selectedFinding ? criteriaMap.get(selectedFinding.criterionId) : undefined}
          submissionId={sub.id}
          repoUrl={sub.repoUrl}
          commit={sub.analyzedCommit}
          readOnly={sub.isDemo}
          onClose={() => setOpenFinding(null)}
          onUpdated={refresh}
        />
      )}
      <Modal
        open={confirmComplete}
        onClose={() => setConfirmComplete(false)}
        title="Mark review complete?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmComplete(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => setStatus("REVIEW_COMPLETE")}>
              Mark complete
            </Button>
          </>
        }
      >
        <p className="text-[13px] text-muted">
          This records that your review of <strong className="text-ink">{sub?.name}</strong> is finished.
          {judgeScore && !judgeScore.complete && (
            <span className="mt-2 block text-warn">
              {judgeScore.assessedCount} of {rubric?.criteria.length} rubric criteria have judge points. The rest will stay &ldquo;not assessed&rdquo;.
            </span>
          )}
          <span className="mt-2 block">You can reopen it later; the change is kept in the audit trail.</span>
        </p>
      </Modal>
    </div>
  );
}

function ScoreBlock({ label, score, total, provisional }: { label: string; score: ReturnType<typeof computeWeightedScore>; total: number; provisional?: boolean }) {
  return (
    <div className="text-right">
      <div className="label">{label}</div>
      <div className={cn("text-[17px] font-semibold tabular-nums", provisional && "text-muted")}>
        {score.complete ? `${score.score}` : score.assessedCount === 0 ? "—" : "Incomplete"}
        {score.complete && <span className="text-2xs font-normal text-muted"> / 100</span>}
      </div>
      <div className="text-2xs text-muted">
        {provisional ? "Provisional · advisory" : `${score.assessedCount}/${total} criteria assessed`}
      </div>
    </div>
  );
}

function RubricRow({
  criterion,
  assessment,
  evidenceIndex,
  disabled,
  onSave,
}: {
  criterion: Rubric["criteria"][number];
  assessment?: RubricAssessment;
  evidenceIndex: Map<string, EvidenceRecord>;
  disabled?: boolean;
  onSave: (points: number | null, note?: string) => Promise<void>;
}) {
  const [points, setPoints] = useState(assessment?.judgePoints?.toString() ?? "");
  const [note, setNote] = useState(assessment?.judgeNote ?? "");
  const [saving, setSaving] = useState(false);
  const dirty = points !== (assessment?.judgePoints?.toString() ?? "") || note !== (assessment?.judgeNote ?? "");
  const parsed = points.trim() === "" ? null : Number(points);
  const invalid = parsed !== null && (Number.isNaN(parsed) || parsed < 0 || parsed > criterion.maxPoints);

  return (
    <li className="grid gap-3 px-4 py-3.5 lg:grid-cols-[minmax(0,1fr)_260px]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="text-[14px] font-medium">{criterion.name}</span>
          <span className="mono text-[11.5px] text-faint">
            {criterion.id} · weight {criterion.weight}%
          </span>
        </div>
        <p className="mt-0.5 text-[13px] text-muted">{criterion.description}</p>
        <p className="mt-1 text-2xs text-faint">Guidance: {criterion.guidance}</p>
        <div className="mt-2.5 flex items-center gap-3">
          <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-subtle" title="Judge score progress">
            {assessment?.judgePoints !== undefined && (
              <div
                className="h-full rounded-full bg-accent transition-all duration-300"
                style={{ width: `${Math.min(100, (assessment.judgePoints / criterion.maxPoints) * 100)}%` }}
              />
            )}
            {assessment?.suggestedPoints !== undefined && (
              <div
                className="absolute top-0 h-full w-0.5 bg-violet"
                style={{ left: `${Math.min(100, (assessment.suggestedPoints / criterion.maxPoints) * 100)}%` }}
                title={`AI suggestion: ${assessment.suggestedPoints}/${criterion.maxPoints}`}
              />
            )}
          </div>
          <span className="mono w-16 text-right text-[11px] text-muted tabular-nums">
            {assessment?.judgePoints !== undefined ? `${assessment.judgePoints}/${criterion.maxPoints}` : "—"}
          </span>
        </div>
        {assessment?.suggestedPoints !== undefined ? (
          <div className="mt-2 rounded-md border border-line bg-subtle/50 px-3 py-2 text-[13px]">
            <div className="flex items-center gap-1.5 text-2xs font-medium text-muted">
              <Bot className="h-3.5 w-3.5" /> Nemotron suggestion · provisional · {assessment.suggestedPoints}/{criterion.maxPoints}
            </div>
            <p className="mt-0.5 text-ink">{assessment.suggestedExplanation}</p>
            {assessment.suggestedEvidenceIds && assessment.suggestedEvidenceIds.length > 0 && (
              <div className="mt-1 flex flex-wrap gap-1">
                {assessment.suggestedEvidenceIds.map((id) => {
                  const e = evidenceIndex.get(id);
                  return (
                    <span key={id} className="mono rounded bg-surface px-1.5 py-0.5 text-[11px] text-muted ring-1 ring-line" title={e?.description}>
                      {id}
                      {e?.filePath ? ` ${e.filePath}${e.startLine ? `:${e.startLine}` : ""}` : ""}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <p className="mt-2 text-2xs text-faint">No AI suggestion for this criterion.</p>
        )}
      </div>
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <label className="text-[13px] text-muted" htmlFor={`pts-${criterion.id}`}>
            Judge points
          </label>
          <input
            id={`pts-${criterion.id}`}
            type="number"
            min={0}
            max={criterion.maxPoints}
            step={0.5}
            className={cn("input w-20 tabular-nums", invalid && "border-bad")}
            value={points}
            onChange={(e) => setPoints(e.target.value)}
            placeholder="—"
            disabled={disabled}
          />
          <span className="text-[13px] text-muted">/ {criterion.maxPoints}</span>
        </div>
        <input className="input" placeholder="Justification (optional)" value={note} onChange={(e) => setNote(e.target.value)} disabled={disabled} />
        <div className="flex items-center justify-between">
          <span className="text-2xs text-faint">{assessment?.judgePoints === undefined ? "Not assessed" : `Saved: ${assessment.judgePoints}/${criterion.maxPoints}`}</span>
          <Button
            size="sm"
            disabled={disabled || !dirty || invalid}
            loading={saving}
            onClick={async () => {
              setSaving(true);
              await onSave(parsed, note);
              setSaving(false);
            }}
          >
            Save
          </Button>
        </div>
      </div>
    </li>
  );
}

function CompareTable({ subs, rubric }: { subs: Submission[]; rubric: Rubric }) {
  return (
    <Section
      title={
        <span className="inline-flex items-center gap-1.5">
          <Columns3 className="h-4 w-4 text-faint" /> Compare submissions · judge points
        </span>
      }
      bodyClassName="overflow-x-auto"
    >
      <table className="w-full min-w-[760px] text-[13px]">
        <thead>
          <tr className="table-head">
            <th className="px-4 py-2 font-medium">Submission</th>
            <th className="px-2 py-2 font-medium">Verified</th>
            {rubric.criteria.map((c) => (
              <th key={c.id} className="px-2 py-2 font-medium" title={c.description}>
                {c.name}
              </th>
            ))}
            <th className="px-4 py-2 text-right font-medium">Score</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {subs.map((s) => {
            const score = computeWeightedScore(rubric, s.rubricAssessments, "judge");
            return (
              <tr key={s.id} className="hover:bg-subtle/60">
                <td className="px-4 py-2.5">
                  <Link href={`/evaluation?id=${s.id}`} className="font-medium hover:text-accent">
                    {s.name}
                  </Link>
                  {s.isDemo && <span className="ml-2 align-middle"><DemoBadge /></span>}
                </td>
                <td className="px-2 py-2.5 tabular-nums">{s.stats ? `${s.stats.requirementsVerified}/${s.stats.requirementsApplicable}` : "—"}</td>
                {rubric.criteria.map((c) => {
                  const pts = s.rubricAssessments.find((a) => a.criterionId === c.id)?.judgePoints;
                  return (
                    <td key={c.id} className="px-2 py-2.5 tabular-nums">
                      {pts === undefined ? <span className="text-faint" title="Not assessed">not assessed</span> : `${pts}/${c.maxPoints}`}
                    </td>
                  );
                })}
                <td className="px-4 py-2.5 text-right tabular-nums">
                  {score.complete ? <strong>{score.score}</strong> : <span className="text-muted">{score.assessedCount}/{rubric.criteria.length} assessed</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="border-t border-line px-4 py-2.5 text-2xs text-muted">Missing assessments are shown as &ldquo;not assessed&rdquo;, never as zero, so incomplete reviews cannot look like low scores.</p>
    </Section>
  );
}

export default function EvaluationPage() {
  return (
    <Suspense>
      <WorkbenchInner />
    </Suspense>
  );
}
