"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  HeartPulse,
  LoaderCircle,
  Plus,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import type { ThesisCondition, ThesisHealthReport } from "@/lib/financial/portfolio";
import { useTranslate } from "@/lib/i18n/language";
import { useUserWorkspace, workspaceActions } from "@/lib/storage/user-workspace";
import { OPERATOR_LABELS } from "@/lib/thesis/rules-engine";
import { cn } from "@/lib/utils";

const OVERALL_STYLE = {
  saludable: { label: "Tesis saludable", className: "bg-emerald-500/15 text-[var(--positive)] ring-1 ring-emerald-500/30" },
  en_vigilancia: { label: "En vigilancia", className: "bg-amber-500/15 text-[var(--warning)] ring-1 ring-amber-500/30" },
  deteriorada: { label: "Tesis deteriorada", className: "bg-rose-500/15 text-[var(--negative)] ring-1 ring-rose-500/30" },
  informacion_insuficiente: { label: "Datos insuficientes", className: "bg-slate-500/15 text-[var(--muted)] ring-1 ring-slate-500/30" },
  sin_condiciones: { label: "Pendiente de evaluar", className: "bg-blue-500/15 text-[var(--brand)] ring-1 ring-blue-500/30" },
} as const;

function fmtThreshold(value: number, unit: "pct" | "multiple"): string {
  return unit === "pct" ? `${(value * 100).toFixed(1)}%` : `${value.toFixed(2)}x`;
}

