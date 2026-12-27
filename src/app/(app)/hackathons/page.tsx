"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FolderGit2,
  Plus,
  Share2,
  Trash2,
  Trophy,
  Upload,
} from "lucide-react";
import { Select } from "@/components/Select";
import { Badge, Button, CopyButton, ErrorState, Modal, PageHeader, Section, Skeleton, useToast } from "@/components/ui";
import { fetchJson } from "@/lib/format";
import { parseSpreadsheetRows, ParsedSheetRow } from "@/lib/sheet-import";
import { ALL_PLATFORMS, ALL_TRACKS, HACKATHON_PLATFORM_LABELS, HackathonPlatform, TRACK_LABELS } from "@/types";

type EnrichedHackathon = {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  organizerName: string;
  platform: HackathonPlatform;
  platformUrl?: string;
  description: string;
  guidelines: string[];
  deadline?: string;
  profileId: string;
  profileName: string;
  criteriaCount: number;
  submissionCount: number;
  auditedCount: number;
  reviewedCount: number;
  status: "OPEN" | "JUDGING" | "CLOSED";
  isSample?: boolean;
};

type ImportSummary = {
  summary: { total: number; added: number; duplicate: number; errors: number };
  results: { row: number; repoUrl: string; status: "added" | "duplicate" | "error"; message: string }[];
};

const TEMPLATE_CSV =
  "\uFEFF" +
  [
    "repoUrl,name,teamName,track,demoUrl,videoUrl,externalSubmissionUrl,email",
    "https://github.com/owner/example-project,Example Project,Team Alpha,CODING_AGENTIC_ENGINEERING,https://example.app,https://youtu.be/demo,https://devpost.com/software/example,lead@example.com",
  ].join("\r\n") +
  "\r\n";

