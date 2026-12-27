"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Check, CheckCircle2, CircleDashed, CircleSlash, Copy, HelpCircle, Loader2, MinusCircle, X, XCircle } from "lucide-react";
import { clsx } from "clsx";
import { FindingSeverity, FindingStatus, VerificationMethod } from "@/types";
import { METHOD_META, STATUS_META, Tone } from "@/lib/format";
import { HeaderArtVariant, PageHeaderArt } from "./PageHeaderArt";

export const cn = clsx;

/* ---------- Buttons ---------- */

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
const buttonBase =
  "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50";
const buttonVariants: Record<ButtonVariant, string> = {
  primary: "border border-accent bg-accent text-page hover:border-accent-hover hover:bg-accent-hover hover:shadow-[0_0_20px_-4px_rgba(194,240,74,0.45)]",
  secondary: "border border-line bg-surface text-ink hover:border-line-strong hover:bg-subtle",
  ghost: "border border-transparent text-muted hover:bg-subtle hover:text-ink",
  danger: "border border-line bg-surface text-bad hover:border-bad/40 hover:bg-bad-soft",
};
const buttonSizes = { sm: "h-8 px-2.5 text-[13px]", md: "h-9 px-3.5 text-sm" };

export function Button({
  variant = "secondary",
  size = "md",
  loading,
  className,
  children,
  disabled,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: "sm" | "md"; loading?: boolean }) {
  return (
    <button
      className={cn(buttonBase, buttonVariants[variant], buttonSizes[size], className)}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function LinkButton({
  href,
  variant = "secondary",
  size = "md",
  className,
  children,
  external,
}: {
  href: string;
  variant?: ButtonVariant;
  size?: "sm" | "md";
  className?: string;
  children: React.ReactNode;
  external?: boolean;
}) {
  const cls = cn(buttonBase, buttonVariants[variant], buttonSizes[size], className);
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={cls}>
      {children}
    </Link>
  );
}

/* ---------- Badges ---------- */

const toneClasses: Record<Tone, string> = {
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
  neutral: "bg-neutral-soft text-neutral",
  accent: "bg-accent-soft text-accent-ink",
};

export function Badge({ tone = "neutral", children, title, className }: { tone?: Tone; children: React.ReactNode; title?: string; className?: string }) {
  return (
    <span
      title={title}
      className={cn("inline-flex h-[22px] items-center gap-1 whitespace-nowrap rounded px-1.5 text-2xs font-medium", toneClasses[tone], className)}
    >
      {children}
    </span>
  );
}

const statusIcons: Record<FindingStatus, React.ComponentType<{ className?: string }>> = {
  VERIFIED: CheckCircle2,
  PARTIAL: CircleDashed,
  MISSING: MinusCircle,
  CONTRADICTED: XCircle,
  NOT_VERIFIED: HelpCircle,
  NOT_APPLICABLE: CircleSlash,
};

export function StatusBadge({ status }: { status: FindingStatus }) {
  const meta = STATUS_META[status];
  const Icon = statusIcons[status];
  return (
    <Badge tone={meta.tone} title={meta.help}>
      <Icon className="h-3 w-3" aria-hidden />
      {meta.label}
    </Badge>
  );
}

const severityTone: Record<FindingSeverity, Tone> = { CRITICAL: "bad", HIGH: "bad", MEDIUM: "warn", LOW: "neutral", INFO: "neutral" };

export function SeverityLabel({ severity }: { severity: FindingSeverity }) {
  const dot = { CRITICAL: "bg-bad", HIGH: "bg-bad/70", MEDIUM: "bg-warn", LOW: "bg-faint", INFO: "bg-line-strong" }[severity];
  return (
    <span className="inline-flex items-center gap-1.5 text-2xs font-medium text-muted" title={`Severity: ${severity.toLowerCase()}`}>
      <span className={cn("h-1.5 w-1.5 rounded-full", dot)} aria-hidden />
      {severity.charAt(0) + severity.slice(1).toLowerCase()}
    </span>
  );
}

export { severityTone };

export function MethodLabel({ method }: { method: VerificationMethod }) {
  const meta = METHOD_META[method];
  return (
    <span className={cn("text-2xs", method === "AI_ASSISTED" ? "text-violet" : "text-muted")} title={meta.help}>
      {meta.label}
    </span>
  );
}

export function DemoBadge() {
  return (
    <Badge tone="warn" title="Fictional sample record. No live scan, model call or build was performed.">
      Demo data
    </Badge>
  );
}

/* ---------- Layout pieces ---------- */

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
  art,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  eyebrow?: React.ReactNode;
  art?: HeaderArtVariant;
}) {
  return (
    <div className="relative overflow-hidden border-b border-line bg-surface/40 px-4 py-8 backdrop-blur-md sm:flex sm:items-end sm:justify-between sm:gap-6 sm:px-8 sm:py-10">
      {art && <PageHeaderArt variant={art} />}
      <div className="relative z-10 min-w-0 flex-1">
        {eyebrow && <div className="mb-2 text-[12.5px] font-medium text-muted">{eyebrow}</div>}
        <h1 className="text-[34px] font-semibold leading-[1.06] tracking-[-0.03em] text-ink sm:text-[46px] lg:text-[52px]">
          {title}
        </h1>
        {description && <p className="mt-2.5 max-w-2xl text-[14.5px] leading-relaxed text-muted sm:text-[15.5px]">{description}</p>}
      </div>
      {actions && <div className="relative z-10 mt-4 flex shrink-0 flex-wrap items-center gap-2.5 sm:mt-0">{actions}</div>}
    </div>
  );
}

