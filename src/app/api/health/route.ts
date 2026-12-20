import { NextResponse } from "next/server";
import { getEnvHealthReport } from "@/lib/server/env";
import { getObservabilitySummary } from "@/lib/server/observability";

export async function GET() {
  const env = getEnvHealthReport();
  const obs = getObservabilitySummary(0);

  return NextResponse.json(
    {
      status: "ok",
      timestamp: new Date().toISOString(),
      provider: env.provider,
      documentStoreMode: env.documentStoreMode,
      env,
      observability: {
        totalExecutions: obs.totalExecutions,
        errorRate: obs.errorRate,
        latencyP50Ms: obs.latencyP50Ms,
      },
    },
    {
      headers: { "Cache-Control": "no-store" },
    },
  );
}
