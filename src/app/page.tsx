import Link from "next/link";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  ExternalLink,
  FileSearch,
  FlaskConical,
  Gavel,
  GitCommitHorizontal,
  Layers,
  Lock,
  Scale,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { LandingPreview } from "@/components/LandingPreview";
import { HeroWireframes } from "@/components/HeroWireframes";
import { LiquidHeader } from "@/components/LiquidHeader";

const REPO_URL = "https://github.com/revankarsushant46-cyber/NEMO-JUDGE";
// Set to false to cleanly revert the animated 3D side wireframes in one line.
const SHOW_HERO_WIREFRAMES = true;

const STEPS = [
  { title: "Add a repository", body: "Paste any public GitHub URL and choose the checklist profile." },
  { title: "Pin the commit", body: "Every audit locks onto an exact SHA and versioned ruleset." },
  { title: "Verify deterministically", body: "Code inspects licence, README, env template, tests, CI, and model refs." },
  { title: "Consult Nemotron", body: "Advisory claim-vs-code analysis validated against supplied evidence IDs." },
  { title: "Human decides", body: "Judges accept, reject, request evidence, and record rubric scores." },
];

export default function LandingPage() {
  return (
    <div className="relative min-h-screen overflow-x-clip bg-page">
      {/* Ambient floating aurora blobs */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden>
        <div className="hero-mesh -mt-32 h-[720px] w-full animate-floatSlow opacity-75" />
      </div>

      <LiquidHeader />

      <main className="relative z-10 pt-16">
        {/* HERO */}
        <section className="relative w-full overflow-x-clip px-5 pb-16 pt-16 sm:px-8 sm:pt-24 lg:px-12">
          {SHOW_HERO_WIREFRAMES && <HeroWireframes />}
          <div className="relative z-10 mx-auto max-w-4xl text-center animate-rise">
            <div className="mb-5 flex justify-center">
              <img
                src="/logo-mark.png"
                alt="NemoJudge"
                width={104}
                height={104}
                className="h-24 w-24 object-contain drop-shadow-[0_0_28px_rgba(194,240,74,0.32)] sm:h-28 sm:w-28"
              />
            </div>
            <div className="mb-6 inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-accent/30 bg-surface/80 px-3.5 py-1.5 text-[12px] font-medium text-ink shadow-glow backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-accent" />
              <span>Evidence-backed repository verification</span>
              <span className="h-1 w-1 rounded-full bg-accent" aria-hidden />
              <span className="font-mono text-[11px] text-accent">MIT Licensed</span>
            </div>

            <h1 className="text-[40px] font-semibold leading-[1.04] tracking-[-0.03em] text-ink sm:text-[64px]">
              Every submission.
              <br />
              <span className="gradient-text">Thoroughly examined.</span>
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-[16.5px] leading-relaxed text-muted sm:text-[18px]">
              Trace README claims to real file-and-line evidence, surface missing deliverables honestly, and give human judges a crisp, auditable workbench.
            </p>

            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/submissions?new=1"
                className="inline-flex h-12 items-center gap-2 rounded-xl border border-accent bg-accent px-6 text-[15px] font-semibold text-page shadow-glow transition-all hover:-translate-y-0.5 hover:bg-accent-hover"
              >
                Audit a repository <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/overview"
                className="inline-flex h-12 items-center gap-2 rounded-xl border border-line-strong bg-surface/80 px-6 text-[15px] font-medium text-ink backdrop-blur-md transition-all hover:-translate-y-0.5 hover:border-accent/40 hover:bg-elevated"
              >
                Explore workspace
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[12.5px] text-muted">
              <span className="inline-flex items-center gap-1.5">
                <GitCommitHorizontal className="h-3.5 w-3.5 text-accent" /> Commit-pinned snapshots
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-ok" /> Deterministic checks first
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Bot className="h-3.5 w-3.5 text-violet" /> NVIDIA Nemotron · Nebius Token Factory
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-warn" /> Zero code execution
              </span>
            </div>
          </div>

          {/* Interactive preview window */}
          <div className="relative z-10 mt-16 animate-rise">
            <LandingPreview />
          </div>
        </section>

        {/* BENTO GRID */}
        <section id="features" className="w-full scroll-mt-20 px-5 py-16 sm:px-8 lg:px-12">
          <div className="mb-10 max-w-2xl">
            <p className="label text-accent">Built for honesty</p>
            <h2 className="mt-2 text-[34px] font-semibold leading-[1.08] tracking-[-0.025em] sm:text-[48px]">
              Engineered so nothing is fabricated.
            </h2>
            <p className="mt-2.5 text-[15px] text-muted">
              Every badge, score, and citation in NEMO-JUDGE maps directly to real repository data or a recorded human decision.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-6">
            {/* Large primary card */}
            <div className="bento-accent p-7 md:col-span-4">
              <div className="mb-5 flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-accent/30 bg-accent-soft text-accent">
                  <FileSearch className="h-5 w-5" />
                </div>
                <span className="rounded-full border border-accent/25 bg-accent-soft px-2.5 py-0.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-accent">
                  15 checks
                </span>
              </div>
              <h3 className="text-[20px] font-semibold text-ink">Deterministic readiness audits</h3>
              <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-muted">
                Checks OSI licences, README setup sections, env templates, dependency manifests, CI workflows, automated tests, and model/cloud references directly from a pinned GitHub commit—with exact file-and-line links.
              </p>
              <div className="mt-6 flex flex-wrap gap-2 font-mono text-[11.5px]">
                {["REQ-01 Repo", "REQ-02 Licence", "REQ-03 README", "REQ-05 NVIDIA", "REQ-06 Nebius", "REQ-11 Tests", "REQ-12 CI"].map((chip) => (
                  <span key={chip} className="rounded-md border border-line-strong bg-page/70 px-2.5 py-1 text-muted">
                    {chip}
                  </span>
                ))}
              </div>
            </div>

            {/* Violet AI card */}
            <div className="bento-violet p-7 md:col-span-2">
              <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl border border-violet/30 bg-violet-soft text-violet">
                <Bot className="h-5 w-5" />
              </div>
              <h3 className="text-[18px] font-semibold text-ink">Cited AI only</h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
                Nemotron receives strictly bounded <code className="mono text-ink">&lt;evidence&gt;</code> blocks. Any finding citing evidence it wasn&apos;t given is automatically discarded and logged.
              </p>
            </div>

            {/* 3 equal cards */}
            <div className="bento-card p-6 md:col-span-2">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-ok/25 bg-ok-soft text-ok">
                <Gavel className="h-5 w-5" />
              </div>
              <h3 className="text-[16px] font-semibold text-ink">Human-led rubric scoring</h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">
                Accept, reject with reason, or request more evidence on every finding. Missing points stay <strong className="text-ink">not assessed</strong>—never zero.
              </p>
            </div>

            <div className="bento-card p-6 md:col-span-2">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-warn/25 bg-warn-soft text-warn">
                <FlaskConical className="h-5 w-5" />
              </div>
              <h3 className="text-[16px] font-semibold text-ink">Safe reproducibility plans</h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">
                Detects Node.js and Python install/build/test commands without executing untrusted repo code. Unrun builds always say <strong className="text-warn">Not run · policy</strong>.
              </p>
            </div>

            <div className="bento-card p-6 md:col-span-2">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-line-strong bg-elevated text-ink">
                <Layers className="h-5 w-5" />
              </div>
              <h3 className="text-[16px] font-semibold text-ink">Versioned profiles</h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">
                Reuse the same engine for hackathon judging, open-source release readiness, and technical due diligence checklists.
              </p>
            </div>
          </div>
        </section>

        {/* PIPELINE */}
        <section id="how-it-works" className="w-full scroll-mt-20 px-5 py-14 sm:px-8 lg:px-12">
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="label text-accent">Pipeline</p>
              <h2 className="mt-1.5 text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] sm:text-[44px]">How it works</h2>
            </div>
            <p className="max-w-md text-[14px] text-muted">Five transparent stages from public GitHub URL to recorded evaluation.</p>
          </div>
          <ol className="grid gap-3 md:grid-cols-5">
            {STEPS.map((s, i) => (
              <li key={s.title} className="bento-card p-5">
                <div className="mb-4 flex items-center justify-between">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-accent/30 bg-accent-soft font-mono text-[12px] font-semibold text-accent">
                    0{i + 1}
                  </span>
                  {i < STEPS.length - 1 && <ArrowRight className="hidden h-3.5 w-3.5 text-faint md:block" aria-hidden />}
                </div>
                <h3 className="text-[14.5px] font-semibold text-ink">{s.title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* FINAL CTA BANNER */}
        <section className="w-full px-5 pb-24 pt-6 sm:px-8 lg:px-12">
          <div className="bento-accent relative overflow-hidden p-8 sm:p-10">
            <div className="edge-beam" />
            <img
              src="/logo-mark.png"
              alt=""
              aria-hidden
              className="pointer-events-none absolute -right-4 -top-6 h-52 w-52 opacity-[0.045] select-none"
            />
            <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-center">
              <div className="max-w-2xl">
                <div className="mb-3 inline-flex items-center gap-2 text-[12.5px] font-medium text-accent">
                  <Scale className="h-4 w-4" /> AI assists judges. It does not replace them.
                </div>
                <h2 className="text-[28px] font-semibold leading-[1.1] tracking-[-0.025em] text-ink sm:text-[38px]">
                  Ready to inspect your next submission?
                </h2>
                <p className="mt-2 text-[14.5px] text-muted">
                  Works immediately on public repositories with zero keys required. Connect <code className="mono text-ink">NEBIUS_API_KEY</code> to enable Nemotron advisory analysis.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-3">
                <Link
                  href="/submissions?new=1"
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-[14px] font-semibold text-page shadow-glow transition-all hover:bg-accent-hover"
                >
                  Add repository <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href={`${REPO_URL}/blob/main/LICENSE`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-line-strong bg-page/60 px-4 text-[14px] font-medium text-ink transition-colors hover:border-accent/40"
                >
                  <ShieldCheck className="h-4 w-4 text-ok" /> MIT License
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-line bg-surface/40 backdrop-blur-md">
        <div className="flex w-full flex-col gap-3 px-5 py-6 text-[12.5px] text-muted sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
          <span>
            <strong className="font-mono font-semibold text-ink">NEMO-JUDGE</strong> ·{" "}
            <a href={`${REPO_URL}/blob/main/LICENSE`} target="_blank" rel="noopener noreferrer" className="underline decoration-line-strong underline-offset-2 hover:text-ink">
              MIT licensed
            </a>{" "}
            · NVIDIA Nemotron on Nebius Token Factory
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <span>Hackathon judging · OSS readiness · due diligence</span>
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-ink">
              Source <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
