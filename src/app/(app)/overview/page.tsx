"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Activity, AlertTriangle, ArrowRight, CheckCircle2, ClipboardCheck, FolderGit2, Gavel, Plus, Settings, FileSearch, GitCommitHorizontal } from "lucide-react";
import { AuditTrailEntry, FindingStatus, ReproducibilityJob, Submission } from "@/types";
import { AUDIT_STATUS_META, fetchJson, formatDateTime, formatRelative, REPRO_META, shortSha, STATUS_META } from "@/lib/format";
import { Badge, DemoBadge, EmptyState, ErrorState, LinkButton, PageHeader, Section, Skeleton } from "@/components/ui";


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
  const attention = real.filter((s) => (s.stats?.needsAttention ?? 0) > 0 || s.auditStatus === "AUDIT_FAILED");
  const pendingReviews = real.flatMap((s) =>
    s.latestFindings.filter((f) => f.requiresHumanReview && f.humanReviewStatus === "PENDING").map((f) => ({ s, f }))
  );
  const nameOf = (id: string) => subs?.find((s) => s.id === id)?.name || id;

  // Real findings across non-demo audited submissions only
  const realFindings = real.flatMap((s) => s.latestFindings).filter((f) => f.status !== "NOT_APPLICABLE");
  const verifiedCount = realFindings.filter((f) => f.status === "VERIFIED").length;


  return (
    <div className="pb-16">
      <PageHeader
        art="overview"
        title="Overview"
        description="Your repositories, verification results, and decisions in one place."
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
        {error && <ErrorState message={`Could not load overview: ${error}`} onRetry={load} />}

        {subs && real.length === 0 ? (
          <section className="overview-start">
            <div className="overview-start-copy">
              <div className="overview-start-icon"><FolderGit2 size={23}/></div>
              <h2>Start with a repository.</h2>
              <p>Choose a public GitHub project and a requirement profile. NEMO-JUDGE will inspect the current commit and give you a report grounded in repository evidence.</p>
              <div className="flex flex-wrap items-center gap-3 mt-5">
                <LinkButton variant="primary" href="/submissions?new=1"><Plus className="h-4 w-4"/> Add repository</LinkButton>
                {subs.some(s=>s.isDemo) && <LinkButton href={`/submissions/${subs.find(s=>s.isDemo)!.id}`}>Explore sample report</LinkButton>}
              </div>
            </div>
            <div className="overview-start-steps">
              <div><GitCommitHorizontal size={19}/><span><strong>Pin a commit</strong><small>Review a reproducible snapshot</small></span></div>
              <div><FileSearch size={19}/><span><strong>Inspect evidence</strong><small>Trace findings to their source</small></span></div>
              <div><Gavel size={19}/><span><strong>Review decisions</strong><small>Human judgment stays in control</small></span></div>
            </div>
          </section>
        ) : (
          <div className="overview-summary" aria-label="Live workspace statistics">
            {[
              {label:"Repositories",value:subs?real.length:null,detail:"Registered",Icon:FolderGit2},
              {label:"Audited",value:subs?auditedCount:null,detail:"Commit-pinned",Icon:CheckCircle2},
              {label:"Evidence verified",value:subs?`${verifiedCount}/${realFindings.length}`:null,detail:"Across real audits",Icon:FileSearch},
              {label:"Need attention",value:subs?attention.length:null,detail:"Repositories",Icon:AlertTriangle},
              {label:"Pending review",value:subs?pendingReviews.length:null,detail:"Findings",Icon:ClipboardCheck},
            ].map(({label,value,detail,Icon})=><div className="overview-stat" key={label}><div><Icon size={15}/><span>{label}</span></div><strong>{value===null?<Skeleton className="h-8 w-14"/>:value}</strong><small>{detail}</small></div>)}
          </div>
        )}

        {realFindings.length > 0 && <EvidenceBreakdown subs={subs} />}

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0 space-y-4">
            <Section title="Recent repositories" actions={<Link href="/submissions" className="text-[13px] font-medium text-accent hover:underline">View all</Link>}>
              {!subs ? (
                <div className="space-y-2 p-4">
                  <Skeleton className="h-10" />
                  <Skeleton className="h-10" />
                </div>
              ) : subs.length === 0 ? (
                <EmptyState icon={FolderGit2} title="No submissions yet" description="Add a public repository to run the first audit." action={<LinkButton href="/submissions?new=1" variant="primary">Add repository</LinkButton>} />
              ) : (
                <ul className="divide-y divide-line">
                  {[...subs.filter(s=>!s.isDemo),...subs.filter(s=>s.isDemo)].slice(0, 6).map((s) => (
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
            <Section title="Reproducibility jobs" actions={<Link href="/reproducibility" className="text-[13px] font-medium text-accent hover:underline">Open lab</Link>}>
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
