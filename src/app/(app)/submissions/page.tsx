"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowDown, ArrowUp, Download, FolderGit2, Layers, Plus, Search, X } from "lucide-react";
import { ALL_TRACKS, Submission, TRACK_LABELS } from "@/types";
import { AUDIT_STATUS_META, fetchJson, formatDateTime, formatRelative, REVIEW_STATUS_META } from "@/lib/format";
import { Badge, Button, DemoBadge, EmptyState, ErrorState, PageHeader, ProgressBar, Section, Skeleton, cn } from "@/components/ui";
import { NewSubmissionModal } from "@/components/NewSubmissionModal";
import { BatchImportModal } from "@/components/BatchImportModal";
import { Select } from "@/components/Select";

type SortKey = "name" | "lastAudited" | "attention";

function SubmissionsInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [subs, setSubs] = useState<Submission[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [track, setTrack] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "lastAudited", dir: -1 });
  const [modal, setModal] = useState(false);
  const [batchOpen, setBatchOpen] = useState(false);

  useEffect(() => {
    if (params.get("new") === "1") setModal(true);
  }, [params]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const { submissions } = await fetchJson<{ submissions: Submission[] }>("/api/submissions");
      setSubs(submissions);
    } catch (err: any) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const shown = useMemo(() => {
    if (!subs) return [];
    const q = search.trim().toLowerCase();
    return subs
      .filter((s) => (track === "ALL" ? true : s.track === track))
      .filter((s) => (status === "ALL" ? true : s.auditStatus === status))
      .filter((s) => !q || s.name.toLowerCase().includes(q) || `${s.owner}/${s.repo}`.toLowerCase().includes(q))
      .sort((a, b) => {
        const d = sort.dir;
        if (sort.key === "name") return a.name.localeCompare(b.name) * d;
        if (sort.key === "attention") return ((a.stats?.needsAttention ?? -1) - (b.stats?.needsAttention ?? -1)) * d;
        const hasFilters = search.trim() !== "" || track !== "ALL" || status !== "ALL";
  const clearFilters = () => {
    setSearch("");
    setTrack("ALL");
    setStatus("ALL");
  };

  return ((a.lastAuditedAt ? Date.parse(a.lastAuditedAt) : 0) - (b.lastAuditedAt ? Date.parse(b.lastAuditedAt) : 0)) * d;
      });
  }, [subs, search, track, status, sort]);

  const toggleSort = (key: SortKey) => setSort((s) => (s.key === key ? { key, dir: (s.dir * -1) as 1 | -1 } : { key, dir: key === "name" ? 1 : -1 }));
  const SortIcon = ({ k }: { k: SortKey }) => (sort.key === k ? sort.dir === 1 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" /> : null);

  const hasFilters = search.trim() !== "" || track !== "ALL" || status !== "ALL";
  const clearFilters = () => {
    setSearch("");
    setTrack("ALL");
    setStatus("ALL");
  };

  return (
    <div className="pb-16">
      <PageHeader
        art="submissions"
        title="Submissions"
        description="Repositories registered for auditing. Each audit is pinned to the exact commit it analyzed."
        actions={
          <>
            <a
              href="/api/submissions/export"
              download
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3.5 text-sm font-medium text-ink transition-all hover:border-accent/40 hover:bg-subtle"
            >
              <Download className="h-4 w-4 text-muted" /> Export CSV
            </a>
            <Button onClick={() => setBatchOpen(true)}>
              <Layers className="h-4 w-4 text-muted" /> Batch import
            </Button>
            <Button variant="primary" onClick={() => setModal(true)}>
              <Plus className="h-4 w-4" /> Add repository
            </Button>
          </>
        }
      />
      <div className="space-y-4 px-4 pt-5 sm:px-8">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
            <input className="input pl-8" placeholder="Search project or owner/repo" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search submissions" />
          </div>
          <Select
            className="sm:w-60"
            value={track}
            onChange={setTrack}
            aria-label="Filter by track"
            options={[
              { value: "ALL", label: "All tracks" },
              ...ALL_TRACKS.map((t) => ({ value: t, label: TRACK_LABELS[t] })),
            ]}
          />
          <Select
            className="sm:w-48"
            value={status}
            onChange={setStatus}
            aria-label="Filter by audit status"
            options={[
              { value: "ALL", label: "All audit statuses" },
              ...Object.entries(AUDIT_STATUS_META).map(([k, v]) => ({ value: k, label: v.label })),
            ]}
          />
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="h-9">
              <X className="h-3.5 w-3.5" /> Clear
            </Button>
          )}
          {subs && (
            <div className="flex items-center sm:ml-auto">
              <span className="mono text-[12px] text-faint">
                {shown.length} of {subs.length}
              </span>
            </div>
          )}
        </div>

        {error ? (
          <ErrorState message={`Could not load submissions: ${error}`} onRetry={load} />
        ) : (
          <Section bodyClassName="overflow-x-auto">
            <table className="w-full min-w-[860px] text-[13px]">
              <thead>
                <tr className="table-head">
                  <th className="px-4 py-2 font-medium">
                    <button className="inline-flex items-center gap-1 uppercase" onClick={() => toggleSort("name")}>
                      Project <SortIcon k="name" />
                    </button>
                  </th>
                  <th className="px-2 py-2 font-medium">Track</th>
                  <th className="px-2 py-2 font-medium">Audit</th>
                  <th className="px-2 py-2 font-medium">Verified</th>
                  <th className="px-2 py-2 font-medium">
                    <button className="inline-flex items-center gap-1 uppercase" onClick={() => toggleSort("attention")}>
                      Open findings <SortIcon k="attention" />
                    </button>
                  </th>
                  <th className="px-2 py-2 font-medium">
                    <button className="inline-flex items-center gap-1 uppercase" onClick={() => toggleSort("lastAudited")}>
                      Last audited <SortIcon k="lastAudited" />
                    </button>
                  </th>
                  <th className="px-4 py-2 font-medium">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {!subs &&
                  [0, 1, 2].map((i) => (
                    <tr key={i}>
                      <td colSpan={7} className="px-4 py-3">
                        <Skeleton className="h-5 w-full" />
                      </td>
                    </tr>
                  ))}
                {shown.map((s) => (
                  <tr key={s.id} className="cursor-pointer transition-colors hover:bg-subtle/60" onClick={() => router.push(`/submissions/${s.id}`)}>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/submissions/${s.id}`} className="font-medium text-ink hover:text-accent" onClick={(e) => e.stopPropagation()}>
                          {s.name}
                        </Link>
                        {s.isDemo && <DemoBadge />}
                        {s.profileId === "prof_oss_readiness" && <Badge tone="neutral">OSS</Badge>}
                      </div>
                      <div className="mono text-[12px] text-muted">
                        {s.owner}/{s.repo}
                      </div>
                    </td>
                    <td className="px-2 py-2.5 text-muted">{TRACK_LABELS[s.track]}</td>
                    <td className="px-2 py-2.5">
                      <Badge tone={AUDIT_STATUS_META[s.auditStatus].tone}>{AUDIT_STATUS_META[s.auditStatus].label}</Badge>
                    </td>
                    <td className="px-2 py-2.5 tabular-nums">
                      {s.stats ? (
                        <div className="w-28 space-y-1">
                          <div className="flex items-center justify-between text-[12px]">
                            <span>{s.stats.requirementsVerified}/{s.stats.requirementsApplicable}</span>
                            <span className="text-2xs text-faint">
                              {s.stats.requirementsApplicable > 0 ? Math.round((s.stats.requirementsVerified / s.stats.requirementsApplicable) * 100) : 0}%
                            </span>
                          </div>
                          <ProgressBar value={s.stats.requirementsVerified} max={s.stats.requirementsApplicable} tone="ok" />
                        </div>
                      ) : (
                        <span className="text-faint">—</span>
                      )}
                    </td>
                    <td className={cn("px-2 py-2.5 tabular-nums", s.stats && s.stats.needsAttention > 0 && "text-bad")}>
                      {s.stats ? s.stats.needsAttention : <span className="text-faint">—</span>}
                      {s.stats && s.stats.unresolved > 0 && <span className="ml-1.5 text-2xs text-muted">+{s.stats.unresolved} unresolved</span>}
                    </td>
                    <td className="px-2 py-2.5 text-muted" title={formatDateTime(s.lastAuditedAt)}>
                      {formatRelative(s.lastAuditedAt)}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone={REVIEW_STATUS_META[s.evaluationStatus].tone}>{REVIEW_STATUS_META[s.evaluationStatus].label}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {subs && shown.length === 0 && (
              <EmptyState
                icon={FolderGit2}
                title={subs.length === 0 ? "No submissions yet" : "No submissions match these filters"}
                description={subs.length === 0 ? "Add a public GitHub repository to run its first audit." : "Try clearing the search or filters."}
                action={
                  subs.length === 0 ? (
                    <Button variant="primary" onClick={() => setModal(true)}>
                      <Plus className="h-4 w-4" /> Add repository
                    </Button>
                  ) : undefined
                }
              />
            )}
          </Section>
        )}
      </div>
      <NewSubmissionModal open={modal} onClose={() => setModal(false)} />
      <BatchImportModal open={batchOpen} onClose={() => setBatchOpen(false)} onImported={load} />
    </div>
  );
}

export default function SubmissionsPage() {
  return (
    <Suspense>
      <SubmissionsInner />
    </Suspense>
  );
}
