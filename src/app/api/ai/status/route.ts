import { NextResponse } from "next/server";
import { getNebiusConfig, PROMPT_VERSION, AI_LIMITS } from "@/lib/nebius-nemotron";
import { EXECUTION_POLICY } from "@/lib/reproducibility-runner";

export const dynamic = "force-dynamic";

/** Configuration status only. Never returns secret values. */
export async function GET() {
  const c = getNebiusConfig();
  return NextResponse.json({
    ai: { configured: c.isConfigured, baseUrl: c.baseUrl, model: c.model, promptVersion: PROMPT_VERSION, limits: AI_LIMITS },
    github: { tokenConfigured: Boolean(process.env.GITHUB_TOKEN && !process.env.GITHUB_TOKEN.startsWith("your_")) },
    runner: EXECUTION_POLICY,
  });
}
