import { NextResponse } from "next/server";
import { getReproducibilityJobs, getSubmissions } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const submissions = getSubmissions().map((s) => ({ id: s.id, name: s.name, owner: s.owner, repo: s.repo, isDemo: s.isDemo }));
  return NextResponse.json({ jobs: getReproducibilityJobs(), submissions });
}
