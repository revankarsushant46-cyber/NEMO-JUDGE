import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSubmissionByIdAsync } from "@/lib/db-store";
import { getNebiusConfig, sanitizeEvidenceText } from "@/lib/nebius-nemotron";
import { checkGlobalDailyAiBudget, checkRateLimit, clientIp, rateLimitMessage } from "@/lib/rate-limit";
import { redactSecrets, verifySameOrigin } from "@/lib/security";

export const maxDuration = 60;

const AskSchema = z.object({
  question: z.string().trim().min(4).max(500),
});

/**
 * Judge follow-up Q&A helper: answers extra questions about a submission strictly
 * from the collected findings/evidence using the configured NVIDIA Nemotron model.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const originErr = verifySameOrigin(req);
  if (originErr) return NextResponse.json({ error: originErr }, { status: 403 });

  const wait = checkRateLimit("audit", clientIp(req));
  if (wait) return NextResponse.json({ error: rateLimitMessage(wait) }, { status: 429, headers: { "Retry-After": String(wait) } });

  const { id } = await params;
  const sub = await getSubmissionByIdAsync(id);
  if (!sub) return NextResponse.json({ error: "Submission not found." }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = AskSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Enter a question (4–500 characters)." }, { status: 400 });

  const config = getNebiusConfig();
  if (!config.isConfigured) {
    return NextResponse.json(
      { error: "AI provider is not configured on this server (set NVIDIA_API_KEY or NEBIUS_API_KEY)." },
      { status: 503 }
    );
  }

  const budget = checkGlobalDailyAiBudget();
  if (!budget.allowed) {
    return NextResponse.json({ error: `Daily AI budget reached (${budget.used}/${budget.limit}).` }, { status: 429 });
  }

  // Build grounded evidence summary from already-collected audit findings & metadata.
  const contextLines: string[] = [
    `Project: ${sub.name} (${sub.repoUrl})`,
    `Track: ${sub.track}`,
    `License: ${sub.licenseSpdx || "Unknown"}`,
    `Commit: ${sub.analyzedCommit || "Not audited yet"}`,
    `Demo URL: ${sub.demoUrl || "Not provided"}`,
    `Video URL: ${sub.videoUrl || "Not provided"}`,
    `Late submission: ${sub.isLate ? "YES" : "NO"}`,
    "",
    "Collected Findings & Evidence:",
  ];
  for (const f of sub.latestFindings.slice(0, 20)) {
    contextLines.push(`- [${f.criterionId}] ${f.title}: ${f.status} (${f.severity}) — ${sanitizeEvidenceText(f.summary)}`);
    for (const e of f.evidence.slice(0, 2)) {
      const loc = e.filePath ? `${e.filePath}${e.startLine ? `:${e.startLine}` : ""}` : e.kind;
      const snip = e.snippet ? sanitizeEvidenceText(e.snippet.slice(0, 350)) : "";
      contextLines.push(`    * ${e.id} (${loc}): ${sanitizeEvidenceText(e.description)} ${snip}`);
    }
  }
  const lastAi = sub.auditRuns[0]?.ai;
  if (lastAi?.overallAssessment) {
    contextLines.push("", `Previous AI summary: ${sanitizeEvidenceText(lastAi.overallAssessment)}`);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 35_000);
  try {
    const started = Date.now();
    const res = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}` },
      body: JSON.stringify({
        model: config.model,
        temperature: 0.1,
        max_tokens: 800,
        ...(config.provider === "nvidia-build" ? { chat_template_kwargs: { enable_thinking: false } } : {}),
        messages: [
          {
            role: "system",
            content:
              "You are NEMO-JUDGE's judge research assistant. Answer ONLY using the supplied repository findings and evidence excerpts. Cite evidence IDs (e.g. EVD-001) or file paths when present. If the collected evidence does not answer the question, explicitly say it is not verified in the current snapshot.",
          },
          {
            role: "user",
            content: `Evidence snapshot:\n${contextLines.join("\n").slice(0, 18000)}\n\nJudge question: ${parsed.data.question}`,
          },
        ],
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const msg = redactSecrets((await res.text()).slice(0, 250), config.apiKey);
      return NextResponse.json({ error: `Provider error (${res.status}): ${msg}` }, { status: 502 });
    }
    const data = await res.json();
    const answer = (data.choices?.[0]?.message?.content || "").replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    return NextResponse.json({
      answer: answer || "No answer returned from model.",
      model: config.model,
      latencyMs: Date.now() - started,
      totalTokens: data.usage?.total_tokens,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: redactSecrets(err?.name === "AbortError" ? "Timed out waiting for model." : String(err?.message || err), config.apiKey) },
      { status: 502 }
    );
  } finally {
    clearTimeout(timer);
  }
}
