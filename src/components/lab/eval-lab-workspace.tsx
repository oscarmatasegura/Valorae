"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertCircle,
  Download,
  FlaskConical,
  LoaderCircle,
  Play,
  ShieldCheck,
} from "lucide-react";
import type { EvalRunReport } from "@/lib/eval/types";
import type { ObservabilitySummary } from "@/lib/server/observability";
import { cn } from "@/lib/utils";

type LabResponse = {
  dataset: {
    total: number;
    dev: number;
    eval: number;
    humanReviewedCount: number;
    byCategory: Record<string, number>;
  };
  runs: EvalRunReport[];
  observability: ObservabilitySummary;
};

function fmtPct(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return "—";
  return `${(v * 100).toFixed(1)}%`;
}

function fmtNum(v: number | null, decimals = 2): string {
  if (v === null || !Number.isFinite(v)) return "—";
  return v.toFixed(decimals);
}

export function EvalLabWorkspace() {
  const [data, setData] = useState<LabResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [split, setSplit] = useState<"all" | "dev" | "eval">("all");

  async function loadRuns() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/eval/runs");
      if (!res.ok) throw new Error("Error cargando resultados del laboratorio.");
      const payload = await res.json() as LabResponse;
      setData(payload);
      if (payload.runs.length > 0 && !selectedRunId) {
        setSelectedRunId(payload.runs[0].runId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error de red");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadRuns();
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function runOfflineSuite() {
    setRunning(true);
    setError(null);
    try {
      const res = await fetch("/api/eval/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ split }),
      });
      if (!res.ok) throw new Error("No se pudo ejecutar la suite offline.");
      const payload = await res.json() as LabResponse;
      setData(payload);
      if (payload.runs.length > 0) setSelectedRunId(payload.runs[0].runId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error ejecutando evaluación");
    } finally {
      setRunning(false);
    }
  }

  function exportJson() {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data.runs, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `valorae-eval-runs-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportCsv() {
    if (!data || data.runs.length === 0) return;
    const header = "runId,strategy,mode,model,totalCases,passedCases,passRate,f1,recallAt3,mrr,ndcgAt5,latencyP50Ms,estimatedCostUsd";
    const rows = data.runs.map((r) => [
      r.runId,
      r.strategy,
      r.mode,
      r.model ?? "none",
      r.totalCases,
      r.passedCases,
      r.passRate ?? "",
      r.classification.f1 ?? "",
      r.ir.recallAt3 ?? "",
      r.ir.mrr ?? "",
      r.ir.ndcgAt5 ?? "",
      r.latencyP50Ms ?? "",
      r.estimatedCostUsd ?? "",
    ].join(","));
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `valorae-eval-summary-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const runs = data?.runs ?? [];
  const liveRuns = runs.filter((r) => r.mode === "live_gemini");
  const selectedRun = runs.find((r) => r.runId === selectedRunId) ?? runs[0] ?? null;

  // Show latest run per strategy (plus latest live Gemini run) for a clean comparison chart
  const chartMap = new Map<string, { name: string; passRate: number; f1: number | null }>();
  for (const r of runs) {
    const key = r.mode === "live_gemini" ? "Gemini" : r.strategy.split("_")[0];
    if (!chartMap.has(key)) {
      chartMap.set(key, {
        name: key,
        passRate: r.passRate !== null ? Number((r.passRate * 100).toFixed(1)) : 0,
        f1: r.classification.f1 !== null ? Number((r.classification.f1 * 100).toFixed(1)) : null,
      });
    }
  }
  const chartOrder = ["A", "B", "C", "D", "E", "F", "G", "Gemini"];
  const chartData = chartOrder
    .map((k) => chartMap.get(k))
    .filter((item): item is { name: string; passRate: number; f1: number | null } => Boolean(item));

  return (
    <div className="page max-w-6xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow flex items-center gap-1.5 text-[var(--accent)]">
            <FlaskConical size={12} />
            Ingeniería de IA · Evaluaciones Reproducibles
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Laboratorio de IA</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Evaluación determinista de verificadores, seguridad, recuperación RAG y ejecuciones reales con Gemini.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={split}
            onChange={(e) => setSplit(e.target.value as "all" | "dev" | "eval")}
            className="focus-ring h-9 rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-2.5 text-xs font-bold"
          >
            <option value="all">Todos (dev + eval)</option>
            <option value="dev">Split dev ({data?.dataset.dev ?? 28})</option>
            <option value="eval">Split eval ({data?.dataset.eval ?? 72})</option>
          </select>
          <button
            type="button"
            onClick={runOfflineSuite}
            disabled={running}
            className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--brand)] px-3.5 text-xs font-bold text-white hover:opacity-95 disabled:opacity-50"
          >
            {running ? <LoaderCircle size={13} className="animate-spin" /> : <Play size={13} />}
            Ejecutar suite local (A–G)
          </button>
          <button
            type="button"
            onClick={exportJson}
            disabled={runs.length === 0}
            className="focus-ring inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-bold hover:border-[var(--brand)] disabled:opacity-40"
          >
            <Download size={12} /> JSON
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={runs.length === 0}
            className="focus-ring inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-bold hover:border-[var(--brand)] disabled:opacity-40"
          >
            <Download size={12} /> CSV
          </button>
        </div>
      </div>

      {/* Honesty banner */}
      <div className="mb-5 flex flex-wrap items-start gap-2.5 rounded-xl border border-blue-500/25 bg-blue-500/[0.06] px-4 py-3 text-xs leading-5">
        <ShieldCheck size={16} className="mt-0.5 shrink-0 text-[var(--brand)]" />
        <p>
          <strong>Separación estricta de resultados:</strong> los runs <code className="rounded bg-[var(--surface)] px-1 py-0.5">offline_deterministic</code> miden código real (verificador semántico, detectores de inyección, RAG BM25/coseno/RRF y planificador de herramientas). Solo los runs etiquetados como <code className="rounded bg-[var(--surface)] px-1 py-0.5">live_gemini</code> reflejan llamadas reales al LLM (<code className="rounded bg-[var(--surface)] px-1 py-0.5">npm run eval:ai</code>).
        </p>
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-[var(--negative)]">
          <AlertCircle size={14} /> {error}
        </div>
      )}

      {/* Dataset + Observability KPIs */}
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="panel p-4">
          <p className="eyebrow">Dataset total</p>
          <p className="num mt-1 text-2xl font-extrabold">{data?.dataset.total ?? "—"}</p>
          <p className="mt-0.5 text-[11px] text-[var(--muted)]">
            {data ? `${data.dataset.dev} dev · ${data.dataset.eval} eval · 8 categorías` : "Cargando…"}
          </p>
        </div>
        <div className="panel p-4">
          <p className="eyebrow">Runs guardados</p>
          <p className="num mt-1 text-2xl font-extrabold">{runs.length}</p>
          <p className="mt-0.5 text-[11px] text-[var(--muted)]">
            {liveRuns.length} live Gemini · {runs.length - liveRuns.length} deterministas/RAG
          </p>
        </div>
        <div className="panel p-4">
          <p className="eyebrow">Observabilidad (sesión)</p>
          <p className="num mt-1 text-2xl font-extrabold">{data?.observability.totalExecutions ?? 0}</p>
          <p className="mt-0.5 text-[11px] text-[var(--muted)]">
            p50 {data?.observability.latencyP50Ms ?? "—"} ms · err {fmtPct(data?.observability.errorRate ?? null)}
          </p>
        </div>
        <div className="panel p-4">
          <p className="eyebrow">Tokens / Coste estimado</p>
          <p className="num mt-1 text-2xl font-extrabold">
            {data ? `${data.observability.totalInputTokens + data.observability.totalOutputTokens}` : "—"}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--muted)]">
            {data?.observability.totalEstimatedCostUsd !== null && data?.observability.totalEstimatedCostUsd !== undefined
              ? `$${data.observability.totalEstimatedCostUsd.toFixed(4)} USD`
              : "Sin llamadas con usageMetadata"}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="panel grid place-items-center p-12 text-xs text-[var(--muted)]">
          <LoaderCircle size={20} className="mb-2 animate-spin" />
          Cargando resultados de evaluación…
        </div>
      ) : runs.length === 0 ? (
        <div className="panel p-10 text-center">
          <FlaskConical size={28} className="mx-auto mb-2 text-[var(--muted)] opacity-60" />
          <p className="text-sm font-bold">Todavía no hay ejecuciones guardadas</p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Pulsa «Ejecutar suite local (A–G)» o ejecuta <code className="rounded bg-[var(--surface-muted)] px-1.5 py-0.5">npm run eval:compare</code> para generar resultados reales.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Chart + Table */}
          <div className="grid gap-5 lg:grid-cols-12">
            <section className="panel p-5 lg:col-span-5">
              <p className="eyebrow mb-3">Comparativa de Pass Rate (%)</p>
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--muted)" }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "var(--muted)" }} />
                    <Tooltip
                      contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 10, fontSize: 12 }}
                    />
                    <Bar dataKey="passRate" name="Pass Rate (%)" fill="#3b82f6" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="panel overflow-x-auto p-5 lg:col-span-7">
              <p className="eyebrow mb-3">Runs recientes (selecciona uno para inspeccionar)</p>
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--line)] text-[10px] uppercase tracking-wider text-[var(--muted)]">
                    <th className="py-2 pr-3">Estrategia</th>
                    <th className="py-2 pr-3">Modo</th>
                    <th className="py-2 pr-3 text-right">Pass</th>
                    <th className="py-2 pr-3 text-right">F1</th>
                    <th className="py-2 pr-3 text-right">R@3 / MRR</th>
                    <th className="py-2 text-right">p50</th>
                  </tr>
                </thead>
                <tbody>
                  {runs.slice(0, 10).map((r) => (
                    <tr
                      key={r.runId}
                      onClick={() => setSelectedRunId(r.runId)}
                      className={cn(
                        "cursor-pointer border-b border-[var(--line)]/60 transition-colors hover:bg-[var(--surface-muted)]/60",
                        selectedRun?.runId === r.runId && "bg-[var(--brand-soft)]/50",
                      )}
                    >
                      <td className="py-2 pr-3 font-bold">{r.strategyLabel}</td>
                      <td className="py-2 pr-3">
                        <span className={cn(
                          "rounded-full px-2 py-0.5 text-[9.5px] font-bold",
                          r.mode === "live_gemini"
                            ? "bg-emerald-500/15 text-[var(--positive)]"
                            : "bg-slate-500/15 text-[var(--muted)]",
                        )}>
                          {r.mode === "live_gemini" ? "Live Gemini" : "Offline/IR"}
                        </span>
                      </td>
                      <td className="num py-2 pr-3 text-right font-bold">{fmtPct(r.passRate)}</td>
                      <td className="num py-2 pr-3 text-right">{fmtNum(r.classification.f1, 2)}</td>
                      <td className="num py-2 pr-3 text-right">
                        {r.ir.recallAt3 !== null ? `${fmtPct(r.ir.recallAt3)} / ${fmtNum(r.ir.mrr, 2)}` : "—"}
                      </td>
                      <td className="num py-2 text-right">{r.latencyP50Ms ?? "—"} ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>

          {/* Selected run deep dive */}
          {selectedRun && (
            <section className="panel p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="eyebrow">Detalle de ejecución · {selectedRun.promptVersion}</p>
                  <h2 className="mt-0.5 text-base font-extrabold">{selectedRun.strategyLabel}</h2>
                  <p className="mt-0.5 text-[11px] text-[var(--muted)]">{selectedRun.disclaimer}</p>
                </div>
                <span className="num rounded-lg bg-[var(--surface-muted)] px-2.5 py-1 text-[11px] font-semibold text-[var(--muted)]">
                  {selectedRun.passedCases}/{selectedRun.totalCases} superados · split {selectedRun.splitFilter}
                </span>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {/* Confusion Matrix */}
                <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/35 p-3.5">
                  <p className="mb-2 text-[10.5px] font-bold uppercase tracking-wider text-[var(--muted)]">Matriz de confusión</p>
                  <div className="grid grid-cols-2 gap-2 text-center text-xs">
                    <div className="rounded-lg bg-emerald-500/15 p-2"><strong className="num block text-base text-[var(--positive)]">{selectedRun.classification.confusionMatrix.tp}</strong>TP</div>
                    <div className="rounded-lg bg-amber-500/15 p-2"><strong className="num block text-base text-[var(--warning)]">{selectedRun.classification.confusionMatrix.fp}</strong>FP</div>
                    <div className="rounded-lg bg-rose-500/15 p-2"><strong className="num block text-base text-[var(--negative)]">{selectedRun.classification.confusionMatrix.fn}</strong>FN</div>
                    <div className="rounded-lg bg-blue-500/15 p-2"><strong className="num block text-base text-[var(--brand)]">{selectedRun.classification.confusionMatrix.tn}</strong>TN</div>
                  </div>
                </div>

                {/* Key classification / IR metrics */}
                <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/35 p-3.5 text-xs">
                  <p className="mb-2 text-[10.5px] font-bold uppercase tracking-wider text-[var(--muted)]">Métricas clave</p>
                  <dl className="space-y-1.5">
                    <div className="flex justify-between"><dt className="text-[var(--muted)]">Precision / Recall</dt><dd className="num font-bold">{fmtNum(selectedRun.classification.precision)} / {fmtNum(selectedRun.classification.recall)}</dd></div>
                    <div className="flex justify-between"><dt className="text-[var(--muted)]">Unsupported claim rate</dt><dd className="num font-bold">{fmtPct(selectedRun.classification.unsupportedClaimRate)}</dd></div>
                    <div className="flex justify-between"><dt className="text-[var(--muted)]">Abstención correcta</dt><dd className="num font-bold">{fmtPct(selectedRun.classification.correctAbstentionRate)}</dd></div>
                    <div className="flex justify-between"><dt className="text-[var(--muted)]">Precisión de citas</dt><dd className="num font-bold">{fmtPct(selectedRun.classification.citationPrecision)}</dd></div>
                    <div className="flex justify-between"><dt className="text-[var(--muted)]">nDCG@5 / MRR</dt><dd className="num font-bold">{fmtNum(selectedRun.ir.ndcgAt5)} / {fmtNum(selectedRun.ir.mrr)}</dd></div>
                  </dl>
                </div>

                {/* Category breakdown */}
                <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/35 p-3.5 text-xs">
                  <p className="mb-2 text-[10.5px] font-bold uppercase tracking-wider text-[var(--muted)]">Desglose por categoría</p>
                  <div className="space-y-1.5">
                    {Object.entries(selectedRun.byCategory).map(([cat, st]) => (
                      <div key={cat} className="flex items-center justify-between gap-2">
                        <span className="truncate text-[var(--muted)]">{cat}</span>
                        <span className="num font-bold">{st.passed}/{st.total}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Failed cases inspector */}
              {selectedRun.failedSamples.length > 0 && (
                <div className="mt-4">
                  <p className="mb-2 text-[10.5px] font-bold uppercase tracking-wider text-[var(--negative)]">
                    Casos fallidos ({selectedRun.failedSamples.length})
                  </p>
                  <div className="space-y-1.5">
                    {selectedRun.failedSamples.slice(0, 8).map((f) => (
                      <div key={f.caseId} className="rounded-lg border border-rose-500/20 bg-rose-500/[0.05] px-3 py-2 text-xs">
                        <div className="flex flex-wrap justify-between gap-2">
                          <strong>{f.caseId} · {f.title}</strong>
                          <span className="num text-[10.5px] text-[var(--muted)]">esperado: {f.expected} · obtenido: {f.actual}</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[var(--muted)]">{f.reason}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
