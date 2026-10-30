import { NextResponse } from "next/server";
import { getAuditTrail } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ auditTrail: getAuditTrail().slice(0, 30) });
}
