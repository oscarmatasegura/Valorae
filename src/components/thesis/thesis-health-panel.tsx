"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  HeartPulse,
  HelpCircle,
  LoaderCircle,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";
import type {
  ThesisCondition,
  ThesisConditionMetric,
  ThesisConditionOperator,
  ThesisConditionStatus,
  ThesisHealthReport,
} from "@/lib/financial/portfolio";
import { useUserWorkspace, workspaceActions } from "@/lib/storage/user-workspace";
import { OPERATOR_LABELS, THESIS_METRIC_CATALOG } from "@/lib/thesis/rules-engine";
import { cn } from "@/lib/utils";

const STATUS_STYLE: Record<ThesisConditionStatus, { label: string; className: string; icon: typeof CheckCircle2 }> = {
  cumplida: { label: "Cumplida", className: "bg-emerald-500/15 text-[var(--positive)] ring-1 ring-emerald-500/30", icon: CheckCircle2 },
  en_vigilancia: { label: "En vigilancia", className: "bg-amber-500/15 text-[var(--warning)] ring-1 ring-amber-500/30", icon: AlertTriangle },
  incumplida: { label: "Incumplida", className: "bg-rose-500/15 text-[var(--negative)] ring-1 ring-rose-500/30", icon: XCircle },
  informacion_insuficiente: { label: "Sin dato", className: "bg-slate-500/15 text-[var(--muted)] ring-1 ring-slate-500/30", icon: HelpCircle },
  pendiente_actualizacion: { label: "Pendiente", className: "bg-blue-500/15 text-[var(--brand)] ring-1 ring-blue-500/30", icon: RefreshCw },
};

const OVERALL_LABEL = {
  saludable: { label: "Tesis saludable", className: "bg-emerald-500/15 text-[var(--positive)] ring-1 ring-emerald-500/30" },
  en_vigilancia: { label: "En vigilancia", className: "bg-amber-500/15 text-[var(--warning)] ring-1 ring-amber-500/30" },
  deteriorada: { label: "Tesis deteriorada", className: "bg-rose-500/15 text-[var(--negative)] ring-1 ring-rose-500/30" },
  informacion_insuficiente: { label: "Datos insuficientes", className: "bg-slate-500/15 text-[var(--muted)] ring-1 ring-slate-500/30" },
  sin_condiciones: { label: "Sin condiciones", className: "bg-slate-500/10 text-[var(--muted)] ring-1 ring-[var(--line)]" },
};

function fmtVal(value: number | null, unit: "pct" | "multiple"): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return unit === "pct" ? `${(value * 100).toFixed(1)}%` : `${value.toFixed(2)}x`;
}

let localConditionSeq = 0;
function nextConditionId(ticker: string, prefix = "c"): string {
  localConditionSeq += 1;
  return `${prefix}-${ticker}-${localConditionSeq}-${Math.random().toString(36).slice(2, 6)}`;
}

