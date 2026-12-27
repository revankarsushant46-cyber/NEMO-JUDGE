"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ArrowRight, Code2, Gavel, KeyRound, ShieldCheck, Sparkles, Trophy, UserRound } from "lucide-react";
import { Wordmark } from "@/components/AppShell";
import { Badge, Button, cn, useToast } from "@/components/ui";
import { fetchJson } from "@/lib/format";
import { HACKATHON_PLATFORM_LABELS, HackathonPlatform } from "@/types";

type HackathonSummary = {
  id: string;
  name: string;
  platform: HackathonPlatform;
  status: "OPEN" | "JUDGING" | "CLOSED";
  criteriaCount: number;
  isSample?: boolean;
};

type SessionInfo = {
  authenticated: boolean;
  authEnabled: boolean;
  mode: "enforced" | "workspace-demo";
  role: string | null;
  displayName: string | null;
};

function LoginInner() {
  const router = useRouter();
  const toast = useToast();
  const [role, setRole] = useState<"participant" | "organizer">("participant");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedHackathon, setSelectedHackathon] = useState("");
  const [hackathons, setHackathons] = useState<HackathonSummary[]>([]);
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchJson<SessionInfo>("/api/auth/session")
      .then(setSession)
      .catch(() => null);
    fetchJson<{ hackathons: HackathonSummary[] }>("/api/hackathons")
      .then((d) => {
        setHackathons(d.hackathons || []);
        if (d.hackathons?.[0]) setSelectedHackathon(d.hackathons[0].id);
      })
      .catch(() => null);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: role,
          displayName: displayName.trim() || undefined,
          email: email.trim() || undefined,
          password: password || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || "Sign in failed.", "bad");
        return;
      }
      if (role === "participant") {
        toast("Signed in to Participant Mode.", "ok");
        const query = selectedHackathon ? `?hackathon=${encodeURIComponent(selectedHackathon)}` : "";
        router.push(`/participant${query}`);
      } else {
        toast("Signed in to Organizer Mode.", "ok");
        router.push("/hackathons");
      }
    } catch (err: any) {
      toast(err?.message || "Could not sign in.", "bad");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-page text-ink">
      <header className="border-b border-line bg-surface/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-8">
          <Link href="/">
            <Wordmark />
          </Link>
          <div className="flex items-center gap-3 text-[13px]">
            <Link href="/participant" className="text-muted transition-colors hover:text-ink">
              Participant portal
            </Link>
            <Link href="/overview" className="text-muted transition-colors hover:text-ink">
              Judge dashboard
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-8 sm:py-16">
        <div className="mb-8 text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent-soft px-3 py-1 text-[11.5px] font-medium text-accent">
            <Sparkles className="h-3.5 w-3.5" /> NEMO-JUDGE SaaS Workspace
          </div>
          <h1 className="mt-4 text-[34px] font-semibold tracking-tight sm:text-[44px]">Choose how you&apos;re joining</h1>
          <p className="mx-auto mt-2 max-w-xl text-[14.5px] text-muted">
            Participants pre-check their repo against event guidelines. Organizers register hackathons, import Excel/CSV sheets, audit submissions, and export results.
          </p>
        </div>

        <div className="mb-6 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setRole("participant")}
            className={cn(
              "rounded-2xl border p-5 text-left transition-all",
              role === "participant"
                ? "border-accent/60 bg-accent-soft/70 shadow-[0_0_0_1px_rgba(194,240,74,0.22)]"
                : "border-line bg-surface hover:border-line-strong"
            )}
          >
            <div className="flex items-center justify-between">
              <span className={cn("inline-flex h-10 w-10 items-center justify-center rounded-xl", role === "participant" ? "bg-accent text-page" : "bg-elevated text-muted")}>
                <Code2 className="h-5 w-5" />
              </span>
              {role === "participant" && <Badge tone="ok">Selected</Badge>}
            </div>
            <h2 className="mt-4 text-[17px] font-semibold">Participant Mode</h2>
            <p className="mt-1 text-[13px] text-muted">
              Pick a registered hackathon, link your GitHub / Devpost account, submit a repo, and get instant guideline warnings &amp; suggested fixes.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setRole("organizer")}
            className={cn(
              "rounded-2xl border p-5 text-left transition-all",
              role === "organizer"
                ? "border-accent/60 bg-accent-soft/70 shadow-[0_0_0_1px_rgba(194,240,74,0.22)]"
                : "border-line bg-surface hover:border-line-strong"
            )}
          >
            <div className="flex items-center justify-between">
              <span className={cn("inline-flex h-10 w-10 items-center justify-center rounded-xl", role === "organizer" ? "bg-accent text-page" : "bg-elevated text-muted")}>
                <Gavel className="h-5 w-5" />
              </span>
              {role === "organizer" && <Badge tone="ok">Selected</Badge>}
            </div>
            <h2 className="mt-4 text-[17px] font-semibold">Organizer / Judge Mode</h2>
            <p className="mt-1 text-[13px] text-muted">
              Register hackathons, upload Excel/CSV submission sheets, run automated Nemotron audits, review evidence, and export collective results.
            </p>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="rounded-2xl border border-line bg-surface p-6 shadow-xl">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
            <div className="flex items-center gap-2">
              {role === "participant" ? <UserRound className="h-4 w-4 text-accent" /> : <ShieldCheck className="h-4 w-4 text-accent" />}
              <h3 className="text-[15px] font-semibold">
                {role === "participant" ? "Enter Participant Workspace" : "Enter Organizer & Judge Dashboard"}
              </h3>
            </div>
            <Badge tone={session?.authEnabled ? "ok" : "neutral"}>
              {session?.authEnabled ? "Server auth enabled (HMAC)" : "Workspace demo mode"}
            </Badge>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[12.5px] font-medium text-muted" htmlFor="login-name">
                Display name
              </label>
              <input
                id="login-name"
                className="input w-full"
                placeholder={role === "participant" ? "e.g. Alex / Team Nova" : "e.g. Event Lead"}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[12.5px] font-medium text-muted" htmlFor="login-email">
                Email <span className="text-faint">(optional)</span>
              </label>
              <input
                id="login-email"
                type="email"
                className="input w-full"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          {role === "participant" && hackathons.length > 0 && (
            <div className="mt-4">
              <div className="mb-2 flex items-center gap-1.5 text-[12.5px] font-medium text-muted">
                <Trophy className="h-3.5 w-3.5 text-accent" /> Select your registered hackathon
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {hackathons.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => setSelectedHackathon(h.id)}
                    className={cn(
                      "rounded-xl border px-3.5 py-2.5 text-left transition-colors",
                      selectedHackathon === h.id ? "border-accent/60 bg-accent-soft/60" : "border-line bg-page/60 hover:border-line-strong"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[13px] font-medium text-ink">{h.name}</span>
                      <Badge tone={h.status === "OPEN" ? "ok" : "neutral"}>{HACKATHON_PLATFORM_LABELS[h.platform]}</Badge>
                    </div>
                    <div className="mt-1 text-2xs text-muted">
                      {h.criteriaCount} checks {h.isSample ? "· sample event" : ""}
                    </div>
                  </button>
                ))}
              </div>
              <p className="mt-2.5 text-2xs text-muted">
                After entering, you can verify your GitHub profile and link your Devpost, DoraHacks, Devfolio, or MLH account. Live third-party OAuth requires provider credentials on the server.
              </p>
            </div>
          )}

          {role === "organizer" && session?.authEnabled && (
            <div className="mt-4">
              <label className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-medium text-muted" htmlFor="login-password">
                <KeyRound className="h-3.5 w-3.5 text-accent" /> Organizer or Judge password
              </label>
              <input
                id="login-password"
                type="password"
                required
                className="input w-full"
                placeholder="Configured via NEMO_ORGANIZER_PASSWORD / NEMO_JUDGE_PASSWORD"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          )}

          {role === "organizer" && !session?.authEnabled && (
            <div className="mt-4 rounded-xl border border-line bg-page/60 px-3.5 py-2.5 text-[12.5px] text-muted">
              Server password auth is not enabled on this deployment (`NEMO_AUTH_SECRET` unset), so you can enter Organizer Mode directly to register hackathons, import Excel/CSV sheets, and run audits.
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <Link href="/" className="text-[13px] text-muted transition-colors hover:text-ink">
              ← Back to landing page
            </Link>
            <Button type="submit" variant="primary" loading={submitting}>
              {role === "participant" ? "Open Participant Portal" : "Open Organizer Hub"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </form>
      </main>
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
