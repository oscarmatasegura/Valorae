import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDatasetSummary } from "@/lib/eval/dataset";
import {
  loadSavedEvalRuns,
  runAllOfflineComparisons,
  saveEvalRunReport,
} from "@/lib/eval/runner";
import { getObservabilitySummary } from "@/lib/server/observability";

const postSchema = z.object({
  split: z.enum(["dev", "eval", "all"]).default("all"),
});

export async function GET() {
  const runs = await loadSavedEvalRuns();
  return NextResponse.json({
    dataset: getDatasetSummary(),
    runs: runs.slice(0, 20),
    observability: getObservabilitySummary(20),
  }, {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: NextRequest) {
  let raw: unknown = {};
  try {
    raw = await request.json();
  } catch {}
  const parsed = postSchema.safeParse(raw);
  const split = parsed.success ? parsed.data.split : "all";

  const reports = await runAllOfflineComparisons(split);
  for (const r of reports) {
    await saveEvalRunReport(r);
  }

  return NextResponse.json({
    dataset: getDatasetSummary(),
    runs: reports,
    observability: getObservabilitySummary(20),
  });
}
