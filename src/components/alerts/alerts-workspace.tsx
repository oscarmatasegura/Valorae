"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, Bell, Check, CheckCircle2, LoaderCircle, RefreshCw, ShieldAlert } from "lucide-react";
import type { ThesisHealthReport } from "@/lib/financial/portfolio";
import { useUserWorkspace, workspaceActions } from "@/lib/storage/user-workspace";
import { cn } from "@/lib/utils";

export function AlertsWorkspace() {
  const workspace = useUserWorkspace();
  const [running, setRunning] = useState(false);
  const [lastRunMsg, setLastRunMsg] = useState<string | null>(null);

  const thesesWithConditions = Object.values(workspace.theses).filter((t) => (t.conditions?.length ?? 0) > 0);
  const thesisAlerts = Object.values(workspace.theses).flatMap((t) => t.lastHealthReport?.alerts ?? []);
  const pendingAlerts = thesisAlerts.filter((a) => !a.acknowledged);
  const breachedCount = pendingAlerts.filter((a) => a.status === "incumplida").length;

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
    setLastRunMsg(`Evaluación completada: ${evaluated} de ${thesesWithConditions.length} tesis comprobadas.`);
  }

  return (
    <div className="page max-w-5xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Seguimiento</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Alertas y Salud de Tesis</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Vigilancia determinista de líneas rojas y condiciones cuantitativas definidas en tus tesis.
          </p>
        </div>
        <button
          type="button"
          onClick={evaluateAll}
          disabled={running || thesesWithConditions.length === 0}
          className="focus-ring inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--brand)] px-4 text-xs font-bold text-white hover:opacity-95 disabled:opacity-50"
        >
          {running ? <LoaderCircle size={14} className="animate-spin" /> : <RefreshCw size={14} />}
          Reevaluar todas ({thesesWithConditions.length})
        </button>
      </div>

      {lastRunMsg && (
        <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-[var(--positive)]">
          {lastRunMsg}
        </div>
      )}

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <div className="panel p-4">
          <p className="eyebrow">Tesis monitorizadas</p>
          <p className="num mt-1.5 text-2xl font-extrabold">{thesesWithConditions.length}</p>
        </div>
        <div className="panel p-4">
          <p className="eyebrow">Alertas activas</p>
          <p className="num mt-1.5 text-2xl font-extrabold text-[var(--warning)]">{pendingAlerts.length}</p>
        </div>
        <div className="panel p-4">
          <p className="eyebrow">Líneas rojas rotas</p>
          <p className="num mt-1.5 text-2xl font-extrabold text-[var(--negative)]">{breachedCount}</p>
        </div>
      </div>

      <section className="panel p-5">
        <div className="mb-4 flex items-center gap-2">
          <Bell size={16} className="text-[var(--brand)]" />
          <h2 className="text-sm font-extrabold">Alertas generadas por reglas deterministas</h2>
        </div>

        {thesisAlerts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--line)] p-6 text-center">
            <CheckCircle2 size={24} className="mx-auto mb-2 text-[var(--positive)] opacity-75" />
            <p className="text-sm font-bold">Sin alertas registradas todavía</p>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Pulsa «Reevaluar todas» para comprobar tus condiciones actuales contra los datos financieros reales.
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
                    <span className="text-xs font-semibold">{alert.label}</span>
                    <span className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                      alert.status === "incumplida"
                        ? "bg-rose-500/20 text-[var(--negative)]"
                        : "bg-amber-500/20 text-[var(--warning)]",
                    )}>
                      {alert.status === "incumplida" ? "Incumplida" : "En vigilancia"}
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
                    <Check size={12} /> Marcar revisada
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
