import { NextResponse } from "next/server";
import { listReproJobsAsync, listSubmissionsAsync } from "@/lib/db-store";

export const dynamic = "force-dynamic";

export async function GET() {
  const [allSubs, jobs] = await Promise.all([listSubmissionsAsync(), listReproJobsAsync()]);
  const submissions = allSubs.map((s) => ({ id: s.id, name: s.name, owner: s.owner, repo: s.repo, isDemo: s.isDemo }));
  return NextResponse.json({ jobs, submissions });
}
