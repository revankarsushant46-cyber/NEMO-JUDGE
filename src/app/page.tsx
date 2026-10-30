import Link from "next/link";
import { ArrowRight, CheckCircle2, CircleDashed, FileSearch, FlaskConical, Gavel, HelpCircle, MinusCircle, Scale } from "lucide-react";
import { Wordmark } from "@/components/AppShell";

const PREVIEW_ROWS = [
  { id: "REQ-02", name: "OSI-approved open-source licence", evidence: "LICENSE · MIT", status: "Verified", tone: "ok", Icon: CheckCircle2, method: "Deterministic" },
  { id: "REQ-03", name: "README with install, config and run steps", evidence: "README.md:12", status: "Partial", tone: "warn", Icon: CircleDashed, method: "Deterministic" },
  { id: "REQ-05", name: "NVIDIA open model implementation evidence", evidence: "agent/llm.py:8", status: "Verified", tone: "ok", Icon: CheckCircle2, method: "Deterministic" },
  { id: "REQ-08", name: "Demo video", evidence: "Submission field empty", status: "Missing", tone: "bad", Icon: MinusCircle, method: "Deterministic" },
  { id: "REQ-14", name: "Claims consistent with implementation", evidence: "3 excerpts cited", status: "Not verified", tone: "neutral", Icon: HelpCircle, method: "AI-assisted" },
] as const;

const toneClass = { ok: "bg-ok-soft text-ok", warn: "bg-warn-soft text-warn", bad: "bg-bad-soft text-bad", neutral: "bg-neutral-soft text-neutral" };

