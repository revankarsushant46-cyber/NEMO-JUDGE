"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Activity, AlertTriangle, ArrowRight, CheckCircle2, ClipboardCheck, FolderGit2, Gavel, Plus, Settings, Sparkles } from "lucide-react";
import { AuditTrailEntry, FindingStatus, ReproducibilityJob, Submission } from "@/types";
import { AUDIT_STATUS_META, fetchJson, formatDateTime, formatRelative, REPRO_META, shortSha, STATUS_META } from "@/lib/format";
import { Badge, DemoBadge, EmptyState, ErrorState, LinkButton, PageHeader, Section, Skeleton } from "@/components/ui";
import { RadialGauge } from "@/components/Charts";
import { JudgeHackathonBar } from "@/components/JudgeHackathonBar";

export default function OverviewPage() {
  const [subs, setSubs] = useState<Submission[] | null>(null);
  const [trail, setTrail] = useState<AuditTrailEntry[]>([]);
  const [jobs, setJobs] = useState<ReproducibilityJob[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [a, b, c] = await Promise.all([
        fetchJson<{ submissions: Submission[] }>("/api/submissions"),
        fetchJson<{ auditTrail: AuditTrailEntry[] }>("/api/activity"),
        fetchJson<{ jobs: ReproducibilityJob[] }>("/api/reproducibility"),
      ]);
      setSubs(a.submissions);
      setTrail(b.auditTrail);
      setJobs(c.jobs);
    } catch (err: any) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const real = subs?.filter((s) => !s.isDemo) || [];
  const auditedCount = real.filter((s) => s.auditStatus === "AUDIT_COMPLETE").length;
  const attention = (subs || []).filter((s) => (s.stats?.needsAttention ?? 0) > 0 || s.auditStatus === "AUDIT_FAILED");
  const pendingReviews = (subs || []).flatMap((s) =>
    s.latestFindings.filter((f) => f.requiresHumanReview && f.humanReviewStatus === "PENDING").map((f) => ({ s, f }))
  );
  const nameOf = (id: string) => subs?.find((s) => s.id === id)?.name || id;

  // Real findings across non-demo audited submissions only
  const realFindings = real.flatMap((s) => s.latestFindings).filter((f) => f.status !== "NOT_APPLICABLE");
  const verifiedCount = realFindings.filter((f) => f.status === "VERIFIED").length;
  const verifiedPct = realFindings.length > 0 ? Math.round((verifiedCount / realFindings.length) * 100) : 0;

  return (
    <div className="pb-16">
      <PageHeader
        art="overview"
        eyebrow={
          <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-accent">
            <Sparkles className="h-3.5 w-3.5" /> Workspace Overview
          </span>
        }
        title="Command Center"
        description="Track audited repositories, evidence verification rates, and pending judge decisions."
        actions={
          <>
            <LinkButton href="/evaluation">
              <Gavel className="h-4 w-4" /> Workbench
            </LinkButton>
            <LinkButton href="/submissions?new=1" variant="primary">
              <Plus className="h-4 w-4" /> Add repository
            </LinkButton>
          </>
        }
      />

      <div className="space-y-5 px-4 pt-6 sm:px-8">
        <JudgeHackathonBar submissions={subs || []} onChanged={load} />
        {error && <ErrorState message={`Could not load overview: ${error}`} onRetry={load} />}

        {/* BENTO HERO ROW */}
        <div className="grid animate-rise gap-4 lg:grid-cols-12">
          {/* Verification pulse radial gauge card */}
          <div className="bento-accent flex items-center justify-between gap-5 p-6 lg:col-span-5">
            <div className="edge-beam" />
            <div className="min-w-0">
              <div className="label text-accent">Verification Pulse</div>
              <div className="mt-2 text-[28px] font-semibold leading-tight tracking-[-0.025em] text-ink sm:text-[32px]">
                {realFindings.length > 0 ? `${verifiedCount} of ${realFindings.length} verified` : "Ready to audit"}
              </div>
              <p className="mt-1 text-[13px] text-muted">
                {realFindings.length > 0
                  ? "Real findings across non-demo audited repositories."
                  : "Add a public GitHub repo to calculate live verification rates."}
              </p>
              <Link
                href="/submissions?new=1"
                className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-accent hover:underline"
              >
                {real.length === 0 ? "Run your first audit" : "Audit another repo"} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <RadialGauge
              value={realFindings.length > 0 ? verifiedCount : 0}
              max={Math.max(1, realFindings.length)}
              size={104}
              stroke={9}
              tone={realFindings.length === 0 ? "neutral" : verifiedPct >= 70 ? "accent" : verifiedPct >= 40 ? "warn" : "bad"}
              label={realFindings.length > 0 ? `${verifiedPct}%` : "—"}
              sublabel={realFindings.length > 0 ? "verified" : "no data"}
            />
          </div>

          {/* 4 Metric Bento Tiles */}
          <div className="grid grid-cols-2 gap-4 lg:col-span-7">
            {[
              {
                label: "Repositories",
                value: subs ? real.length : null,
                hint: subs && subs.length !== real.length ? `+${subs.length - real.length} demo` : "real repos",
                Icon: FolderGit2,
                iconCls: "border-line-strong bg-elevated text-ink",
                valCls: "text-ink",
              },
              {
                label: "Audited",
                value: subs ? auditedCount : null,
                hint: "commit-pinned",
                Icon: CheckCircle2,
                iconCls: "border-ok/25 bg-ok-soft text-ok",
                valCls: "text-ok",
              },
              {
                label: "Need attention",
                value: subs ? attention.length : null,
                hint: "open issues",
                Icon: AlertTriangle,
                iconCls: attention.length > 0 ? "border-bad/25 bg-bad-soft text-bad" : "border-line-strong bg-elevated text-faint",
                valCls: attention.length > 0 ? "text-bad" : "text-ink",
              },
              {
                label: "Pending reviews",
                value: subs ? pendingReviews.length : null,
                hint: "awaiting judge",
                Icon: ClipboardCheck,
                iconCls: pendingReviews.length > 0 ? "border-warn/25 bg-warn-soft text-warn" : "border-line-strong bg-elevated text-faint",
                valCls: pendingReviews.length > 0 ? "text-warn" : "text-ink",
              },
            ].map((m) => (
              <div key={m.label} className="bento-card flex flex-col justify-between p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="label">{m.label}</div>
                  <div className={`flex h-8 w-8 items-center justify-center rounded-lg border ${m.iconCls}`}>
                    <m.Icon className="h-4 w-4" aria-hidden />
                  </div>
                </div>
                <div className="mt-3 flex items-baseline gap-2.5">
                  <span className={`mono text-[34px] font-semibold leading-none tabular-nums sm:text-[38px] ${m.valCls}`}>
                    {m.value === null ? <Skeleton className="h-9 w-14" /> : m.value}
                  </span>
                  <span className="text-2xs text-faint">{m.hint}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Quick start bento strip when no real repos yet */}
        {subs && real.length === 0 && (
          <div className="grid gap-4 md:grid-cols-3">
            <Link href="/submissions?new=1" className="bento-accent group p-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-accent/30 bg-accent-soft font-mono text-[12px] font-semibold text-accent">
                  01
                </span>
                <ArrowRight className="h-4 w-4 text-faint transition-transform group-hover:translate-x-1 group-hover:text-accent" />
              </div>
              <div className="mt-3 text-[15px] font-semibold text-ink">Add a GitHub repository</div>
              <p className="mt-1 text-[13px] text-muted">Paste any public repo URL and choose Hackathon 2026 or OSS readiness.</p>
            </Link>
            <Link href="/settings" className="bento-violet group p-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-violet/30 bg-violet-soft font-mono text-[12px] font-semibold text-violet">
                  02
                </span>
                <Settings className="h-4 w-4 text-faint transition-transform group-hover:rotate-45 group-hover:text-violet" />
              </div>
              <div className="mt-3 text-[15px] font-semibold text-ink">Check Nemotron connection</div>
              <p className="mt-1 text-[13px] text-muted">Deterministic checks work without keys. Test AI connectivity in Settings anytime.</p>
            </Link>
            <Link href="/evaluation" className="bento-card group p-5 hover:border-ok/40">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-ok/25 bg-ok-soft font-mono text-[12px] font-semibold text-ok">
                  03
                </span>
                <Gavel className="h-4 w-4 text-faint transition-transform group-hover:scale-110 group-hover:text-ok" />
              </div>
              <div className="mt-3 text-[15px] font-semibold text-ink">Review &amp; score rubric</div>
              <p className="mt-1 text-[13px] text-muted">Inspect file-and-line citations, accept or reject findings, and log final scores.</p>
            </Link>
          </div>
        )}

        <EvidenceBreakdown subs={subs} />

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0 space-y-4">
            <Section title="Recent submissions" actions={<Link href="/submissions" className="text-2xs font-medium text-accent hover:underline">View all →</Link>}>
              {!subs ? (
                <div className="space-y-2 p-4">
                  <Skeleton className="h-10" />
                  <Skeleton className="h-10" />
                </div>
              ) : subs.length === 0 ? (
                <EmptyState icon={FolderGit2} title="No submissions yet" description="Add a public repository to run the first audit." action={<LinkButton href="/submissions?new=1" variant="primary">Add repository</LinkButton>} />
              ) : (
                <ul className="divide-y divide-line">
                  {subs.slice(0, 6).map((s) => (
                    <li key={s.id}>
                      <Link href={`/submissions/${s.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-elevated/65">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-[13.5px] font-medium">
                            {s.name} {s.isDemo && <DemoBadge />}
                          </div>
                          <div className="mono truncate text-[12px] text-muted">
                            {s.owner}/{s.repo} · {shortSha(s.analyzedCommit)}
                          </div>
                        </div>
                        <div className="hidden text-right text-[13px] tabular-nums sm:block">
                          {s.stats ? (
                            <>
                              <span className="font-medium text-ink">{s.stats.requirementsVerified}/{s.stats.requirementsApplicable}</span> verified
                              <div className="text-2xs text-muted">{s.stats.needsAttention} need attention</div>
                            </>
                          ) : (
                            <span className="text-muted">Not audited</span>
                          )}
                        </div>
                        <Badge tone={AUDIT_STATUS_META[s.auditStatus].tone}>{AUDIT_STATUS_META[s.auditStatus].label}</Badge>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            <Section title="Pending human reviews" actions={<span className="rounded bg-subtle px-1.5 py-0.5 font-mono text-2xs text-muted">{pendingReviews.length}</span>}>
              {pendingReviews.length === 0 ? (
                <p className="px-4 py-6 text-center text-[13px] text-muted">No findings are waiting for a reviewer.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {pendingReviews.slice(0, 6).map(({ s, f }) => (
                    <li key={`${s.id}-${f.id}`}>
                      <Link href={`/submissions/${s.id}`} className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-elevated/65">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
                        <div className="min-w-0 flex-1 text-[13px]">
                          <div className="font-medium text-ink">{f.title}</div>
                          <div className="text-muted">
                            {s.name} · <span className="mono text-[12px]">{f.criterionId}</span>
                          </div>
                        </div>
                        <ArrowRight className="mt-0.5 h-4 w-4 text-faint" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </div>

          <div className="space-y-4">
            <Section title="Recent activity">
              {trail.length === 0 ? (
                <EmptyState icon={Activity} title="No activity yet" />
              ) : (
                <ol className="divide-y divide-line">
                  {trail.slice(0, 8).map((t) => (
                    <li key={t.id} className="px-4 py-3 text-[13px]">
                      <div className="flex justify-between gap-2">
                        <span className="font-medium text-ink">{t.actor}</span>
                        <span className="text-2xs text-faint" title={formatDateTime(t.timestamp)}>
                          {formatRelative(t.timestamp)}
                        </span>
                      </div>
                      <div className="mt-0.5 line-clamp-2 text-muted">{t.details}</div>
                      <Link href={`/submissions/${t.submissionId}`} className="mt-1 inline-block text-2xs text-accent hover:underline">
                        {nameOf(t.submissionId)}
                      </Link>
                    </li>
                  ))}
                </ol>
              )}
            </Section>
            <Section title="Reproducibility jobs" actions={<Link href="/reproducibility" className="text-2xs font-medium text-accent hover:underline">Open lab →</Link>}>
              {jobs.length === 0 ? (
                <p className="px-4 py-6 text-center text-[13px] text-muted">No execution plans yet. They are created when a repository is audited.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {jobs.slice(0, 5).map((j) => (
                    <li key={j.id} className="flex items-center justify-between gap-2 px-4 py-3 text-[13px]">
                      <div className="min-w-0">
                        <div className="truncate font-medium text-ink">{nameOf(j.submissionId)}</div>
                        <div className="mono text-[12px] text-muted">
                          {j.projectType} · {shortSha(j.commitSha)}
                        </div>
                      </div>
                      <Badge tone={REPRO_META[j.status].tone}>{REPRO_META[j.status].label}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </div>
        </div>
      </div>
    </div>
  );
}

const BREAKDOWN: { status: FindingStatus; color: string }[] = [
  { status: "VERIFIED", color: "bg-accent" },
  { status: "PARTIAL", color: "bg-warn" },
  { status: "MISSING", color: "bg-bad" },
  { status: "CONTRADICTED", color: "bg-bad/60" },
  { status: "NOT_VERIFIED", color: "bg-violet" },
];

/** Status mix of all latest findings across audited, non-demo repositories. Real data only. */
function EvidenceBreakdown({ subs }: { subs: Submission[] | null }) {
  const findings = (subs || []).filter((s) => !s.isDemo).flatMap((s) => s.latestFindings).filter((f) => f.status !== "NOT_APPLICABLE");
  const total = findings.length;
  const verified = findings.filter((f) => f.status === "VERIFIED").length;
  const verifiedPct = total > 0 ? Math.round((verified / total) * 100) : 0;
  return (
    <Section
      title="Evidence verification across audited repositories"
      actions={
        <div className="flex items-center gap-2">
          {total > 0 && <Badge tone="accent">{verifiedPct}% verified</Badge>}
          <span className="mono text-[11.5px] text-muted">{total} findings</span>
        </div>
      }
    >
      {total === 0 ? (
        <p className="px-4 py-5 text-[13px] text-muted">No real audits yet. Add a repository and run an audit to see how its requirements break down.</p>
      ) : (
        <div className="space-y-4 px-4 py-4">
          <div className="flex h-3.5 gap-0.5 overflow-hidden rounded-full bg-subtle p-0.5" role="img" aria-label="Finding status breakdown">
            {BREAKDOWN.map(({ status, color }) => {
              const n = findings.filter((f) => f.status === status).length;
              return n ? (
                <div
                  key={status}
                  className={`${color} transition-all duration-500 first:rounded-l-full last:rounded-r-full`}
                  style={{ width: `${(n / total) * 100}%` }}
                  title={`${STATUS_META[status].label}: ${n}`}
                />
              ) : null;
            })}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {BREAKDOWN.map(({ status, color }) => {
              const n = findings.filter((f) => f.status === status).length;
              return (
                <div key={status} className="rounded-lg border border-line/70 bg-page/45 px-3.5 py-2.5">
                  <div className="flex items-center gap-1.5 text-2xs text-muted">
                    <span className={`h-2 w-2 rounded-full ${color}`} /> {STATUS_META[status].label}
                  </div>
                  <div className="mono mt-1 text-[20px] font-semibold text-ink">
                    {n}
                    <span className="ml-1.5 text-2xs font-normal text-faint">{Math.round((n / total) * 100)}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Section>
  );
}
