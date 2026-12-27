"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Bot,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Github,
  Link2,
  Mail,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  Wrench,
} from "lucide-react";
import { Wordmark } from "@/components/AppShell";
import { Select } from "@/components/Select";
import { Badge, Button, cn, Section, Skeleton, useToast } from "@/components/ui";
import { fetchJson } from "@/lib/format";
import {
  ALL_TRACKS,
  ConnectedAccount,
  HACKATHON_PLATFORM_LABELS,
  HackathonPlatform,
  HackathonTrack,
  TRACK_LABELS,
} from "@/types";

type EnrichedHackathon = {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  organizerName: string;
  platform: HackathonPlatform;
  platformUrl?: string;
  description: string;
  guidelines: string[];
  deadline?: string;
  tracks: HackathonTrack[];
  profileId: string;
  profileName: string;
  criteriaCount: number;
  submissionCount: number;
  deadlinePassed?: boolean;
  status: "OPEN" | "JUDGING" | "CLOSED";
  isSample?: boolean;
};

type SelfCheckResult = {
  submissionId: string;
  hackathonName: string;
  repoUrl: string;
  commitSha?: string;
  isLate?: boolean;
  deadline?: string;
  linkedEmail?: string;
  readinessPercent: number | null;
  stats?: {
    requirementsApplicable: number;
    requirementsVerified: number;
    needsAttention: number;
    unresolved: number;
  };
  warnings: {
    criterionId: string;
    title: string;
    status: string;
    severity: string;
    summary: string;
    suggestedFix: string;
    verificationMethod: string;
    evidenceLocations: string[];
  }[];
  passedChecks: {
    criterionId: string;
    title: string;
    verificationMethod: string;
    summary: string;
  }[];
  aiSummary: {
    status: string;
    model: string;
    overallAssessment?: string;
    discrepancies: string[];
    questionsToPrepare: string[];
    reason?: string;
  } | null;
};

const CONNECTED_KEY = "nemo_participant_accounts_v1";
const EMAIL_KEY = "nemo_participant_email_v1";

const PLATFORMS: { id: ConnectedAccount["provider"]; label: string; placeholder: string; hint: string }[] = [
  { id: "GMAIL", label: "Gmail", placeholder: "you@gmail.com", hint: "Hackathon-registered Gmail (included in organizer export)" },
  { id: "GITHUB", label: "GitHub", placeholder: "github-username", hint: "Verified live via public GitHub API" },
  { id: "DEVPOST", label: "Devpost", placeholder: "username or devpost.com/software/...", hint: "Profile / submission link (OAuth ready)" },
  { id: "DORAHACKS", label: "DoraHacks", placeholder: "handle or buidl URL", hint: "Registration link (OAuth ready)" },
  { id: "DEVFOLIO", label: "Devfolio", placeholder: "username or project URL", hint: "Registration link (OAuth ready)" },
  { id: "MLH", label: "MLH", placeholder: "mlh handle or event URL", hint: "Registration link (OAuth ready)" },
  { id: "LUMA", label: "Luma", placeholder: "luma profile or event URL", hint: "Registration link (OAuth ready)" },
];

