"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FlaskConical, RefreshCw, ShieldCheck } from "lucide-react";
import { ReproducibilityJob } from "@/types";
import { fetchJson, formatRelative, REPRO_META, shortSha } from "@/lib/format";
import { Badge, Button, EmptyState, ErrorState, PageHeader, Section, Skeleton, cn, useToast } from "@/components/ui";
import { ReproJobView } from "@/components/ReproJobView";

type SubRef = { id: string; name: string; owner: string; repo: string; isDemo: boolean };

export default function ReproducibilityPage() {
  const toast = useToast();
  const [jobs, setJobs] = useState<ReproducibilityJob[] | null>(null);
  const [subs, setSubs] = useState<SubRef[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [planning, setPlanning] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await fetchJson<{ jobs: ReproducibilityJob[]; submissions: SubRef[] }>("/api/reproducibility");
      setJobs(data.jobs);
      setSubs(data.submissions);
      setSelected((s) => s ?? data.jobs[0]?.id ?? null);
    } catch (err: any) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function replan(submissionId: string) {
    setPlanning(submissionId);
    try {
      const { job } = await fetchJson<{ job: ReproducibilityJob }>(`/api/submissions/${submissionId}/reproduce`, { method: "POST" });
      toast(`Plan updated: ${REPRO_META[job.status].label}.`, "ok");
      setSelected(job.id);
      load();
    } catch (err: any) {
      toast(err.message, "bad");
    } finally {
      setPlanning(null);
    }
  }

  const nameOf = (id: string) => subs.find((s) => s.id === id)?.name || id;
  const job = jobs?.find((j) => j.id === selected);
  const realSubs = subs.filter((s) => !s.isDemo);

  return (
    <div className="pb-16">
      <PageHeader
        art="reproducibility"
        title="Reproducibility Lab"
        description="Detects how each project would be installed, built and tested, and reports honestly whether that was attempted."
      />
      <div className="space-y-4 px-4 pt-5 sm:px-8">
        <div className="grid gap-4 md:grid-cols-3">
          <Section className="md:col-span-2">
            <div className="flex gap-3 px-4 py-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
              <div className="text-[13px]">
                <div className="font-medium">Execution policy</div>
                <p className="mt-0.5 text-muted">
                  Repository code is untrusted, including install scripts. It may only run in a disposable, isolated runner with no network access by default,
                  CPU, memory and time quotas, and no application secrets. <strong className="font-medium text-ink">No such runner is configured in this deployment</strong>, so
                  supported projects get an execution plan and the status &ldquo;Not run · policy&rdquo;. Nothing is executed and no output is invented.
                </p>
              </div>
            </div>
          </Section>
          <Section>
            <div className="px-4 py-3 text-[13px]">
              <div className="font-medium">Supported project types</div>
              <ul className="mt-1 space-y-0.5 text-muted">
                <li>Node.js: package.json (+ pnpm, yarn, npm or bun lockfile)</li>
                <li>Python: pyproject.toml, requirements.txt or setup.py</li>
              </ul>
              <p className="mt-1.5 text-2xs text-faint">Anything else is reported as Unsupported.</p>
            </div>
          </Section>
        </div>

        {error && <ErrorState message={error} onRetry={load} />}

        <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
          <div className="space-y-4">
            <Section title="Jobs">
              {!jobs ? (
                <div className="space-y-2 p-4">
                  <Skeleton className="h-10" />
                  <Skeleton className="h-10" />
                </div>
              ) : jobs.length === 0 ? (
                <EmptyState icon={FlaskConical} title="No jobs yet" description="An execution plan is created each time a repository is audited." />
              ) : (
                <ul className="max-h-[50vh] divide-y divide-line overflow-y-auto">
                  {jobs.map((j) => (
                    <li key={j.id}>
                      <button
                        onClick={() => setSelected(j.id)}
                        className={cn("w-full px-4 py-2.5 text-left transition-colors", j.id === selected ? "bg-accent-soft/70" : "hover:bg-subtle/60")}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[13px] font-medium">{nameOf(j.submissionId)}</span>
                          <Badge tone={REPRO_META[j.status].tone}>{REPRO_META[j.status].label}</Badge>
                        </div>
                        <div className="mono mt-0.5 text-[11.5px] text-muted">
                          {j.projectType} · {shortSha(j.commitSha)} · {formatRelative(j.createdAt)}
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
            <Section title="Re-detect execution plan">
              {realSubs.length === 0 ? (
                <p className="px-4 py-4 text-[13px] text-muted">
                  <Link href="/submissions?new=1" className="text-accent hover:underline">
                    Add a repository
                  </Link>{" "}
                  first.
                </p>
              ) : (
                <ul className="divide-y divide-line">
                  {realSubs.map((s) => (
                    <li key={s.id} className="flex items-center justify-between gap-2 px-4 py-2">
                      <span className="mono truncate text-[12px]">
                        {s.owner}/{s.repo}
                      </span>
                      <Button size="sm" loading={planning === s.id} onClick={() => replan(s.id)}>
                        {planning !== s.id && <RefreshCw className="h-3.5 w-3.5" />} Detect
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </div>

          <Section title={job ? `${nameOf(job.submissionId)} · execution plan` : "Execution plan"}>
            {job ? <ReproJobView job={job} /> : <EmptyState title="Select a job" description="Choose a job to see its detected commands and status." />}
          </Section>
        </div>
      </div>
    </div>
  );
}
