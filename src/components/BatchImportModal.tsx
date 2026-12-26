"use client";

import { useState } from "react";
import { CheckCircle2, Layers, Loader2, MinusCircle, XCircle } from "lucide-react";
import { ALL_TRACKS, HackathonTrack, TRACK_LABELS } from "@/types";
import { Badge, Button, Modal, useToast } from "./ui";
import { Select } from "./Select";

type RowResult = {
  url: string;
  status: "pending" | "added" | "duplicate" | "error";
  message?: string;
  id?: string;
};

const MAX_BATCH = 25;

export function BatchImportModal({
  open,
  onClose,
  onImported,
}: {
  open: boolean;
  onClose: () => void;
  onImported: () => void;
}) {
  const toast = useToast();
  const [raw, setRaw] = useState("");
  const [track, setTrack] = useState<HackathonTrack>("CODING_AGENTIC_ENGINEERING");
  const [profileId, setProfileId] = useState("prof_nebius_nvidia_2026");
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<RowResult[]>([]);

  const urls = Array.from(
    new Set(
      raw
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0)
    )
  ).slice(0, MAX_BATCH);

  async function runImport() {
    if (urls.length === 0) return;
    setRunning(true);
    const initial: RowResult[] = urls.map((url) => ({ url, status: "pending" }));
    setResults(initial);

    let addedCount = 0;
    for (let i = 0; i < urls.length; i++) {
      const repoUrl = urls[i];
      try {
        const res = await fetch("/api/submissions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ repoUrl, track, profileId }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          addedCount++;
          setResults((prev) =>
            prev.map((r, idx) =>
              idx === i
                ? { ...r, status: "added", id: data.submission?.id, message: `${data.submission?.owner}/${data.submission?.repo}` }
                : r
            )
          );
        } else if (res.status === 409) {
          setResults((prev) =>
            prev.map((r, idx) => (idx === i ? { ...r, status: "duplicate", id: data.submissionId, message: "Already registered" } : r))
          );
        } else {
          setResults((prev) =>
            prev.map((r, idx) => (idx === i ? { ...r, status: "error", message: data.error || `HTTP ${res.status}` } : r))
          );
        }
      } catch (err: any) {
        setResults((prev) =>
          prev.map((r, idx) => (idx === i ? { ...r, status: "error", message: err?.message || "Network error" } : r))
        );
      }
    }

    setRunning(false);
    if (addedCount > 0) {
      toast(`Imported ${addedCount} of ${urls.length} repositories.`, "ok");
      onImported();
    } else {
      toast("No new repositories were added.", "bad");
    }
  }

  function handleClose() {
    if (running) return;
    setResults([]);
    setRaw("");
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Batch import repositories"
      footer={
        <>
          <Button variant="ghost" onClick={handleClose} disabled={running}>
            {results.length > 0 && !running ? "Done" : "Cancel"}
          </Button>
          <Button variant="primary" loading={running} disabled={urls.length === 0 || running} onClick={runImport}>
            <Layers className="h-3.5 w-3.5" /> Import {urls.length > 0 ? `(${urls.length})` : ""}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label htmlFor="batch-urls" className="mb-1.5 block text-[13px] font-medium">
            GitHub repository URLs <span className="font-normal text-faint">(one per line, up to {MAX_BATCH})</span>
          </label>
          <textarea
            id="batch-urls"
            className="input mono h-36 py-2 text-[12.5px]"
            placeholder={"https://github.com/owner/repo-one\nhttps://github.com/owner/repo-two\nhttps://github.com/owner/repo-three"}
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            disabled={running}
          />
          <p className="mt-1 text-2xs text-muted">
            {urls.length} unique URL{urls.length === 1 ? "" : "s"} detected. Duplicates and private repos are skipped safely.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-[13px] font-medium">Check against</label>
            <Select
              value={profileId}
              onChange={setProfileId}
              aria-label="Profile"
              options={[
                { value: "prof_nebius_nvidia_2026", label: "Nebius x NVIDIA Hackathon 2026" },
                { value: "prof_oss_readiness", label: "Open-source readiness" },
              ]}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[13px] font-medium">Track</label>
            <Select
              value={track}
              onChange={(v) => setTrack(v as HackathonTrack)}
              aria-label="Track"
              options={ALL_TRACKS.map((t) => ({ value: t, label: TRACK_LABELS[t] }))}
            />
          </div>
        </div>

        {results.length > 0 && (
          <div className="max-h-52 overflow-y-auto rounded-lg border border-line bg-page/60">
            <ul className="divide-y divide-line text-[12.5px]">
              {results.map((r) => (
                <li key={r.url} className="flex items-center justify-between gap-2 px-3 py-2">
                  <div className="flex min-w-0 items-center gap-2">
                    {r.status === "pending" && <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-accent" />}
                    {r.status === "added" && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-ok" />}
                    {r.status === "duplicate" && <MinusCircle className="h-3.5 w-3.5 shrink-0 text-warn" />}
                    {r.status === "error" && <XCircle className="h-3.5 w-3.5 shrink-0 text-bad" />}
                    <span className="mono truncate text-ink">{r.url.replace(/^https?:\/\/(www\.)?github\.com\//i, "")}</span>
                  </div>
                  <Badge tone={r.status === "added" ? "ok" : r.status === "duplicate" ? "warn" : r.status === "error" ? "bad" : "neutral"}>
                    {r.status === "pending" ? "Checking…" : r.message || r.status}
                  </Badge>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Modal>
  );
}
