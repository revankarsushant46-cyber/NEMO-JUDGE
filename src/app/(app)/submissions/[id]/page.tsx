"use client";

import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, Bot, Check, ChevronRight, Download, ExternalLink, FlaskConical, GitCommitHorizontal, History, Pencil, Play, RefreshCw, Trash2 } from "lucide-react";
import {
  AuditFinding,
  AuditStage,
  AuditTrailEntry,
  ReproducibilityJob,
  RequirementProfile,
  Rubric,
  Submission,
  TRACK_LABELS,
} from "@/types";
import { AUDIT_STATUS_META, fetchJson, formatDateTime, formatRelative, REPRO_META, shortSha, STATUS_META } from "@/lib/format";
import { AskNemoPanel } from "@/components/AskNemoPanel";
import { AudioBriefingCard } from "@/components/AudioBriefingCard";
import {
  Badge,
  Button,
  cn,
  CopyButton,
  DemoBadge,
  EmptyState,
  ErrorState,
  MethodLabel,
  Modal,
  Notice,
  ProgressBar,
  Section,
  SeverityLabel,
  Skeleton,
  StatusBadge,
  Tabs,
  useToast,
} from "@/components/ui";
import { FindingDrawer } from "@/components/FindingDrawer";
import { ReproJobView } from "@/components/ReproJobView";
import { RadialGauge } from "@/components/Charts";
import { PageHeaderArt } from "@/components/PageHeaderArt";
import { Select } from "@/components/Select";

type Detail = {
  submission: Submission;
  auditTrail: AuditTrailEntry[];
  reproducibilityJobs: ReproducibilityJob[];
  profile: RequirementProfile;
  rubric: Rubric;
};

type TabId = "overview" | "requirements" | "findings" | "reproducibility" | "history";

const STAGES: { id: AuditStage; label: string }[] = [
  { id: "FETCHING_REPO", label: "Fetching repository" },
  { id: "CHECKING_REQUIREMENTS", label: "Checking requirements" },
  { id: "ANALYZING_EVIDENCE", label: "Analyzing evidence" },
  { id: "PREPARING_REPORT", label: "Preparing report" },
];

const attentionOrder = { CONTRADICTED: 0, MISSING: 1, PARTIAL: 2, NOT_VERIFIED: 3, VERIFIED: 4, NOT_APPLICABLE: 5 } as const;
const severityOrder = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3, INFO: 4 } as const;

