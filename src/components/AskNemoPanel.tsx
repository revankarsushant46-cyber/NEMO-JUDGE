"use client";

import { useState } from "react";
import { Bot, Send } from "lucide-react";
import { Badge, Button, Section, useToast } from "./ui";

type QA = { q: string; a: string; model?: string; latencyMs?: number };

const QUICK_QUESTIONS = [
  "Which external APIs or AI models are actually called in code?",
  "Is there any gap between README claims and the verified evidence?",
  "What tests or CI checks exist in this snapshot?",
];

export function AskNemoPanel({ submissionId }: { submissionId: string }) {
  const toast = useToast();
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<QA[]>([]);

  async function ask(q: string) {
    const trimmed = q.trim();
    if (trimmed.length < 4) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/submissions/${submissionId}/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || "Could not get answer.", "bad");
        return;
      }
      setHistory((prev) => [{ q: trimmed, a: data.answer, model: data.model, latencyMs: data.latencyMs }, ...prev]);
      setQuestion("");
    } catch (err: any) {
      toast(err?.message || "Network error.", "bad");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Section
      title={
        <span className="inline-flex items-center gap-2">
          <Bot className="h-4 w-4 text-accent" /> Ask NEMO-JUDGE for extra project info
        </span>
      }
      actions={<Badge tone="neutral">Evidence-grounded AI</Badge>}
    >
      <div className="space-y-3 p-4">
        <div className="flex flex-wrap gap-1.5">
          {QUICK_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={loading}
              onClick={() => ask(q)}
              className="rounded-lg border border-line bg-page/60 px-2.5 py-1 text-[11.5px] text-muted transition-colors hover:border-accent/40 hover:text-ink"
            >
              {q}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(question);
          }}
          className="flex gap-2"
        >
          <input
            className="input min-w-0 flex-1"
            placeholder="Ask anything about this submission's code, APIs, claims, or tests..."
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <Button type="submit" variant="primary" loading={loading} disabled={question.trim().length < 4}>
            <Send className="h-3.5 w-3.5" /> Ask
          </Button>
        </form>

        {history.length > 0 && (
          <div className="space-y-2.5 pt-1">
            {history.map((item, i) => (
              <div key={i} className="rounded-xl border border-line bg-page/60 p-3 text-[13px]">
                <div className="font-medium text-ink">{item.q}</div>
                <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-muted">{item.a}</p>
                <div className="mt-2 text-2xs text-faint">
                  {item.model} {item.latencyMs ? `· ${item.latencyMs}ms` : ""} · Advisory only — verify in source.
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Section>
  );
}
