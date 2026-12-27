"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FlaskConical,
  FolderGit2,
  Gavel,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Plus,
  Scale,
  Search,
  Settings,
  Trophy,
  X,
} from "lucide-react";
import { Badge, Button, cn, Modal, useToast } from "./ui";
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

type JoinedHackathon = {
  id: string;
  name: string;
  platform: string;
  isSample?: boolean;
  deadlinePassed?: boolean;
};

type PortalState = {
  active: boolean;
  isDefaultDemo?: boolean;
  session: { role: string; displayName: string; hackathonId?: string } | null;
  hackathon: { id: string; name: string; hackathonCode?: string } | null;
  joinedHackathons?: JoinedHackathon[];
};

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

function EvaluationsSection({
  portal,
  onRefresh,
  onNavigate,
}: {
  portal: PortalState | null;
  onRefresh: () => void;
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [expanded, setExpanded] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [hackCode, setHackCode] = useState("");
  const [pin, setPin] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [verifiedName, setVerifiedName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const list = portal?.joinedHackathons || [];
  const activeId = portal?.hackathon?.id;

  async function switchTo(id: string) {
    if (id === activeId) {
      onNavigate?.();
      return;
    }
    try {
      const r = await fetch("/api/auth/switch-hackathon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hackathonId: id }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        toast(d.error || "Could not switch hackathon.", "bad");
        return;
      }
      toast(`Switched to ${d.name}.`, "ok");
      onRefresh();
      onNavigate?.();
      router.refresh();
    } catch {
      toast("Network error switching hackathon.", "bad");
    }
  }

  async function verifyCode() {
    setBusy(true);
    try {
      const r = await fetch("/api/auth/verify-hackathon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hackathonCode: hackCode.trim() }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        toast(d.error || "Hackathon code not found.", "bad");
        return;
      }
      setVerifiedName(d.hackathon.name);
      setDisplayName(portal?.session?.displayName && portal.session.displayName !== "Demo Showcase" ? portal.session.displayName : "");
    } finally {
      setBusy(false);
    }
  }

  async function joinHackathon(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await fetch("/api/auth/enter-hackathon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hackathonCode: hackCode.trim(),
          accessCode: pin.trim(),
          displayName: displayName.trim() || portal?.session?.displayName || "Judge",
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        toast(d.error || "Verification failed.", "bad");
        return;
      }
      toast(`Added "${d.hackathonName}" to your evaluations.`, "ok");
      setAddOpen(false);
      setHackCode("");
      setPin("");
      setVerifiedName(null);
      onRefresh();
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-5 px-2.5">
      <div className="mb-1.5 flex items-center justify-between px-2.5">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1 text-[10.5px] font-medium uppercase tracking-[0.11em] text-faint transition-colors hover:text-ink"
          aria-expanded={expanded}
        >
          {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          Evaluations ({list.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setAddOpen(true);
            setVerifiedName(null);
            setHackCode("");
            setPin("");
          }}
          className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10.5px] font-medium text-accent transition-colors hover:bg-accent-soft"
          title="Add another hackathon to this session"
        >
          <Plus className="h-3 w-3" /> Add
        </button>
      </div>

      {expanded && (
        <div className="max-h-36 space-y-1 overflow-y-auto pr-0.5">
          {list.map((h) => {
            const active = h.id === activeId;
            return (
              <button
                key={h.id}
                type="button"
                onClick={() => switchTo(h.id)}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12px] transition-colors",
                  active
                    ? "bg-accent-soft/80 font-medium text-ink shadow-[inset_2px_0_0_#C2F04A]"
                    : "text-muted hover:bg-elevated/80 hover:text-ink"
                )}
              >
                <span className="truncate">{h.name}</span>
                {h.isSample && (
                  <span className="shrink-0 rounded bg-elevated px-1.5 py-0.5 text-[9.5px] uppercase tracking-wider text-faint">
                    Demo
                  </span>
                )}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setAddOpen(true);
              setVerifiedName(null);
              setHackCode("");
              setPin("");
            }}
            className="flex w-full items-center gap-1.5 rounded-lg border border-dashed border-line px-2.5 py-1.5 text-[11.5px] text-faint transition-colors hover:border-accent/40 hover:text-ink"
          >
            <Plus className="h-3 w-3" /> Add hackathon
          </button>
        </div>
      )}

      <Modal
        open={addOpen}
        onClose={() => !busy && setAddOpen(false)}
        title="Add another hackathon to your session"
        footer={
          <div className="flex w-full items-center justify-between">
            <Link href="/login" onClick={() => setAddOpen(false)} className="text-[12.5px] text-accent hover:underline">
              Register a new hackathon →
            </Link>
            <Button variant="ghost" onClick={() => setAddOpen(false)} disabled={busy}>
              Cancel
            </Button>
          </div>
        }
      >
        {!verifiedName ? (
          <div className="space-y-4">
            <p className="text-[13px] text-muted">
              Enter the Step-1 <strong>Hackathon Code</strong> to join another event alongside your current evaluations — no need to sign out.
            </p>
            <input
              className="input w-full font-mono uppercase tracking-wider"
              placeholder="e.g. NEMO-OA26"
              value={hackCode}
              onChange={(e) => setHackCode(e.target.value.toUpperCase())}
            />
            <div className="flex justify-end">
              <Button variant="primary" loading={busy} disabled={!hackCode.trim()} onClick={verifyCode}>
                Verify code
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={joinHackathon} className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-accent/35 bg-accent-soft/50 px-3.5 py-2.5 text-[13px]">
              <span className="font-medium text-ink">{verifiedName}</span>
              <Badge tone="ok">Step 2</Badge>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                className="input w-full"
                placeholder="Your judge name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
              <input
                required
                type="password"
                className="input w-full font-mono"
                placeholder="One-time PIN / DEMO-JUDGE"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setVerifiedName(null)}>
                Back
              </Button>
              <Button type="submit" variant="primary" loading={busy}>
                Join evaluation
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

function Workspace({ portal }: { portal: PortalState | null }) {
  const router = useRouter();

  async function signOut() {
    await fetch("/api/auth/portal", { method: "DELETE" }).catch(() => null);
    router.push("/login");
  }

  return (
    <div className="space-y-2.5 p-3">
      <div className="rounded-xl border border-line bg-page/55 px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="label">{portal?.isDefaultDemo ? "DEMO SHOWCASE" : (portal?.session?.role || "SESSION").toUpperCase()}</div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent-soft px-2 py-0.5 text-[10px] font-medium text-accent">
            <span className="h-1.5 w-1.5 animate-pulseDot rounded-full bg-accent" aria-hidden />
            Live
          </span>
        </div>
        <div className="mt-1 truncate text-[12.5px] font-medium text-ink">
          {portal?.hackathon?.name || "Nebius x NVIDIA Global AI Hackathon 2026"}
        </div>
        <div className="truncate text-2xs text-muted">
          {portal?.session?.displayName || "Demo Showcase"}
        </div>
        <button
          type="button"
          onClick={signOut}
          className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-line bg-elevated/70 px-2.5 py-1.5 text-[11.5px] font-medium text-muted transition-colors hover:border-bad/40 hover:text-bad"
        >
          <LogOut className="h-3.5 w-3.5" /> Sign out
        </button>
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
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [portal, setPortal] = useState<PortalState | null>(null);
  const pathname = usePathname();

  const loadPortal = useCallback(async () => {
    try {
      const r = await fetch("/api/auth/portal");
      if (r.ok) setPortal(await r.json());
    } catch {}
  }, []);

  useEffect(() => {
    loadPortal();
  }, [loadPortal, pathname]);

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

      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between overflow-y-auto border-r border-line bg-surface/70 backdrop-blur-xl lg:flex">
        <div className="flex min-h-0 flex-1 flex-col">
          <Link href="/" className="flex h-16 shrink-0 items-center border-b border-line px-4 transition-opacity hover:opacity-90">
            <Wordmark />
          </Link>
          <div className="shrink-0 px-2.5 pt-3">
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
          <div className="min-h-0 flex-1 overflow-y-auto py-4">
            <NavList />
            <EvaluationsSection portal={portal} onRefresh={loadPortal} />
          </div>
        </div>
        <Workspace portal={portal} />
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
          <div>
            <NavList onNavigate={() => setOpen(false)} />
            <EvaluationsSection portal={portal} onRefresh={loadPortal} onNavigate={() => setOpen(false)} />
          </div>
          <Workspace portal={portal} />
        </div>
      )}

      <main id="main-content" className="min-w-0 flex-1 pt-14 lg:pt-0">
        {children}
      </main>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
