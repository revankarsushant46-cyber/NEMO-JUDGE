// Exercises the API route handlers end to end against a temporary data store.
// GitHub and Nebius are replaced by a mocked fetch; these are MOCKS, not live integration evidence.

import fs from "fs";
import os from "os";
import path from "path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "nemo-test-"));
process.env.NEMO_DATA_DIR = dataDir;

const SHA = "b".repeat(40);
let nebiusMode: "ok" | "error" | "invented" = "ok";

function mockFetch(url: string | URL, init?: RequestInit): Promise<Response> {
  const u = String(url);
  const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
  const text = (body: string) => Promise.resolve(new Response(body, { status: 200 }));

  if (u === "https://api.github.com/repos/acme/agent") {
    return json({ name: "agent", full_name: "acme/agent", owner: { login: "acme" }, description: "An agent built on Nemotron and Nebius Token Factory.", default_branch: "main", private: false, size: 100, license: { key: "mit", name: "MIT License", spdx_id: "MIT" } });
  }
  if (u === "https://api.github.com/repos/acme/missing") return json({ message: "Not Found" }, 404);
  if (u.startsWith("https://api.github.com/repos/acme/agent/commits/")) return json({ sha: SHA });
  if (u.startsWith("https://api.github.com/repos/acme/agent/git/trees/")) {
    return json({
      truncated: false,
      tree: ["README.md", "LICENSE", "package.json", "src/llm.ts"].map((p) => ({ path: p, type: "blob", size: 200 })),
    });
  }
  if (u.startsWith(`https://raw.githubusercontent.com/acme/agent/${SHA}/`)) {
    const file = u.split(`${SHA}/`)[1];
    const files: Record<string, string> = {
      "README.md": "# Agent\n\n## Install\n\nnpm install\n\n## Run\n\nnpm run dev\n",
      "package.json": JSON.stringify({ scripts: { test: "vitest" } }),
      "src/llm.ts": 'export const base = "https://api.tokenfactory.nebius.com/v1";\nexport const model = "nvidia/Nemotron-3_5-Lightning";\n',
    };
    return text(files[file] ?? "");
  }
  if (u === "https://api.tokenfactory.nebius.com/v1/chat/completions") {
    if (nebiusMode === "error") return json({ error: "upstream unavailable" }, 503);
    const evidenceId = nebiusMode === "invented" ? "EVD-999" : "EVD-001";
    return json({
      id: "chatcmpl-test-123",
      usage: { prompt_tokens: 1000, completion_tokens: 200, total_tokens: 1200 },
      choices: [
        {
          message: {
            content: JSON.stringify({
              findings: [
                {
                  criterion_id: "REQ-14",
                  status: "VERIFIED",
                  severity: "INFO",
                  title: "README claims are supported",
                  summary: "Model client code matches the README description.",
                  reasoning_summary: "src/llm.ts configures the Nebius endpoint and Nemotron model.",
                  evidence_ids: [evidenceId],
                  confidence: 80,
                  uncertainties: "",
                  recommended_action: "None.",
                  requires_human_review: false,
                },
              ],
              rubric_suggestions: [{ criterion_id: "RUB-01", suggested_points: 7, explanation: "Working integration.", evidence_ids: ["EVD-001"] }],
              overall_assessment: "Small but genuine integration.",
              discrepancies: [],
            }),
          },
        },
      ],
    });
  }
  return Promise.reject(new Error(`Unexpected fetch in test: ${u}`));
}

