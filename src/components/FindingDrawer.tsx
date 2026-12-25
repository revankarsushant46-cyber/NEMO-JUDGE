"use client";

import { useEffect, useState } from "react";
import { ExternalLink, Info, Lightbulb } from "lucide-react";
import { AuditFinding, EvidenceRecord, RequirementCriterion } from "@/types";
import { fetchJson, formatDateTime, METHOD_META, STATUS_META } from "@/lib/format";
import { Badge, Button, CopyButton, Drawer, MethodLabel, SeverityLabel, StatusBadge, useReviewerName, useToast } from "./ui";

export function EvidenceBlock({ evidence, repoUrl, commit }: { evidence: EvidenceRecord; repoUrl?: string; commit?: string }) {
  const githubLink =
    repoUrl && commit && evidence.filePath && !commit.startsWith("0000")
      ? `${repoUrl}/blob/${commit}/${evidence.filePath}${evidence.startLine ? `#L${evidence.startLine}${evidence.endLine && evidence.endLine !== evidence.startLine ? `-L${evidence.endLine}` : ""}` : ""}`
      : evidence.url;
  const lines = evidence.snippet ? evidence.snippet.split("\n").slice(0, 40) : [];
  return (
    <div className="overflow-hidden rounded-md border border-line">
      <div className="flex items-center justify-between gap-2 border-b border-line bg-subtle/60 px-3 py-1.5">
        <div className="min-w-0 truncate text-2xs text-muted">
          <span className="mono mr-2 text-[11.5px] text-faint">{evidence.id}</span>
          {evidence.filePath ? (
            <span className="mono text-[11.5px] text-ink">
              {evidence.filePath}
              {evidence.startLine ? `:${evidence.startLine}${evidence.endLine && evidence.endLine !== evidence.startLine ? `-${evidence.endLine}` : ""}` : ""}
            </span>
          ) : (
            <span>{evidence.kind === "ABSENCE" ? "Absence of evidence" : evidence.kind === "SUBMISSION_FIELD" ? "Submission field" : "Repository metadata"}</span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {evidence.snippet && <CopyButton value={evidence.snippet} label="Copy" />}
          {githubLink && (
            <a href={githubLink} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-2xs font-medium text-accent transition-colors hover:bg-accent-soft">
              Open <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>
      <div className="px-3 py-2 text-[13px] text-muted">{evidence.description}</div>
      {lines.length > 0 && (
        // Rendered as plain text: repository content is never interpreted as HTML.
        <pre className="max-h-72 overflow-auto border-t border-line bg-page/60 py-2 text-[12px] leading-5">
          {lines.map((l, i) => (
            <div key={i} className="flex">
              <span className="mono w-12 shrink-0 select-none pr-3 text-right text-[11.5px] text-faint">
                {evidence.startLine ? evidence.startLine + i : ""}
              </span>
              <code className="whitespace-pre pr-3 font-mono text-ink">{l || " "}</code>
            </div>
          ))}
        </pre>
      )}
    </div>
  );
}

export function FindingDrawer({
  finding,
  criterion,
  submissionId,
  repoUrl,
  commit,
  readOnly,
  onClose,
  onUpdated,
}: {
  finding: AuditFinding | null;
  criterion?: RequirementCriterion;
  submissionId: string;
  repoUrl?: string;
  commit?: string;
  readOnly?: boolean;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const toast = useToast();
  const [reviewer, setReviewer] = useReviewerName();
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setNote(finding?.humanReviewNote || "");
    setError(null);
  }, [finding?.id, finding?.humanReviewNote]);

  if (!finding) return null;

  async function decide(decision: "ACCEPTED" | "REJECTED" | "UNRESOLVED" | "NEEDS_EVIDENCE") {
    if (!reviewer.trim()) return setError("Enter your name as reviewer first.");
    if ((decision === "REJECTED" || decision === "NEEDS_EVIDENCE") && !note.trim())
      return setError(decision === "REJECTED" ? "Add a reason before rejecting a finding." : "Describe the evidence you need from the team.");
    setSaving(decision);
    setError(null);
    try {
      await fetchJson(`/api/submissions/${submissionId}/review`, {
        method: "POST",
        body: JSON.stringify({ type: "finding", reviewer, findingId: finding!.id, decision, note: note.trim() || undefined }),
      });
      toast(decision === "NEEDS_EVIDENCE" ? "Evidence request recorded." : `Finding marked ${decision.toLowerCase()}.`, "ok");
      onUpdated();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(null);
    }
  }

  const status = STATUS_META[finding.status];

  return (
    <Drawer
      open={Boolean(finding)}
      onClose={onClose}
      title={
        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <StatusBadge status={finding.status} />
            <SeverityLabel severity={finding.severity} />
            <span className="text-faint">·</span>
            <MethodLabel method={finding.verificationMethod} />
          </div>
          <h2 className="text-[15px] font-semibold leading-snug">{finding.title}</h2>
          <p className="mono mt-1 text-[11.5px] text-faint">
            {finding.criterionId}
            {criterion ? ` · ${criterion.name}` : ""}
          </p>
        </div>
      }
      footer={
        readOnly ? (
          <p className="text-[13px] text-muted">Demo data cannot be reviewed.</p>
        ) : (
          <div className="space-y-2.5">
            <div className="grid gap-2 sm:grid-cols-[180px_1fr]">
              <input className="input" placeholder="Reviewer name" value={reviewer} onChange={(e) => setReviewer(e.target.value)} aria-label="Reviewer name" />
              <input className="input" placeholder="Note (required to reject or request evidence)" value={note} onChange={(e) => setNote(e.target.value)} aria-label="Review note" />
            </div>
            {error && <p className="text-[13px] text-bad">{error}</p>}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-2xs text-muted">
                Current decision: <strong className="font-medium text-ink">{finding.humanReviewStatus.replace("_", " ").toLowerCase()}</strong>
                {finding.reviewedBy ? ` by ${finding.reviewedBy}, ${formatDateTime(finding.reviewedAt)}` : ""}
              </span>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="danger" loading={saving === "REJECTED"} onClick={() => decide("REJECTED")}>
                  Reject
                </Button>
                <Button size="sm" loading={saving === "NEEDS_EVIDENCE"} onClick={() => decide("NEEDS_EVIDENCE")}>
                  Request evidence
                </Button>
                <Button size="sm" loading={saving === "UNRESOLVED"} onClick={() => decide("UNRESOLVED")}>
                  Needs investigation
                </Button>
                <Button size="sm" variant="primary" loading={saving === "ACCEPTED"} onClick={() => decide("ACCEPTED")}>
                  Accept finding
                </Button>
              </div>
            </div>
          </div>
        )
      }
    >
      <div className="space-y-5">
        <div>
          <p className="text-[14px] text-ink">{finding.summary}</p>
          <p className="mt-2 text-[13px] text-muted">{finding.reasoningSummary}</p>
        </div>

        <div className="rounded-md border border-accent/15 bg-accent-soft/60 px-3 py-2.5">
          <div className="mb-0.5 flex items-center gap-1.5 text-[13px] font-medium text-accent-ink">
            <Lightbulb className="h-4 w-4" /> Recommended action
          </div>
          <p className="text-[13px] text-ink">{finding.recommendedAction}</p>
        </div>

        <div>
          <h3 className="label mb-2">Evidence ({finding.evidence.length})</h3>
          {finding.evidence.length === 0 ? (
            <p className="text-[13px] text-muted">No evidence was collected for this result. That is why it is not marked verified.</p>
          ) : (
            <div className="space-y-2.5">
              {finding.evidence.map((e) => (
                <EvidenceBlock key={e.id} evidence={e} repoUrl={repoUrl} commit={commit} />
              ))}
            </div>
          )}
        </div>

        <div>
          <h3 className="label mb-2">How this was determined</h3>
          <dl className="grid grid-cols-[140px_1fr] gap-y-1.5 text-[13px]">
            <dt className="text-muted">Method</dt>
            <dd>{METHOD_META[finding.verificationMethod].help}</dd>
            <dt className="text-muted">Status meaning</dt>
            <dd>{status.help}</dd>
            {finding.aiConfidence !== undefined && (
              <>
                <dt className="text-muted">Model confidence</dt>
                <dd>
                  {finding.aiConfidence}% <span className="text-muted">(self-reported by the model, not a measured accuracy)</span>
                </dd>
              </>
            )}
            {finding.uncertainties && (
              <>
                <dt className="text-muted">Limitations</dt>
                <dd>{finding.uncertainties}</dd>
              </>
            )}
            <dt className="text-muted">Human review</dt>
            <dd>{finding.requiresHumanReview ? <Badge tone="warn">Recommended</Badge> : "Optional"}</dd>
          </dl>
        </div>

        {criterion && (
          <div className="flex gap-2 rounded-md border border-line px-3 py-2.5 text-[13px] text-muted">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-faint" />
            <div>
              <span className="font-medium text-ink">Requirement:</span> {criterion.detailedRequirement}
              <br />
              <span className="font-medium text-ink">Expected evidence:</span> {criterion.evidenceExpectations}
            </div>
          </div>
        )}
      </div>
    </Drawer>
  );
}