const STEPS = [
  { title: "Add a repository", body: "Paste a public GitHub URL and pick the track. Metadata comes from the GitHub API." },
  { title: "Pin the commit", body: "Every audit records the exact commit SHA and requirement-profile version it was checked against." },
  { title: "Run deterministic checks", body: "Code checks licence, README sections, environment templates, tests, CI and model or platform references, with file and line evidence." },
  { title: "Ask Nemotron to interpret", body: "NVIDIA Nemotron on Nebius Token Factory compares claims with the collected evidence. Answers are schema-validated; invented references are discarded." },
  { title: "A human decides", body: "Judges accept, reject or question each finding and score the rubric. Every decision is recorded in the audit trail." },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-page">
      <header className="sticky top-0 z-30 border-b border-line bg-page/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Wordmark />
          <nav className="flex items-center gap-1 text-[13px]">
            <a href="#how-it-works" className="hidden rounded px-3 py-1.5 text-muted transition-colors hover:text-ink sm:inline">
              How it works
            </a>
            <Link href="/overview" className="rounded border border-line bg-surface px-3 py-1.5 font-medium transition-colors hover:border-line-strong hover:bg-subtle">
              Open app
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-4 pb-14 pt-14 sm:px-6 sm:pt-20">
          <div className="max-w-3xl">
            <p className="mb-4 text-[13px] font-medium text-accent">Evidence-backed repository verification</p>
            <h1 className="text-[34px] font-semibold leading-[1.1] tracking-[-0.02em] text-ink sm:text-[44px]">Every submission. Thoroughly examined.</h1>
            <p className="mt-5 max-w-2xl text-[16px] leading-relaxed text-muted">
              Verify project requirements, trace technical claims to evidence, and give reviewers a clearer path from repository to decision. Built first for hackathon judging, and just as useful for open-source releases and technical due diligence.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/submissions?new=1"
                className="inline-flex h-10 items-center gap-2 rounded border border-accent bg-accent px-4 text-sm font-medium text-page transition-colors hover:border-accent-hover hover:bg-accent-hover"
              >
                Audit a repository <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex h-10 items-center rounded border border-line bg-surface px-4 text-sm font-medium text-ink transition-colors hover:border-line-strong hover:bg-subtle"
              >
                Explore the workflow
              </a>
            </div>
          </div>

          {/* Product preview — a static rendering of the real requirements table, with demo data */}
          <div className="mt-14 overflow-hidden rounded-lg border border-line bg-surface shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
              <div>
                <div className="text-[13px] font-semibold">LedgerLens</div>
                <div className="font-mono text-[12px] text-muted">example-demo/ledgerlens @ 0000000 · Best Apps &amp; Agents</div>
              </div>
              <span className="rounded bg-warn-soft px-1.5 py-0.5 text-2xs font-medium text-warn">Interface preview · demo data</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-[13px]">
                <thead>
                  <tr className="table-head">
                    <th className="px-4 py-2 font-medium">ID</th>
                    <th className="px-2 py-2 font-medium">Requirement</th>
                    <th className="px-2 py-2 font-medium">Status</th>
                    <th className="px-2 py-2 font-medium">Method</th>
                    <th className="px-4 py-2 font-medium">Evidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {PREVIEW_ROWS.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-2.5 font-mono text-[12px] text-muted">{r.id}</td>
                      <td className="px-2 py-2.5 font-medium">{r.name}</td>
                      <td className="px-2 py-2.5">
                        <span className={`inline-flex h-[22px] items-center gap-1 rounded px-1.5 text-2xs font-medium ${toneClass[r.tone]}`}>
                          <r.Icon className="h-3 w-3" /> {r.status}
                        </span>
                      </td>
                      <td className="px-2 py-2.5 text-2xs text-muted">{r.method}</td>
                      <td className="px-4 py-2.5 font-mono text-[12px]">{r.evidence}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="border-y border-line bg-surface">
          <div className="mx-auto grid max-w-6xl gap-px bg-line md:grid-cols-3">
            {[
              {
                Icon: FileSearch,
                title: "Submission readiness checks",
                body: "Participants see which event requirements are verified, partial or missing, with the exact file and line behind each result and a concrete fix.",
              },
              {
                Icon: Gavel,
                title: "Evidence-backed technical evaluation",
                body: "Judges review claim-versus-code findings, accept or reject them with a reason, and score a weighted rubric where missing data never looks like a zero.",
              },
              {
                Icon: FlaskConical,
                title: "Reproducibility testing",
                body: "Project type and install, build and test commands are detected from the repository. Untrusted code only ever runs in an isolated runner, and a build that was not attempted is never shown as passed.",
              },
            ].map(({ Icon, title, body }) => (
              <div key={title} className="bg-surface px-6 py-8">
                <Icon className="mb-3 h-5 w-5 text-accent" />
                <h2 className="text-[15px] font-semibold">{title}</h2>
                <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{body}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-16 sm:px-6">
          <h2 className="text-[22px] font-semibold tracking-[-0.01em]">How it works</h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-5">
            {STEPS.map((s, i) => (
              <li key={s.title} className="border-t border-line-strong pt-4">
                <span className="font-mono text-[12px] text-faint">0{i + 1}</span>
                <h3 className="mt-1 text-[14px] font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <div className="grid gap-6 rounded-lg border border-line bg-surface p-6 md:grid-cols-[auto_1fr] md:p-8">
            <Scale className="h-6 w-6 text-accent" />
            <div>
              <h2 className="text-[17px] font-semibold">AI assists judges. It does not replace them.</h2>
              <p className="mt-2 max-w-3xl text-[14px] leading-relaxed text-muted">
                Every result is labelled as deterministically verified, AI-assisted, human-reviewed or not yet verified. Model output is advisory: it may only cite
                evidence the system collected, it never overrides objective checks, and no score is official until a judge records it. Unknown is never reported as
                passed.
              </p>
              <Link href="/overview" className="mt-4 inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:underline">
                Open the workspace <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-[12.5px] text-muted sm:flex-row sm:justify-between sm:px-6">
          <span>NEMO-JUDGE · MIT licensed · Analysis by NVIDIA Nemotron on Nebius Token Factory</span>
          <span>Hackathon judging · open-source readiness · technical due diligence</span>
        </div>
      </footer>
    </div>
  );
}
