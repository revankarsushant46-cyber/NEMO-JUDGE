"use client";

import { Fragment, useState } from "react";
import { ArrowRight, Bot, CheckCircle2, ChevronDown, CircleDashed, Cpu, GitCommitHorizontal, HelpCircle, MinusCircle, Scale, ShieldCheck } from "lucide-react";
import { cn } from "./ui";

const PREVIEW_ROWS = [
  {
    id: "REQ-02",
    name: "OSI-approved open-source licence",
    evidence: "LICENSE · MIT",
    status: "Verified",
    tone: "ok" as const,
    Icon: CheckCircle2,
    method: "Deterministic",
    snippet: `MIT License\nCopyright (c) 2026 LedgerLens Contributors\nPermission is hereby granted, free of charge...`,
    note: "Verified from repository root LICENSE file via GitHub SPDX detection.",
  },
  {
    id: "REQ-03",
    name: "README with install, config and run steps",
    evidence: "README.md:12",
    status: "Partial",
    tone: "warn" as const,
    Icon: CircleDashed,
    method: "Deterministic",
    snippet: `## Installation\npip install -r requirements.txt\n# Missing: explicit start command section`,
    note: "Install heading detected, but no explicit run/start section was matched.",
  },
  {
    id: "REQ-05",
    name: "NVIDIA open model implementation evidence",
    evidence: "agent/llm.py:8",
    status: "Verified",
    tone: "ok" as const,
    Icon: CheckCircle2,
    method: "Deterministic",
    snippet: `MODEL = os.environ.get("NEMOTRON_MODEL", "nvidia/Nemotron-3_5-Lightning")\nclient = OpenAI(base_url="https://api.tokenfactory.nebius.com/v1")`,
    note: "Static code reference confirms configured model ID; runtime use stays for judges to confirm.",
  },
  {
    id: "REQ-08",
    name: "Demo video",
    evidence: "Submission field empty",
    status: "Missing",
    tone: "bad" as const,
    Icon: MinusCircle,
    method: "Deterministic",
    snippet: `videoUrl: null // Not supplied at audit time`,
    note: "Missing evidence is reported transparently with a concrete fix rather than ignored.",
  },
  {
    id: "REQ-14",
    name: "Claims consistent with implementation",
    evidence: "3 excerpts cited",
    status: "Not verified",
    tone: "violet" as const,
    Icon: HelpCircle,
    method: "AI-assisted",
    snippet: `// Cited: EVD-002 (agent/llm.py:8), EVD-004 (README.md:12)\n// Rejected citations referencing unsupplied files: 0`,
    note: "Nemotron output is strictly advisory and schema-validated against supplied evidence IDs.",
  },
];

const toneClass = {
  ok: "bg-ok-soft text-ok border border-ok/20",
  warn: "bg-warn-soft text-warn border border-warn/20",
  bad: "bg-bad-soft text-bad border border-bad/20",
  violet: "bg-violet-soft text-violet border border-violet/25",
};

type Mode = "evidence" | "pipeline" | "rubric";
type Filter = "ALL" | "VERIFIED" | "ATTENTION" | "AI";

