"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Activity, Bot, CheckCircle2, Github, KeyRound, LifeBuoy, Server, ShieldCheck, UserRound, XCircle } from "lucide-react";
import { fetchJson } from "@/lib/format";
import { Badge, Button, CopyButton, ErrorState, Modal, PageHeader, Section, Skeleton, useReviewerName, useToast } from "@/components/ui";

type Health = {
  ok: boolean;
  status: string;
  uptimeSeconds: number;
  submissionsCount: number;
  realSubmissionsCount: number;
  storage?: { mode: "postgres" | "json-file"; configuredUrl: boolean; dataDir: string; ephemeralWarning: boolean };
  aiConfigured: boolean;
  githubTokenConfigured: boolean;
};

type Status = {
  ai: { configured: boolean; provider?: string; baseUrl: string; model: string; promptVersion: string; limits: Record<string, number> };
  github: { tokenConfigured: boolean };
  runner: { runnerConfigured: boolean; reason: string };
};

type TestResult = { connected: boolean; message?: string; latencyMs?: number; responseId?: string; totalTokens?: number; model: string };

export default function SettingsPage() {
  const toast = useToast();
  const [status, setStatus] = useState<Status | null>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [test, setTest] = useState<TestResult | null>(null);
  const [reviewer, setReviewer] = useReviewerName();
  const [portal, setPortal] = useState<{
    active: boolean;
    session: { role: string; displayName: string; hackathonId?: string } | null;
    hackathon: { id: string; name: string; hackathonCode?: string; isSample?: boolean } | null;
  } | null>(null);
  const [accessOpen, setAccessOpen] = useState(false);
  const [codes, setCodes] = useState<{ hint: string; label?: string; status: string; usedBy?: string; expiresAt?: string }[]>([]);
  const [pinLabel, setPinLabel] = useState("");
  const [newPin, setNewPin] = useState<string | null>(null);
  const [issuing, setIssuing] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [s, h, p] = await Promise.all([
        fetchJson<Status>("/api/ai/status"),
        fetchJson<Health>("/api/health").catch(() => null),
        fetchJson<any>("/api/auth/portal").catch(() => null),
      ]);
      setStatus(s);
      setHealth(h);
      setPortal(p);
    } catch (err: any) {
      setError(err.message);
    }
  }, []);

  async function openJudgeAccess() {
    setAccessOpen(true);
    setNewPin(null);
    try {
      const r = await fetch("/api/auth/judge-code");
      if (r.ok) {
        const d = await r.json();
        setCodes(d.codes || []);
      }
    } catch {}
  }

  async function generatePin() {
    setIssuing(true);
    try {
      const r = await fetch("/api/auth/judge-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: pinLabel.trim() || undefined }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        toast(d.error || "Sign in with your Organizer Master Secret to issue Judge PINs.", "bad");
        return;
      }
      setNewPin(d.oneTimePin);
      setPinLabel("");
      toast("One-time Judge PIN generated.", "ok");
      const list = await fetch("/api/auth/judge-code");
      if (list.ok) setCodes((await list.json()).codes || []);
    } finally {
      setIssuing(false);
    }
  }
  useEffect(() => {
    load();
  }, [load]);

  async function runTest() {
    setTesting(true);
    try {
      const r = await fetchJson<TestResult>("/api/ai/test-connection", { method: "POST" });
      setTest(r);
      toast(r.connected ? "Nemotron responded." : r.message || "Connection failed.", r.connected ? "ok" : "bad");
    } catch (err: any) {
      toast(err.message, "bad");
    } finally {
      setTesting(false);
    }
  }

  const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div className="grid grid-cols-[150px_1fr] gap-3 py-1.5 text-[13px]">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
  const Yes = ({ ok, yes, no }: { ok: boolean; yes: string; no: string }) =>
    ok ? (
      <Badge tone="ok">
        <CheckCircle2 className="h-3 w-3" /> {yes}
      </Badge>
    ) : (
      <Badge tone="warn">
        <XCircle className="h-3 w-3" /> {no}
      </Badge>
    );

  return (
    <div className="pb-16">
      <PageHeader art="settings" title="Settings" description="Configuration status for this deployment. Secret values are never sent to the browser." />
      <div className="w-full space-y-4 px-4 pt-5 sm:px-8">
        {error && <ErrorState message={error} onRetry={load} />}
        {!status && !error && <Skeleton className="h-48" />}
        {status && (
          <>
            <Section
              title={
                <span className="inline-flex items-center gap-1.5">
                  <Bot className="h-4 w-4 text-faint" /> AI provider ·{" "}
                  {status.ai.provider === "nvidia-build"
                    ? "NVIDIA Nemotron on NVIDIA Build API"
                    : status.ai.provider === "nebius-token-factory"
                      ? "NVIDIA Nemotron on Nebius Token Factory"
                      : "NVIDIA Build API / Nebius Token Factory"}
                </span>
              }
            >
              <dl className="px-4 py-2">
                <Row label="API key">
                  <Yes ok={status.ai.configured} yes="Configured (server-side)" no="Not configured" />
                </Row>
                <Row label="Endpoint">
                  <span className="mono break-all">{status.ai.baseUrl}</span>
                </Row>
                <Row label="Model">
                  <span className="mono">{status.ai.model}</span>
                </Row>
                <Row label="Prompt version">
                  <span className="mono">{status.ai.promptVersion}</span>
                </Row>
                <Row label="Limits per audit">
                  {status.ai.limits.maxCalls} model calls · {status.ai.limits.timeoutMs / 1000}s timeout · {status.ai.limits.maxOutputTokens} output tokens ·{" "}
                  {Math.round(status.ai.limits.maxContextChars / 1000)}k chars of evidence
                </Row>
              </dl>
              <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3">
                <Button onClick={runTest} loading={testing} disabled={!status.ai.configured} title={!status.ai.configured ? "Set NVIDIA_API_KEY or NEBIUS_API_KEY on the server first." : undefined}>
                  Test connection
                </Button>
                {!status.ai.configured && <span className="text-[13px] text-muted">Set NVIDIA_API_KEY or NEBIUS_API_KEY in the server environment to enable AI analysis.</span>}
                {test && (
                  <span className="text-[13px]">
                    {test.connected ? (
                      <span className="text-ok">
                        Connected · {test.latencyMs} ms{test.totalTokens ? ` · ${test.totalTokens} tokens` : ""}
                        {test.responseId && <span className="mono ml-1 text-[11.5px] text-muted">({test.responseId})</span>}
                      </span>
                    ) : (
                      <span className="text-bad">{test.message}</span>
                    )}
                  </span>
                )}
              </div>
            </Section>

            <Section title={<span className="inline-flex items-center gap-1.5"><Github className="h-4 w-4 text-faint" /> Repository provider · GitHub</span>}>
              <dl className="px-4 py-2">
                <Row label="Access">Public repositories via the GitHub REST API</Row>
                <Row label="Token">
                  <Yes ok={status.github.tokenConfigured} yes="GITHUB_TOKEN set (5,000 requests/h)" no="No token (60 requests/h)" />
                </Row>
                <Row label="Private repos">Not supported yet. Planned via GitHub OAuth with read-only scopes.</Row>
              </dl>
            </Section>

            <Section title={<span className="inline-flex items-center gap-1.5"><Server className="h-4 w-4 text-faint" /> Execution environment</span>}>
              <dl className="px-4 py-2">
                <Row label="Isolated runner">
                  <Yes ok={status.runner.runnerConfigured} yes="Configured" no="Not configured" />
                </Row>
                <Row label="Policy">{status.runner.reason}</Row>
              </dl>
            </Section>

            <Section title={<span className="inline-flex items-center gap-1.5"><Activity className="h-4 w-4 text-faint" /> Deployment health</span>}>
              <dl className="px-4 py-2">
                <Row label="Status">
                  <Yes ok={Boolean(health?.ok)} yes="Healthy" no="Degraded" />
                </Row>
                {health && (
                  <>
                    <Row label="Uptime">
                      <span className="mono">{Math.floor(health.uptimeSeconds / 60)}m {health.uptimeSeconds % 60}s</span>
                    </Row>
                    <Row label="Submissions">
                      {health.realSubmissionsCount} real · {health.submissionsCount} total (including demo)
                    </Row>
                    {health.storage && (
                      <Row label="Storage">
                        <Badge tone={health.storage.mode === "postgres" ? "ok" : health.storage.ephemeralWarning ? "warn" : "neutral"}>
                          {health.storage.mode === "postgres" ? "PostgreSQL (persistent)" : `JSON file (${health.storage.dataDir})`}
                        </Badge>
                        {health.storage.ephemeralWarning && (
                          <span className="ml-2 text-2xs text-warn">Ephemeral on serverless — set DATABASE_URL (Neon Postgres).</span>
                        )}
                      </Row>
                    )}
                  </>
                )}
                <Row label="Healthcheck">
                  <span className="inline-flex items-center gap-2">
                    <code className="mono rounded bg-subtle px-2 py-0.5 text-[12px]">/api/health</code>
                    <CopyButton value="/api/health" label="Copy" />
                  </span>
                </Row>
              </dl>
            </Section>

            <Section
              title={
                <span className="inline-flex items-center gap-1.5">
                  <KeyRound className="h-4 w-4 text-accent" /> 2-Step Judge Access Control
                </span>
              }
            >
              <dl className="px-4 py-2">
                <Row label="Active event">
                  <span className="font-medium text-ink">{portal?.hackathon?.name || "Nebius x NVIDIA Global AI Hackathon 2026"}</span>
                </Row>
                <Row label="Hackathon Code">
                  <span className="inline-flex items-center gap-2">
                    <code className="mono rounded bg-subtle px-2.5 py-0.5 text-[13px] font-semibold text-accent">
                      {portal?.hackathon?.hackathonCode || "—"}
                    </code>
                    {portal?.hackathon?.hackathonCode && <CopyButton value={portal.hackathon.hackathonCode} label="Copy" />}
                  </span>
                </Row>
                <Row label="Role">
                  <Badge tone={portal?.session?.role === "organizer" ? "ok" : "neutral"}>
                    {portal?.session?.role ? portal.session.role.toUpperCase() : "DEMO SHOWCASE"}
                  </Badge>
                </Row>
              </dl>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
                <span className="text-[12.5px] text-muted">
                  Issue single-use Step-2 Judge PINs in a spacious full-screen window.
                </span>
                <Button variant="primary" onClick={openJudgeAccess}>
                  <KeyRound className="h-3.5 w-3.5" /> Open Judge Access Manager
                </Button>
              </div>
            </Section>

            <Section title={<span className="inline-flex items-center gap-1.5"><UserRound className="h-4 w-4 text-faint" /> Access & identity</span>}>
              <dl className="px-4 py-2">
                <Row label="Authentication">Not implemented. This is a single local workspace; anyone with the URL can view and review.</Row>
                <Row label="Roles">Participant, judge and organizer roles are planned with server-side checks.</Row>
                <Row label="Reviewer name">
                  <input className="input max-w-xs" value={reviewer} onChange={(e) => setReviewer(e.target.value)} placeholder="Your name" />
                  <p className="mt-1 text-2xs text-muted">Stored in this browser only. It is self-declared and recorded as such in the audit trail.</p>
                </Row>
              </dl>
            </Section>

            <Section title={<span className="inline-flex items-center gap-1.5"><LifeBuoy className="h-4 w-4 text-faint" /> Support &amp; Privacy</span>}>
              <dl className="px-4 py-2">
                <Row label="Customer care">
                  <a href="mailto:nemocustomcare@gmail.com" className="font-mono text-accent hover:underline">
                    nemocustomcare@gmail.com
                  </a>
                </Row>
                <Row label="Help &amp; policies">
                  <span className="inline-flex flex-wrap items-center gap-4">
                    <Link href="/support" className="inline-flex items-center gap-1 text-accent hover:underline">
                      <LifeBuoy className="h-3.5 w-3.5" /> Customer Support Center
                    </Link>
                    <Link href="/privacy" className="inline-flex items-center gap-1 text-accent hover:underline">
                      <ShieldCheck className="h-3.5 w-3.5" /> Privacy Policy
                    </Link>
                  </span>
                </Row>
              </dl>
            </Section>
          </>
        )}
      </div>

      <Modal
        open={accessOpen}
        onClose={() => setAccessOpen(false)}
        title="2-Step Judge Access Control"
        size="xl"
        footer={<Button variant="ghost" onClick={() => setAccessOpen(false)}>Close</Button>}
      >
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-line bg-page p-4">
              <div className="label">Active Hackathon</div>
              <div className="mt-1.5 text-[15px] font-semibold text-ink">
                {portal?.hackathon?.name || "Nebius x NVIDIA Global AI Hackathon 2026"}
              </div>
              <div className="mt-1 text-2xs text-muted">
                {portal?.hackathon?.isSample ? "Default demo showcase (Step-2 preview: DEMO-JUDGE)" : "Organizer-registered event"}
              </div>
            </div>
            <div className="rounded-xl border border-accent/30 bg-page p-4">
              <div className="label">Step 1 · Hackathon Code (reusable)</div>
              <div className="mt-2 flex items-center justify-between gap-3">
                <span className="font-mono text-[24px] font-semibold tracking-wider text-accent">
                  {portal?.hackathon?.hackathonCode || "—"}
                </span>
                {portal?.hackathon?.hackathonCode && <CopyButton value={portal.hackathon.hackathonCode} label="Copy Code" />}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-page/60 p-4 space-y-3">
            <div className="label">Step 2 · Issue a One-Time Judge PIN</div>
            <div className="flex flex-wrap gap-3">
              <input
                className="input min-w-[220px] flex-1"
                placeholder="Judge name or label (optional, e.g. Dr. Mehta)"
                value={pinLabel}
                onChange={(e) => setPinLabel(e.target.value)}
              />
              <Button variant="primary" loading={issuing} onClick={generatePin}>
                <KeyRound className="h-3.5 w-3.5" /> Generate One-Time PIN
              </Button>
            </div>
            {newPin && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ok/40 bg-ok/10 px-4 py-3">
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wider text-ok">Share this PIN once (24h expiry)</div>
                  <div className="font-mono text-[22px] font-semibold tracking-wider text-ok">{newPin}</div>
                </div>
                <CopyButton value={newPin} label="Copy PIN" />
              </div>
            )}
            <p className="text-[12.5px] text-muted">
              Each Step-2 PIN is stored as a SHA-256 hash only, expires after 24 hours, and invalidates immediately as soon as one judge signs in with it.
            </p>
          </div>

          <div>
            <div className="label mb-2">Issued Codes ({codes.length})</div>
            {codes.length === 0 ? (
              <p className="rounded-xl border border-line bg-page/40 px-4 py-5 text-center text-[13px] text-faint">
                No one-time Judge PINs issued yet for this event.
              </p>
            ) : (
              <div className="max-h-56 overflow-auto rounded-xl border border-line bg-page/40">
                <table className="w-full text-left text-[12.5px]">
                  <thead className="border-b border-line text-faint">
                    <tr>
                      <th className="px-4 py-2">Code Hint</th>
                      <th className="px-4 py-2">Label</th>
                      <th className="px-4 py-2">Used By</th>
                      <th className="px-4 py-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {codes.map((c, i) => (
                      <tr key={i}>
                        <td className="px-4 py-2 font-mono text-ink">{c.hint}</td>
                        <td className="px-4 py-2 text-muted">{c.label || "—"}</td>
                        <td className="px-4 py-2 text-muted">{c.usedBy || "—"}</td>
                        <td className="px-4 py-2 text-right">
                          <Badge tone={c.status === "ACTIVE" ? "ok" : "neutral"}>{c.status}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
