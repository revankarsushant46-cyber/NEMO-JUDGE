import { NextRequest, NextResponse } from "next/server";
export const dynamic = "force-dynamic";
import { getRequirementProfiles, getRubrics } from "@/lib/db";

export async function GET() {
  try {
    const profiles = getRequirementProfiles();
    const rubrics = getRubrics();
    return NextResponse.json({ profiles, rubrics });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