export function Section({
  title,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("card card-highlight", className)}>
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
          <h2 className="text-[13px] font-semibold tracking-[-0.005em] text-ink">{title}</h2>
          {actions}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export function EmptyState({ icon: Icon, title, description, action }: { icon?: React.ComponentType<{ className?: string }>; title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      {Icon && <Icon className="mb-3 h-6 w-6 text-faint" />}
      <p className="text-sm font-medium text-ink">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[13px] text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-bad/25 bg-bad-soft px-4 py-3 text-[13px] text-bad" role="alert">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="flex-1">{message}</div>
      {onRetry && (
        <Button size="sm" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

export function Notice({ tone = "neutral", icon: Icon, children }: { tone?: Tone; icon?: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  const border = { ok: "border-ok/20", warn: "border-warn/25", bad: "border-bad/25", neutral: "border-line", accent: "border-accent/20" }[tone];
  return (
    <div className={cn("flex items-start gap-2.5 rounded-md border px-3 py-2.5 text-[13px]", toneClasses[tone], border)}>
      {Icon && <Icon className="mt-0.5 h-4 w-4 shrink-0" />}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function CopyButton({ value, label = "Copy", className }: { value: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {}
  }
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        copy();
      }}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-2xs font-medium text-muted transition-colors hover:bg-subtle hover:text-ink",
        copied && "text-ok",
        className
      )}
      aria-label={copied ? "Copied" : label}
      title={copied ? "Copied!" : label}
    >
      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
      <span>{copied ? "Copied" : label}</span>
    </button>
  );
}

export function ProgressBar({ value, max, tone = "accent", className }: { value: number; max: number; tone?: Tone; className?: string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  const bar = { ok: "bg-ok", warn: "bg-warn", bad: "bg-bad", neutral: "bg-faint", accent: "bg-accent" }[tone];
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-subtle", className)} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <div className={cn("h-full rounded-full transition-all duration-500", bar)} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton-shimmer", className)} />;
}

export function Tabs<T extends string>({ tabs, active, onChange }: { tabs: { id: T; label: string; count?: number }[]; active: T; onChange: (id: T) => void }) {
  return (
    <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-line px-4 sm:px-8">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={active === t.id}
          onClick={() => onChange(t.id)}
          className={cn(
            "-mb-px flex h-10 items-center gap-1.5 whitespace-nowrap border-b-2 px-2.5 text-[13px] font-medium transition-colors duration-150",
            active === t.id ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"
          )}
        >
          {t.label}
          {t.count !== undefined && <span className="rounded bg-subtle px-1.5 text-2xs text-muted">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Mono({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("mono text-ink", className)}>{children}</span>;
}

/* ---------- Overlays ---------- */

export function Drawer({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
      <div className="animate-fade absolute inset-0 bg-black/65 backdrop-blur-sm" onClick={onClose} />
      <div className="animate-slideIn relative flex h-full w-full max-w-[660px] flex-col border-l border-line bg-surface shadow-pop">
        <div className="flex items-start justify-between gap-3 border-b border-line bg-surface/95 px-5 py-4 backdrop-blur-sm">
          <div className="min-w-0 flex-1">{title}</div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="border-t border-line bg-subtle/50 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer, size = "lg" }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; footer?: React.ReactNode; size?: "lg" | "xl" }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open || !mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto p-4 pt-[8vh]" role="dialog" aria-modal="true" aria-label={title}>
      <div className="animate-fade fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className={cn("animate-scaleIn relative z-10 w-full rounded-xl border border-line bg-surface shadow-pop", size === "xl" ? "max-w-2xl" : "max-w-lg")}>
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="text-[15px] font-semibold">{title}</h2>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line bg-subtle/30 px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

/* ---------- Toasts ---------- */

type Toast = { id: number; message: string; tone: "ok" | "bad" | "neutral" };
const ToastContext = createContext<(message: string, tone?: Toast["tone"]) => void>(() => {});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((message: string, tone: Toast["tone"] = "neutral") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(380px,calc(100vw-32px))] flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              "pointer-events-auto flex items-start gap-2 rounded-md border bg-surface px-3.5 py-2.5 text-[13px] shadow-pop",
              t.tone === "ok" ? "border-ok/30" : t.tone === "bad" ? "border-bad/30" : "border-line"
            )}
          >
            {t.tone === "ok" ? <CheckCircle2 className="mt-0.5 h-4 w-4 text-ok" /> : t.tone === "bad" ? <AlertTriangle className="mt-0.5 h-4 w-4 text-bad" /> : null}
            <span className="flex-1">{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

/* ---------- Reviewer identity (self-declared until auth exists) ---------- */

export function useReviewerName(): [string, (v: string) => void] {
  const [name, setName] = useState("");
  useEffect(() => {
    try {
      setName(localStorage.getItem("nemo-reviewer") || "");
    } catch {}
  }, []);
  const update = (v: string) => {
    setName(v);
    try {
      localStorage.setItem("nemo-reviewer", v);
    } catch {}
  };
  return [name, update];
}
