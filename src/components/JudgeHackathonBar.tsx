"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Calendar,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Play,
  Upload,
} from "lucide-react";
import { HACKATHON_PLATFORM_LABELS, HackathonMode, HackathonPlatform, Submission, TRACK_LABELS } from "@/types";
import { Badge, Button, Modal, useToast } from "./ui";
import { fetchJson } from "@/lib/format";
import { parseSpreadsheetRows, ParsedSheetRow } from "@/lib/sheet-import";

type PortalInfo = {
  active: boolean;
  session: { role: "participant" | "judge" | "organizer"; displayName: string; hackathonId?: string } | null;
  hackathon: {
    id: string;
    name: string;
    organizerName: string;
    hackathonCode?: string;
    platform: HackathonPlatform;
    platformUrl?: string;
    mode: HackathonMode;
    deadline?: string;
    deadlinePassed: boolean;
    isSample?: boolean;
  } | null;
};

const TEMPLATE_CSV =
  "\uFEFF" +
  [
    "repoUrl,name,teamName,track,demoUrl,videoUrl,externalSubmissionUrl,email",
    "https://github.com/owner/example-project,Example Project,Team Alpha,CODING_AGENTIC_ENGINEERING,https://example.app,https://youtu.be/demo,https://devpost.com/software/example,lead@example.com",
  ].join("\r\n") +
  "\r\n";