export function AlertsWorkspace() {
  const tr = useTranslate();
  const workspace = useUserWorkspace();
  const [running, setRunning] = useState(false);
  const [evaluatingTicker, setEvaluatingTicker] = useState<string | null>(null);
  const [lastRunMsg, setLastRunMsg] = useState<string | null>(null);

  const allTheses = Object.values(workspace.theses).sort((a, b) => a.ticker.localeCompare(b.ticker));
  const thesesWithConditions = allTheses.filter((t) => (t.conditions?.length ?? 0) > 0);
  const unmonitoredTheses = allTheses.filter((t) => (t.conditions?.length ?? 0) === 0);

  const thesisAlerts = allTheses.flatMap((t) => t.lastHealthReport?.alerts ?? []);
  const pendingAlerts = thesisAlerts.filter((a) => !a.acknowledged);
  const breachedCount = pendingAlerts.filter((a) => a.status === "incumplida").length;

  async function evaluateOne(ticker: string, conditions: ThesisCondition[]) {
    setEvaluatingTicker(ticker);
    setLastRunMsg(null);
    try {
      const res = await fetch("/api/thesis/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticker, conditions }),
      });
      if (res.ok) {
        const report = await res.json() as ThesisHealthReport;
        workspaceActions.saveThesisHealthReport(ticker, report);
        setLastRunMsg(tr(`Evaluación de ${ticker} completada.`));
      }
    } catch {}
    finally {
      setEvaluatingTicker(null);
    }
  }

  async function evaluateAll() {
    setRunning(true);
    setLastRunMsg(null);
    let evaluated = 0;
    for (const thesis of thesesWithConditions) {
      try {
        const res = await fetch("/api/thesis/evaluate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ticker: thesis.ticker, conditions: thesis.conditions ?? [] }),
        });
        if (res.ok) {
          const report = await res.json() as ThesisHealthReport;
          workspaceActions.saveThesisHealthReport(thesis.ticker, report);
          evaluated += 1;
        }
      } catch {}
    }
    setRunning(false);
    setLastRunMsg(tr(`Evaluación completada: ${evaluated} de ${thesesWithConditions.length} tesis comprobadas.`));
  }

  function removeCondition(ticker: string, conditions: ThesisCondition[], conditionId: string) {
    const remaining = conditions.filter((c) => c.id !== conditionId);
    workspaceActions.saveThesisConditions(ticker, remaining);
  }

  return (
    <div className="page max-w-5xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">{tr("Seguimiento")}</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{tr("Alertas y Salud de Tesis")}</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {tr("Vigilancia determinista de líneas rojas y condiciones cuantitativas definidas en tus tesis.")}
          </p>
        </div>
        <button
          type="button"
          onClick={evaluateAll}
          disabled={running || thesesWithConditions.length === 0}
          className="focus-ring inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--brand)] px-4 text-xs font-bold text-white hover:opacity-95 disabled:opacity-50"
        >
          {running ? <LoaderCircle size={14} className="animate-spin" /> : <RefreshCw size={14} />}
          {tr("Reevaluar todas")} ({thesesWithConditions.length})
        </button>
      </div>

      {lastRunMsg && (
        <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-[var(--positive)]">
          {lastRunMsg}
        </div>
      )}

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <div className="panel p-4">
          <p className="eyebrow">{tr("Tesis monitorizadas")}</p>
          <p className="num mt-1.5 text-2xl font-extrabold">{thesesWithConditions.length}</p>
        </div>
        <div className="panel p-4">
          <p className="eyebrow">{tr("Alertas activas")}</p>
          <p className="num mt-1.5 text-2xl font-extrabold text-[var(--warning)]">{pendingAlerts.length}</p>
        </div>
        <div className="panel p-4">
          <p className="eyebrow">{tr("Líneas rojas rotas")}</p>
          <p className="num mt-1.5 text-2xl font-extrabold text-[var(--negative)]">{breachedCount}</p>
        </div>
      </div>

      {/* Monitored Theses Management */}
      <section className="panel mb-6 p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HeartPulse size={16} className="text-[var(--brand)]" />
            <h2 className="text-sm font-extrabold">
              {tr("Tesis monitorizadas")} ({thesesWithConditions.length})
            </h2>
          </div>
          <Link
            href="/theses"
            className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--line-strong)] bg-[var(--surface-muted)] px-3 text-[11px] font-bold hover:border-[var(--brand)]"
          >
            <Plus size={12} />
            {tr("Monitorizar tesis")}
          </Link>
        </div>

        {thesesWithConditions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--line)] p-6 text-center">
            <HeartPulse size={24} className="mx-auto mb-2 text-[var(--muted)] opacity-75" />
            <p className="text-sm font-bold">{tr("No tienes tesis monitorizadas todavía")}</p>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {tr("Cualquier tesis con al menos 1 condición cuantitativa aparece aquí. Ábrela en Mis Tesis y añade reglas en Salud de la tesis.")}
            </p>
            <Link
              href="/theses"
              className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--brand)] px-3.5 text-xs font-bold text-white hover:opacity-90"
            >
              <Plus size={13} />
              {tr("Ir a Mis Tesis")}
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {thesesWithConditions.map((thesis) => {
              const conditions = thesis.conditions ?? [];
              const overallKey = thesis.lastHealthReport?.overallStatus ?? "sin_condiciones";
              const overall = OVERALL_STYLE[overallKey] ?? OVERALL_STYLE.sin_condiciones;
              const isBusy = evaluatingTicker === thesis.ticker || running;
              return (
                <div
                  key={thesis.ticker}
                  className="rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/35 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/company/${thesis.ticker}`}
                        className="num text-sm font-extrabold hover:text-[var(--brand)] hover:underline"
                      >
                        {thesis.ticker}
                      </Link>
                      <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold", overall.className)}>
                        {tr(overall.label)}
                      </span>
                      {thesis.lastHealthReport?.evaluatedAt && (
                        <span className="num text-[10.5px] text-[var(--muted)]">
                          {tr("Última rev.")} {thesis.lastHealthReport.evaluatedAt.slice(0, 10)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void evaluateOne(thesis.ticker, conditions)}
                        className="inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 text-[10.5px] font-bold hover:border-[var(--brand)] disabled:opacity-50"
                      >
                        {evaluatingTicker === thesis.ticker ? (
                          <LoaderCircle size={11} className="animate-spin" />
                        ) : (
                          <RefreshCw size={11} />
                        )}
                        {tr("Reevaluar")}
                      </button>
                      <Link
                        href={`/theses?ticker=${encodeURIComponent(thesis.ticker)}#salud-tesis`}
                        className="inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 text-[10.5px] font-bold hover:border-[var(--brand)]"
                      >
                        <SlidersHorizontal size={11} />
                        {tr("Editar reglas")}
                      </Link>
                      <button
                        type="button"
                        onClick={() => workspaceActions.saveThesisConditions(thesis.ticker, [])}
                        title={tr("Quitar todas las condiciones y dejar de monitorizar")}
                        className="inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 text-[10.5px] font-bold text-[var(--muted)] hover:border-rose-500/40 hover:text-[var(--negative)]"
                      >
                        <Trash2 size={11} />
                        {tr("Dejar de monitorizar")}
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {conditions.map((cond) => (
                      <span
                        key={cond.id}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium"
                      >
                        <span>{tr(cond.label)}</span>
                        <span className="num text-[10.5px] font-bold text-[var(--brand)]">
                          {OPERATOR_LABELS[cond.operator]} {fmtThreshold(cond.threshold, cond.unit)}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeCondition(thesis.ticker, conditions, cond.id)}
                          aria-label={tr(`Quitar condición ${cond.label}`)}
                          className="rounded p-0.5 text-[var(--muted)] hover:bg-rose-500/15 hover:text-[var(--negative)]"
                        >
                          <X size={11} />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {unmonitoredTheses.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-[var(--line)] pt-3">
            <span className="text-[11px] font-semibold text-[var(--muted)]">
              {tr("Otras tesis sin reglas todavía:")}
            </span>
            {unmonitoredTheses.map((t) => (
              <Link
                key={t.ticker}
                href={`/theses?ticker=${encodeURIComponent(t.ticker)}#salud-tesis`}
                className="num inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface-muted)]/60 px-2.5 py-0.5 text-[10.5px] font-bold text-[var(--muted)] transition-colors hover:border-[var(--brand)] hover:text-[var(--foreground)]"
              >
                <Plus size={10} />
                {t.ticker}
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="panel p-5">
        <div className="mb-4 flex items-center gap-2">
          <Bell size={16} className="text-[var(--brand)]" />
          <h2 className="text-sm font-extrabold">{tr("Alertas generadas por reglas deterministas")}</h2>
        </div>

        {thesisAlerts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--line)] p-6 text-center">
            <CheckCircle2 size={24} className="mx-auto mb-2 text-[var(--positive)] opacity-75" />
            <p className="text-sm font-bold">{tr("Sin alertas registradas todavía")}</p>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {tr("Pulsa «Reevaluar todas» para comprobar tus condiciones actuales contra los datos financieros reales.")}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {thesisAlerts.map((alert) => (
              <div
                key={alert.id}
                className={cn(
                  "flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5",
                  alert.acknowledged
                    ? "border-[var(--line)] bg-[var(--surface-muted)]/30 opacity-65"
                    : alert.status === "incumplida"
                      ? "border-rose-500/35 bg-rose-500/10"
                      : "border-amber-500/35 bg-amber-500/10",
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {alert.status === "incumplida" ? (
                      <ShieldAlert size={14} className="text-[var(--negative)]" />
                    ) : (
                      <AlertTriangle size={14} className="text-[var(--warning)]" />
                    )}
                    <Link href={`/company/${alert.ticker}`} className="text-xs font-extrabold hover:underline">
                      {alert.ticker}
                    </Link>
                    <span className="text-xs font-semibold">{tr(alert.label)}</span>
                    <span className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                      alert.status === "incumplida"
                        ? "bg-rose-500/20 text-[var(--negative)]"
                        : "bg-amber-500/20 text-[var(--warning)]",
                    )}>
                      {tr(alert.status === "incumplida" ? "Incumplida" : "En vigilancia")}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--muted)]">{alert.message}</p>
                </div>
                {!alert.acknowledged && (
                  <button
                    type="button"
                    onClick={() => workspaceActions.acknowledgeThesisAlert(alert.ticker, alert.id)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-[11px] font-bold hover:border-[var(--positive)]"
                  >
                    <Check size={12} /> {tr("Marcar revisada")}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