export default function SubmissionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const autoRunFired = useRef(false);
  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>("overview");
  const [openFinding, setOpenFinding] = useState<string | null>(null);
  const [auditing, setAuditing] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [ref, setRef] = useState("");
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  async function removeSubmission() {
    setDeleting(true);
    try {
      await fetchJson(`/api/submissions/${id}`, { method: "DELETE" });
      toast("Submission deleted.", "ok");
      router.push("/submissions");
    } catch (err: any) {
      toast(err.message, "bad");
      setDeleting(false);
    }
  }

  const load = useCallback(async () => {
    try {
      setData(await fetchJson<Detail>(`/api/submissions/${id}`));
      setError(null);
    } catch (err: any) {
      setError(err.message);
    }
  }, [id]);

  useEffect(() => {
    load();
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [load]);

  useEffect(() => {
    if (!data || autoRunFired.current) return;
    if (searchParams.get("autorun") !== "1") return;
    if (data.submission.isDemo || data.submission.auditStatus === "IN_PROGRESS") return;
    autoRunFired.current = true;
    router.replace(`/submissions/${id}`, { scroll: false });
    runAudit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, searchParams, id]);

  async function runAudit() {
    setAuditing(true);
    pollRef.current = setInterval(load, 1200);
    try {
      const { submission } = await fetchJson<{ submission: Submission }>(`/api/submissions/${id}/audit`, {
        method: "POST",
        body: JSON.stringify({ ref: ref.trim() || undefined }),
      });
      const ai = submission.auditRuns[0]?.ai;
      toast(
        ai?.status === "COMPLETED"
          ? `Audit complete. ${submission.latestFindings.length} findings, including Nemotron analysis.`
          : `Audit complete. Deterministic checks ran; AI analysis ${ai?.status?.toLowerCase() || "unavailable"}.`,
        "ok"
      );
    } catch (err: any) {
      toast(err.message, "bad");
    } finally {
      if (pollRef.current) clearInterval(pollRef.current);
      setAuditing(false);
      load();
    }
  }

  const sub = data?.submission;
  const criteria = useMemo(() => new Map((data?.profile.criteria || []).map((c) => [c.id, c])), [data]);
  const latestRun = sub?.auditRuns[0];
  const job = data?.reproducibilityJobs[0];
  const findings = sub?.latestFindings || [];
  const attention = useMemo(
    () =>
      findings
        .filter((f) => ["CONTRADICTED", "MISSING", "PARTIAL", "NOT_VERIFIED"].includes(f.status))
        .sort((a, b) => attentionOrder[a.status] - attentionOrder[b.status] || severityOrder[a.severity] - severityOrder[b.severity]),
    [findings]
  );
  const selected = findings.find((f) => f.id === openFinding) || null;

  if (error && !data) {
    return (
      <div className="p-4 sm:p-8">
        <ErrorState message={error} onRetry={load} />
        <Link href="/submissions" className="mt-4 inline-block text-[13px] text-accent hover:underline">
          ← Back to submissions
        </Link>
      </div>
    );
  }

  if (!sub || !data) {
    return (
      <div className="space-y-4 p-4 sm:p-8">
        <Skeleton className="h-6 w-64" />
        <Skeleton className="h-4 w-96" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
        <Skeleton className="h-80" />
      </div>
    );
  }

  const running = auditing || sub.auditStatus === "IN_PROGRESS";
  const stats = sub.stats;

  return (
    <div className="pb-16">
      {/* Header */}
      <div className="relative overflow-hidden border-b border-line bg-surface/40 px-4 pt-6 backdrop-blur-md sm:px-8 sm:pt-8">
        <PageHeaderArt variant="submissions" />
        <nav className="relative z-10 mb-2.5 flex items-center gap-1 text-[13px] text-muted" aria-label="Breadcrumb">
          <Link href="/submissions" className="hover:text-ink">
            Submissions
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="truncate text-ink">{sub.name}</span>
        </nav>
        <div className="relative z-10 flex flex-col gap-4 pb-6 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[30px] font-semibold leading-[1.08] tracking-[-0.025em] text-ink sm:text-[40px]">{sub.name}</h1>
              {sub.isDemo && <DemoBadge />}
              <Badge tone={AUDIT_STATUS_META[sub.auditStatus].tone}>{AUDIT_STATUS_META[sub.auditStatus].label}</Badge>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
              <a href={sub.repoUrl} target="_blank" rel="noopener noreferrer" className="mono inline-flex items-center gap-1 text-ink hover:text-accent">
                {sub.owner}/{sub.repo} <ExternalLink className="h-3 w-3" />
              </a>
              <span>{TRACK_LABELS[sub.track]}</span>
              <span className="inline-flex items-center gap-1">
                <GitCommitHorizontal className="h-3.5 w-3.5" />
                <span className="mono" title={sub.analyzedCommit}>
                  {sub.analyzedCommit ? shortSha(sub.analyzedCommit) : "no commit analyzed"}
                </span>
                {sub.defaultBranch && <span className="text-faint">on {sub.defaultBranch}</span>}
              </span>
              <span title={formatDateTime(sub.lastAuditedAt)}>Last audit: {formatRelative(sub.lastAuditedAt)}</span>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            {!sub.isDemo && (
              <>
                <input
                  className="input mono w-40 text-[12.5px]"
                  placeholder={sub.defaultBranch || "branch or commit"}
                  value={ref}
                  onChange={(e) => setRef(e.target.value)}
                  aria-label="Branch or commit to audit (optional)"
                  title="Optional: audit a specific branch or commit SHA. Leave empty for the default branch."
                />
                <Button onClick={() => setEditOpen(true)}>
                  <Pencil className="h-3.5 w-3.5" /> Edit details
                </Button>
                <Button variant="danger" onClick={() => setDeleteOpen(true)} title="Delete submission" aria-label="Delete submission">
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </>
            )}
            {sub.auditStatus !== "NEVER_AUDITED" && (
              <a
                href={`/api/submissions/${sub.id}/report`}
                download
                className="inline-flex h-9 items-center gap-1.5 rounded border border-line bg-surface px-3.5 text-sm font-medium transition-colors hover:border-line-strong hover:bg-subtle"
              >
                <Download className="h-3.5 w-3.5" /> Export report
              </a>
            )}
            <Button
              variant="primary"
              onClick={runAudit}
              loading={running}
              disabled={sub.isDemo}
              title={sub.isDemo ? "Demo data cannot be audited. Add a real repository." : undefined}
            >
              {!running && <Play className="h-3.5 w-3.5" />}
              {running ? "Auditing…" : sub.auditStatus === "NEVER_AUDITED" ? "Run audit" : "Re-run audit"}
            </Button>
          </div>
        </div>

        {/* Summary strip */}
        <div className="grid grid-cols-2 border-t border-line md:grid-cols-4">
          <div className="flex items-center gap-3.5 border-line px-0 py-3.5 pr-4 md:border-r md:px-4 md:first:pl-0">
            <RadialGauge
              value={stats ? stats.requirementsVerified : 0}
              max={stats && stats.requirementsApplicable > 0 ? stats.requirementsApplicable : 1}
              size={52}
              stroke={5}
              tone={stats ? (stats.requirementsVerified / Math.max(1, stats.requirementsApplicable) >= 0.7 ? "ok" : "accent") : "neutral"}
              label={stats && stats.requirementsApplicable > 0 ? `${Math.round((stats.requirementsVerified / stats.requirementsApplicable) * 100)}%` : "—"}
            />
            <div>
              <div className="label">Verified</div>
              <div className="mt-0.5 text-[18px] font-semibold tabular-nums text-ink">
                {stats ? `${stats.requirementsVerified} / ${stats.requirementsApplicable}` : "—"}
              </div>
            </div>
          </div>
          <Summary label="Need attention" value={stats ? String(stats.needsAttention) : "—"} tone={stats && stats.needsAttention > 0 ? "bad" : undefined} />
          <Summary label="Unresolved checks" value={stats ? String(stats.unresolved) : "—"} />
          <Summary
            label="Build & tests"
            value={job ? REPRO_META[job.status].label : "Not attempted"}
            hint={job ? (job.status === "BLOCKED_BY_POLICY" ? "No isolated runner" : job.projectType) : undefined}
          />
        </div>
      </div>

      <Tabs<TabId>
        active={tab}
        onChange={setTab}
        tabs={[
          { id: "overview", label: "Overview" },
          { id: "requirements", label: "Requirements", count: findings.filter((f) => f.verificationMethod !== "AI_ASSISTED").length },
          { id: "findings", label: "Findings", count: attention.length },
          { id: "reproducibility", label: "Reproducibility" },
          { id: "history", label: "Evaluation history", count: data.auditTrail.length },
        ]}
      />

      <div className="space-y-4 px-4 pt-5 sm:px-8">
        {sub.isDemo && (
          <Notice tone="warn" icon={AlertTriangle}>
            This is <strong>fictional demo data</strong> to illustrate the interface. No repository was scanned, no model was called and no build was run.{" "}
            <Link href="/submissions?new=1" className="font-medium underline">
              Add a real repository
            </Link>
          </Notice>
        )}
        {running && <AuditProgress stage={latestRun?.stage} />}
        {!running && latestRun?.stage === "FAILED" && !sub.isDemo && (
          <ErrorState message={latestRun.error || "The last audit failed."} onRetry={runAudit} />
        )}

        {sub.auditStatus === "NEVER_AUDITED" && !running ? (
          <Section>
            <EmptyState
              icon={Play}
              title="This repository has not been audited yet"
              description="The audit reads the repository at its latest commit, runs the requirement checks and, if configured, asks Nemotron on Nebius to analyze the evidence."
              action={
                <Button variant="primary" onClick={runAudit}>
                  <Play className="h-3.5 w-3.5" /> Run audit
                </Button>
              }
            />
          </Section>
        ) : (
          <>
            {tab === "overview" && (
              <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
                <div className="min-w-0 space-y-4">
                  <RequirementsTable findings={findings} criteria={criteria} onOpen={setOpenFinding} compact />
                  <AiProvenance sub={sub} />
                  <AudioBriefingCard submissionId={sub.id} submissionName={sub.name} />
                  <AskNemoPanel submissionId={sub.id} />
                </div>
                <div className="space-y-4">
                  <Section title="Needs attention" actions={<span className="text-2xs text-muted">{attention.length}</span>}>
                    {attention.length === 0 ? (
                      <p className="px-4 py-6 text-center text-[13px] text-muted">Nothing needs attention.</p>
                    ) : (
                      <ul className="divide-y divide-line">
                        {attention.slice(0, 8).map((f) => (
                          <li key={f.id}>
                            <button onClick={() => setOpenFinding(f.id)} className="w-full px-4 py-3 text-left transition-colors hover:bg-subtle/60">
                              <div className="mb-1 flex items-center gap-2">
                                <StatusBadge status={f.status} />
                                <SeverityLabel severity={f.severity} />
                              </div>
                              <div className="text-[13px] font-medium text-ink">{f.title}</div>
                              <div className="mt-0.5 line-clamp-2 text-[13px] text-muted">{f.recommendedAction}</div>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Section>
                  <SubmissionFacts sub={sub} />
                </div>
              </div>
            )}

            {tab === "requirements" && (
              <RequirementsTable findings={findings.filter((f) => f.verificationMethod !== "AI_ASSISTED")} criteria={criteria} onOpen={setOpenFinding} />
            )}

            {tab === "findings" && <FindingsList findings={findings} criteria={criteria} onOpen={setOpenFinding} />}

            {tab === "reproducibility" && (
              <Section title="Execution plan" actions={<Link href="/reproducibility" className="text-2xs text-accent hover:underline">Open Reproducibility Lab</Link>}>
                {job ? (
                  <ReproJobView job={job} />
                ) : (
                  <EmptyState icon={FlaskConical} title="No execution plan yet" description="A plan is created when the repository is audited." />
                )}
              </Section>
            )}

            {tab === "history" && <HistoryList trail={data.auditTrail} runs={sub.auditRuns} />}
          </>
        )}
      </div>

      <FindingDrawer
        finding={selected}
        criterion={selected ? criteria.get(selected.criterionId) : undefined}
        submissionId={sub.id}
        repoUrl={sub.repoUrl}
        commit={sub.analyzedCommit}
        readOnly={sub.isDemo}
        onClose={() => setOpenFinding(null)}
        onUpdated={load}
      />
      {editOpen && <EditDetailsModal sub={sub} onClose={() => setEditOpen(false)} onSaved={load} />}
      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete submission?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" loading={deleting} onClick={removeSubmission}>
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </Button>
          </>
        }
      >
        <p className="text-[13px] text-muted">
          This permanently removes <strong className="text-ink">{sub.name}</strong> and its reproducibility plans from the local store. This cannot be undone.
        </p>
      </Modal>
    </div>
  );
}

function Summary({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "ok" | "bad" }) {
  return (
    <div className="border-line px-0 py-3 pr-4 md:border-r md:px-4 md:first:pl-0 md:last:border-r-0">
      <div className="label">{label}</div>
      <div className={cn("mt-0.5 text-[17px] font-semibold tabular-nums", tone === "bad" ? "text-bad" : "text-ink")}>
        {value}
        {hint && <span className="ml-1.5 text-2xs font-normal text-muted">{hint}</span>}
      </div>
    </div>
  );
}

function AuditProgress({ stage }: { stage?: AuditStage }) {
  const idx = STAGES.findIndex((s) => s.id === stage);
  return (
    <div className="card px-4 py-3" aria-live="polite">
      <div className="mb-2.5 text-[13px] font-medium">Audit in progress</div>
      <ol className="grid gap-2 sm:grid-cols-4">
        {STAGES.map((s, i) => {
          const state = idx === -1 ? (i === 0 ? "active" : "todo") : i < idx ? "done" : i === idx ? "active" : "todo";
          return (
            <li key={s.id} className="flex items-center gap-2 text-[13px]">
              <span
                className={cn(
                  "flex h-5 w-5 items-center justify-center rounded-full border text-2xs",
                  state === "done" && "border-ok bg-ok text-page",
                  state === "active" && "border-accent text-accent",
                  state === "todo" && "border-line text-faint"
                )}
              >
                {state === "done" ? <Check className="h-3 w-3" /> : state === "active" ? <RefreshCw className="h-3 w-3 animate-spin" /> : i + 1}
              </span>
              <span className={state === "todo" ? "text-faint" : "text-ink"}>{s.label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function RequirementsTable({
  findings,
  criteria,
  onOpen,
  compact,
}: {
  findings: AuditFinding[];
  criteria: Map<string, { name: string; mandatory: boolean }>;
  onOpen: (id: string) => void;
  compact?: boolean;
}) {
  return (
    <Section title="Requirements and evidence" bodyClassName="overflow-x-auto">
      <table className="w-full min-w-[640px] text-[13px]">
        <thead>
          <tr className="table-head">
            <th className="w-[90px] px-4 py-2 font-medium">ID</th>
            <th className="px-2 py-2 font-medium">Requirement</th>
            <th className="w-[130px] px-2 py-2 font-medium">Status</th>
            <th className="w-[110px] px-2 py-2 font-medium">Method</th>
            {!compact && <th className="w-[220px] px-2 py-2 font-medium">Evidence</th>}
            <th className="w-8 px-2 py-2" />
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {findings.map((f) => {
            const c = criteria.get(f.criterionId);
            const first = f.evidence[0];
            return (
              <tr key={f.id} className="cursor-pointer transition-colors hover:bg-subtle/60" onClick={() => onOpen(f.id)}>
                <td className="mono px-4 py-2.5 align-top text-[12px] text-muted">{f.criterionId}</td>
                <td className="px-2 py-2.5 align-top">
                  <button className="text-left font-medium text-ink hover:text-accent" onClick={(e) => (e.stopPropagation(), onOpen(f.id))}>
                    {c?.name || f.title}
                  </button>
                  <div className="mt-0.5 text-muted">
                    {f.title}
                    {c?.mandatory && <span className="ml-2 text-2xs text-faint">Mandatory</span>}
                  </div>
                </td>
                <td className="px-2 py-2.5 align-top">
                  <StatusBadge status={f.status} />
                </td>
                <td className="px-2 py-2.5 align-top">
                  <MethodLabel method={f.verificationMethod} />
                </td>
                {!compact && (
                  <td className="px-2 py-2.5 align-top">
                    {first?.filePath ? (
                      <span className="mono block truncate text-[12px]">
                        {first.filePath}
                        {first.startLine ? `:${first.startLine}` : ""}
                      </span>
                    ) : (
                      <span className="text-muted">{first ? first.description : "No evidence"}</span>
                    )}
                    {f.evidence.length > 1 && <span className="text-2xs text-faint">+{f.evidence.length - 1} more</span>}
                  </td>
                )}
                <td className="px-2 py-2.5 align-top text-faint">
                  <ChevronRight className="h-4 w-4" />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Section>
  );
}

function FindingsList({ findings, criteria, onOpen }: { findings: AuditFinding[]; criteria: Map<string, { name: string }>; onOpen: (id: string) => void }) {
  const [status, setStatus] = useState("ALL");
  const [method, setMethod] = useState("ALL");
  const [severity, setSeverity] = useState("ALL");
  const shown = findings
    .filter((f) => (status === "ALL" ? true : status === "OPEN" ? !["VERIFIED", "NOT_APPLICABLE"].includes(f.status) : f.status === status))
    .filter((f) => method === "ALL" || f.verificationMethod === method)
    .filter((f) => severity === "ALL" || f.severity === severity)
    .sort((a, b) => attentionOrder[a.status] - attentionOrder[b.status] || severityOrder[a.severity] - severityOrder[b.severity]);

  return (
    <Section
      title="Findings"
      actions={
        <div className="flex flex-wrap gap-2">
          <Select
            size="sm"
            className="w-auto min-w-[160px]"
            value={status}
            onChange={setStatus}
            aria-label="Filter by status"
            options={[
              { value: "ALL", label: "All statuses" },
              { value: "OPEN", label: "Open (not verified)" },
              ...Object.entries(STATUS_META).map(([k, v]) => ({ value: k, label: v.label })),
            ]}
          />
          <Select
            size="sm"
            className="w-auto min-w-[140px]"
            value={severity}
            onChange={setSeverity}
            aria-label="Filter by severity"
            options={[
              { value: "ALL", label: "All severities" },
              ...["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"].map((s) => ({ value: s, label: s.charAt(0) + s.slice(1).toLowerCase() })),
            ]}
          />
          <Select
            size="sm"
            className="w-auto min-w-[150px]"
            value={method}
            onChange={setMethod}
            aria-label="Filter by method"
            options={[
              { value: "ALL", label: "All methods" },
              { value: "DETERMINISTIC", label: "Deterministic" },
              { value: "AI_ASSISTED", label: "AI-assisted" },
              { value: "REPRODUCIBILITY", label: "Reproducibility" },
            ]}
          />
        </div>
      }
    >
      {shown.length === 0 ? (
        <EmptyState title="No findings match these filters" />
      ) : (
        <ul className="divide-y divide-line">
          {shown.map((f) => (
            <li key={f.id}>
              <button onClick={() => onOpen(f.id)} className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-subtle/60">
                <div className="w-[118px] shrink-0">
                  <StatusBadge status={f.status} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 text-[13px]">
                    <span className="font-medium text-ink">{f.title}</span>
                  </div>
                  <div className="mt-0.5 text-[13px] text-muted">{f.summary}</div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="mono text-[11.5px] text-faint">
                      {f.criterionId} · {criteria.get(f.criterionId)?.name}
                    </span>
                    <SeverityLabel severity={f.severity} />
                    <MethodLabel method={f.verificationMethod} />
                    {f.humanReviewStatus !== "PENDING" && <Badge tone="accent">Human: {f.humanReviewStatus.toLowerCase()}</Badge>}
                  </div>
                </div>
                <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-faint" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function AiProvenance({ sub }: { sub: Submission }) {
  const run = sub.auditRuns[0];
  const ai = run?.ai;
  if (sub.isDemo) return null;
  return (
    <Section
      title={
        <span className="inline-flex items-center gap-1.5">
          <Bot className="h-4 w-4 text-faint" /> AI analysis provenance
        </span>
      }
      actions={
        ai ? (
          <Badge tone={ai.status === "COMPLETED" ? "ok" : ai.status === "UNAVAILABLE" ? "neutral" : "bad"}>
            {ai.status === "COMPLETED" ? "Live call recorded" : ai.status === "UNAVAILABLE" ? "Not run" : ai.status === "FAILED" ? "Provider error" : "Invalid response"}
          </Badge>
        ) : undefined
      }
    >
      {!ai ? (
        <p className="px-4 py-4 text-[13px] text-muted">No AI analysis has been recorded for this submission.</p>
      ) : (
        <div className="px-4 py-3">
          {ai.status !== "COMPLETED" && <p className="mb-3 text-[13px] text-muted">{ai.reason}</p>}
          <dl className="grid grid-cols-1 gap-x-6 gap-y-1.5 text-[13px] sm:grid-cols-2">
            <Fact label="Provider" value="Nebius Token Factory" />
            <Fact label="Model" value={<span className="mono">{ai.model}</span>} />
            <Fact label="Endpoint" value={<span className="mono break-all">{ai.baseUrl}</span>} />
            <Fact label="Prompt version" value={<span className="mono">{ai.promptVersion}</span>} />
            {ai.responseId && (
              <Fact
                label="Response ID"
                value={
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    <span className="mono break-all">{ai.responseId}</span>
                    <CopyButton value={ai.responseId} label="Copy" />
                  </span>
                }
              />
            )}
            {ai.totalTokens !== undefined && (
              <Fact label="Tokens" value={`${ai.totalTokens.toLocaleString()} (${ai.promptTokens ?? "?"} in / ${ai.completionTokens ?? "?"} out)`} />
            )}
            {ai.latencyMs !== undefined && <Fact label="Latency" value={`${(ai.latencyMs / 1000).toFixed(1)} s · ${ai.callCount} call${ai.callCount === 1 ? "" : "s"}`} />}
            <Fact label="Evidence sent" value={`${ai.evidenceIdsSent.length} records`} />
            <Fact label="Recorded" value={formatDateTime(ai.timestamp)} />
          </dl>
          {ai.overallAssessment && (
            <div className="mt-3 border-t border-line pt-3">
              <div className="label mb-1">Model summary (advisory)</div>
              <p className="text-[13px] text-ink">{ai.overallAssessment}</p>
            </div>
          )}
          {ai.judgeQuestions && ai.judgeQuestions.length > 0 && (
            <div className="mt-3">
              <div className="label mb-1">Suggested questions for the team (advisory)</div>
              <ol className="list-decimal space-y-0.5 pl-5 text-[13px]">
                {ai.judgeQuestions.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ol>
            </div>
          )}
          {ai.discrepancies && ai.discrepancies.length > 0 && (
            <div className="mt-3">
              <div className="label mb-1">Claim-versus-evidence discrepancies</div>
              <ul className="list-disc space-y-0.5 pl-5 text-[13px]">
                {ai.discrepancies.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            </div>
          )}
          {ai.rejectedFindings.length > 0 && (
            <div className="mt-3 rounded-md border border-warn/25 bg-warn-soft px-3 py-2 text-[13px]">
              <div className="mb-0.5 font-medium text-warn">{ai.rejectedFindings.length} model finding(s) discarded by validation</div>
              <ul className="list-disc pl-5 text-ink">
                {ai.rejectedFindings.map((r, i) => (
                  <li key={i}>
                    {r.title}: {r.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Section>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex gap-2">
      <dt className="w-28 shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 text-ink">{value}</dd>
    </div>
  );
}

function SubmissionFacts({ sub }: { sub: Submission }) {
  return (
    <Section title="Submission">
      <dl className="space-y-1.5 px-4 py-3 text-[13px]">
        <p className="mb-2 text-ink">{sub.tagline || <span className="text-muted">No description provided.</span>}</p>
        <Fact label="Profile" value={sub.profileId === "prof_oss_readiness" ? "Open-source release readiness" : "Nebius x NVIDIA Hackathon 2026"} />
        <Fact label="Track" value={TRACK_LABELS[sub.track]} />
        <Fact label="Licence" value={sub.licenseSpdx || <span className="text-muted">Not detected</span>} />
        <Fact
          label="Demo"
          value={
            sub.demoUrl ? (
              <a href={sub.demoUrl} target="_blank" rel="noopener noreferrer" className="break-all text-accent hover:underline">
                {sub.demoUrl}
              </a>
            ) : (
              <span className="text-muted">Not provided</span>
            )
          }
        />
        <Fact
          label="Video"
          value={
            sub.videoUrl ? (
              <a href={sub.videoUrl} target="_blank" rel="noopener noreferrer" className="break-all text-accent hover:underline">
                {sub.videoUrl}
              </a>
            ) : (
              <span className="text-muted">Not provided</span>
            )
          }
        />
        {sub.claimedTechnologies.length > 0 && <Fact label="Claimed tech" value={sub.claimedTechnologies.join(", ")} />}
      </dl>
    </Section>
  );
}

function HistoryList({ trail, runs }: { trail: AuditTrailEntry[]; runs: Submission["auditRuns"] }) {
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
      <Section title="Review and audit trail">
        {trail.length === 0 ? (
          <EmptyState icon={History} title="No activity yet" />
        ) : (
          <ol className="divide-y divide-line">
            {trail.map((t) => (
              <li key={t.id} className="px-4 py-3 text-[13px]">
                <div className="flex flex-wrap items-center gap-x-2">
                  <span className="font-medium text-ink">{t.actor}</span>
                  <span className="mono text-[11.5px] text-muted">{t.action}</span>
                  <span className="ml-auto text-2xs text-faint">{formatDateTime(t.timestamp)}</span>
                </div>
                <p className="mt-0.5 text-muted">{t.details}</p>
                {(t.previousValue !== undefined || t.newValue !== undefined) && (
                  <p className="mono mt-1 text-[11.5px]">
                    <span className="text-faint">{t.previousValue ?? "—"}</span> → <span className="text-ink">{t.newValue ?? "—"}</span>
                  </p>
                )}
              </li>
            ))}
          </ol>
        )}
      </Section>
      <Section title="Audit runs">
        {runs.length === 0 ? (
          <p className="px-4 py-4 text-[13px] text-muted">No runs.</p>
        ) : (
          <ul className="divide-y divide-line">
            {runs.map((r) => (
              <li key={r.id} className="px-4 py-2.5 text-[13px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="mono text-[12px]">{shortSha(r.commitSha)}</span>
                  <Badge tone={r.stage === "COMPLETED" ? "ok" : r.stage === "FAILED" ? "bad" : "accent"}>{r.stage.replace(/_/g, " ").toLowerCase()}</Badge>
                </div>
                <div className="mt-0.5 text-2xs text-muted">
                  {formatDateTime(r.startedAt)} · profile v{r.profileVersion}
                  {r.durationSeconds !== undefined ? ` · ${r.durationSeconds}s` : ""}
                  {r.ai ? ` · AI ${r.ai.status.toLowerCase()}` : ""}
                </div>
                {r.requestedRef && <div className="mono mt-0.5 text-[11.5px] text-muted">ref: {r.requestedRef}</div>}
                {r.error && <div className="mt-0.5 text-2xs text-bad">{r.error}</div>}
                {r.changes && (
                  <div className="mt-1 text-2xs">
                    {r.changes.length === 0 ? (
                      <span className="text-muted">No status changes since the previous run.</span>
                    ) : (
                      <ul className="space-y-0.5">
                        {r.changes.map((c) => (
                          <li key={c.criterionId} className="mono text-[11.5px]">
                            {c.criterionId}: <span className="text-faint">{c.from ? STATUS_META[c.from].label : "new"}</span> →{" "}
                            <span className="text-ink">{STATUS_META[c.to].label}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

function EditDetailsModal({ sub, onClose, onSaved }: { sub: Submission; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [tagline, setTagline] = useState(sub.tagline);
  const [demoUrl, setDemoUrl] = useState(sub.demoUrl || "");
  const [videoUrl, setVideoUrl] = useState(sub.videoUrl || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await fetchJson(`/api/submissions/${sub.id}`, { method: "PATCH", body: JSON.stringify({ tagline, demoUrl, videoUrl }) });
      toast("Details saved. Re-run the audit to update the results.", "ok");
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Edit submission details"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={save} loading={saving}>
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <label className="block text-[13px] font-medium">
          Description
          <textarea className="input mt-1.5 h-24 py-2 font-normal" value={tagline} onChange={(e) => setTagline(e.target.value)} />
        </label>
        <label className="block text-[13px] font-medium">
          Demo URL
          <input className="input mt-1.5 font-normal" value={demoUrl} onChange={(e) => setDemoUrl(e.target.value)} placeholder="https://…" />
        </label>
        <label className="block text-[13px] font-medium">
          Video URL
          <input className="input mt-1.5 font-normal" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="https://…" />
        </label>
        {error && <p className="text-[13px] text-bad">{error}</p>}
      </div>
    </Modal>
  );
}
