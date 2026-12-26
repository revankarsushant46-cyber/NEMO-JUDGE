import { NextResponse } from "next/server";
import { getNebiusConfig, PROMPT_VERSION, AI_LIMITS } from "@/lib/nebius-nemotron";
import { EXECUTION_POLICY } from "@/lib/reproducibility-runner";
import { getDailyAiBudgetStatus } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** Configuration status only. Never returns secret values. */
export async function GET() {
  const c = getNebiusConfig();
  return NextResponse.json({
    ai: {
      configured: c.isConfigured,
      provider: c.provider,
      baseUrl: c.baseUrl,
      model: c.model,
      promptVersion: PROMPT_VERSION,
      limits: AI_LIMITS,
      dailyBudget: getDailyAiBudgetStatus(),
      adminGuardEnabled: Boolean(process.env.NEMO_ADMIN_TOKEN?.trim()),
    },
    github: { tokenConfigured: Boolean(process.env.GITHUB_TOKEN && !process.env.GITHUB_TOKEN.startsWith("your_")) },
    runner: EXECUTION_POLICY,
  });
}