export default function HackathonsPage() {
  const toast = useToast();
  const [hackathons, setHackathons] = useState<EnrichedHackathon[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Register Hackathon modal
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [organizerName, setOrganizerName] = useState("");
  const [platform, setPlatform] = useState<HackathonPlatform>("DEVPOST");
  const [platformUrl, setPlatformUrl] = useState("");
  const [deadline, setDeadline] = useState("");
  const [profileId, setProfileId] = useState("prof_nebius_nvidia_2026");
  const [guidelinesRaw, setGuidelinesRaw] = useState("");

  // Excel/CSV Upload modal
  const [importTarget, setImportTarget] = useState<EnrichedHackathon | null>(null);
  const [sheetRaw, setSheetRaw] = useState("");
  const [parsedRows, setParsedRows] = useState<ParsedSheetRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportSummary | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const data = await fetchJson<{ hackathons: EnrichedHackathon[] }>("/api/hackathons");
      setHackathons(data.hackathons || []);
    } catch (err: any) {
      setError(err.message || "Could not load hackathons.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function handleSheetText(text: string) {
    setSheetRaw(text);
    setImportResult(null);
    setParsedRows(parseSpreadsheetRows(text));
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (/\.xlsx?$/i.test(file.name)) {
      toast("Save your Excel workbook as CSV (.csv) first, or paste rows directly from Excel.", "bad");
      e.target.value = "";
      return;
    }
    const text = await file.text();
    handleSheetText(text);
    toast(`Loaded ${file.name}.`, "ok");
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

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const guidelines = guidelinesRaw
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const res = await fetch("/api/hackathons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          tagline: tagline.trim(),
          organizerName: organizerName.trim(),
          platform,
          platformUrl: platformUrl.trim() || undefined,
          deadline: deadline || undefined,
          profileId,
          guidelines,
          tracks: ALL_TRACKS,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || "Could not register hackathon.", "bad");
        return;
      }
      toast(`Registered "${data.hackathon?.name}".`, "ok");
      setCreateOpen(false);
      setName("");
      setTagline("");
      setOrganizerName("");
      setPlatformUrl("");
      setDeadline("");
      setGuidelinesRaw("");
      load();
    } catch (err: any) {
      toast(err?.message || "Network error.", "bad");
    } finally {
      setCreating(false);
    }
  }

  async function runImport() {
    if (!importTarget || parsedRows.length === 0) return;
    setImporting(true);
    try {
      const res = await fetch(`/api/hackathons/${importTarget.id}/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: parsedRows }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || "Import failed.", "bad");
        return;
      }
      setImportResult(data);
      toast(`Imported ${data.summary.added} new submission(s).`, "ok");
      load();
    } catch (err: any) {
      toast(err?.message || "Import error.", "bad");
    } finally {
      setImporting(false);
    }
  }

  async function updateStatus(id: string, status: "OPEN" | "JUDGING" | "CLOSED") {
    try {
      await fetchJson(`/api/hackathons/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      toast(`Status updated to ${status}.`, "ok");
      load();
    } catch (err: any) {
      toast(err.message || "Update failed.", "bad");
    }
  }

  async function removeHackathon(h: EnrichedHackathon) {
    if (!confirm(`Remove "${h.name}" from the directory? Existing submissions will remain intact.`)) return;
    try {
      await fetchJson(`/api/hackathons/${h.id}`, { method: "DELETE" });
      toast("Hackathon removed.", "ok");
      load();
    } catch (err: any) {
      toast(err.message || "Delete failed.", "bad");
    }
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "";

  return (
    <div className="pb-16">
      <PageHeader
        art="submissions"
        title="Hackathons Hub"
        description="Register hackathons for automated participant self-checks, import Excel/CSV submission sheets, and export collective judging results."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" onClick={downloadTemplate}>
              <FileSpreadsheet className="h-3.5 w-3.5" /> CSV template
            </Button>
            <Button variant="primary" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Register hackathon
            </Button>
          </div>
        }
      />

      <div className="w-full space-y-4 px-4 pt-5 sm:px-8">
        {error && <ErrorState message={error} onRetry={load} />}
        {loading && <Skeleton className="h-44" />}

        {!loading && hackathons.length === 0 && (
          <Section title="No hackathons registered yet">
            <div className="p-6 text-center">
              <p className="text-[13.5px] text-muted">Register your first hackathon or create a manual evaluation session to start importing repos.</p>
              <Button className="mt-4" variant="primary" onClick={() => setCreateOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Register hackathon
              </Button>
            </div>
          </Section>
        )}

        {!loading &&
          hackathons.map((h) => {
            const shareUrl = `${origin}/participant?hackathon=${encodeURIComponent(h.id)}`;
            return (
              <Section
                key={h.id}
                title={
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <Trophy className="h-4 w-4 text-accent" />
                    <span>{h.name}</span>
                    <Badge tone="neutral">{HACKATHON_PLATFORM_LABELS[h.platform]}</Badge>
                    {h.isSample && <Badge tone="warn">Sample</Badge>}
                  </span>
                }
              >
                <div className="space-y-4 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] text-muted">{h.tagline || h.description}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-[12px] text-faint">
                        <span>Organizer: {h.organizerName}</span>
                        <span>Checklist: {h.profileName} ({h.criteriaCount} checks)</span>
                        {h.deadline && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3" /> Due {new Date(h.deadline).toLocaleDateString()}
                          </span>
                        )}
                        {h.platformUrl && (
                          <a href={h.platformUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent hover:underline">
                            Event link <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-36">
                        <Select
                          value={h.status}
                          onChange={(v) => updateStatus(h.id, v as "OPEN" | "JUDGING" | "CLOSED")}
                          options={[
                            { value: "OPEN", label: "OPEN" },
                            { value: "JUDGING", label: "JUDGING" },
                            { value: "CLOSED", label: "CLOSED" },
                          ]}
                        />
                      </div>
                      <Button variant="ghost" onClick={() => removeHackathon(h)} title="Remove hackathon">
                        <Trash2 className="h-3.5 w-3.5 text-faint" />
                      </Button>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-line bg-page/60 px-4 py-3">
                      <div className="label">Submissions</div>
                      <div className="mt-1 text-[24px] font-semibold leading-none">{h.submissionCount}</div>
                    </div>
                    <div className="rounded-xl border border-line bg-page/60 px-4 py-3">
                      <div className="label">Audited</div>
                      <div className="mt-1 text-[24px] font-semibold leading-none text-accent">{h.auditedCount}</div>
                    </div>
                    <div className="rounded-xl border border-line bg-page/60 px-4 py-3">
                      <div className="label">Reviewed</div>
                      <div className="mt-1 text-[24px] font-semibold leading-none text-ok">{h.reviewedCount}</div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="primary"
                        onClick={() => {
                          setImportTarget(h);
                          setSheetRaw("");
                          setParsedRows([]);
                          setImportResult(null);
                        }}
                      >
                        <Upload className="h-3.5 w-3.5" /> Import Excel / CSV
                      </Button>
                      <Link
                        href={`/submissions?hackathonId=${encodeURIComponent(h.id)}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-elevated px-3 text-[13px] font-medium text-ink transition-colors hover:border-line-strong"
                      >
                        <FolderGit2 className="h-3.5 w-3.5" /> Submissions
                      </Link>
                      <CopyButton value={shareUrl} label="Copy participant link" />
                      <Link
                        href={`/participant?hackathon=${encodeURIComponent(h.id)}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-[13px] text-muted transition-colors hover:border-accent/40 hover:text-ink"
                      >
                        <Share2 className="h-3.5 w-3.5" /> Preview portal
                      </Link>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={`/api/hackathons/${encodeURIComponent(h.id)}/export?format=csv`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-accent/30 bg-accent-soft px-3 text-[12.5px] font-medium text-accent transition-colors hover:bg-accent/20"
                      >
                        <Download className="h-3.5 w-3.5" /> Excel CSV
                      </a>
                      <a
                        href={`/api/hackathons/${encodeURIComponent(h.id)}/export?format=json`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-[12.5px] text-muted transition-colors hover:text-ink"
                      >
                        JSON
                      </a>
                      <a
                        href={`/api/hackathons/${encodeURIComponent(h.id)}/export?format=md`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-[12.5px] text-muted transition-colors hover:text-ink"
                      >
                        Markdown
                      </a>
                    </div>
                  </div>
                </div>
              </Section>
            );
          })}
      </div>

      {/* Register Hackathon Modal */}
      <Modal
        open={createOpen}
        onClose={() => !creating && setCreateOpen(false)}
        title="Register hackathon or evaluation session"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreateOpen(false)} disabled={creating}>
              Cancel
            </Button>
            <Button variant="primary" loading={creating} onClick={handleCreate as any} disabled={!name.trim() || !organizerName.trim()}>
              <CheckCircle2 className="h-3.5 w-3.5" /> Register event
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-[12.5px] font-medium text-muted">Hackathon / Session name *</label>
            <input className="input w-full" required placeholder="e.g. Global AI Buildathon 2027" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[12.5px] font-medium text-muted">Organizer name *</label>
              <input className="input w-full" required placeholder="e.g. Acme DevRel" value={organizerName} onChange={(e) => setOrganizerName(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-[12.5px] font-medium text-muted">Registration platform</label>
              <Select
                value={platform}
                onChange={(v) => setPlatform(v as HackathonPlatform)}
                options={ALL_PLATFORMS.map((p) => ({ value: p, label: HACKATHON_PLATFORM_LABELS[p] }))}
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-[12.5px] font-medium text-muted">Tagline</label>
            <input className="input w-full" placeholder="One-line summary shown to participants" value={tagline} onChange={(e) => setTagline(e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[12.5px] font-medium text-muted">Platform / rules URL</label>
              <input className="input w-full" placeholder="https://your-event.devpost.com/rules" value={platformUrl} onChange={(e) => setPlatformUrl(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-[12.5px] font-medium text-muted">Submission deadline</label>
              <input className="input w-full" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-[12.5px] font-medium text-muted">Requirement checklist profile</label>
            <Select
              value={profileId}
              onChange={setProfileId}
              options={[
                { value: "prof_nebius_nvidia_2026", label: "Hackathon (Nebius x NVIDIA — 15 checks)" },
                { value: "prof_oss_readiness", label: "Open-source release readiness (11 checks)" },
              ]}
            />
          </div>
          <div>
            <label className="mb-1 block text-[12.5px] font-medium text-muted">Guidelines for participants (one per line)</label>
            <textarea
              className="input min-h-[96px] w-full"
              placeholder={"Public repo with MIT or Apache-2.0 license\nWorking live demo URL\n3-minute walkthrough video"}
              value={guidelinesRaw}
              onChange={(e) => setGuidelinesRaw(e.target.value)}
            />
          </div>
        </form>
      </Modal>

      {/* Excel / CSV Sheet Import Modal */}
      <Modal
        open={Boolean(importTarget)}
        onClose={() => !importing && setImportTarget(null)}
        title={importTarget ? `Import Excel / CSV → ${importTarget.name}` : "Import"}
        footer={
          <>
            <Button variant="ghost" onClick={downloadTemplate}>
              <FileSpreadsheet className="h-3.5 w-3.5" /> Template
            </Button>
            <Button variant="ghost" onClick={() => setImportTarget(null)} disabled={importing}>
              Close
            </Button>
            <Button variant="primary" loading={importing} disabled={parsedRows.length === 0 || importing} onClick={runImport}>
              <Upload className="h-3.5 w-3.5" /> Import {parsedRows.length > 0 ? `(${parsedRows.length})` : ""}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-[12.5px] text-muted">
            Upload a <strong>.csv</strong> or <strong>.tsv</strong> file exported from Excel / Google Sheets — or paste rows straight from Excel (tab-separated). Max 50 rows per import.
          </p>

          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-accent/40 bg-accent-soft/30 px-4 py-4 text-[13px] font-medium text-accent transition-colors hover:bg-accent-soft/60">
            <FileSpreadsheet className="h-4 w-4" />
            <span>Choose CSV / TSV file</span>
            <input type="file" accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values" className="sr-only" onChange={handleFileChange} />
          </label>

          <div>
            <label className="mb-1 block text-[12px] font-medium text-muted">Or paste rows from Excel / Google Sheets</label>
            <textarea
              className="input min-h-[110px] w-full font-mono text-[11.5px]"
              placeholder={"repoUrl,name,teamName,track,demoUrl,videoUrl\nhttps://github.com/org/repo,My App,Team One,BEST_APPS_AGENTS,,"}
              value={sheetRaw}
              onChange={(e) => handleSheetText(e.target.value)}
            />
          </div>

          {parsedRows.length > 0 && !importResult && (
            <div className="max-h-48 overflow-auto rounded-lg border border-line bg-page/60">
              <table className="w-full text-left text-[11.5px]">
                <thead className="border-b border-line text-faint">
                  <tr>
                    <th className="px-2.5 py-1.5">Repo URL</th>
                    <th className="px-2.5 py-1.5">Project</th>
                    <th className="px-2.5 py-1.5">Team</th>
                    <th className="px-2.5 py-1.5">Track</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {parsedRows.map((r, i) => (
                    <tr key={i}>
                      <td className="max-w-[200px] truncate px-2.5 py-1.5 font-mono text-ink">{r.repoUrl}</td>
                      <td className="px-2.5 py-1.5 text-muted">{r.name || "Auto"}</td>
                      <td className="px-2.5 py-1.5 text-muted">{r.teamName || "—"}</td>
                      <td className="px-2.5 py-1.5 text-muted">{r.track ? TRACK_LABELS[r.track] : "Default"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {importResult && (
            <div className="space-y-2 rounded-xl border border-line bg-page/60 p-3 text-[12.5px]">
              <div className="flex flex-wrap gap-2">
                <Badge tone="ok">Added: {importResult.summary.added}</Badge>
                <Badge tone="neutral">Duplicates: {importResult.summary.duplicate}</Badge>
                <Badge tone={importResult.summary.errors > 0 ? "bad" : "neutral"}>Errors: {importResult.summary.errors}</Badge>
              </div>
              <div className="max-h-40 space-y-1 overflow-auto font-mono text-[11px]">
                {importResult.results.map((r) => (
                  <div key={r.row} className="flex items-center justify-between gap-2">
                    <span className="truncate text-muted">
                      #{r.row} {r.repoUrl}
                    </span>
                    <span className={r.status === "added" ? "text-ok" : r.status === "duplicate" ? "text-faint" : "text-bad"}>
                      {r.status}: {r.message}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