export function ThesisHealthPanel({
  ticker,
  redLines,
  summary,
}: {
  ticker: string;
  redLines: string;
  summary: string;
}) {
  const cleanTicker = ticker.trim().toUpperCase();
  const workspace = useUserWorkspace();
  const thesis = workspace.theses[cleanTicker];
  const conditions = thesis?.conditions ?? [];
  const report = thesis?.lastHealthReport ?? null;

  const [evaluating, setEvaluating] = useState(false);
  const [proposing, setProposing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [proposals, setProposals] = useState<Omit<ThesisCondition, "id">[]>([]);
  const [proposalSource, setProposalSource] = useState<"gemini" | "deterministic" | null>(null);

  const [newMetric, setNewMetric] = useState<ThesisConditionMetric>("roicMedian5y");
  const [newOp, setNewOp] = useState<ThesisConditionOperator>("gte");
  const [newThreshold, setNewThreshold] = useState("15");

  const catalogEntry = THESIS_METRIC_CATALOG.find((c) => c.metric === newMetric) ?? THESIS_METRIC_CATALOG[0];

  function addManualCondition() {
    const rawNum = Number(newThreshold.replace(",", "."));
    if (!Number.isFinite(rawNum)) return;
    const threshold = catalogEntry.unit === "pct" ? rawNum / 100 : rawNum;
    const next: ThesisCondition[] = [
      ...conditions,
      {
        id: nextConditionId(cleanTicker),
        metric: catalogEntry.metric,
        label: catalogEntry.label,
        operator: newOp,
        threshold: Number(threshold.toFixed(4)),
        unit: catalogEntry.unit,
        tolerancePct: 0.1,
        severity: "alta",
        source: "manual",
        active: true,
      },
    ];
    workspaceActions.saveThesisConditions(cleanTicker, next, { summary, redLines });
  }

  function removeCondition(id: string) {
    workspaceActions.saveThesisConditions(
      cleanTicker,
      conditions.filter((c) => c.id !== id),
    );
  }

  async function evaluateNow() {
    if (conditions.length === 0) {
      setError("Añade al menos una condición antes de evaluar.");
      return;
    }
    setEvaluating(true);
    setError(null);
    try {
      const res = await fetch("/api/thesis/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticker: cleanTicker, conditions }),
      });
      const data = await res.json() as ThesisHealthReport & { error?: string };
      if (!res.ok) {
        setError(data.error ?? "No se pudo evaluar la tesis.");
        return;
      }
      workspaceActions.saveThesisHealthReport(cleanTicker, data);
    } catch {
      setError("Error de red al evaluar condiciones.");
    } finally {
      setEvaluating(false);
    }
  }

  async function suggestFromRedLines() {
    setProposing(true);
    setError(null);
    try {
      const res = await fetch("/api/thesis/propose-conditions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticker: cleanTicker, redLines, summary }),
      });
      const data = await res.json() as {
        source?: "gemini" | "deterministic";
        proposals?: Omit<ThesisCondition, "id">[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "No se pudieron sugerir condiciones.");
        return;
      }
      setProposalSource(data.source ?? "deterministic");
      setProposals(data.proposals ?? []);
    } catch {
      setError("Error de red al sugerir condiciones.");
    } finally {
      setProposing(false);
    }
  }

  function approveProposal(index: number) {
    const p = proposals[index];
    if (!p) return;
    const next: ThesisCondition[] = [
      ...conditions,
      { ...p, id: nextConditionId(cleanTicker, "c-ai"), active: true },
    ];
    workspaceActions.saveThesisConditions(cleanTicker, next, { summary, redLines });
    setProposals((prev) => prev.filter((_, idx) => idx !== index));
  }

  return (
    <div id="salud-tesis" className="mt-5 rounded-2xl border border-[var(--line)] bg-[var(--surface-muted)]/35 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <HeartPulse size={16} className="text-[var(--brand)]" />
          <div>
            <h3 className="text-sm font-extrabold tracking-tight">Salud de la tesis</h3>
            <p className="text-[11px] text-[var(--muted)]">
              Evaluación determinista de líneas rojas contra fundamentales reales (sin LLM en el cálculo).
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {report && (
            <span className={cn("rounded-full px-2.5 py-0.5 text-[10.5px] font-bold", OVERALL_LABEL[report.overallStatus].className)}>
              {OVERALL_LABEL[report.overallStatus].label}
            </span>
          )}
          <button
            type="button"
            onClick={suggestFromRedLines}
            disabled={proposing}
            className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 text-[11px] font-bold hover:border-[var(--accent)]"
          >
            {proposing ? <LoaderCircle size={12} className="animate-spin" /> : <Sparkles size={12} className="text-[var(--accent)]" />}
            Sugerir desde texto
          </button>
          <button
            type="button"
            onClick={evaluateNow}
            disabled={evaluating}
            className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--brand)] px-3 text-[11px] font-bold text-white hover:opacity-95"
          >
            {evaluating ? <LoaderCircle size={12} className="animate-spin" /> : <RefreshCw size={12} />}
            Reevaluar ahora
          </button>
        </div>
      </div>

      {error && (
        <p className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-[var(--negative)]">
          {error}
        </p>
      )}

      {/* Proposed conditions (require explicit approval) */}
      {proposals.length > 0 && (
        <div className="mt-3 rounded-xl border border-[var(--accent)]/35 bg-[var(--accent)]/10 p-3">
          <p className="mb-2 text-[11px] font-bold text-[var(--accent)]">
            Propuestas ({proposalSource === "gemini" ? "Sugerencia IA" : "Parser determinista"}) — requieren aprobación explícita
          </p>
          <div className="space-y-1.5">
            {proposals.map((p, idx) => (
              <div key={`${p.metric}-${idx}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--surface)] px-3 py-2 text-xs">
                <span>
                  <strong>{p.label}</strong> {OPERATOR_LABELS[p.operator]} <span className="num font-bold">{fmtVal(p.threshold, p.unit)}</span>
                  <span className="ml-2 text-[10.5px] text-[var(--muted)]">{p.note}</span>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => approveProposal(idx)}
                    className="inline-flex h-7 items-center gap-1 rounded-md bg-emerald-600 px-2.5 text-[10.5px] font-bold text-white hover:bg-emerald-500"
                  >
                    <Check size={11} /> Aprobar y activar
                  </button>
                  <button
                    type="button"
                    onClick={() => setProposals((prev) => prev.filter((_, i) => i !== idx))}
                    className="inline-flex h-7 items-center rounded-md border border-[var(--line)] px-2 text-[10.5px] font-semibold text-[var(--muted)] hover:text-[var(--foreground)]"
                  >
                    Descartar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active conditions & last deterministic evaluation */}
      <div className="mt-3 space-y-2">
        {conditions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--line)] px-3 py-3 text-xs text-[var(--muted)]">
            Aún no hay condiciones verificables activas. Añade una manualmente o pulsa «Sugerir desde texto».
          </p>
        ) : (
          conditions.map((cond) => {
            const ev = report?.evaluations.find((e) => e.conditionId === cond.id);
            const meta = ev ? STATUS_STYLE[ev.status] : STATUS_STYLE.pendiente_actualizacion;
            const Icon = meta.icon;
            return (
              <div key={cond.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold", meta.className)}>
                      <Icon size={11} /> {meta.label}
                    </span>
                    <span className="text-xs font-bold">{cond.label}</span>
                    <span className="num text-[11px] font-semibold text-[var(--muted)]">
                      {OPERATOR_LABELS[cond.operator]} {fmtVal(cond.threshold, cond.unit)}
                    </span>
                    {ev && (
                      <span className="num text-[11px] font-extrabold text-[var(--foreground)]">
                        Actual: {fmtVal(ev.actualValue, cond.unit)}
                      </span>
                    )}
                    {cond.source === "ai_approved" && (
                      <span className="rounded bg-[var(--accent)]/15 px-1.5 py-0.5 text-[9.5px] font-bold text-[var(--accent)]">IA aprobada</span>
                    )}
                  </div>
                  {ev && <p className="mt-1 text-[11px] text-[var(--muted)]">{ev.explanation}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => removeCondition(cond.id)}
                  className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-rose-500/10 hover:text-[var(--negative)]"
                  title="Eliminar condición"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Add condition form */}
      <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-[var(--line)] pt-3">
        <label className="min-w-[170px] flex-1">
          <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">Métrica</span>
          <select
            value={newMetric}
            onChange={(e) => {
              const m = e.target.value as ThesisConditionMetric;
              setNewMetric(m);
              const entry = THESIS_METRIC_CATALOG.find((c) => c.metric === m);
              if (entry) {
                setNewOp(entry.defaultOperator);
                setNewThreshold(entry.unit === "pct" ? String(Math.round(entry.defaultThreshold * 100)) : String(entry.defaultThreshold));
              }
            }}
            className="focus-ring h-8 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 text-xs font-semibold"
          >
            {THESIS_METRIC_CATALOG.map((c) => (
              <option key={c.metric} value={c.metric}>{c.label}</option>
            ))}
          </select>
        </label>
        <label className="w-[74px]">
          <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">Op.</span>
          <select
            value={newOp}
            onChange={(e) => setNewOp(e.target.value as ThesisConditionOperator)}
            className="focus-ring h-8 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 text-xs font-bold"
          >
            <option value="gte">&gt;=</option>
            <option value="gt">&gt;</option>
            <option value="lte">&lt;=</option>
            <option value="lt">&lt;</option>
          </select>
        </label>
        <label className="w-[96px]">
          <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
            Umbral ({catalogEntry.unit === "pct" ? "%" : "x"})
          </span>
          <input
            type="number"
            step="0.5"
            value={newThreshold}
            onChange={(e) => setNewThreshold(e.target.value)}
            className="focus-ring num h-8 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 text-right text-xs font-bold"
          />
        </label>
        <button
          type="button"
          onClick={addManualCondition}
          className="focus-ring inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-bold hover:border-[var(--brand)]"
        >
          <Plus size={13} /> Añadir
        </button>
      </div>

      {thesis?.healthHistory && thesis.healthHistory.length > 0 && (
        <p className="mt-2.5 text-[10.5px] text-[var(--muted)]">
          Última evaluación: {thesis.healthHistory.at(-1)?.evaluatedAt.slice(0, 16).replace("T", " ")} UTC · {thesis.healthHistory.length} evaluaciones registradas.
        </p>
      )}
    </div>
  );
}
