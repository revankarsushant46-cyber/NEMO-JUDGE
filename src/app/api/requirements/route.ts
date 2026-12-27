import { NextRequest, NextResponse } from "next/server";
export const dynamic = "force-dynamic";
import { listProfiles, listRubrics } from "@/lib/db-store";

export async function GET() {
  try {
    const profiles = listProfiles();
    const rubrics = listRubrics();
    return NextResponse.json({ profiles, rubrics });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