function ParticipantInner() {
  const params = useSearchParams();
  const toast = useToast();
  const [hackathons, setHackathons] = useState<EnrichedHackathon[]>([]);
  const [hackSearch, setHackSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState("");
  const [linkedEmail, setLinkedEmail] = useState("");

  // Repo self-check state
  const [repoUrl, setRepoUrl] = useState("");
  const [teamName, setTeamName] = useState("");
  const [track, setTrack] = useState<HackathonTrack>("CODING_AGENTIC_ENGINEERING");
  const [demoUrl, setDemoUrl] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<SelfCheckResult | null>(null);
  const [showPassed, setShowPassed] = useState(false);

  // Connected platform accounts (stored locally in browser; GitHub verifies live!)
  const [accounts, setAccounts] = useState<ConnectedAccount[]>([]);
  const [draftProvider, setDraftProvider] = useState<ConnectedAccount["provider"]>("DEVPOST");
  const [draftHandle, setDraftHandle] = useState("");
  const [verifyingHandle, setVerifyingHandle] = useState(false);

  const loadHackathons = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchJson<{ hackathons: EnrichedHackathon[] }>("/api/hackathons");
      const list = data.hackathons || [];
      setHackathons(list);
      const fromQuery = params.get("hackathon");
      const found = fromQuery ? list.find((h) => h.id === fromQuery || h.slug === fromQuery) : undefined;
      const pick = found || list[0];
      if (pick) {
        setSelectedId(pick.id);
        setTrack(pick.tracks[0] || "CODING_AGENTIC_ENGINEERING");
      }
    } catch (err: any) {
      toast(err.message || "Could not load hackathons.", "bad");
    } finally {
      setLoading(false);
    }
  }, [params, toast]);

  useEffect(() => {
    loadHackathons();
    try {
      const saved = localStorage.getItem(CONNECTED_KEY);
      if (saved) setAccounts(JSON.parse(saved));
      const savedEmail = localStorage.getItem(EMAIL_KEY);
      if (savedEmail) setLinkedEmail(savedEmail);
    } catch {}
  }, [loadHackathons]);

  const selected = hackathons.find((h) => h.id === selectedId);
  const visibleHackathons = hackathons.filter((h) => {
    const q = hackSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      h.name.toLowerCase().includes(q) ||
      h.organizerName.toLowerCase().includes(q) ||
      HACKATHON_PLATFORM_LABELS[h.platform].toLowerCase().includes(q)
    );
  });

  function saveAccounts(next: ConnectedAccount[]) {
    setAccounts(next);
    try {
      localStorage.setItem(CONNECTED_KEY, JSON.stringify(next));
    } catch {}
  }

  async function connectAccount(e: React.FormEvent) {
    e.preventDefault();
    const val = draftHandle.trim();
    if (!val) return;
    setVerifyingHandle(true);
    try {
      let mode: ConnectedAccount["mode"] = draftProvider === "GMAIL" ? "email-link" : "profile-link";
      let url: string | undefined = /^https?:\/\//i.test(val) ? val : undefined;
      let cleanHandle = val;

      if (draftProvider === "GMAIL") {
        try {
          localStorage.setItem(EMAIL_KEY, val);
        } catch {}
        setLinkedEmail(val);
      } else if (draftProvider === "GITHUB") {
        const handle = val.replace(/^https?:\/\/github\.com\//i, "").replace(/^@/, "").split("/")[0];
        const res = await fetch(`https://api.github.com/users/${encodeURIComponent(handle)}`);
        if (!res.ok) {
          toast(`Could not find public GitHub user "${handle}".`, "bad");
          return;
        }
        const profile = await res.json();
        cleanHandle = profile.login || handle;
        url = profile.html_url || `https://github.com/${cleanHandle}`;
        mode = "verified-public";
      } else if (!url && draftProvider === "DEVPOST") {
        url = `https://devpost.com/${val.replace(/^@/, "")}`;
      }

      const next: ConnectedAccount[] = [
        { provider: draftProvider, handle: cleanHandle, url, mode, connectedAt: new Date().toISOString() },
        ...accounts.filter((a) => a.provider !== draftProvider),
      ];
      saveAccounts(next);
      setDraftHandle("");
      if (draftProvider !== "GITHUB" && url && !externalUrl) {
        setExternalUrl(url);
      }
      toast(
        mode === "verified-public"
          ? `Verified GitHub account @${cleanHandle}.`
          : `Linked ${draftProvider} account (live OAuth activates when provider keys are configured).`,
        "ok"
      );
    } catch (err: any) {
      toast(err?.message || "Could not connect account.", "bad");
    } finally {
      setVerifyingHandle(false);
    }
  }

  async function runSelfCheck(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) {
      toast("Select a hackathon first.", "bad");
      return;
    }
    setChecking(true);
    setResult(null);
    try {
      const res = await fetch("/api/participant/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hackathonId: selected.id,
          repoUrl: repoUrl.trim(),
          teamName: teamName.trim() || undefined,
          track,
          demoUrl: demoUrl.trim() || undefined,
          videoUrl: videoUrl.trim() || undefined,
          linkedEmail: linkedEmail.trim() || accounts.find((a) => a.provider === "GMAIL")?.handle || undefined,
          linkedAccounts: accounts,
          submittedVia: selected.platform,
          externalSubmissionUrl: externalUrl.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || "Pre-submission check failed.", "bad");
        return;
      }
      setResult(data.result);
      toast("Pre-submission check complete! Review warnings below.", "ok");
    } catch (err: any) {
      toast(err?.message || "Network error during check.", "bad");
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="min-h-screen bg-page text-ink pb-20">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/80 backdrop-blur-xl">
        <div className="flex h-16 w-full items-center justify-between gap-4 px-5 sm:px-10">
          <div className="flex items-center gap-3">
            <Link href="/">
              <Wordmark />
            </Link>
            <Badge tone="ok">Participant Mode</Badge>
          </div>
          <nav className="flex items-center gap-3 sm:gap-4 text-[13px]" aria-label="Participant navigation">
            <Link href="/support" className="text-muted transition-colors hover:text-ink">
              Support
            </Link>
            <Link href="/privacy" className="hidden text-muted transition-colors hover:text-ink sm:inline">
              Privacy
            </Link>
            <Link href="/login" className="rounded-lg border border-line bg-elevated px-3 py-1.5 text-muted transition-colors hover:border-line-strong hover:text-ink">
              Switch account
            </Link>
          </nav>
        </div>
      </header>

      <main className="w-full space-y-6 px-5 pt-8 sm:px-10">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[12px] font-medium uppercase tracking-[0.14em] text-accent">
            <Sparkles className="h-3.5 w-3.5" /> Pre-Submission Self-Check
          </p>
          <h1 className="mt-1.5 text-[34px] font-semibold tracking-tight sm:text-[42px]">Participant Portal</h1>
          <p className="mt-1 max-w-2xl text-[14px] text-muted">
            Select your registered hackathon, connect your registration platform account, submit your repository, and fix warnings before judges review it.
          </p>
        </div>

        {/* Step 1: Registered Hackathons */}
        <Section
          title={
            <span className="inline-flex items-center gap-2">
              <Trophy className="h-4 w-4 text-accent" /> 1. Choose a registered hackathon
            </span>
          }
        >
          <div className="p-4">
            {loading && <Skeleton className="h-28" />}
            {!loading && hackathons.length === 0 && (
              <p className="text-[13px] text-muted">No hackathons registered yet. Ask your organizer to register one in Organizer Mode.</p>
            )}
            {!loading && hackathons.length > 0 && (
              <>
                <div className="relative mb-3 max-w-md">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
                  <input
                    className="input w-full pl-9"
                    placeholder="Search hackathons..."
                    value={hackSearch}
                    onChange={(e) => setHackSearch(e.target.value)}
                  />
                </div>
                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {visibleHackathons.map((h) => {
                    const active = h.id === selectedId;
                    return (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(h.id);
                          setTrack(h.tracks[0] || "CODING_AGENTIC_ENGINEERING");
                          setResult(null);
                        }}
                        className={cn(
                          "rounded-xl border p-4 text-left transition-all",
                          active
                            ? "border-accent/60 bg-accent-soft/60 shadow-[0_0_0_1px_rgba(194,240,74,0.2)]"
                            : "border-line bg-page/60 hover:border-line-strong"
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Badge tone={active ? "ok" : "neutral"}>{HACKATHON_PLATFORM_LABELS[h.platform]}</Badge>
                          <div className="flex items-center gap-1.5">
                            {h.isSample && <Badge tone="warn">Catalog</Badge>}
                            <Badge tone={h.deadlinePassed ? "neutral" : "ok"}>
                              {h.deadlinePassed ? "Past deadline" : "Accepting"}
                            </Badge>
                          </div>
                        </div>
                        <h3 className="mt-2.5 text-[15px] font-semibold text-ink">{h.name}</h3>
                        <p className="mt-1 line-clamp-2 text-[12.5px] text-muted">{h.tagline || h.description}</p>
                        <div className="mt-3 flex flex-wrap items-center gap-3 text-2xs text-faint">
                          <span>{h.criteriaCount} checks</span>
                          {h.deadline && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3 w-3" /> {new Date(h.deadline).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {selected && selected.guidelines.length > 0 && (
              <div className="mt-4 rounded-xl border border-line bg-page/60 p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-ink">Guidelines for {selected.name}</span>
                  {selected.platformUrl && (
                    <a
                      href={selected.platformUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[12px] text-accent hover:underline"
                    >
                      Official rules <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
                <ul className="space-y-1.5 text-[12.5px] text-muted">
                  {selected.guidelines.map((g, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent/80" />
                      <span>{g}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Section>

        <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          {/* Step 2: Submit Repo & Run Self-Check */}
          <Section
            title={
              <span className="inline-flex items-center gap-2">
                <Github className="h-4 w-4 text-accent" /> 2. Submit repository &amp; run self-check
              </span>
            }
          >
            <form onSubmit={runSelfCheck} className="space-y-4 p-4">
              <div>
                <label className="mb-1.5 block text-[12.5px] font-medium text-muted" htmlFor="p-repo">
                  Public GitHub Repository URL *
                </label>
                <input
                  id="p-repo"
                  required
                  className="input w-full"
                  placeholder="https://github.com/your-org/your-project"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-[12.5px] font-medium text-muted" htmlFor="p-team">
                    Team / Builder name
                  </label>
                  <input
                    id="p-team"
                    className="input w-full"
                    placeholder="e.g. Team Nova"
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[12.5px] font-medium text-muted">Track</label>
                  <Select
                    value={track}
                    onChange={(v) => setTrack(v as HackathonTrack)}
                    options={(selected?.tracks || ALL_TRACKS).map((t) => ({ value: t, label: TRACK_LABELS[t] }))}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-[12.5px] font-medium text-muted" htmlFor="p-demo">
                    Live demo URL
                  </label>
                  <input
                    id="p-demo"
                    className="input w-full"
                    placeholder="https://your-app.vercel.app"
                    value={demoUrl}
                    onChange={(e) => setDemoUrl(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[12.5px] font-medium text-muted" htmlFor="p-video">
                    Demo video URL
                  </label>
                  <input
                    id="p-video"
                    className="input w-full"
                    placeholder="https://youtu.be/..."
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[12.5px] font-medium text-muted" htmlFor="p-ext">
                  {selected ? `${HACKATHON_PLATFORM_LABELS[selected.platform]} submission URL` : "Platform submission URL"}{" "}
                  <span className="text-faint">(optional)</span>
                </label>
                <input
                  id="p-ext"
                  className="input w-full"
                  placeholder="https://devpost.com/software/your-project"
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-2xs text-muted">Runs deterministic checks + live NVIDIA Nemotron analysis (zero code execution).</p>
                <Button type="submit" variant="primary" loading={checking} disabled={!selected}>
                  <Play className="h-3.5 w-3.5" /> Check against guidelines
                </Button>
              </div>
            </form>
          </Section>

          {/* Step 3: Connected Platform Accounts */}
          <Section
            title={
              <span className="inline-flex items-center gap-2">
                <Link2 className="h-4 w-4 text-accent" /> Connected accounts
              </span>
            }
          >
            <div className="space-y-4 p-4">
              <div className="rounded-xl border border-line bg-page/60 px-3 py-2.5 text-[12px] text-muted">
                <ShieldCheck className="mr-1.5 inline h-3.5 w-3.5 text-accent" />
                <strong>GitHub</strong> verifies live via public API. <strong>Devpost, DoraHacks, Devfolio, and MLH</strong> link your registration profile/project URL now; automatic OAuth import activates once provider client keys are added.
              </div>

              <form onSubmit={connectAccount} className="space-y-2.5">
                <Select
                  value={draftProvider}
                  onChange={(v) => setDraftProvider(v as ConnectedAccount["provider"])}
                  options={PLATFORMS.map((p) => ({ value: p.id, label: p.label }))}
                />
                <div className="flex gap-2">
                  <input
                    className="input min-w-0 flex-1"
                    placeholder={PLATFORMS.find((p) => p.id === draftProvider)?.placeholder}
                    value={draftHandle}
                    onChange={(e) => setDraftHandle(e.target.value)}
                  />
                  <Button type="submit" loading={verifyingHandle}>
                    Link
                  </Button>
                </div>
                <p className="text-2xs text-faint">{PLATFORMS.find((p) => p.id === draftProvider)?.hint}</p>
              </form>

              <div className="space-y-2">
                {accounts.length === 0 ? (
                  <p className="text-[12.5px] text-faint">No accounts linked yet.</p>
                ) : (
                  accounts.map((a) => (
                    <div key={a.provider} className="flex items-center justify-between gap-2 rounded-lg border border-line bg-page/50 px-3 py-2 text-[12.5px]">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-ink">{a.provider}</span>
                          <Badge tone={a.mode === "verified-public" ? "ok" : "neutral"}>
                            {a.mode === "verified-public" ? "Verified" : "Linked URL"}
                          </Badge>
                        </div>
                        <div className="truncate font-mono text-[11.5px] text-muted">{a.handle}</div>
                      </div>
                      <button
                        type="button"
                        className="text-2xs text-faint hover:text-bad"
                        onClick={() => saveAccounts(accounts.filter((x) => x.provider !== a.provider))}
                      >
                        Remove
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </Section>
        </div>

        {/* Results: Warnings & Suggested Corrections */}
        {checking && (
          <Section title="Scanning repository against hackathon guidelines...">
            <div className="space-y-3 p-4">
              <Skeleton className="h-8 w-1/3" />
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
            </div>
          </Section>
        )}

        {result && (
          <Section
            title={
              <span className="inline-flex items-center gap-2">
                <Wrench className="h-4 w-4 text-accent" /> Self-Check Report · {result.hackathonName}
              </span>
            }
          >
            <div className="space-y-5 p-4">
              <div className="grid gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-accent/30 bg-accent-soft/50 p-4">
                  <div className="label text-accent">Readiness</div>
                  <div className="mt-1 text-[32px] font-semibold leading-none text-ink">
                    {result.readinessPercent !== null ? `${result.readinessPercent}%` : "—"}
                  </div>
                </div>
                <div className="rounded-xl border border-line bg-page/60 p-4">
                  <div className="label">Verified</div>
                  <div className="mt-1 text-[28px] font-semibold leading-none text-ok">
                    {result.stats?.requirementsVerified ?? 0}/{result.stats?.requirementsApplicable ?? 0}
                  </div>
                </div>
                <div className="rounded-xl border border-line bg-page/60 p-4">
                  <div className="label">Warnings / Fixes</div>
                  <div className="mt-1 text-[28px] font-semibold leading-none text-warn">{result.warnings.length}</div>
                </div>
                <div className="rounded-xl border border-line bg-page/60 p-4">
                  <div className="label">Deadline Status</div>
                  <div className="mt-2">
                    <Badge tone={result.isLate ? "bad" : "ok"}>
                      {result.isLate ? "Late submission flagged" : "On time"}
                    </Badge>
                  </div>
                </div>
              </div>
              {result.linkedEmail && (
                <div className="inline-flex items-center gap-2 rounded-lg border border-line bg-page/50 px-3 py-1.5 text-[12px] text-muted">
                  <Mail className="h-3.5 w-3.5 text-accent" /> Linked to export sheet: <strong className="text-ink">{result.linkedEmail}</strong>
                </div>
              )}

              {result.aiSummary?.status === "COMPLETED" && result.aiSummary.overallAssessment && (
                <div className="rounded-xl border border-accent/25 bg-surface p-4">
                  <div className="mb-1.5 flex flex-wrap items-center gap-2">
                    <Bot className="h-4 w-4 text-accent" />
                    <span className="text-[13px] font-semibold text-ink">AI-assisted feedback</span>
                    <Badge tone="neutral">{result.aiSummary.model}</Badge>
                  </div>
                  <p className="text-[13px] leading-relaxed text-muted">{result.aiSummary.overallAssessment}</p>
                  {result.aiSummary.discrepancies.length > 0 && (
                    <div className="mt-3">
                      <div className="text-[11.5px] font-medium uppercase tracking-wider text-warn">Claim gaps noticed</div>
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-[12.5px] text-muted">
                        {result.aiSummary.discrepancies.map((d, i) => (
                          <li key={i}>{d}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {result.aiSummary.questionsToPrepare.length > 0 && (
                    <div className="mt-3">
                      <div className="text-[11.5px] font-medium uppercase tracking-wider text-accent">Questions judges may ask</div>
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-[12.5px] text-muted">
                        {result.aiSummary.questionsToPrepare.map((q, i) => (
                          <li key={i}>{q}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              <div>
                <h3 className="mb-3 flex items-center gap-2 text-[15px] font-semibold text-ink">
                  <AlertTriangle className="h-4 w-4 text-warn" /> Warnings &amp; Suggested Corrections ({result.warnings.length})
                </h3>
                {result.warnings.length === 0 ? (
                  <div className="rounded-xl border border-ok/30 bg-ok/10 p-4 text-[13px] text-ok">
                    No guideline warnings found! Every applicable requirement verified cleanly.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {result.warnings.map((w) => (
                      <div key={w.criterionId} className="rounded-xl border border-line bg-page/60 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11.5px] text-faint">{w.criterionId}</span>
                            <span className="text-[14px] font-semibold text-ink">{w.title}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Badge tone={w.status === "MISSING" || w.status === "CONTRADICTED" ? "bad" : "warn"}>{w.status}</Badge>
                            <Badge tone="neutral">{w.severity}</Badge>
                          </div>
                        </div>
                        <p className="mt-1.5 text-[13px] text-muted">{w.summary}</p>
                        <div className="mt-2.5 rounded-lg border border-accent/20 bg-accent-soft/40 px-3 py-2 text-[12.5px] text-ink">
                          <strong className="text-accent">Suggested fix:</strong> {w.suggestedFix}
                        </div>
                        {w.evidenceLocations.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {w.evidenceLocations.map((loc) => (
                              <span key={loc} className="rounded bg-elevated px-2 py-0.5 font-mono text-[11px] text-faint">
                                {loc}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setShowPassed((v) => !v)}
                  className="text-[13px] font-medium text-accent hover:underline"
                >
                  {showPassed ? "Hide" : "Show"} {result.passedChecks.length} passed checks
                </button>
                {showPassed && (
                  <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                    {result.passedChecks.map((p) => (
                      <div key={p.criterionId} className="flex items-start gap-2 rounded-lg border border-line bg-page/40 px-3 py-2 text-[12.5px]">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ok" />
                        <div>
                          <div className="font-medium text-ink">
                            <span className="font-mono text-[11px] text-faint">{p.criterionId}</span> {p.title}
                          </div>
                          <div className="text-2xs text-muted">{p.summary}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </Section>
        )}
      </main>
    </div>
  );
}

export default function ParticipantPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-page" />}>
      <ParticipantInner />
    </Suspense>
  );
}