export function JudgeHackathonBar({
  submissions,
  onChanged,
}: {
  submissions: Submission[];
  onChanged: () => void;
}) {
  const toast = useToast();
  const [portal, setPortal] = useState<PortalInfo | null>(null);
  const [evaluating, setEvaluating] = useState(false);
  const [evalProgress, setEvalProgress] = useState<{ done: number; total: number; current: string } | null>(null);

  // Import sheet modal (for IMPORT_ONLY or manual upload)
  const [importOpen, setImportOpen] = useState(false);
  const [sheetRaw, setSheetRaw] = useState("");
  const [parsedRows, setParsedRows] = useState<ParsedSheetRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [importSummary, setImportSummary] = useState<{ added: number; duplicate: number; errors: number } | null>(null);

  const loadPortal = useCallback(async () => {
    try {
      const data = await fetchJson<PortalInfo>("/api/auth/portal");
      setPortal(data);
    } catch {
      setPortal(null);
    }
  }, []);

  useEffect(() => {
    loadPortal();
  }, [loadPortal]);

  if (!portal?.active || !portal.hackathon) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-[13px]">
        <span className="text-muted">
          Showing workspace submissions. Enter a specific hackathon via 2-step verification to unlock batch evaluation, late flags, and one-click results export.
        </span>
        <Link href="/login" className="font-medium text-accent hover:underline">
          Enter hackathon →
        </Link>
      </div>
    );
  }

  const h = portal.hackathon;
  const scoped = submissions.filter((s) => s.hackathonId === h.id && !s.isDemo);
  const pendingAudit = scoped.filter((s) => s.auditStatus !== "AUDIT_COMPLETE");
  const lateCount = scoped.filter((s) => s.isLate).length;

  async function evaluateAll() {
    if (pendingAudit.length === 0) {
      toast("All submissions in this hackathon are already audited.", "ok");
      return;
    }
    setEvaluating(true);
    let okCount = 0;
    for (let i = 0; i < pendingAudit.length; i++) {
      const sub = pendingAudit[i];
      setEvalProgress({ done: i, total: pendingAudit.length, current: sub.name });
      try {
        const res = await fetch(`/api/submissions/${sub.id}/audit`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        });
        if (res.ok) okCount++;
      } catch {
        // Continue evaluating remaining repos
      }
    }
    setEvalProgress(null);
    setEvaluating(false);
    toast(`Evaluated ${okCount} of ${pendingAudit.length} submission(s).`, okCount > 0 ? "ok" : "bad");
    onChanged();
  }

  function handleSheetText(text: string) {
    setSheetRaw(text);
    setImportSummary(null);
    setParsedRows(parseSpreadsheetRows(text));
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (/\.xlsx?$/i.test(file.name)) {
      toast("Save your Excel workbook as .csv first, or paste rows straight from Excel.", "bad");
      e.target.value = "";
      return;
    }
    handleSheetText(await file.text());
  }

  function downloadTemplate() {
    const blob = new Blob([TEMPLATE_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "nemo-judge-import-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function runImport() {
    if (parsedRows.length === 0) return;
    setImporting(true);
    try {
      const res = await fetch(`/api/hackathons/${h.id}/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: parsedRows }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || "Import failed.", "bad");
        return;
      }
      setImportSummary(data.summary);
      toast(`Imported ${data.summary.added} participant submission(s).`, "ok");
      onChanged();
    } catch (err: any) {
      toast(err?.message || "Import error.", "bad");
    } finally {
      setImporting(false);
    }
  }

  return (
    <>
      <div className="rounded-2xl border border-accent/30 bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[16px] font-semibold text-ink">{h.name}</span>
              <Badge tone="neutral">{HACKATHON_PLATFORM_LABELS[h.platform]}</Badge>
              <Badge tone={h.deadlinePassed ? "warn" : "ok"}>
                {h.deadlinePassed ? "Past hosting deadline" : "Accepting on hosting site"}
              </Badge>
              {h.mode === "IMPORT_ONLY" && <Badge tone="neutral">Sheet Import Mode</Badge>}
              {lateCount > 0 && (
                <Badge tone="bad">
                  <AlertTriangle className="h-3 w-3" /> {lateCount} late
                </Badge>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[12px] text-muted">
              <span>{scoped.length} participant submission(s)</span>
              {h.deadline && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3" /> Cutoff: {new Date(h.deadline).toLocaleString()}
                </span>
              )}
              {h.platformUrl && (
                <a href={h.platformUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent hover:underline">
                  Manage event on hosting site <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(h.mode === "IMPORT_ONLY" || scoped.length === 0) && (
              <Button variant={h.mode === "IMPORT_ONLY" ? "primary" : "ghost"} onClick={() => setImportOpen(true)}>
                <Upload className="h-3.5 w-3.5" /> Upload Submissions Sheet
              </Button>
            )}
            <Button variant={h.mode === "PRE_REGISTERED" ? "primary" : "secondary"} loading={evaluating} disabled={pendingAudit.length === 0} onClick={evaluateAll}>
              <Play className="h-3.5 w-3.5" /> Evaluate All ({pendingAudit.length})
            </Button>
            <a
              href={`/api/hackathons/${encodeURIComponent(h.id)}/export?format=csv`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-accent/35 bg-accent-soft px-3 text-[12.5px] font-medium text-accent transition-colors hover:bg-accent/20"
            >
              <Download className="h-3.5 w-3.5" /> Generate Results Sheet (Excel CSV)
            </a>
            <a
              href={`/api/hackathons/${encodeURIComponent(h.id)}/export?format=json`}
              className="inline-flex h-9 items-center rounded-lg border border-line px-2.5 text-[12px] text-muted hover:text-ink"
            >
              JSON
            </a>
            <a
              href={`/api/hackathons/${encodeURIComponent(h.id)}/export?format=md`}
              className="inline-flex h-9 items-center rounded-lg border border-line px-2.5 text-[12px] text-muted hover:text-ink"
            >
              MD
            </a>
          </div>
        </div>

        {evalProgress && (
          <div className="mt-3 rounded-lg border border-line bg-page/70 px-3 py-2 text-[12.5px] text-muted">
            Evaluating {evalProgress.done + 1} / {evalProgress.total}: <strong className="text-ink">{evalProgress.current}</strong>…
          </div>
        )}
      </div>

      <Modal
        open={importOpen}
        onClose={() => !importing && setImportOpen(false)}
        title={`Upload Submissions Sheet → ${h.name}`}
        footer={
          <>
            <Button variant="ghost" onClick={downloadTemplate}>
              <FileSpreadsheet className="h-3.5 w-3.5" /> Template
            </Button>
            <Button variant="ghost" onClick={() => setImportOpen(false)} disabled={importing}>
              Close
            </Button>
            <Button variant="primary" loading={importing} disabled={parsedRows.length === 0 || importing} onClick={runImport}>
              <Upload className="h-3.5 w-3.5" /> Import ({parsedRows.length})
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-[12.5px] text-muted">
            Upload a <strong>.csv</strong> or <strong>.tsv</strong> export from Excel / Google Sheets, or paste rows directly. Max 50 rows per batch.
          </p>
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-accent/40 bg-accent-soft/30 px-4 py-4 text-[13px] font-medium text-accent hover:bg-accent-soft/60">
            <FileSpreadsheet className="h-4 w-4" /> Choose CSV / TSV file
            <input type="file" accept=".csv,.tsv,.txt" className="sr-only" onChange={handleFileChange} />
          </label>
          <textarea
            className="input min-h-[110px] w-full font-mono text-[11.5px]"
            placeholder={"repoUrl,name,teamName,track,demoUrl,videoUrl,email\nhttps://github.com/org/repo,My App,Team One,BEST_APPS_AGENTS,,,"}
            value={sheetRaw}
            onChange={(e) => handleSheetText(e.target.value)}
          />
          {parsedRows.length > 0 && !importSummary && (
            <div className="max-h-40 overflow-auto rounded-lg border border-line bg-page/60">
              <table className="w-full text-left text-[11.5px]">
                <thead className="border-b border-line text-faint">
                  <tr>
                    <th className="px-2.5 py-1.5">Repo</th>
                    <th className="px-2.5 py-1.5">Team</th>
                    <th className="px-2.5 py-1.5">Track</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {parsedRows.map((r, i) => (
                    <tr key={i}>
                      <td className="max-w-[210px] truncate px-2.5 py-1.5 font-mono">{r.repoUrl}</td>
                      <td className="px-2.5 py-1.5 text-muted">{r.teamName || "—"}</td>
                      <td className="px-2.5 py-1.5 text-muted">{r.track ? TRACK_LABELS[r.track] : "Default"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {importSummary && (
            <div className="flex flex-wrap gap-2">
              <Badge tone="ok">Added: {importSummary.added}</Badge>
              <Badge tone="neutral">Duplicates: {importSummary.duplicate}</Badge>
              <Badge tone={importSummary.errors > 0 ? "bad" : "neutral"}>Errors: {importSummary.errors}</Badge>
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}
