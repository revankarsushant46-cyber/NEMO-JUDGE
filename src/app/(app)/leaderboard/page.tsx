"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, GitCompareArrows, Trophy, X } from "lucide-react";
import { Rubric, Submission, TRACK_LABELS } from "@/types";
import { AUDIT_STATUS_META, fetchJson, REVIEW_STATUS_META, shortSha } from "@/lib/format";
import { computeWeightedScore } from "@/lib/scoring";
import { Badge, Button, DemoBadge, EmptyState, ErrorState, PageHeader, ProgressBar, Section, Skeleton, cn } from "@/components/ui";
import { Select } from "@/components/Select";

type SortMode = "score" | "verified" | "attention" | "name";

export default function LeaderboardPage() {
  const [subs, setSubs] = useState<Submission[] | null>(null);
  const [rubric, setRubric] = useState<Rubric | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<SortMode>("score");
  const [hideDemo, setHideDemo] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [s, r] = await Promise.all([
        fetchJson<{ submissions: Submission[] }>("/api/submissions"),
        fetchJson<{ rubrics: Rubric[] }>("/api/requirements"),
      ]);
      setSubs(s.submissions);
      setRubric(r.rubrics[0] || null);
    } catch (err: any) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const rows = useMemo(() => {
    const base = (subs || []).filter((s) => (hideDemo ? !s.isDemo : true));
    const enriched = base.map((s) => {
      const judgeScore = rubric ? computeWeightedScore(rubric, s.rubricAssessments, "judge") : null;
      const aiScore = rubric ? computeWeightedScore(rubric, s.rubricAssessments, "suggested") : null;
      const verifiedPct =
        s.stats && s.stats.requirementsApplicable > 0
          ? Math.round((s.stats.requirementsVerified / s.stats.requirementsApplicable) * 100)
          : -1;
      return { sub: s, judgeScore, aiScore, verifiedPct };
    });

    enriched.sort((a, b) => {
      if (sortBy === "score") {
        const sa = a.judgeScore?.complete ? (a.judgeScore.score ?? -1) : -1;
        const sb = b.judgeScore?.complete ? (b.judgeScore.score ?? -1) : -1;
        if (sa !== sb) return sb - sa;
        return b.verifiedPct - a.verifiedPct;
      }
      if (sortBy === "verified") return b.verifiedPct - a.verifiedPct;
      if (sortBy === "attention") {
        return (a.sub.stats?.needsAttention ?? 999) - (b.sub.stats?.needsAttention ?? 999);
      }
      return a.sub.name.localeCompare(b.sub.name);
    });
    return enriched;
  }, [subs, rubric, sortBy, hideDemo]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const compared = rows.filter((r) => compareIds.includes(r.sub.id));

  return (
    <div className="pb-16">
      <PageHeader
        art="leaderboard"
        eyebrow={
          <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-accent">
            <Trophy className="h-3.5 w-3.5" /> Cohort Ranking
          </span>
        }
        title="Leaderboard"
        description="Rank submissions honestly by official judge scores or verified requirement rates. Unscored entries stay unranked—never zero."
      />

      <div className="space-y-5 px-4 pt-6 sm:px-8">
        {error && <ErrorState message={error} onRetry={load} />}

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-56">
            <Select
              value={sortBy}
              onChange={(v) => setSortBy(v as SortMode)}
              aria-label="Sort leaderboard by"
              options={[
                { value: "score", label: "Sort: Weighted judge score" },
                { value: "verified", label: "Sort: Verified rate (%)" },
                { value: "attention", label: "Sort: Fewest issues" },
                { value: "name", label: "Sort: Name (A–Z)" },
              ]}
            />
          </div>
          <button
            type="button"
            onClick={() => setHideDemo((v) => !v)}
            className={cn(
              "inline-flex h-9 items-center gap-2 rounded-lg border px-3.5 text-[13px] font-medium transition-colors",
              hideDemo
                ? "border-accent/45 bg-accent-soft text-accent"
                : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink"
            )}
          >
            {hideDemo && <Check className="h-3.5 w-3.5" />}
            Hide demo data
          </button>
          <span className="ml-auto font-mono text-[12px] text-faint">
            {rows.length} {rows.length === 1 ? "submission" : "submissions"}
            {compareIds.length > 0 ? ` · ${compareIds.length}/3 comparing` : " · select up to 3 to compare"}
          </span>
        </div>

        {/* Side-by-side comparison card */}
        {compared.length > 0 && (
          <Section
            title={
              <span className="inline-flex items-center gap-2">
                <GitCompareArrows className="h-4 w-4 text-accent" /> Side-by-side comparison ({compared.length})
              </span>
            }
            actions={
              <Button variant="ghost" size="sm" onClick={() => setCompareIds([])}>
                <X className="h-3.5 w-3.5" /> Clear
              </Button>
            }
          >
            <div className={cn("grid gap-px bg-line", compared.length === 1 ? "md:grid-cols-1" : compared.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3")}>
              {compared.map(({ sub, judgeScore, aiScore, verifiedPct }) => (
                <div key={sub.id} className="space-y-3 bg-surface/90 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link href={`/submissions/${sub.id}`} className="flex flex-wrap items-center gap-2 text-[15px] font-semibold hover:text-accent">
                        {sub.name} {sub.isDemo && <DemoBadge />}
                      </Link>
                      <div className="mono truncate text-[11.5px] text-muted">
                        {sub.owner}/{sub.repo} @ {shortSha(sub.analyzedCommit)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleCompare(sub.id)}
                      className="rounded p-1 text-faint hover:bg-subtle hover:text-ink"
                      aria-label={`Remove ${sub.name} from comparison`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <dl className="grid grid-cols-2 gap-2.5 text-[12.5px]">
                    <div className="rounded-lg border border-line bg-page/50 p-2.5">
                      <dt className="label">Judge Score</dt>
                      <dd className="mono mt-0.5 text-[20px] font-semibold text-accent">
                        {judgeScore?.complete ? judgeScore.score : "—"}
                      </dd>
                      <dd className="text-[11px] text-faint">
                        {judgeScore?.complete ? "/ 100 official" : `${judgeScore?.assessedCount ?? 0}/${rubric?.criteria.length ?? 4} assessed`}
                      </dd>
                    </div>
                    <div className="rounded-lg border border-line bg-page/50 p-2.5">
                      <dt className="label">Verified</dt>
                      <dd className="mono mt-0.5 text-[20px] font-semibold text-ok">
                        {verifiedPct >= 0 ? `${verifiedPct}%` : "—"}
                      </dd>
                      <dd className="text-[11px] text-faint">
                        {sub.stats ? `${sub.stats.requirementsVerified}/${sub.stats.requirementsApplicable}` : "not audited"}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                    <span className="text-muted">
                      Needs attention: <strong className="text-ink">{sub.stats?.needsAttention ?? "—"}</strong>
                    </span>
                    <span className="text-violet">
                      AI advisory: {aiScore?.complete ? `${aiScore.score}/100` : "incomplete"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-t border-line pt-2.5">
                    <Badge tone={REVIEW_STATUS_META[sub.evaluationStatus].tone}>{REVIEW_STATUS_META[sub.evaluationStatus].label}</Badge>
                    <Link href={`/evaluation?id=${sub.id}`} className="inline-flex items-center gap-1 text-[12px] font-medium text-accent hover:underline">
                      Score <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </Section>
        )}

        {/* Leaderboard table */}
        <Section>
          {!subs ? (
            <div className="space-y-2 p-4">
              <Skeleton className="h-12" />
              <Skeleton className="h-12" />
              <Skeleton className="h-12" />
            </div>
          ) : rows.length === 0 ? (
            <EmptyState
              icon={Trophy}
              title="No matching submissions"
              description={hideDemo ? "No real repositories registered yet. Turn off 'Hide demo data' or add a public repo." : "Add repositories to start ranking your cohort."}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-[13px]">
                <thead>
                  <tr className="table-head">
                    <th className="w-12 px-4 py-2.5 font-medium">Cmp</th>
                    <th className="w-14 px-2 py-2.5 font-medium">Rank</th>
                    <th className="px-2 py-2.5 font-medium">Submission</th>
                    <th className="px-2 py-2.5 font-medium">Track</th>
                    <th className="px-2 py-2.5 font-medium">Verified</th>
                    <th className="px-2 py-2.5 font-medium">Attention</th>
                    <th className="px-2 py-2.5 font-medium">Judge score</th>
                    <th className="px-2 py-2.5 font-medium">AI advisory</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map(({ sub, judgeScore, aiScore, verifiedPct }, idx) => {
                    const isChecked = compareIds.includes(sub.id);
                    const ranked = judgeScore?.complete;
                    return (
                      <tr key={sub.id} className={cn("transition-colors hover:bg-subtle/50", isChecked && "bg-accent-soft/35")}>
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleCompare(sub.id)}
                            aria-label={`Compare ${sub.name}`}
                            className="h-4 w-4 cursor-pointer accent-[#C2F04A]"
                          />
                        </td>
                        <td className="px-2 py-3 font-mono text-[13px] font-semibold">
                          {sortBy === "score" && !ranked ? (
                            <span className="text-faint">—</span>
                          ) : (
                            <span className={idx === 0 ? "text-accent" : "text-muted"}>#{idx + 1}</span>
                          )}
                        </td>
                        <td className="px-2 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link href={`/submissions/${sub.id}`} className="font-medium text-ink hover:text-accent">
                              {sub.name}
                            </Link>
                            {sub.isDemo && <DemoBadge />}
                          </div>
                          <div className="mono text-[11.5px] text-muted">
                            {sub.owner}/{sub.repo}
                          </div>
                        </td>
                        <td className="px-2 py-3 text-muted">{TRACK_LABELS[sub.track]}</td>
                        <td className="px-2 py-3">
                          {sub.stats && verifiedPct >= 0 ? (
                            <div className="w-28 space-y-1">
                              <div className="flex justify-between text-[12px] tabular-nums">
                                <span>{verifiedPct}%</span>
                                <span className="text-2xs text-faint">
                                  {sub.stats.requirementsVerified}/{sub.stats.requirementsApplicable}
                                </span>
                              </div>
                              <ProgressBar value={sub.stats.requirementsVerified} max={sub.stats.requirementsApplicable} tone="ok" />
                            </div>
                          ) : (
                            <span className="text-faint">—</span>
                          )}
                        </td>
                        <td className="px-2 py-3 font-mono tabular-nums">
                          {sub.stats ? (
                            <span className={sub.stats.needsAttention > 0 ? "text-warn" : "text-ok"}>{sub.stats.needsAttention}</span>
                          ) : (
                            <span className="text-faint">—</span>
                          )}
                        </td>
                        <td className="px-2 py-3 font-mono tabular-nums">
                          {judgeScore?.complete ? (
                            <span className="text-[14px] font-semibold text-accent">{judgeScore.score}</span>
                          ) : (
                            <span className="text-2xs text-faint">
                              {judgeScore?.assessedCount ?? 0}/{rubric?.criteria.length ?? 4} scored
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-3 font-mono text-[12px] text-violet tabular-nums">
                          {aiScore?.complete ? aiScore.score : "—"}
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={AUDIT_STATUS_META[sub.auditStatus].tone}>{AUDIT_STATUS_META[sub.auditStatus].label}</Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Section>
      </div>
    </div>
  );
}
