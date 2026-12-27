"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ExternalLink, FlaskConical, FolderGit2, Gavel, KeyRound, LayoutDashboard, ListChecks, LogOut, Menu, Scale, Search, Settings, Trophy, X } from "lucide-react";
import { Badge, Button, cn, CopyButton, Modal, useToast } from "./ui";
import { CommandPalette } from "./CommandPalette";

const NAV_GROUPS = [
  {
    label: "Workspace",
    items: [
      { name: "Overview", href: "/overview", icon: LayoutDashboard },
      { name: "Submissions", href: "/submissions", icon: FolderGit2 },
      { name: "Evaluation Workbench", href: "/evaluation", icon: Gavel },
      { name: "Leaderboard", href: "/leaderboard", icon: Trophy },
      { name: "Reproducibility Lab", href: "/reproducibility", icon: FlaskConical },
    ],
  },
  {
    label: "Configuration",
    items: [
      { name: "Requirements & Rubrics", href: "/requirements", icon: ListChecks },
      { name: "Settings", href: "/settings", icon: Settings },
    ],
  },
];

const REPO_URL = "https://github.com/revankarsushant46-cyber/NEMO-JUDGE";

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <img
        src="/logo-mark.png"
        alt="NEMO-JUDGE"
        width={28}
        height={28}
        className="h-7 w-7 shrink-0 object-contain drop-shadow-[0_0_10px_rgba(194,240,74,0.28)]"
      />
      <span className="font-mono text-[13.5px] font-semibold tracking-[0.06em] text-ink">NEMO-JUDGE</span>
    </span>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-5 px-2.5" aria-label="Main">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          <div className="mb-1.5 px-2.5 text-[10.5px] font-medium uppercase tracking-[0.11em] text-faint">{group.label}</div>
          <div className="flex flex-col gap-1">
            {group.items.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition-all duration-150",
                    active
                      ? "bg-accent-soft font-medium text-ink shadow-[inset_2px_0_0_#C2F04A,0_0_0_1px_rgba(194,240,74,0.18)]"
                      : "text-muted hover:bg-elevated/80 hover:text-ink"
                  )}
                >
                  <Icon className={cn("h-4 w-4 shrink-0 transition-colors", active ? "text-accent" : "text-faint group-hover:text-ink")} />
                  <span className="truncate">{item.name}</span>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

