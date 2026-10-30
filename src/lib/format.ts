import { FindingStatus, VerificationMethod, ReproducibilityStatus, Submission } from "@/types";

export function shortSha(sha?: string): string {
  return sha ? sha.slice(0, 7) : "—";
}

export function formatDateTime(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function formatRelative(iso?: string): string {
  if (!iso) return "Never";
  const diff = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diff)) return "—";
  const m = Math.round(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} d ago`;
  return formatDateTime(iso);
}

export const STATUS_META: Record<FindingStatus, { label: string; tone: Tone; help: string }> = {
  VERIFIED: { label: "Verified", tone: "ok", help: "Sufficient evidence supports the requirement." },
  PARTIAL: { label: "Partial", tone: "warn", help: "Some evidence exists, but the full requirement is not established." },
  MISSING: { label: "Missing", tone: "bad", help: "Required evidence could not be found. This is not proof the capability is absent." },
  CONTRADICTED: { label: "Contradicted", tone: "bad", help: "Available evidence conflicts with the requirement or claim." },
  NOT_VERIFIED: { label: "Not verified", tone: "neutral", help: "The system could not establish the result." },
  NOT_APPLICABLE: { label: "Not applicable", tone: "neutral", help: "The requirement does not apply to this submission." },
};

export const METHOD_META: Record<VerificationMethod, { label: string; help: string }> = {
  DETERMINISTIC: { label: "Deterministic", help: "Computed by code from repository data. No model involved." },
  AI_ASSISTED: { label: "AI-assisted", help: "Interpreted by Nemotron from supplied evidence. Advisory only." },
  REPRODUCIBILITY: { label: "Reproducibility", help: "Requires an isolated build or test run." },
  HUMAN: { label: "Human", help: "Decided by a human reviewer." },
};

export const REPRO_META: Record<ReproducibilityStatus, { label: string; tone: Tone }> = {
  NOT_ATTEMPTED: { label: "Not attempted", tone: "neutral" },
  QUEUED: { label: "Queued", tone: "neutral" },
  RUNNING: { label: "Running", tone: "accent" },
  PASSED: { label: "Passed", tone: "ok" },
  FAILED: { label: "Failed", tone: "bad" },
  TIMED_OUT: { label: "Timed out", tone: "bad" },
  UNSUPPORTED: { label: "Unsupported", tone: "neutral" },
  BLOCKED_BY_POLICY: { label: "Not run · policy", tone: "warn" },
  BLOCKED_BY_CREDENTIALS: { label: "Blocked · credentials", tone: "warn" },
};

export const AUDIT_STATUS_META: Record<Submission["auditStatus"], { label: string; tone: Tone }> = {
  NEVER_AUDITED: { label: "Not audited", tone: "neutral" },
  IN_PROGRESS: { label: "Auditing", tone: "accent" },
  AUDIT_COMPLETE: { label: "Audited", tone: "ok" },
  AUDIT_FAILED: { label: "Audit failed", tone: "bad" },
};

export const REVIEW_STATUS_META: Record<Submission["evaluationStatus"], { label: string; tone: Tone }> = {
  NOT_EVALUATED: { label: "Not reviewed", tone: "neutral" },
  IN_REVIEW: { label: "In review", tone: "accent" },
  REVIEW_COMPLETE: { label: "Review complete", tone: "ok" },
};

export type Tone = "ok" | "warn" | "bad" | "neutral" | "accent";

export async function fetchJson<T = any>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err: any = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data as T;
}
