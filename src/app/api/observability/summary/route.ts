import { NextResponse } from "next/server";
import { getObservabilitySummary } from "@/lib/server/observability";

export async function GET() {
  const summary = getObservabilitySummary(25);
  return NextResponse.json(summary, {
    headers: { "Cache-Control": "no-store" },
  });
}