function Workspace() {
  const router = useRouter();
  const toast = useToast();
  const [portal, setPortal] = useState<{
    active: boolean;
    session: { role: string; displayName: string; hackathonId?: string } | null;
    hackathon: { id: string; name: string; hackathonCode?: string } | null;
  } | null>(null);
  const [accessOpen, setAccessOpen] = useState(false);
  const [codes, setCodes] = useState<{ hint: string; label?: string; status: string; usedBy?: string }[]>([]);
  const [newPin, setNewPin] = useState<string | null>(null);
  const [pinLabel, setPinLabel] = useState("");
  const [issuing, setIssuing] = useState(false);

  const loadPortal = useCallback(async () => {
    try {
      const r = await fetch("/api/auth/portal");
      if (r.ok) setPortal(await r.json());
    } catch {}
  }, []);

  useEffect(() => {
    loadPortal();
  }, [loadPortal]);

  async function openAccess() {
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

  async function issuePin() {
    setIssuing(true);
    try {
      const r = await fetch("/api/auth/judge-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: pinLabel.trim() || undefined }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        toast(d.error || "Could not issue code.", "bad");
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

  async function signOut() {
    await fetch("/api/auth/portal", { method: "DELETE" }).catch(() => null);
    router.push("/login");
  }

  const isOrganizer = portal?.session?.role === "organizer";

  return (
    <div className="space-y-2.5 p-3">
      <div className="rounded-xl border border-line bg-page/55 px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="label">{portal?.session?.role ? portal.session.role.toUpperCase() : "SESSION"}</div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent-soft px-2 py-0.5 text-[10px] font-medium text-accent">
            <span className="h-1.5 w-1.5 animate-pulseDot rounded-full bg-accent" aria-hidden />
            Live
          </span>
        </div>
        <div className="mt-1 truncate text-[12.5px] font-medium text-ink">
          {portal?.hackathon?.name || "Judge Workspace"}
        </div>
        <div className="truncate text-2xs text-muted">
          {portal?.session?.displayName || "No active hackathon"}
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {isOrganizer && (
            <button
              type="button"
              onClick={openAccess}
              className="inline-flex items-center gap-1 rounded-md border border-accent/35 bg-accent-soft px-2 py-1 text-[11px] font-medium text-accent hover:bg-accent/20"
            >
              <KeyRound className="h-3 w-3" /> Judge access
            </button>
          )}
          <button
            type="button"
            onClick={signOut}
            className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-1 text-[11px] text-faint transition-colors hover:border-line-strong hover:text-ink"
          >
            <LogOut className="h-3 w-3" /> Sign out
          </button>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-faint">
        <div className="flex items-center gap-2.5">
          <Link href="/support" className="transition-colors hover:text-ink">
            Support
          </Link>
          <Link href="/privacy" className="transition-colors hover:text-ink">
            Privacy
          </Link>
        </div>
        <div className="flex items-center gap-2.5">
          <a
            href={`${REPO_URL}/blob/main/LICENSE`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 transition-colors hover:text-ink"
          >
            <Scale className="h-3 w-3" /> MIT
          </a>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 transition-colors hover:text-ink"
          >
            GitHub <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      <Modal
        open={accessOpen}
        onClose={() => setAccessOpen(false)}
        title="2-Step Judge Access Control"
        footer={<Button variant="ghost" onClick={() => setAccessOpen(false)}>Close</Button>}
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-line bg-page p-3.5">
            <div className="label">Step 1 · Hackathon Code (reusable)</div>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <span className="font-mono text-[18px] font-semibold text-accent">{portal?.hackathon?.hackathonCode || "—"}</span>
              {portal?.hackathon?.hackathonCode && <CopyButton value={portal.hackathon.hackathonCode} label="Copy" />}
            </div>
          </div>

          <div className="space-y-2">
            <div className="label">Step 2 · Issue a One-Time Judge PIN</div>
            <div className="flex gap-2">
              <input
                className="input min-w-0 flex-1"
                placeholder="Judge label (optional, e.g. Dr. Mehta)"
                value={pinLabel}
                onChange={(e) => setPinLabel(e.target.value)}
              />
              <Button variant="primary" loading={issuing} onClick={issuePin}>
                Generate PIN
              </Button>
            </div>
            {newPin && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-ok/40 bg-ok/10 px-3 py-2">
                <span className="font-mono text-[16px] font-semibold text-ok">{newPin}</span>
                <CopyButton value={newPin} label="Copy PIN" />
              </div>
            )}
            <p className="text-2xs text-faint">Each PIN expires in 24h and is invalidated automatically as soon as one judge signs in with it.</p>
          </div>

          {codes.length > 0 && (
            <div className="max-h-40 space-y-1.5 overflow-auto border-t border-line pt-3">
              {codes.map((c, i) => (
                <div key={i} className="flex items-center justify-between text-[12px]">
                  <span className="font-mono text-muted">
                    {c.hint} {c.label ? `(${c.label})` : ""}
                  </span>
                  <div className="flex items-center gap-2">
                    {c.usedBy && <span className="text-2xs text-faint">{c.usedBy}</span>}
                    <Badge tone={c.status === "ACTIVE" ? "ok" : "neutral"}>{c.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="flex min-h-screen">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded focus:bg-accent focus:px-3 focus:py-1.5 focus:text-sm focus:font-medium focus:text-page"
      >
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between border-r border-line bg-surface/70 backdrop-blur-xl lg:flex">
        <div>
          <Link href="/" className="flex h-16 items-center border-b border-line px-4 transition-opacity hover:opacity-90">
            <Wordmark />
          </Link>
          <div className="px-2.5 pt-3">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-line bg-page/70 px-3 text-[12.5px] text-faint transition-colors hover:border-accent/40 hover:text-ink"
            >
              <span className="inline-flex items-center gap-2">
                <Search className="h-3.5 w-3.5" /> Quick jump…
              </span>
              <kbd className="pill-kbd">⌘K</kbd>
            </button>
          </div>
          <div className="py-4">
            <NavList />
          </div>
        </div>
        <Workspace />
      </aside>

      {/* Mobile top bar */}
      <div className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between border-b border-line bg-surface/85 px-4 backdrop-blur-xl lg:hidden">
        <Link href="/">
          <Wordmark />
        </Link>
        <div className="flex items-center gap-1">
          <button
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-subtle hover:text-ink"
            onClick={() => setPaletteOpen(true)}
            aria-label="Open command palette"
          >
            <Search className="h-4 w-4" />
          </button>
          <button
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-subtle hover:text-ink"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close navigation" : "Open navigation"}
            aria-expanded={open}
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="animate-fade fixed inset-0 top-14 z-50 flex flex-col justify-between overflow-y-auto border-t border-line bg-[#070907] py-4 shadow-2xl lg:hidden">
          <NavList onNavigate={() => setOpen(false)} />
          <Workspace />
        </div>
      )}

      <main id="main-content" className="min-w-0 flex-1 pt-14 lg:pt-0">
        {children}
      </main>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
