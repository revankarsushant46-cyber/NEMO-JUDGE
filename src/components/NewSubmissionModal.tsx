"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ALL_TRACKS, HackathonTrack, TRACK_LABELS } from "@/types";
import { fetchJson } from "@/lib/format";
import { Button, Modal, useToast } from "./ui";
import { Select } from "./Select";

export function NewSubmissionModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [repoUrl, setRepoUrl] = useState("");
  const [track, setTrack] = useState<HackathonTrack>("CODING_AGENTIC_ENGINEERING");
  const [profileId, setProfileId] = useState("prof_nebius_nvidia_2026");
  const [tagline, setTagline] = useState("");
  const [demoUrl, setDemoUrl] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [existingId, setExistingId] = useState<string | null>(null);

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
      toast(`Added ${submission.owner}/${submission.repo}. Run the audit to check it.`, "ok");
      onClose();
      router.push(`/submissions/${submission.id}`);
    } catch (err: any) {
      setError(err.message);
      if (err.status === 409 && err.data?.submissionId) setExistingId(err.data.submissionId);
    } finally {
      setSubmitting(false);
    }
  }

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
          <Button variant="primary" type="submit" form="new-submission" loading={submitting} disabled={!repoUrl.trim()}>
            Add repository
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
            onChange={(e) => setRepoUrl(e.target.value)}
            autoFocus
            required
          />
          <p className="mt-1 text-2xs text-muted">Metadata is read from the GitHub API. Private repositories are not supported yet.</p>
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
