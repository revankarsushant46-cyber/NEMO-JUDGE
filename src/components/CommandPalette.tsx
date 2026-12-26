"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  FlaskConical,
  FolderGit2,
  Gavel,
  LayoutDashboard,
  ListChecks,
  Plus,
  Search,
  Settings,
  Trophy,
} from "lucide-react";
import { Submission } from "@/types";
import { fetchJson } from "@/lib/format";
import { cn, DemoBadge } from "./ui";

type CommandItem = {
  id: string;
  group: string;
  label: string;
  subtitle?: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  isDemo?: boolean;
};

const STATIC_COMMANDS: CommandItem[] = [
  { id: "new-repo", group: "Quick actions", label: "Add repository to audit", subtitle: "Paste a public GitHub URL", href: "/submissions?new=1", icon: Plus },
  { id: "nav-overview", group: "Navigate", label: "Overview", subtitle: "Workspace metrics and breakdown", href: "/overview", icon: LayoutDashboard },
  { id: "nav-submissions", group: "Navigate", label: "Submissions", subtitle: "Browse and filter repositories", href: "/submissions", icon: FolderGit2 },
  { id: "nav-eval", group: "Navigate", label: "Evaluation Workbench", subtitle: "Score rubrics and review findings", href: "/evaluation", icon: Gavel },
  { id: "nav-leaderboard", group: "Navigate", label: "Leaderboard & Compare", subtitle: "Rank and compare submissions side by side", href: "/leaderboard", icon: Trophy },
  { id: "nav-repro", group: "Navigate", label: "Reproducibility Lab", subtitle: "Detected build & test plans", href: "/reproducibility", icon: FlaskConical },
  { id: "nav-reqs", group: "Navigate", label: "Requirements & Rubrics", subtitle: "Versioned checklist configuration", href: "/requirements", icon: ListChecks },
  { id: "nav-settings", group: "Navigate", label: "Settings", subtitle: "Nebius Nemotron & GitHub status", href: "/settings", icon: Settings },
];

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [subs, setSubs] = useState<Submission[]>([]);
  const [cursor, setCursor] = useState(0);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setCursor(0);
    setTimeout(() => inputRef.current?.focus(), 20);
    fetchJson<{ submissions: Submission[] }>("/api/submissions")
      .then((d) => setSubs(d.submissions || []))
      .catch(() => {});
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const repoItems: CommandItem[] = subs.map((s) => ({
      id: `sub-${s.id}`,
      group: "Repositories",
      label: s.name,
      subtitle: `${s.owner}/${s.repo}`,
      href: `/submissions/${s.id}`,
      icon: FolderGit2,
      isDemo: s.isDemo,
    }));
    const all = [...STATIC_COMMANDS, ...repoItems];
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter((i) => i.label.toLowerCase().includes(q) || (i.subtitle || "").toLowerCase().includes(q) || i.group.toLowerCase().includes(q));
  }, [subs, query]);

  useEffect(() => {
    setCursor(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowDown") {
        e.preventDefault();
        setCursor((c) => (items.length ? (c + 1) % items.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setCursor((c) => (items.length ? (c - 1 + items.length) % items.length : 0));
      } else if (e.key === "Enter" && items[cursor]) {
        e.preventDefault();
        router.push(items[cursor].href);
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, items, cursor, router, onClose]);

  if (!open) return null;

  const groups = Array.from(new Set(items.map((i) => i.group)));

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center p-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Command palette">
      <div className="animate-fade absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="animate-scaleIn relative w-full max-w-xl overflow-hidden rounded-xl border border-line-strong bg-surface/95 shadow-pop backdrop-blur-xl">
        <div className="edge-beam" />
        <div className="flex items-center gap-2.5 border-b border-line px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-accent" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a page, action, or repository…"
            className="w-full bg-transparent text-[14px] text-ink placeholder:text-faint focus:outline-none"
          />
          <kbd className="pill-kbd">ESC</kbd>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2">
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-[13px] text-muted">No matches for &ldquo;{query}&rdquo;.</p>
          ) : (
            groups.map((group) => (
              <div key={group} className="mb-2 last:mb-0">
                <div className="px-2.5 py-1.5 text-[10.5px] font-medium uppercase tracking-[0.1em] text-faint">{group}</div>
                {items
                  .map((item, idx) => ({ item, idx }))
                  .filter(({ item }) => item.group === group)
                  .map(({ item, idx }) => {
                    const Icon = item.icon;
                    const active = idx === cursor;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setCursor(idx)}
                        onClick={() => {
                          router.push(item.href);
                          onClose();
                        }}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors",
                          active ? "bg-accent-soft/85 text-ink shadow-[inset_2px_0_0_#C2F04A]" : "text-muted hover:bg-subtle/60"
                        )}
                      >
                        <Icon className={cn("h-4 w-4 shrink-0", active ? "text-accent" : "text-faint")} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-[13.5px] font-medium text-ink">
                            <span className="truncate">{item.label}</span>
                            {item.isDemo && <DemoBadge />}
                          </div>
                          {item.subtitle && <div className="mono truncate text-[11.5px] text-faint">{item.subtitle}</div>}
                        </div>
                        {active && <ArrowRight className="h-3.5 w-3.5 shrink-0 text-accent" />}
                      </button>
                    );
                  })}
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-line bg-elevated/50 px-4 py-2 text-[11px] text-faint">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1"><kbd className="pill-kbd">↑↓</kbd> navigate</span>
            <span className="inline-flex items-center gap-1"><kbd className="pill-kbd">↵</kbd> open</span>
          </div>
          <span className="font-mono text-accent/80">NEMO-JUDGE</span>
        </div>
      </div>
    </div>
  );
}
