"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { FlaskConical, FolderGit2, Gavel, LayoutDashboard, ListChecks, Menu, Settings, X } from "lucide-react";
import { cn } from "./ui";

const NAV = [
  { name: "Overview", href: "/overview", icon: LayoutDashboard },
  { name: "Submissions", href: "/submissions", icon: FolderGit2 },
  { name: "Evaluation Workbench", href: "/evaluation", icon: Gavel },
  { name: "Reproducibility Lab", href: "/reproducibility", icon: FlaskConical },
  { name: "Requirements & Rubrics", href: "/requirements", icon: ListChecks },
  { name: "Settings", href: "/settings", icon: Settings },
];

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden>
        <rect x="1" y="1" width="18" height="18" rx="4" fill="#C2F04A" />
        <path d="M6 14V6l8 8V6" stroke="#0A0C0A" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="font-mono text-[13px] font-semibold tracking-[0.04em] text-ink">NEMO-JUDGE</span>
    </span>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-0.5 px-2" aria-label="Main">
      {NAV.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-8 items-center gap-2.5 rounded px-2.5 text-[13px] transition-colors duration-150",
              active ? "bg-accent-soft font-medium text-ink shadow-[inset_2px_0_0_#C2F04A]" : "text-muted hover:bg-subtle/70 hover:text-ink"
            )}
          >
            <Icon className={cn("h-4 w-4", active ? "text-accent" : "text-faint")} />
            {item.name}
          </Link>
        );
      })}
    </nav>
  );
}

function Workspace() {
  return (
    <div className="mx-2 mb-3 rounded-md border border-line px-2.5 py-2">
      <div className="label">Workspace</div>
      <div className="mt-0.5 text-[13px] font-medium text-ink">Local workspace</div>
      <div className="text-2xs text-muted">Single-user · no sign-in yet</div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col justify-between border-r border-line bg-surface/60 backdrop-blur-xl lg:flex">
        <div>
          <Link href="/" className="flex h-14 items-center border-b border-line px-4">
            <Wordmark />
          </Link>
          <div className="py-3">
            <NavList />
          </div>
        </div>
        <Workspace />
      </aside>

      {/* Mobile top bar */}
      <div className="fixed inset-x-0 top-0 z-40 flex h-12 items-center justify-between border-b border-line bg-surface/80 px-4 backdrop-blur-xl lg:hidden">
        <Link href="/">
          <Wordmark />
        </Link>
        <button
          className="inline-flex h-8 w-8 items-center justify-center rounded text-muted hover:bg-subtle"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Close navigation" : "Open navigation"}
          aria-expanded={open}
        >
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 top-12 z-30 bg-page/95 py-3 backdrop-blur-xl lg:hidden">
          <NavList onNavigate={() => setOpen(false)} />
          <div className="mt-4">
            <Workspace />
          </div>
        </div>
      )}

      <main className="min-w-0 flex-1 pt-12 lg:pt-0">{children}</main>
    </div>
  );
}
