import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getHackathonByCodeAsync } from "@/lib/db-store";
import { isPastDeadline } from "@/lib/auth";
import { verifySameOrigin } from "@/lib/security";

const Schema = z.object({
  hackathonCode: z.string().trim().min(4).max(32),
});

/** Step 1 of 2-step Organizer/Judge verification: confirm Hackathon Code exists without exposing data. */
export async function POST(req: NextRequest) {
  const originErr = verifySameOrigin(req);
  if (originErr) return NextResponse.json({ error: originErr }, { status: 403 });

  const body = await req.json().catch(() => null);
  const parsed = Schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid Hackathon Code (e.g. NEMO-7K4M)." }, { status: 400 });
  }

  const normalized = parsed.data.hackathonCode.trim().toUpperCase();
  if (normalized === "DEMO-JUDGE") {
    return NextResponse.json(
      { error: "DEMO-JUDGE is the Step-2 preview passcode. Enter Hackathon Code NEMO-NV26 in Step 1 first." },
      { status: 400 }
    );
  }

  const h = await getHackathonByCodeAsync(normalized);
  if (!h) {
    return NextResponse.json({ error: "No hackathon matched that code. Check with your organizer." }, { status: 404 });
  }

  return NextResponse.json({
    found: true,
    hackathon: {
      id: h.id,
      name: h.name,
      organizerName: h.organizerName,
      platform: h.platform,
      mode: h.mode,
      deadline: h.deadline,
      deadlinePassed: isPastDeadline(h.deadline),
      isSample: Boolean(h.isSample),
      hasOrganizerSecret: Boolean(h.organizerSecretHash),
    },
  });
}
