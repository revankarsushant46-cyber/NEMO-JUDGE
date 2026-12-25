"use client";

import { useCallback, useEffect, useState } from "react";
import { ExternalLink, Lock } from "lucide-react";
import { RequirementProfile, Rubric, TRACK_LABELS, ALL_TRACKS } from "@/types";
import { fetchJson, formatDateTime } from "@/lib/format";
import { Badge, Button, ErrorState, MethodLabel, Notice, PageHeader, Section, SeverityLabel, Skeleton, Tabs } from "@/components/ui";
import { Select } from "@/components/Select";

export default function RequirementsPage() {
  const [data, setData] = useState<{ profiles: RequirementProfile[]; rubrics: Rubric[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"profile" | "rubric">("profile");
  const [profileIdx, setProfileIdx] = useState(0);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await fetchJson("/api/requirements"));
    } catch (err: any) {
      setError(err.message);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const profile = data?.profiles[profileIdx] ?? data?.profiles[0];
  const rubric = data?.rubrics[0];

  return (
    <div className="pb-16">
      <PageHeader
        art="requirements"
        title="Requirements & Rubrics"
        description="Versioned configuration that audits and evaluations are checked against. Each audit run records the profile version it used."
        actions={
          <Button disabled title="The profile editor is not implemented yet. Profiles are versioned configuration in src/lib/profiles.ts.">
            <Lock className="h-3.5 w-3.5" /> Edit profile
          </Button>
        }
      />
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: "profile", label: "Requirement profile", count: profile?.criteria.length },
          { id: "rubric", label: "Scoring rubric", count: rubric?.criteria.length },
        ]}
      />
      <div className="space-y-4 px-4 pt-5 sm:px-8">
        {error && <ErrorState message={error} onRetry={load} />}
        {!data && !error && <Skeleton className="h-64" />}

        {profile && tab === "profile" && (
          <>
            {tab === "profile" && data && data.profiles.length > 1 && (
              <Select
                className="w-full sm:w-auto sm:min-w-[320px]"
                value={String(profileIdx)}
                onChange={(v) => setProfileIdx(Number(v))}
                aria-label="Requirement profile"
                options={data.profiles.map((p, i) => ({ value: String(i), label: `${p.name} (v${p.version})` }))}
              />
            )}
            <Section>
              <div className="grid gap-4 px-4 py-3 text-[13px] md:grid-cols-[minmax(0,1fr)_auto]">
                <div>
                  <div className="text-[15px] font-semibold">{profile.name}</div>
                  <p className="mt-1 max-w-3xl text-muted">{profile.description}</p>
                </div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
                  <dt className="text-muted">Version</dt>
                  <dd className="mono">{profile.version}</dd>
                  <dt className="text-muted">Source</dt>
                  <dd>
                    <a href={profile.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent hover:underline">
                      Official rules <ExternalLink className="h-3 w-3" />
                    </a>
                  </dd>
                  <dt className="text-muted">Retrieved</dt>
                  <dd>{formatDateTime(profile.retrievedAt)}</dd>
                  <dt className="text-muted">Tracks</dt>
                  <dd>{ALL_TRACKS.length}</dd>
                </dl>
              </div>
            </Section>
            <Notice>
              This is an <strong className="font-medium">example profile</strong> derived from the public event rules. It is not an official ruleset; organizers should
              verify it against the source before relying on it.
            </Notice>
            <Section title="Criteria" bodyClassName="overflow-x-auto">
              <table className="w-full min-w-[900px] text-[13px]">
                <thead>
                  <tr className="table-head">
                    <th className="px-4 py-2 font-medium">ID</th>
                    <th className="px-2 py-2 font-medium">Criterion</th>
                    <th className="px-2 py-2 font-medium">Category</th>
                    <th className="px-2 py-2 font-medium">Required</th>
                    <th className="px-2 py-2 font-medium">Method</th>
                    <th className="px-2 py-2 font-medium">If missing</th>
                    <th className="px-4 py-2 font-medium">Evidence expected</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {profile.criteria.map((c) => (
                    <tr key={c.id} className="align-top">
                      <td className="mono px-4 py-2.5 text-[12px] text-muted">{c.id}</td>
                      <td className="px-2 py-2.5">
                        <div className="font-medium">{c.name}</div>
                        <div className="mt-0.5 text-muted">{c.detailedRequirement}</div>
                        {c.applicableTracks.length < ALL_TRACKS.length && (
                          <div className="mt-1 text-2xs text-faint">Tracks: {c.applicableTracks.map((t) => TRACK_LABELS[t]).join(", ")}</div>
                        )}
                      </td>
                      <td className="px-2 py-2.5 text-muted">{c.category.replace(/_/g, " ").toLowerCase()}</td>
                      <td className="px-2 py-2.5">{c.mandatory ? <Badge tone="accent">Mandatory</Badge> : <span className="text-muted">Optional</span>}</td>
                      <td className="px-2 py-2.5">
                        <MethodLabel method={c.verificationMethod} />
                      </td>
                      <td className="px-2 py-2.5">
                        <SeverityLabel severity={c.severity} />
                      </td>
                      <td className="px-4 py-2.5 text-muted">{c.evidenceExpectations}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Section>
          </>
        )}

        {rubric && tab === "rubric" && (
          <>
            <Section>
              <div className="px-4 py-3 text-[13px]">
                <div className="text-[15px] font-semibold">{rubric.name}</div>
                <p className="mt-1 text-muted">
                  Version <span className="mono">{rubric.version}</span>. Mirrors the four equally weighted public judging criteria. Weights total{" "}
                  {rubric.criteria.reduce((s, c) => s + c.weight, 0)}%.
                </p>
                <p className="mono mt-2 rounded bg-subtle px-2 py-1.5 text-[12px]">score = Σ weightᵢ × (pointsᵢ ÷ maxPointsᵢ) — only when every criterion has judge points</p>
              </div>
            </Section>
            <Section title="Criteria">
              <ul className="divide-y divide-line">
                {rubric.criteria.map((c) => (
                  <li key={c.id} className="grid gap-2 px-4 py-3 text-[13px] md:grid-cols-[minmax(0,1fr)_160px]">
                    <div>
                      <div className="flex items-baseline gap-2">
                        <span className="font-medium">{c.name}</span>
                        <span className="mono text-[11.5px] text-faint">{c.id}</span>
                      </div>
                      <p className="mt-0.5 text-muted">{c.description}</p>
                      <p className="mt-1 text-2xs text-faint">Guidance: {c.guidance}</p>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="font-medium">{c.weight}%</div>
                      <div className="text-2xs text-muted">0–{c.maxPoints} points</div>
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
          </>
        )}
      </div>
    </div>
  );
}
