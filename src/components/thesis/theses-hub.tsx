"use client";

import { useTranslate } from "@/lib/i18n/language";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { BookOpen, Plus } from "lucide-react";
import type { ThesisStatus } from "@/lib/financial/portfolio";
import { useUserWorkspace } from "@/lib/storage/user-workspace";
import { ThesisEditor } from "@/components/thesis/thesis-editor";
import { formatCurrency } from "@/lib/formatting/numbers";
import { cn } from "@/lib/utils";

const STATUS_BADGE: Record<ThesisStatus, { label: string; className: string }> = {
  watching: { label: "Observando", className: "bg-slate-500/15 text-[var(--muted)]" },
  buying: { label: "Comprando", className: "bg-blue-500/15 text-[var(--brand)]" },
  holding: { label: "Manteniendo", className: "bg-emerald-500/15 text-[var(--positive)]" },
  trimming: { label: "Reduciendo", className: "bg-amber-500/15 text-[var(--warning)]" },
  sold: { label: "Vendida", className: "bg-rose-500/15 text-[var(--negative)]" },
};

const MOAT_LABEL = {
  widening: "Moat fortaleciéndose",
  stable: "Moat estable",
  narrowing: "Moat deteriorándose",
};

export function ThesesHub() {
  const tr = useTranslate();
  const searchParams = useSearchParams();
  const initialTicker = searchParams.get("ticker")?.trim().toUpperCase() ?? "";
  const workspace = useUserWorkspace();
  const [selectedTicker, setSelectedTicker] = useState(initialTicker);
  const [newTicker, setNewTicker] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const entries = Object.values(workspace.theses)
    .filter((t) => statusFilter === "all" || t.status === statusFilter)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  function openNew(e: React.FormEvent) {
    e.preventDefault();
    const clean = newTicker.trim().toUpperCase();
    if (!clean) return;
    setSelectedTicker(clean);
    setNewTicker("");
  }

  return (
    <div className="page">
      <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="eyebrow">{tr("Diario de inversión")}</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{tr("Mis Tesis")}</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {tr("Documenta tus argumentos, evolución del moat, líneas rojas y versiones históricas para aprender de cada decisión.")}
          </p>
        </div>

        <form onSubmit={openNew} className="flex items-center gap-2">
          <input
            value={newTicker}
            onChange={(e) => setNewTicker(e.target.value.toUpperCase())}
            placeholder={tr("Ticker (ej. GOOGL, TSM)")}
            className="focus-ring num h-9 w-36 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-bold"
          />
          <button
            type="submit"
            className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--brand)] px-3.5 text-xs font-bold text-white hover:opacity-90"
          >
            <Plus size={14} />
            {tr("Nueva tesis")}
          </button>
        </form>
      </div>

      {selectedTicker ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setSelectedTicker("")}
              className="text-xs font-bold text-[var(--brand)] hover:underline"
            >
              {tr("← Volver a todas las tesis")}
            </button>
            <Link href={`/company/${selectedTicker}`} className="text-xs font-semibold text-[var(--muted)] hover:text-[var(--foreground)]">
              {tr("Ver ficha de")} {tr(selectedTicker)} →
            </Link>
          </div>
          <ThesisEditor key={selectedTicker} ticker={selectedTicker} />
        </div>
      ) : (
        <>
          <div className="mb-5 flex flex-wrap gap-1.5">
            {([
              ["all", "Todas"],
              ["holding", "Manteniendo"],
              ["buying", "Comprando"],
              ["watching", "Observando"],
              ["trimming", "Reduciendo"],
              ["sold", "Vendidas"],
            ] as [string, string][]).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-bold transition-colors",
                  statusFilter === key
                    ? "bg-[var(--brand)] text-white"
                    : "border border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--foreground)]",
                )}
              >
                {tr(label)}
              </button>
            ))}
          </div>

          {entries.length === 0 ? (
            <section className="panel grid place-items-center p-12 text-center">
              <BookOpen size={28} className="text-[var(--muted)]" />
              <p className="mt-3 text-sm font-bold">{tr("No hay tesis en esta categoría")}</p>
              <p className="mt-1 text-xs text-[var(--muted)]">{tr("Escribe un ticker arriba para empezar tu primera tesis.")}</p>
            </section>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {entries.map((thesis) => {
                const badge = STATUS_BADGE[thesis.status];
                const fv = workspace.fairValues[thesis.ticker];
                return (
                  <button
                    key={thesis.ticker}
                    type="button"
                    onClick={() => setSelectedTicker(thesis.ticker)}
                    className="panel panel-hover flex flex-col justify-between p-5 text-left"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <strong className="num text-lg font-extrabold">{thesis.ticker}</strong>
                        <span className={cn("rounded-full px-2.5 py-0.5 text-[10px] font-bold", badge.className)}>
                          {tr(badge.label)}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] font-semibold text-[var(--muted)]">
                        {tr(MOAT_LABEL[thesis.moatTrend])} · {thesis.versions.length} {tr(thesis.versions.length === 1 ? "versión" : "versiones")}
                      </p>
                      <p className="mt-3 line-clamp-3 text-xs leading-5 text-[var(--foreground)]/85">
                        {thesis.summary || tr("Sin resumen todavía.")}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-[var(--line)] pt-3 text-[11px]">
                      <span className="num text-[var(--muted)]">{tr("Act.:")} {tr(thesis.updatedAt)}</span>
                      {fv && (
                        <span className="num font-bold text-[var(--brand)]">
                          {tr("FV:")} {formatCurrency(fv.fairValue, "USD")}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
