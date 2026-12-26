"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, GitBranch, Loader2, Lock, Scale, Zap } from "lucide-react";
import { ALL_TRACKS, HackathonTrack, TRACK_LABELS } from "@/types";
import { fetchJson } from "@/lib/format";
import { Badge, Button, Modal, useToast } from "./ui";
import { Select } from "./Select";

type RepoPreview = {
  valid: true;
  owner: string;
  repo: string;
  branch: string;
  name: string;
  description: string | null;
  isPrivate: boolean;
  license: { name: string; spdxId: string } | null;
  duplicateId: string | null;
};

export function NewSubmissionModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [repoUrl, setRepoUrl] = useState("");
  const [track, setTrack] = useState<HackathonTrack>("CODING_AGENTIC_ENGINEERING");
  const [profileId, setProfileId] = useState("prof_nebius_nvidia_2026");
  const [tagline, setTagline] = useState("");
  const [demoUrl, setDemoUrl] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [autoAudit, setAutoAudit] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [existingId, setExistingId] = useState<string | null>(null);

  // Debounced live GitHub preview state
  const [preview, setPreview] = useState<RepoPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const trimmed = repoUrl.trim();
    if (!trimmed || !/github\.com/i.test(trimmed)) {
      setPreview(null);
      setPreviewError(null);
      setPreviewLoading(false);
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setPreviewLoading(true);
      setPreviewError(null);
      try {
        const res = await fetch(`/api/github/preview?url=${encodeURIComponent(trimmed)}`, { signal: ctrl.signal });
        const data = await res.json();
        if (!res.ok) {
          setPreview(null);
          setPreviewError(data.error || "Could not inspect repository.");
        } else {
          setPreview(data);
          setPreviewError(null);
          if (data.duplicateId) setExistingId(data.duplicateId);
        }
      } catch (err: any) {
        if (err?.name !== "AbortError") {
          setPreview(null);
          setPreviewError("Could not reach GitHub preview.");
        }
      } finally {
        setPreviewLoading(false);
      }
    }, 550);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [repoUrl, open]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setExistingId(null);
    try {
      const { submission } = await fetchJson("/api/submissions", {
        method: "POST",
        body: JSON.stringify({ repoUrl, track, profileId, tagline, demoUrl, videoUrl }),
      });
      toast(
        autoAudit
          ? `Added ${submission.owner}/${submission.repo}. Starting audit…`
          : `Added ${submission.owner}/${submission.repo}. Run the audit to check it.`,
        "ok"
      );
      onClose();
      router.push(autoAudit ? `/submissions/${submission.id}?autorun=1` : `/submissions/${submission.id}`);
    } catch (err: any) {
      setError(err.message);
      if (err.status === 409 && err.data?.submissionId) setExistingId(err.data.submissionId);
    } finally {
      setSubmitting(false);
    }
  }

  const canSubmit = Boolean(repoUrl.trim()) && !preview?.isPrivate && !preview?.duplicateId;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add a repository"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="new-submission" loading={submitting} disabled={!canSubmit}>
            {autoAudit && <Zap className="h-3.5 w-3.5" />}
            {autoAudit ? "Add & run audit" : "Add repository"}
          </Button>
        </>
      }
    >
      <form id="new-submission" onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="repo" className="mb-1.5 block text-[13px] font-medium">
            Public GitHub repository
          </label>
          <input
            id="repo"
            className="input font-mono text-[13px]"
            placeholder="https://github.com/owner/repo"
            value={repoUrl}
            onChange={(e) => {
              setRepoUrl(e.target.value);
              setError(null);
              setExistingId(null);
            }}
            autoFocus
            required
          />
          {previewLoading && (
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-line bg-page/60 px-3 py-2 text-[12px] text-muted">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" /> Inspecting repository on GitHub…
            </div>
          )}
          {previewError && !previewLoading && (
            <div className="mt-2 rounded-lg border border-warn/25 bg-warn-soft px-3 py-2 text-[12px] text-warn">{previewError}</div>
          )}
          {preview && !previewLoading && (
            <div className="mt-2 animate-fade space-y-1.5 rounded-lg border border-accent/25 bg-accent-soft/40 p-3 text-[12.5px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                  {preview.isPrivate ? <Lock className="h-3.5 w-3.5 text-bad" /> : <CheckCircle2 className="h-3.5 w-3.5 text-ok" />}
                  {preview.owner}/{preview.repo}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone="neutral">
                    <GitBranch className="h-3 w-3" /> {preview.branch}
                  </Badge>
                  {preview.license ? (
                    <Badge tone="ok">
                      <Scale className="h-3 w-3" /> {preview.license.spdxId}
                    </Badge>
                  ) : (
                    <Badge tone="warn">No licence</Badge>
                  )}
                </div>
              </div>
              {preview.description && <p className="line-clamp-2 text-[12px] text-muted">{preview.description}</p>}
              {preview.isPrivate && (
                <p className="text-[12px] text-bad">Private repository — make it public before auditing.</p>
              )}
              {preview.duplicateId && (
                <p className="text-[12px] text-warn">
                  Already registered.{" "}
                  <button
                    type="button"
                    className="font-medium text-accent underline"
                    onClick={() => {
                      onClose();
                      router.push(`/submissions/${preview.duplicateId}`);
                    }}
                  >
                    Open submission →
                  </button>
                </p>
              )}
            </div>
          )}
          {!preview && !previewLoading && !previewError && (
            <p className="mt-1 text-2xs text-muted">Paste any public GitHub URL for an instant live preview.</p>
          )}
        </div>
        <div>
          <label htmlFor="profile" className="mb-1.5 block text-[13px] font-medium">
            Check against
          </label>
          <Select
            id="profile"
            value={profileId}
            onChange={setProfileId}
            aria-label="Check against"
            options={[
              { value: "prof_nebius_nvidia_2026", label: "Nebius x NVIDIA Hackathon 2026 requirements" },
              { value: "prof_oss_readiness", label: "Open-source release readiness (general)" },
            ]}
          />
        </div>
        <div>
          <label htmlFor="track" className="mb-1.5 block text-[13px] font-medium">
            Track
          </label>
          <Select
            id="track"
            value={track}
            onChange={(v) => setTrack(v as HackathonTrack)}
            aria-label="Track"
            options={ALL_TRACKS.map((t) => ({ value: t, label: TRACK_LABELS[t] }))}
          />
        </div>
        <div>
          <label htmlFor="tagline" className="mb-1.5 block text-[13px] font-medium">
            Project description <span className="font-normal text-faint">(optional, defaults to the repository description)</span>
          </label>
          <textarea id="tagline" className="input h-20 py-2" value={tagline} onChange={(e) => setTagline(e.target.value)} maxLength={1000} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="demo" className="mb-1.5 block text-[13px] font-medium">
              Demo URL
            </label>
            <input id="demo" className="input" placeholder="https://…" value={demoUrl} onChange={(e) => setDemoUrl(e.target.value)} />
          </div>
          <div>
            <label htmlFor="video" className="mb-1.5 block text-[13px] font-medium">
              Video URL
            </label>
            <input id="video" className="input" placeholder="https://…" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} />
          </div>
        </div>

        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-line bg-elevated/50 px-3.5 py-2.5 text-[13px] transition-colors hover:border-accent/30">
          <span className="flex items-center gap-2 text-ink">
            <Zap className="h-4 w-4 text-accent" />
            <span>
              <strong className="font-medium">Start audit immediately</strong>
              <span className="ml-1.5 text-2xs text-muted">Runs deterministic checks &amp; Nemotron analysis right away</span>
            </span>
          </span>
          <input
            type="checkbox"
            checked={autoAudit}
            onChange={(e) => setAutoAudit(e.target.checked)}
            className="h-4 w-4 accent-[#C2F04A]"
          />
        </label>

        {error && (
          <div className="rounded-md border border-bad/25 bg-bad-soft px-3 py-2 text-[13px] text-bad" role="alert">
            {error}{" "}
            {existingId && (
              <button type="button" className="font-medium underline" onClick={() => router.push(`/submissions/${existingId}`)}>
                Open it
              </button>
            )}
          </div>
        )}
      </form>
    </Modal>
  );
}