const req = (url: string, body?: unknown) =>
  new NextRequest(`http://localhost${url}`, body === undefined ? undefined : { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

let submissions: typeof import("@/app/api/submissions/route");
let detail: typeof import("@/app/api/submissions/[id]/route");
let audit: typeof import("@/app/api/submissions/[id]/audit/route");
let review: typeof import("@/app/api/submissions/[id]/review/route");

beforeAll(async () => {
  vi.stubGlobal("fetch", vi.fn(mockFetch));
  submissions = await import("@/app/api/submissions/route");
  detail = await import("@/app/api/submissions/[id]/route");
  audit = await import("@/app/api/submissions/[id]/audit/route");
  review = await import("@/app/api/submissions/[id]/review/route");
});

afterAll(() => {
  vi.unstubAllGlobals();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

beforeEach(() => {
  nebiusMode = "ok";
  delete process.env.NEBIUS_API_KEY;
});

async function createAgent(): Promise<string> {
  const res = await submissions.POST(req("/api/submissions", { repoUrl: "https://github.com/acme/agent", track: "CODING_AGENTIC_ENGINEERING" }));
  if (res.status === 409) return (await res.json()).submissionId;
  expect(res.status).toBe(201);
  return (await res.json()).submission.id;
}

describe("submissions API", () => {
  it("seeds a clearly labelled demo record", async () => {
    const res = await submissions.GET(req("/api/submissions"));
    const { submissions: list } = await res.json();
    expect(list.every((s: any) => s.isDemo)).toBe(true);
  });

  it("creates a submission from real repository metadata and rejects duplicates", async () => {
    const id = await createAgent();
    const res = await detail.GET(req(`/api/submissions/${id}`), ctx(id));
    const { submission } = await res.json();
    expect(submission).toMatchObject({ owner: "acme", repo: "agent", isDemo: false, auditStatus: "NEVER_AUDITED", licenseSpdx: "MIT" });

    const dup = await submissions.POST(req("/api/submissions", { repoUrl: "https://github.com/acme/agent", track: "CODING_AGENTIC_ENGINEERING" }));
    expect(dup.status).toBe(409);
  });

  it("validates input and reports unavailable repositories", async () => {
    expect((await submissions.POST(req("/api/submissions", { repoUrl: "not a url", track: "CODING_AGENTIC_ENGINEERING" }))).status).toBe(400);
    expect((await submissions.POST(req("/api/submissions", { repoUrl: "https://github.com/acme/agent", track: "NOPE" }))).status).toBe(400);
    expect((await submissions.POST(req("/api/submissions", { repoUrl: "https://github.com/acme/missing", track: "PERSONAL_AI" }))).status).toBe(404);
  });
});

describe("audit API", () => {
  it("runs deterministic checks only, and says so, when the AI key is missing", async () => {
    const id = await createAgent();
    const res = await audit.POST(req(`/api/submissions/${id}/audit`, {}), ctx(id));
    expect(res.status).toBe(200);
    const { submission } = await res.json();
    expect(submission.analyzedCommit).toBe(SHA);
    expect(submission.auditRuns[0]).toMatchObject({ stage: "COMPLETED", commitSha: SHA, profileVersion: "1.0.0" });
    expect(submission.auditRuns[0].ai.status).toBe("UNAVAILABLE");
    const req14 = submission.latestFindings.find((f: any) => f.criterionId === "REQ-14");
    expect(req14.status).toBe("NOT_VERIFIED");
    const req05 = submission.latestFindings.find((f: any) => f.criterionId === "REQ-05");
    expect(req05).toMatchObject({ status: "VERIFIED" });
    expect(req05.evidence[0]).toMatchObject({ filePath: "src/llm.ts", startLine: 2 });
  });

  it("records provider metadata for a live-shaped (mocked) model call", async () => {
    process.env.NEBIUS_API_KEY = "test-key-not-real-123456";
    const id = await createAgent();
    const { submission } = await (await audit.POST(req(`/api/submissions/${id}/audit`, {}), ctx(id))).json();
    const ai = submission.auditRuns[0].ai;
    expect(ai).toMatchObject({ status: "COMPLETED", responseId: "chatcmpl-test-123", totalTokens: 1200, model: "nvidia/Nemotron-3-Ultra-550b-a55b" });
    expect(submission.latestFindings.find((f: any) => f.verificationMethod === "AI_ASSISTED" && f.status === "VERIFIED")).toBeDefined();
    expect(submission.rubricAssessments.find((a: any) => a.criterionId === "RUB-01")).toMatchObject({ suggestedPoints: 7 });
    expect(submission.rubricAssessments[0].judgePoints).toBeUndefined();
  });

  it("discards AI findings that cite invented evidence", async () => {
    process.env.NEBIUS_API_KEY = "test-key-not-real-123456";
    nebiusMode = "invented";
    const id = await createAgent();
    const { submission } = await (await audit.POST(req(`/api/submissions/${id}/audit`, {}), ctx(id))).json();
    expect(submission.auditRuns[0].ai.rejectedFindings).toHaveLength(1);
    expect(submission.latestFindings.find((f: any) => f.criterionId === "REQ-14").status).toBe("NOT_VERIFIED");
  });

  it("keeps deterministic results when the provider fails", async () => {
    process.env.NEBIUS_API_KEY = "test-key-not-real-123456";
    nebiusMode = "error";
    const id = await createAgent();
    const { submission } = await (await audit.POST(req(`/api/submissions/${id}/audit`, {}), ctx(id))).json();
    expect(submission.auditRuns[0].ai.status).toBe("FAILED");
    expect(submission.auditRuns[0].ai.reason).toMatch(/503/);
    expect(submission.latestFindings.find((f: any) => f.criterionId === "REQ-02").status).toBe("VERIFIED");
  });

  it("audits an explicit commit and records the comparison with the previous run", async () => {
    const id = await createAgent();
    const bad = await audit.POST(req(`/api/submissions/${id}/audit`, { ref: "../x" }), ctx(id));
    expect(bad.status).toBe(400);
    const { submission } = await (await audit.POST(req(`/api/submissions/${id}/audit`, { ref: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb" }), ctx(id))).json();
    expect(submission.auditRuns[0].requestedRef).toBe("bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb");
    expect(Array.isArray(submission.auditRuns[0].changes)).toBe(true);
  });

  it("refuses to audit demo data", async () => {
    const res = await audit.POST(req("/api/submissions/sub_demo_ledgerlens/audit", {}), ctx("sub_demo_ledgerlens"));
    expect(res.status).toBe(400);
  });
});

describe("review API", () => {
  it("records decisions with previous and new values in the audit trail", async () => {
    const id = await createAgent();
    await audit.POST(req(`/api/submissions/${id}/audit`, {}), ctx(id));
    const { submission } = await (await detail.GET(req(`/api/submissions/${id}`), ctx(id))).json();
    const findingId = submission.latestFindings[0].id;

    const noReason = await review.POST(req(`/api/submissions/${id}/review`, { type: "finding", reviewer: "Judge A", findingId, decision: "REJECTED" }), ctx(id));
    expect(noReason.status).toBe(400);

    const needsNote = await review.POST(req(`/api/submissions/${id}/review`, { type: "finding", reviewer: "Judge A", findingId, decision: "NEEDS_EVIDENCE" }), ctx(id));
    expect(needsNote.status).toBe(400);
    const asked = await review.POST(req(`/api/submissions/${id}/review`, { type: "finding", reviewer: "Judge A", findingId, decision: "NEEDS_EVIDENCE", note: "Show the model call in the demo video." }), ctx(id));
    expect(asked.status).toBe(200);

    const ok = await review.POST(req(`/api/submissions/${id}/review`, { type: "finding", reviewer: "Judge A", findingId, decision: "ACCEPTED" }), ctx(id));
    expect(ok.status).toBe(200);

    const score = await review.POST(req(`/api/submissions/${id}/review`, { type: "rubric", reviewer: "Judge A", criterionId: "RUB-01", points: 8 }), ctx(id));
    expect(score.status).toBe(200);
    const tooHigh = await review.POST(req(`/api/submissions/${id}/review`, { type: "rubric", reviewer: "Judge A", criterionId: "RUB-01", points: 11 }), ctx(id));
    expect(tooHigh.status).toBe(400);

    const after = await (await detail.GET(req(`/api/submissions/${id}`), ctx(id))).json();
    expect(after.submission.latestFindings[0]).toMatchObject({ humanReviewStatus: "ACCEPTED", reviewedBy: "Judge A" });
    const entries = after.auditTrail.filter((t: any) => t.actor === "Judge A");
    expect(entries.map((t: any) => t.action)).toEqual(expect.arrayContaining(["FINDING_ACCEPTED", "RUBRIC_SCORED"]));
    expect(entries.find((t: any) => t.action === "RUBRIC_SCORED")).toMatchObject({ previousValue: "not assessed", newValue: "8" });
  });

  it("only allows whitelisted fields to be patched", async () => {
    const id = await createAgent();
    const bad = await detail.PATCH(
      new NextRequest(`http://localhost/api/submissions/${id}`, { method: "PATCH", body: JSON.stringify({ auditStatus: "AUDIT_COMPLETE" }) }),
      ctx(id)
    );
    expect(bad.status).toBe(400);
  });
});
