"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Code2,
  FileSpreadsheet,
  Gavel,
  KeyRound,
  Link2,
  Mail,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { Wordmark } from "@/components/AppShell";
import { Select } from "@/components/Select";
import { Badge, Button, cn, CopyButton, useToast } from "@/components/ui";
import { fetchJson } from "@/lib/format";
import {
  ALL_PLATFORMS,
  ALL_TRACKS,
  ConnectedAccount,
  HACKATHON_PLATFORM_LABELS,
  HackathonMode,
  HackathonPlatform,
} from "@/types";

type HackathonSummary = {
  id: string;
  name: string;
  tagline: string;
  organizerName: string;
  platform: HackathonPlatform;
  platformUrl?: string;
  mode: HackathonMode;
  deadline?: string;
  deadlinePassed: boolean;
  criteriaCount: number;
  submissionCount: number;
  isSample?: boolean;
};

type VerifiedHackathon = {
  id: string;
  name: string;
  organizerName: string;
  platform: HackathonPlatform;
  mode: HackathonMode;
  deadline?: string;
  deadlinePassed: boolean;
  isSample: boolean;
  hasOrganizerSecret: boolean;
};

const LINKED_ACCOUNTS_KEY = "nemo_participant_accounts_v1";
const LINKED_EMAIL_KEY = "nemo_participant_email_v1";