export function LandingPreview() {
  const [mode, setMode] = useState<Mode>("evidence");
  const [filter, setFilter] = useState<Filter>("ALL");
  const [expanded, setExpanded] = useState<string>("REQ-05");

  const rows = PREVIEW_ROWS.filter((r) => {
    if (filter === "VERIFIED") return r.status === "Verified";
    if (filter === "ATTENTION") return r.status === "Partial" || r.status === "Missing";
    if (filter === "AI") return r.method === "AI-assisted";
    return true;
  });

  return (
    <div className="bento-card relative border-line-strong/90 bg-surface/85 shadow-pop">
      <div className="edge-beam" />
      {/* Window chrome */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-elevated/80 px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5" aria-hidden>
            <span className="h-2.5 w-2.5 rounded-full bg-bad/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-warn/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-ok/70" />
          </div>
          <div className="h-4 w-px bg-line-strong" aria-hidden />
          <div className="flex items-center gap-2 text-[13px]">
            <span className="font-semibold text-ink">LedgerLens</span>
            <span className="hidden rounded bg-page/70 px-1.5 py-0.5 font-mono text-[11px] text-muted sm:inline">
              example-demo/ledgerlens @ 0000000
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-line bg-page/70 p-0.5 text-[12px]">
            {(
              [
                { id: "evidence", label: "Evidence" },
                { id: "pipeline", label: "Architecture" },
                { id: "rubric", label: "Rubric" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setMode(t.id)}
                aria-pressed={mode===t.id}
                className={cn(
                  "rounded-md px-2.5 py-1 font-medium transition-all",
                  mode === t.id ? "bg-accent text-page shadow-sm" : "text-muted hover:text-ink"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <span className="rounded-md border border-warn/25 bg-warn-soft px-2 py-0.5 text-2xs font-medium text-warn">
            Illustrative demo
          </span>
        </div>
      </div>

      {mode === "evidence" && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-page/45 px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
              {(
                [
                  { id: "ALL", label: "All (5)" },
                  { id: "VERIFIED", label: "Verified (2)" },
                  { id: "ATTENTION", label: "Needs attention (2)" },
                  { id: "AI", label: "AI-assisted (1)" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  aria-pressed={filter===f.id}
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 font-medium transition-colors",
                    filter === f.id
                      ? "border-accent/40 bg-accent-soft text-accent"
                      : "border-line bg-transparent text-muted hover:border-line-strong hover:text-ink"
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden text-[11px] text-faint sm:inline">Click any row to inspect excerpt</span>
              <div className="flex h-2 w-32 gap-0.5 overflow-hidden rounded-full bg-subtle p-0.5" aria-hidden>
                <div className="h-full w-2/5 rounded-l-full bg-ok" />
                <div className="h-full w-1/5 bg-warn" />
                <div className="h-full w-1/5 bg-bad" />
                <div className="h-full w-1/5 rounded-r-full bg-violet" />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[660px] text-[13px]">
              <thead>
                <tr className="table-head">
                  <th className="w-24 px-4 py-2 font-medium">ID</th>
                  <th className="px-2 py-2 font-medium">Requirement</th>
                  <th className="w-36 px-2 py-2 font-medium">Status</th>
                  <th className="w-28 px-2 py-2 font-medium">Method</th>
                  <th className="px-4 py-2 font-medium">Evidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => {
                  const isOpen = expanded === r.id;
                  return (
                    <Fragment key={r.id}>
                      <tr
                        onClick={() => setExpanded(isOpen ? "" : r.id)}
                        tabIndex={0}
                        aria-expanded={isOpen}
                        onKeyDown={(e)=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();setExpanded(isOpen?"":r.id);}}}
                        className={cn(
                          "cursor-pointer transition-colors",
                          isOpen ? "bg-subtle/60" : "hover:bg-subtle/35"
                        )}
                      >
                        <td className="px-4 py-3 font-mono text-[12px] text-muted">{r.id}</td>
                        <td className="px-2 py-3 font-medium text-ink">{r.name}</td>
                        <td className="px-2 py-3">
                          <span className={`inline-flex h-[22px] items-center gap-1 rounded px-1.5 text-2xs font-medium ${toneClass[r.tone]}`}>
                            <r.Icon className="h-3 w-3" /> {r.status}
                          </span>
                        </td>
                        <td className={cn("px-2 py-3 text-2xs", r.method === "AI-assisted" ? "text-violet" : "text-muted")}>
                          {r.method}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-between gap-2 font-mono text-[12px] text-ink/90">
                            <span>{r.evidence}</span>
                            <ChevronDown className={cn("h-3.5 w-3.5 text-faint transition-transform duration-200", isOpen && "rotate-180 text-accent")} />
                          </div>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-subtle/30">
                          <td colSpan={5} className="px-4 pb-3.5 pt-1">
                            <div className="animate-fade space-y-2 rounded-lg border border-line-strong bg-page/90 p-3.5">
                              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11.5px]">
                                <span className="font-mono font-medium text-accent">{r.evidence}</span>
                                <span className="text-muted">{r.note}</span>
                              </div>
                              <pre className="overflow-x-auto border-t border-line/70 pt-2 font-mono text-[12px] leading-5 text-ink/95">{r.snippet}</pre>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {mode === "pipeline" && (
        <div className="p-6 sm:p-8">
          <div className="grid gap-3 md:grid-cols-5">
            {[
              { Icon: GitCommitHorizontal, label: "1. Pin Commit", sub: "GitHub REST snapshot @ SHA", tone: "text-ink border-line-strong" },
              { Icon: ShieldCheck, label: "2. Deterministic", sub: "Licence, README, code refs", tone: "text-accent border-accent/35 bg-accent-soft/40" },
              { Icon: Bot, label: "3. Nemotron AI", sub: "Claims vs. collected excerpts", tone: "text-violet border-violet/35 bg-violet-soft/50" },
              { Icon: Cpu, label: "4. Zod Gate", sub: "Drops ungrounded citations", tone: "text-warn border-warn/35 bg-warn-soft/30" },
              { Icon: Scale, label: "5. Human Judge", sub: "Accept, reject & score rubric", tone: "text-ok border-ok/35 bg-ok-soft/40" },
            ].map((node, i) => (
              <div key={node.label} className={cn("relative flex flex-col justify-between rounded-xl border bg-page/60 p-4", node.tone)}>
                <node.Icon className="h-5 w-5" />
                <div className="mt-4">
                  <div className="text-[13.5px] font-semibold text-ink">{node.label}</div>
                  <div className="mt-0.5 text-[12px] text-muted">{node.sub}</div>
                </div>
                {i < 4 && (
                  <ArrowRight className="absolute -right-2.5 top-1/2 z-10 hidden h-4 w-4 -translate-y-1/2 rounded-full border border-line bg-surface p-0.5 text-faint md:block" />
                )}
              </div>
            ))}
          </div>
          <p className="mt-4 text-center text-[12.5px] text-muted">
            Untrusted repository content is wrapped in neutralised <code className="mono text-ink">&lt;evidence&gt;</code> blocks and never executed as code.
          </p>
        </div>
      )}

      {mode === "rubric" && (
        <div className="grid gap-3 p-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { id: "RUB-01", name: "Technical Implementation", weight: "25%", state: "Not assessed", hint: "Evidence-backed engineering depth" },
            { id: "RUB-02", name: "Design & UX", weight: "25%", state: "Not assessed", hint: "Working demo & usability clarity" },
            { id: "RUB-03", name: "Potential Impact", weight: "25%", state: "Not assessed", hint: "Judge-led real-world significance" },
            { id: "RUB-04", name: "Quality of the Idea", weight: "25%", state: "Not assessed", hint: "Creativity & originality" },
          ].map((c) => (
            <div key={c.id} className="rounded-xl border border-line bg-page/60 p-4">
              <div className="flex items-center justify-between font-mono text-[11px] text-faint">
                <span>{c.id}</span>
                <span className="text-accent">{c.weight}</span>
              </div>
              <div className="mt-2 text-[14px] font-semibold text-ink">{c.name}</div>
              <p className="mt-1 text-[12px] text-muted">{c.hint}</p>
              <div className="mt-4 flex items-center justify-between border-t border-line pt-2.5 text-[11.5px]">
                <span className="text-faint">{c.state}</span>
                <span className="font-mono text-ink">— / 10</span>
              </div>
            </div>
          ))}
          <div className="rounded-lg border border-dashed border-line-strong bg-elevated/40 px-4 py-2.5 text-center text-[12.5px] text-muted sm:col-span-2 lg:col-span-4">
            Unscored criteria stay <strong className="text-ink">&ldquo;not assessed&rdquo;</strong> — never zero. Total score appears only when all 4 criteria are recorded by a judge.
          </div>
        </div>
      )}
    </div>
  );
}
