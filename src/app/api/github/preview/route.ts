import { NextRequest, NextResponse } from "next/server";
import { parseGithubUrl, fetchRepoMetadata, GithubError } from "@/lib/github";
import { findSubmissionByRepoAsync } from "@/lib/db-store";
import { checkRateLimit, clientIp, rateLimitMessage } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * Live GitHub repository preview for the Add Repository modal.
 * Validates URL, checks duplicates, and fetches lightweight public metadata.
 */
export async function GET(req: NextRequest) {
  const wait = checkRateLimit("create", clientIp(req));
  if (wait) {
    return NextResponse.json({ error: rateLimitMessage(wait) }, { status: 429, headers: { "Retry-After": String(wait) } });
  }
  const rawUrl = new URL(req.url).searchParams.get("url") || "";
  const parsed = parseGithubUrl(rawUrl);
  if (!parsed.isValid) {
    return NextResponse.json({ valid: false, error: parsed.error || "Invalid GitHub URL." }, { status: 400 });
  }
  const existing = await findSubmissionByRepoAsync(parsed.owner, parsed.repo);
  try {
    const meta = await fetchRepoMetadata(parsed.owner, parsed.repo);
    return NextResponse.json({
      valid: true,
      owner: parsed.owner,
      repo: parsed.repo,
      branch: parsed.branch || meta.defaultBranch,
      name: meta.name,
      description: meta.description,
      isPrivate: meta.isPrivate,
      license: meta.license,
      duplicateId: existing?.id ?? null,
    });
  } catch (err: any) {
    if (err instanceof GithubError) {
      const status = err.code === "NOT_FOUND" ? 404 : err.code === "RATE_LIMITED" ? 429 : 502;
      return NextResponse.json({ valid: false, error: err.message }, { status });
    }
    return NextResponse.json({ valid: false, error: "Could not reach GitHub." }, { status: 502 });
  }
}
