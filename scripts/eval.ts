import "dotenv/config";
import { promises as fs } from "node:fs";
import path from "node:path";
import { getDatasetSummary } from "../src/lib/eval/dataset";
import {
  loadSavedEvalRuns,
  runAllOfflineComparisons,
  runLiveGeminiEval,
  runOfflineEvaluation,
  saveEvalRunReport,
} from "../src/lib/eval/runner";

function parseFlag(name: string): string | undefined {
  const idx = process.argv.indexOf(`--${name}`);
  if (idx >= 0 && process.argv[idx + 1]) return process.argv[idx + 1];
  return undefined;
}

async function main() {
  const cmd = process.argv[2] ?? "compare";
  const split = (parseFlag("split") as "dev" | "eval" | "all" | undefined) ?? "all";
  const limitRaw = parseFlag("limit");
  const limit = limitRaw ? Number.parseInt(limitRaw, 10) : 10;

  if (cmd === "offline") {
    const report = await runOfflineEvaluation("C_dossier_semantic_verifier", split);
    const file = await saveEvalRunReport(report);
    console.log(JSON.stringify({ saved: file, strategy: report.strategy, mode: report.mode, passed: `${report.passedCases}/${report.totalCases}`, passRate: report.passRate, f1: report.classification.f1, unsupportedClaimRate: report.classification.unsupportedClaimRate }, null, 2));
    return;
  }

  if (cmd === "rag") {
    const d = await runOfflineEvaluation("D_rag_semantic", split);
    const e = await runOfflineEvaluation("E_rag_hybrid_rrf", split);
    const f = await runOfflineEvaluation("F_rag_hybrid_rerank", split);
    for (const r of [d, e, f]) await saveEvalRunReport(r);
    console.log(JSON.stringify([d, e, f].map((r) => ({ strategy: r.strategy, passRate: r.passRate, ir: r.ir })), null, 2));
    return;
  }

  if (cmd === "ai") {
    const report = await runLiveGeminiEval({ split: split === "all" ? "eval" : split, limit });
    const file = await saveEvalRunReport(report);
    console.log(JSON.stringify({ saved: file, model: report.model, passed: `${report.passedCases}/${report.totalCases}`, passRate: report.passRate, f1: report.classification.f1, tokens: { in: report.totalInputTokens, out: report.totalOutputTokens }, estimatedCostUsd: report.estimatedCostUsd, latencyP50Ms: report.latencyP50Ms, latencyP95Ms: report.latencyP95Ms }, null, 2));
    return;
  }

  if (cmd === "compare") {
    const reports = await runAllOfflineComparisons(split);
    for (const r of reports) await saveEvalRunReport(r);

    // Persist a real reproducible snapshot of offline/RAG runs for inspection
    const snapshotPath = path.join(process.cwd(), "src", "lib", "eval", "last-verified-baseline.json");
    await fs.writeFile(snapshotPath, JSON.stringify({
      generatedAt: new Date().toISOString(),
      dataset: getDatasetSummary(),
      reports,
    }, null, 2), "utf8");

    console.table(reports.map((r) => ({
      strategy: r.strategy,
      mode: r.mode,
      passed: `${r.passedCases}/${r.totalCases}`,
      passRate: r.passRate !== null ? `${(r.passRate * 100).toFixed(1)}%` : "—",
      f1: r.classification.f1 ?? "—",
      recallAt3: r.ir.recallAt3 ?? "—",
      mrr: r.ir.mrr ?? "—",
      p50ms: r.latencyP50Ms ?? "—",
    })));
    return;
  }

  if (cmd === "report") {
    const saved = await loadSavedEvalRuns();
    console.log(JSON.stringify({ count: saved.length, latest: saved.slice(0, 8).map((r) => ({ runId: r.runId, strategy: r.strategy, mode: r.mode, passRate: r.passRate, timestamp: r.timestamp })) }, null, 2));
    return;
  }

  console.error(`Comando no reconocido: ${cmd}`);
  process.exit(1);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