function LoginInner() {
  const router = useRouter();
  const toast = useToast();

  // Top-level portal choice
  const [portal, setPortal] = useState<"choose" | "student" | "organizer">("choose");

  // Shared hackathon directory
  const [hackathons, setHackathons] = useState<HackathonSummary[]>([]);
  const [search, setSearch] = useState("");
  const [selectedHackId, setSelectedHackId] = useState("");

  // Student account-linker state (no standalone NEMO-JUDGE account)
  const [linkedEmail, setLinkedEmail] = useState("");
  const [linkProvider, setLinkProvider] = useState<ConnectedAccount["provider"]>("GITHUB");
  const [linkHandle, setLinkHandle] = useState("");
  const [studentBusy, setStudentBusy] = useState(false);

  // Organizer branch: register new vs 2-step enter existing
  const [orgAction, setOrgAction] = useState<"enter" | "register">("enter");

  // 2-step Judge/Organizer enter flow
  const [step, setStep] = useState<1 | 2>(1);
  const [hackCodeInput, setHackCodeInput] = useState("");
  const [verifiedHack, setVerifiedHack] = useState<VerifiedHackathon | null>(null);
  const [judgeName, setJudgeName] = useState("");
  const [step2Code, setStep2Code] = useState("");
  const [entering, setEntering] = useState(false);

  // Register new hackathon flow
  const [newName, setNewName] = useState("");
  const [newOrganizer, setNewOrganizer] = useState("");
  const [newPlatform, setNewPlatform] = useState<HackathonPlatform>("DEVPOST");
  const [newPlatformUrl, setNewPlatformUrl] = useState("");
  const [newDeadline, setNewDeadline] = useState("");
  const [newMode, setNewMode] = useState<HackathonMode>("PRE_REGISTERED");
  const [newProfileId, setNewProfileId] = useState("prof_nebius_nvidia_2026");
  const [newGuidelines, setNewGuidelines] = useState("");
  const [registering, setRegistering] = useState(false);
  const [issuedCreds, setIssuedCreds] = useState<{
    hackathonId: string;
    name: string;
    hackathonCode: string;
    organizerSecret: string;
    mode: HackathonMode;
  } | null>(null);

  useEffect(() => {
    fetchJson<{ hackathons: HackathonSummary[] }>("/api/hackathons")
      .then((d) => {
        const list = d.hackathons || [];
        setHackathons(list);
        if (list[0]) setSelectedHackId(list[0].id);
      })
      .catch(() => null);
    try {
      const savedEmail = localStorage.getItem(LINKED_EMAIL_KEY);
      if (savedEmail) setLinkedEmail(savedEmail);
    } catch {}
  }, []);

  const filteredHackathons = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return hackathons;
    return hackathons.filter(
      (h) =>
        h.name.toLowerCase().includes(q) ||
        h.organizerName.toLowerCase().includes(q) ||
        HACKATHON_PLATFORM_LABELS[h.platform].toLowerCase().includes(q)
    );
  }, [hackathons, search]);

  async function enterStudentPortal(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedHackId) {
      toast("Select a hackathon first.", "bad");
      return;
    }
    const emailClean = linkedEmail.trim();
    const handleClean = linkHandle.trim();
    if (!emailClean && !handleClean) {
      toast("Link your hackathon Gmail OR your platform/GitHub account.", "bad");
      return;
    }

    setStudentBusy(true);
    try {
      const accounts: ConnectedAccount[] = [];
      if (emailClean) {
        accounts.push({
          provider: "GMAIL",
          handle: emailClean,
          mode: "email-link",
          connectedAt: new Date().toISOString(),
        });
        try {
          localStorage.setItem(LINKED_EMAIL_KEY, emailClean);
        } catch {}
      }
      if (handleClean) {
        let mode: ConnectedAccount["mode"] = "profile-link";
        let resolvedHandle = handleClean;
        let url: string | undefined = /^https?:\/\//i.test(handleClean) ? handleClean : undefined;
        if (linkProvider === "GITHUB") {
          const cleanUser = handleClean.replace(/^https?:\/\/github\.com\//i, "").replace(/^@/, "").split("/")[0];
          const res = await fetch(`https://api.github.com/users/${encodeURIComponent(cleanUser)}`);
          if (!res.ok) {
            toast(`Public GitHub user "${cleanUser}" was not found.`, "bad");
            return;
          }
          const gh = await res.json();
          resolvedHandle = gh.login || cleanUser;
          url = gh.html_url || `https://github.com/${resolvedHandle}`;
          mode = "verified-public";
        }
        accounts.push({
          provider: linkProvider,
          handle: resolvedHandle,
          url,
          mode,
          connectedAt: new Date().toISOString(),
        });
      }

      try {
        const prevRaw = localStorage.getItem(LINKED_ACCOUNTS_KEY);
        const prev: ConnectedAccount[] = prevRaw ? JSON.parse(prevRaw) : [];
        const merged = [
          ...accounts,
          ...prev.filter((p) => !accounts.some((a) => a.provider === p.provider)),
        ];
        localStorage.setItem(LINKED_ACCOUNTS_KEY, JSON.stringify(merged));
      } catch {}

      router.push(`/participant?hackathon=${encodeURIComponent(selectedHackId)}`);
    } catch (err: any) {
      toast(err?.message || "Could not verify linked account.", "bad");
    } finally {
      setStudentBusy(false);
    }
  }

  async function verifyStep1(e: React.FormEvent) {
    e.preventDefault();
    setEntering(true);
    try {
      const res = await fetch("/api/auth/verify-hackathon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hackathonCode: hackCodeInput.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || "Invalid Hackathon Code.", "bad");
        return;
      }
      setVerifiedHack(data.hackathon);
      setStep(2);
    } catch (err: any) {
      toast(err?.message || "Network error.", "bad");
    } finally {
      setEntering(false);
    }
  }

  async function submitStep2(e: React.FormEvent) {
    e.preventDefault();
    setEntering(true);
    try {
      const res = await fetch("/api/auth/enter-hackathon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hackathonCode: hackCodeInput.trim(),
          accessCode: step2Code.trim(),
          displayName: judgeName.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || "Verification failed.", "bad");
        return;
      }
      toast(`Entered "${data.hackathonName}" as ${data.role}.`, "ok");
      router.push("/overview");
    } catch (err: any) {
      toast(err?.message || "Network error.", "bad");
    } finally {
      setEntering(false);
    }
  }

  async function handleRegisterHackathon(e: React.FormEvent) {
    e.preventDefault();
    setRegistering(true);
    try {
      const guidelines = newGuidelines
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const res = await fetch("/api/hackathons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          organizerName: newOrganizer.trim(),
          platform: newPlatform,
          platformUrl: newPlatformUrl.trim() || undefined,
          deadline: newDeadline ? new Date(newDeadline).toISOString() : undefined,
          mode: newMode,
          profileId: newProfileId,
          guidelines,
          tracks: ALL_TRACKS,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || "Could not register hackathon.", "bad");
        return;
      }
      setIssuedCreds({
        hackathonId: data.hackathon.id,
        name: data.hackathon.name,
        hackathonCode: data.credentials.hackathonCode,
        organizerSecret: data.credentials.organizerSecret,
        mode: data.hackathon.mode,
      });
      toast("Hackathon registered! Save your access credentials.", "ok");
    } catch (err: any) {
      toast(err?.message || "Network error.", "bad");
    } finally {
      setRegistering(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-page text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/80 backdrop-blur-xl">
        <div className="flex h-16 w-full items-center justify-between gap-4 px-5 sm:px-10">
          <div className="flex items-center gap-4">
            <Link href="/">
              <Wordmark />
            </Link>
            {portal !== "choose" && !issuedCreds && (
              <button
                type="button"
                onClick={() => {
                  setPortal("choose");
                  setStep(1);
                  setVerifiedHack(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-[12.5px] text-muted transition-colors hover:border-line-strong hover:text-ink"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Change portal
              </button>
            )}
          </div>
          <nav className="flex items-center gap-4 text-[13px]" aria-label="Portal header navigation">
            <Link href="/support" className="text-muted transition-colors hover:text-ink">
              Support
            </Link>
            <Link href="/privacy" className="text-muted transition-colors hover:text-ink">
              Privacy
            </Link>
          </nav>
        </div>
      </header>

      <main className="w-full flex-1 px-5 py-10 sm:px-10 sm:py-12">
        {/* Step 0: Choose Student or Organizer Portal */}
        {portal === "choose" && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-6 border-b border-line pb-8">
              <div className="max-w-3xl">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent-soft px-3 py-1 text-[11.5px] font-medium text-accent">
                  <Sparkles className="h-3.5 w-3.5" /> NEMO-JUDGE Account Linker
                </div>
                <h1 className="mt-4 text-[38px] font-semibold leading-[1.05] tracking-tight sm:text-[54px]">Select your portal</h1>
                <p className="mt-2.5 max-w-2xl text-[15px] leading-relaxed text-muted">
                  No separate NEMO-JUDGE account required. Students link their hackathon email or platform account; organizers enter with 2-step hackathon verification.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-faint">
                <Badge tone="neutral">5 Public Hackathons Ready</Badge>
                <Badge tone="ok">Live AI Auditing</Badge>
              </div>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <button
                type="button"
                onClick={() => setPortal("student")}
                className="group flex min-h-[260px] flex-col justify-between rounded-2xl border border-line bg-surface p-8 text-left transition-all hover:border-accent/60 hover:bg-accent-soft/25"
              >
                <div>
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-accent-soft text-accent transition-transform group-hover:scale-105">
                    <Code2 className="h-6 w-6" />
                  </span>
                  <h2 className="mt-5 text-[24px] font-semibold">Student / Participant</h2>
                  <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-muted">
                    Search registered hackathons, link your Gmail or Devpost/GitHub account, check your repo against guidelines, and fix warnings before judging.
                  </p>
                </div>
                <div className="mt-6 inline-flex items-center gap-1.5 text-[13.5px] font-medium text-accent">
                  Continue as student <ArrowRight className="h-4 w-4" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPortal("organizer")}
                className="group flex min-h-[260px] flex-col justify-between rounded-2xl border border-line bg-surface p-8 text-left transition-all hover:border-accent/60 hover:bg-accent-soft/25"
              >
                <div>
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-elevated text-ink transition-transform group-hover:scale-105 group-hover:text-accent">
                    <Gavel className="h-6 w-6" />
                  </span>
                  <h2 className="mt-5 text-[24px] font-semibold">Organizer / Judge</h2>
                  <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-muted">
                    Register a new hackathon or enter an existing one with 2-step verification (Hackathon Code + one-time organizer-issued Judge PIN).
                  </p>
                </div>
                <div className="mt-6 inline-flex items-center gap-1.5 text-[13.5px] font-medium text-accent">
                  Continue as organizer <ArrowRight className="h-4 w-4" />
                </div>
              </button>
            </div>
          </div>
        )}

        {/* Student Portal Entry: Search Hackathon + Link Account */}
        {portal === "student" && (
          <form onSubmit={enterStudentPortal} className="space-y-6 rounded-2xl border border-line bg-surface p-6 shadow-xl">
            <div className="border-b border-line pb-4">
              <div className="flex items-center gap-2 text-accent">
                <Trophy className="h-4 w-4" />
                <span className="text-[11.5px] font-medium uppercase tracking-[0.12em]">Student / Participant Portal</span>
              </div>
              <h1 className="mt-1 text-[24px] font-semibold">Select hackathon &amp; link account</h1>
              <p className="mt-1 text-[13px] text-muted">
                NEMO-JUDGE links to the account you registered with on the hosting site — so organizers see your identity directly in the final results sheet.
              </p>
            </div>

            <div>
              <label className="mb-2 block text-[12.5px] font-medium text-muted">1. Search &amp; select a registered hackathon</label>
              <div className="relative mb-3">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
                <input
                  className="input w-full pl-9"
                  placeholder="Search by event name, organizer, or platform (e.g. NVIDIA, OpenAI, AWS, ETHOnline)..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="grid max-h-72 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {filteredHackathons.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => setSelectedHackId(h.id)}
                    className={cn(
                      "rounded-xl border p-3 text-left transition-all",
                      selectedHackId === h.id
                        ? "border-accent/60 bg-accent-soft/60"
                        : "border-line bg-page/60 hover:border-line-strong"
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <Badge tone={h.deadlinePassed ? "neutral" : "ok"}>
                        {h.deadlinePassed ? "Past deadline" : "Accepting"}
                      </Badge>
                      <span className="text-2xs text-faint">{HACKATHON_PLATFORM_LABELS[h.platform]}</span>
                    </div>
                    <div className="mt-1.5 text-[13.5px] font-semibold text-ink">{h.name}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-2xs text-muted">
                      <span>{h.organizerName}</span>
                      {h.deadline && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" /> {new Date(h.deadline).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </button>
                ))}
                {filteredHackathons.length === 0 && (
                  <p className="col-span-full py-4 text-center text-[13px] text-muted">No hackathons match &ldquo;{search}&rdquo;.</p>
                )}
              </div>
            </div>

            <div className="space-y-3 border-t border-line pt-5">
              <div className="flex items-center gap-2 text-[12.5px] font-medium text-muted">
                <Link2 className="h-3.5 w-3.5 text-accent" /> 2. Link your Gmail and/or organizer platform account
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-[12px] text-faint" htmlFor="st-email">
                    <Mail className="h-3.5 w-3.5" /> Gmail linked to hackathon
                  </label>
                  <input
                    id="st-email"
                    type="email"
                    className="input w-full"
                    placeholder="you@gmail.com"
                    value={linkedEmail}
                    onChange={(e) => setLinkedEmail(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] text-faint">Platform account (optional if Gmail set)</label>
                  <div className="flex gap-2">
                    <div className="w-32 shrink-0">
                      <Select
                        value={linkProvider}
                        onChange={(v) => setLinkProvider(v as ConnectedAccount["provider"])}
                        options={[
                          { value: "GITHUB", label: "GitHub" },
                          { value: "DEVPOST", label: "Devpost" },
                          { value: "DORAHACKS", label: "DoraHacks" },
                          { value: "DEVFOLIO", label: "Devfolio" },
                          { value: "MLH", label: "MLH" },
                          { value: "LUMA", label: "Luma" },
                        ]}
                      />
                    </div>
                    <input
                      className="input min-w-0 flex-1"
                      placeholder={linkProvider === "GITHUB" ? "username (verified live)" : "profile handle / URL"}
                      value={linkHandle}
                      onChange={(e) => setLinkHandle(e.target.value)}
                    />
                  </div>
                </div>
              </div>
              <p className="text-2xs text-faint">
                GitHub verifies live via public API. Gmail and Devpost/DoraHacks/Devfolio links are attached honestly as linked identifiers and included in the organizer&apos;s final export sheet.
              </p>
            </div>

            <div className="flex justify-end border-t border-line pt-4">
              <Button type="submit" variant="primary" loading={studentBusy} disabled={!selectedHackId}>
                Enter Participant Portal <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </form>
        )}

        {/* Organizer / Judge Portal */}
        {portal === "organizer" && issuedCreds && (
          <div className="space-y-5 rounded-2xl border border-accent/40 bg-surface p-6 shadow-xl">
            <div className="flex items-center gap-2 text-ok">
              <CheckCircle2 className="h-5 w-5" />
              <h1 className="text-[22px] font-semibold">Hackathon Registered — Save These Codes</h1>
            </div>
            <p className="text-[13.5px] text-muted">
              <strong>{issuedCreds.name}</strong> is ready ({issuedCreds.mode === "IMPORT_ONLY" ? "Excel/CSV upload mode" : "Pre-registered participant list mode"}). Save your <strong>Organizer Master Secret</strong> now — it is stored only as a SHA-256 hash and will not be shown again.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-line bg-page p-4">
                <div className="label">Step 1 · Hackathon Code (share with judges)</div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="font-mono text-[22px] font-semibold text-accent">{issuedCreds.hackathonCode}</span>
                  <CopyButton value={issuedCreds.hackathonCode} label="Copy" />
                </div>
              </div>
              <div className="rounded-xl border border-warn/40 bg-page p-4">
                <div className="label text-warn">Step 2 · Organizer Master Secret (keep private!)</div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="font-mono text-[18px] font-semibold text-ink">{issuedCreds.organizerSecret}</span>
                  <CopyButton value={issuedCreds.organizerSecret} label="Copy" />
                </div>
              </div>
            </div>
            <p className="text-[12.5px] text-muted">
              Inside the dashboard, open <strong>Judge Access</strong> in the sidebar to generate fresh single-use Step-2 PINs every time a new judge joins using the Hackathon Code.
            </p>
            <div className="flex justify-end pt-2">
              <Button variant="primary" onClick={() => router.push("/overview")}>
                Enter Judge Dashboard <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {portal === "organizer" && !issuedCreds && (
          <div className="space-y-6 rounded-2xl border border-line bg-surface p-6 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
              <div>
                <div className="flex items-center gap-2 text-accent">
                  <ShieldCheck className="h-4 w-4" />
                  <span className="text-[11.5px] font-medium uppercase tracking-[0.12em]">Organizer / Judge 2-Step Access</span>
                </div>
                <h1 className="mt-1 text-[24px] font-semibold">
                  {orgAction === "enter" ? "Enter existing hackathon" : "Register a new hackathon"}
                </h1>
              </div>
              <div className="flex rounded-lg border border-line bg-page p-1">
                <button
                  type="button"
                  onClick={() => {
                    setOrgAction("enter");
                    setStep(1);
                  }}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors",
                    orgAction === "enter" ? "bg-accent text-page" : "text-muted hover:text-ink"
                  )}
                >
                  Enter Existing
                </button>
                <button
                  type="button"
                  onClick={() => setOrgAction("register")}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors",
                    orgAction === "register" ? "bg-accent text-page" : "text-muted hover:text-ink"
                  )}
                >
                  Register New
                </button>
              </div>
            </div>

            {orgAction === "enter" && step === 1 && (
              <form onSubmit={verifyStep1} className="space-y-4">
                <div className="flex items-center gap-2 text-[12.5px] text-muted">
                  <Badge tone="ok">Step 1 of 2</Badge> Enter the Hackathon Code shared by the organizer.
                </div>
                <div>
                  <label className="mb-1.5 block text-[12.5px] font-medium text-muted" htmlFor="hack-code">
                    Hackathon Code
                  </label>
                  <input
                    id="hack-code"
                    required
                    className="input w-full font-mono text-[16px] uppercase tracking-wider"
                    placeholder="e.g. NEMO-NV26"
                    value={hackCodeInput}
                    onChange={(e) => setHackCodeInput(e.target.value.toUpperCase())}
                  />
                </div>
                <div className="rounded-xl border border-line bg-page/60 p-3 text-[12px] text-muted">
                  Want to preview a public-catalog sample room right now? Try code{" "}
                  <button
                    type="button"
                    className="font-mono font-semibold text-accent hover:underline"
                    onClick={() => setHackCodeInput("NEMO-NV26")}
                  >
                    NEMO-NV26
                  </button>{" "}
                  (Step 2 preview passcode: <span className="font-mono text-ink">DEMO-JUDGE</span>).
                </div>
                <div className="flex justify-end pt-1">
                  <Button type="submit" variant="primary" loading={entering}>
                    Verify code <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </form>
            )}

            {orgAction === "enter" && step === 2 && verifiedHack && (
              <form onSubmit={submitStep2} className="space-y-4">
                <div className="flex items-center justify-between gap-2 rounded-xl border border-accent/30 bg-accent-soft/50 p-3.5">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge tone="ok">Step 2 of 2</Badge>
                      <span className="text-[14px] font-semibold text-ink">{verifiedHack.name}</span>
                    </div>
                    <div className="mt-0.5 text-2xs text-muted">
                      {verifiedHack.organizerName} · {HACKATHON_PLATFORM_LABELS[verifiedHack.platform]} ·{" "}
                      {verifiedHack.deadlinePassed ? "Past hosting deadline" : "Accepting submissions"}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="text-2xs text-accent hover:underline"
                    onClick={() => {
                      setStep(1);
                      setVerifiedHack(null);
                    }}
                  >
                    Change
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-[12.5px] font-medium text-muted" htmlFor="j-name">
                      Your name *
                    </label>
                    <input
                      id="j-name"
                      required
                      className="input w-full"
                      placeholder="e.g. Judge Priya"
                      value={judgeName}
                      onChange={(e) => setJudgeName(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-medium text-muted" htmlFor="j-pin">
                      <KeyRound className="h-3.5 w-3.5 text-accent" /> One-Time Judge PIN or Master Secret *
                    </label>
                    <input
                      id="j-pin"
                      required
                      type="password"
                      className="input w-full font-mono"
                      placeholder={verifiedHack.isSample && !verifiedHack.hasOrganizerSecret ? "DEMO-JUDGE" : "XXXX-XXXX or ORG-..."}
                      value={step2Code}
                      onChange={(e) => setStep2Code(e.target.value)}
                    />
                  </div>
                </div>
                <p className="text-2xs text-faint">
                  {verifiedHack.isSample && !verifiedHack.hasOrganizerSecret
                    ? "Sample public-catalog room: enter DEMO-JUDGE to preview the judge dashboard."
                    : "Single-use Judge PINs are issued by the organizer inside Judge Access and expire automatically once consumed."}
                </p>
                <div className="flex justify-end pt-1">
                  <Button type="submit" variant="primary" loading={entering}>
                    Enter Judge Dashboard <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </form>
            )}

            {orgAction === "register" && (
              <form onSubmit={handleRegisterHackathon} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setNewMode("PRE_REGISTERED")}
                    className={cn(
                      "rounded-xl border p-3.5 text-left transition-colors",
                      newMode === "PRE_REGISTERED" ? "border-accent/60 bg-accent-soft/50" : "border-line bg-page/60"
                    )}
                  >
                    <div className="flex items-center gap-2 text-[13.5px] font-semibold">
                      <Users className="h-4 w-4 text-accent" /> Pre-Register (Live Student Portal)
                    </div>
                    <p className="mt-1 text-2xs text-muted">
                      Students see this event on NEMO-JUDGE, upload early, get warnings, and judges see the live participant list.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewMode("IMPORT_ONLY")}
                    className={cn(
                      "rounded-xl border p-3.5 text-left transition-colors",
                      newMode === "IMPORT_ONLY" ? "border-accent/60 bg-accent-soft/50" : "border-line bg-page/60"
                    )}
                  >
                    <div className="flex items-center gap-2 text-[13.5px] font-semibold">
                      <FileSpreadsheet className="h-4 w-4 text-accent" /> Judging Only (Upload Sheet)
                    </div>
                    <p className="mt-1 text-2xs text-muted">
                      Didn&apos;t register earlier? Upload a CSV/Excel sheet of participant repos directly in the dashboard and evaluate.
                    </p>
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[12.5px] font-medium text-muted">Hackathon name *</label>
                    <input className="input w-full" required placeholder="e.g. Campus AI Hack 2027" value={newName} onChange={(e) => setNewName(e.target.value)} />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12.5px] font-medium text-muted">Organizer name *</label>
                    <input className="input w-full" required placeholder="e.g. ACM Student Chapter" value={newOrganizer} onChange={(e) => setNewOrganizer(e.target.value)} />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[12.5px] font-medium text-muted">Hosting platform</label>
                    <Select
                      value={newPlatform}
                      onChange={(v) => setNewPlatform(v as HackathonPlatform)}
                      options={ALL_PLATFORMS.map((p) => ({ value: p, label: HACKATHON_PLATFORM_LABELS[p] }))}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12.5px] font-medium text-muted">Hosting site URL</label>
                    <input className="input w-full" placeholder="https://event.devpost.com" value={newPlatformUrl} onChange={(e) => setNewPlatformUrl(e.target.value)} />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12.5px] font-medium text-muted">Hosting deadline</label>
                    <input className="input w-full" type="datetime-local" value={newDeadline} onChange={(e) => setNewDeadline(e.target.value)} />
                  </div>
                </div>
                <p className="text-2xs text-faint">
                  Open/close control stays on your hosting site. NEMO-JUDGE automatically flags any submission uploaded after the deadline above as late.
                </p>

                <div>
                  <label className="mb-1 block text-[12.5px] font-medium text-muted">Evaluation checklist</label>
                  <Select
                    value={newProfileId}
                    onChange={setNewProfileId}
                    options={[
                      { value: "prof_nebius_nvidia_2026", label: "Hackathon (Nebius x NVIDIA — 15 checks)" },
                      { value: "prof_oss_readiness", label: "Open-source readiness (11 checks)" },
                    ]}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[12.5px] font-medium text-muted">Guidelines (one per line)</label>
                  <textarea
                    className="input min-h-[84px] w-full"
                    placeholder={"Public GitHub repo with MIT/Apache-2.0 license\nWorking demo link\n3-minute walkthrough video"}
                    value={newGuidelines}
                    onChange={(e) => setNewGuidelines(e.target.value)}
                  />
                </div>

                <div className="flex justify-end pt-1">
                  <Button type="submit" variant="primary" loading={registering}>
                    <Plus className="h-4 w-4" /> Register &amp; generate access codes
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}
      </main>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-line px-5 py-5 text-[12.5px] text-faint sm:px-10">
        <span>NEMO-JUDGE · MIT Licensed</span>
        <div className="flex flex-wrap items-center gap-5">
          <Link href="/support" className="hover:text-ink">Support</Link>
          <Link href="/privacy" className="hover:text-ink">Privacy Policy</Link>
          <a href="mailto:nemocustomcare@gmail.com" className="text-accent hover:underline">nemocustomcare@gmail.com</a>
        </div>
      </footer>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-page" />}>
      <LoginInner />
    </Suspense>
  );
}
