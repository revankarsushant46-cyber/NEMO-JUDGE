import { NextResponse } from "next/server";
import { listAuditTrailAsync } from "@/lib/db-store";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ auditTrail: (await listAuditTrailAsync()).slice(0, 30) });
}
