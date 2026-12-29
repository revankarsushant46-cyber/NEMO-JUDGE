"use client";

import { useEffect, useState } from "react";
import { Download, Volume2 } from "lucide-react";
import { Badge, Button, Section, useToast } from "./ui";

export function AudioBriefingCard({ submissionId, submissionName }: { submissionId: string; submissionName: string }) {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  async function generate() {
    setLoading(true);
    try {
      const res = await fetch(`/api/submissions/${submissionId}/audio`, { method: "POST" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        toast(err.error || `Audio briefing unavailable (HTTP ${res.status}).`, "bad");
        return;
      }
      const blob = await res.blob();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      const url = URL.createObjectURL(blob);
      setAudioUrl(url);
      toast("Audio briefing ready.", "ok");
    } catch (err: any) {
      toast(err?.message || "Could not generate audio briefing.", "bad");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Section
      title={
        <span className="inline-flex items-center gap-2">
          <Volume2 className="h-4 w-4 text-accent" /> Executive Audio Briefing
        </span>
      }
      actions={<Badge tone="neutral">ElevenLabs TTS</Badge>}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <p className="max-w-xl text-[13px] text-muted">
          Listen to a concise spoken summary of verified requirements, missing deliverables, late flags, and suggested judge questions.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" loading={loading} onClick={generate}>
            <Volume2 className="h-3.5 w-3.5" /> {audioUrl ? "Regenerate" : "Generate briefing"}
          </Button>
          {audioUrl && (
            <a
              href={audioUrl}
              download={`${submissionName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-briefing.mp3`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-[12.5px] text-muted hover:text-ink"
            >
              <Download className="h-3.5 w-3.5" /> MP3
            </a>
          )}
        </div>
        {audioUrl && (
          <audio controls autoPlay src={audioUrl} className="mt-2 w-full rounded-lg" aria-label="Executive audio briefing player" />
        )}
      </div>
    </Section>
  );
}
