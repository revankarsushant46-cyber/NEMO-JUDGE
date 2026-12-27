"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Code2, ExternalLink, FlaskConical, FolderGit2, Gavel, LayoutDashboard, ListChecks, Menu, Scale, Search, Settings, Trophy, X } from "lucide-react";
import { cn } from "./ui";
import { CommandPalette } from "./CommandPalette";

const NAV_GROUPS = [
  {
    label: "Workspace",
    items: [
      { name: "Overview", href: "/overview", icon: LayoutDashboard },
      { name: "Hackathons", href: "/hackathons", icon: Trophy },
      { name: "Submissions", href: "/submissions", icon: FolderGit2 },
      { name: "Evaluation Workbench", href: "/evaluation", icon: Gavel },
      { name: "Leaderboard", href: "/leaderboard", icon: Scale },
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
  return (
    <div className="space-y-2.5 p-3">
      <div className="rounded-xl border border-line bg-page/55 px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="label">Workspace</div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent-soft px-2 py-0.5 text-[10px] font-medium text-accent">
            <span className="h-1.5 w-1.5 animate-pulseDot rounded-full bg-accent" aria-hidden />
            Live
          </span>
        </div>
        <div className="mt-1 text-[12.5px] font-medium text-ink">Organizer Dashboard</div>
        <div className="text-2xs text-muted">Multi-hackathon · SaaS modes</div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <Link
            href="/participant"
            className="inline-flex items-center gap-1 rounded-md border border-line bg-elevated px-2 py-1 text-[11px] font-medium text-muted transition-colors hover:border-accent/40 hover:text-ink"
          >
            <Code2 className="h-3 w-3" /> Participant
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-1 text-[11px] text-faint transition-colors hover:border-line-strong hover:text-ink"
          >
            Switch role
          </Link>
        </div>
      </div>
      <div className="flex items-center justify-between px-1 text-[11px] text-faint">
        <a
          href={`${REPO_URL}/blob/main/LICENSE`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 transition-colors hover:text-ink"
        >
          <Scale className="h-3 w-3" /> MIT License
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
