import { NextResponse } from "next/server";
import { getHealthStatus } from "@/lib/health";

export const runtime = "nodejs";

export function GET() {
  return NextResponse.json({
    ok: true,
    data: getHealthStatus(),
    error: null,
    requestId: crypto.randomUUID()
  });
}
