"use client";

import { useTranslate } from "@/lib/i18n/language";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  ExternalLink,
  Info,
  ShieldCheck,
  X,
} from "lucide-react";
import type { CompanyEvidenceRegistry, EvidenceKind } from "@/lib/trust/evidence";
import { cn } from "@/lib/utils";

const KIND_META: Record<EvidenceKind, { label: string; className: string }> = {
  reported: { label: "Reportado", className: "bg-emerald-500/15 text-[var(--positive)]" },
  calculated: { label: "Calculado", className: "bg-sky-500/15 text-[var(--brand)]" },
  estimated: { label: "Estimado", className: "bg-amber-500/15 text-[var(--warning)]" },
};

export function EvidenceDrawer({
  open,
  onClose,
  registry,
  initialMetric,
}: {
  open: boolean;
  onClose: () => void;
  registry: CompanyEvidenceRegistry;
  initialMetric?: string | null;
}) {
  const tr = useTranslate();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filterKind, setFilterKind] = useState<"all" | EvidenceKind>("all");

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const activeItem =
    (selectedId && registry.byId[selectedId])
    || (initialMetric && registry.byMetric[initialMetric])
    || registry.items[0]
    || null;

  if (!open) return null;

  const visibleItems = registry.items.filter(
    (item) => (filterKind === "all" || item.kind === filterKind) && !item.metric.startsWith("annual_"),
  );

  const completenessPct = Math.round(registry.diagnostic.completenessRatio * 100);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={tr(`Origen de datos de ${registry.ticker}`)}
    >
      <div
        className="flex h-full w-full max-w-xl flex-col border-l border-[var(--line-strong)] bg-[var(--surface-raised)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--line)] px-5 py-4">
          <div>
            <p className="eyebrow flex items-center gap-1.5 text-[var(--brand)]">
              <Database size={12} />
              {tr("Ver origen del dato ·")} {registry.ticker}
            </p>
            <h2 className="mt-0.5 text-base font-extrabold">{tr("Trazabilidad y linaje financiero")}</h2>
          </div>
          <button
            type="button"
            aria-label={tr("Cerrar panel de origen de datos")}
            onClick={onClose}
            className="focus-ring grid size-8 place-items-center rounded-lg border border-[var(--line)] text-[var(--muted)] hover:border-[var(--brand)] hover:text-[var(--foreground)]"
          >
            <X size={15} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5 scrollbar-thin">
          {/* Selected Evidence Detail */}
          {activeItem && (
            <section className="rounded-2xl border border-[var(--brand)]/35 bg-[var(--surface)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={cn("rounded-full px-2.5 py-0.5 text-[10px] font-bold", KIND_META[activeItem.kind].className)}>
                  {tr(KIND_META[activeItem.kind].label)}
                </span>
                <span className="num text-[10px] text-[var(--muted)]">{tr(activeItem.id)}</span>
              </div>

              <div className="mt-3 flex items-baseline justify-between gap-3">
                <h3 className="text-sm font-extrabold">{tr(activeItem.label)}</h3>
                <strong className="num text-xl font-extrabold text-[var(--brand)]">
                  {tr(activeItem.value ?? "—")}
                </strong>
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-2.5 border-t border-[var(--line)] pt-3 text-xs">
                <div>
                  <dt className="text-[10px] font-semibold uppercase text-[var(--muted)]">{tr("Periodo fiscal")}</dt>
                  <dd className="num mt-0.5 font-bold">{tr(activeItem.fiscalPeriod ?? "—")}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase text-[var(--muted)]">{tr("Cierre periodo")}</dt>
                  <dd className="num mt-0.5 font-bold">{tr(activeItem.periodEnd ?? "—")}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase text-[var(--muted)]">{tr("Publicación (filing)")}</dt>
                  <dd className="num mt-0.5 font-bold">{tr(activeItem.filingDate ?? "No disponible")}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase text-[var(--muted)]">{tr("Antigüedad")}</dt>
                  <dd className="num mt-0.5 font-bold">
                    {tr(activeItem.staleDays !== null ? `${activeItem.staleDays} días` : "—")}
                  </dd>
                </div>
              </dl>

              <div className="mt-3 space-y-2 border-t border-[var(--line)] pt-3 text-xs">
                <div>
                  <span className="text-[10px] font-semibold uppercase text-[var(--muted)]">{tr("Proveedor / Fuente:")} </span>
                  <span className="font-semibold">{tr(activeItem.source)}</span>
                </div>
                {activeItem.accessionNumber && (
                  <div>
                    <span className="text-[10px] font-semibold uppercase text-[var(--muted)]">{tr("Accession SEC:")} </span>
                    <code className="num rounded bg-[var(--surface-muted)] px-1.5 py-0.5 text-[11px]">{tr(activeItem.accessionNumber)}</code>
                  </div>
                )}
                {activeItem.calculationMethod && (
                  <div className="rounded-lg bg-[var(--surface-muted)]/70 p-2.5">
                    <span className="block text-[10px] font-bold uppercase text-[var(--muted)]">{tr("Método de cálculo")}</span>
                    <code className="num mt-0.5 block text-[11px] text-[var(--foreground)]">
                      {tr(activeItem.calculationMethod)}
                    </code>
                  </div>
                )}
                {activeItem.dependencies.length > 0 && (
                  <div>
                    <span className="mb-1 block text-[10px] font-bold uppercase text-[var(--muted)]">{tr("Dependencias (linaje)")}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {activeItem.dependencies.map((depId) => {
                        const dep = registry.byId[depId];
                        return (
                          <button
                            key={depId}
                            type="button"
                            onClick={() => setSelectedId(depId)}
                            className="num rounded-md border border-[var(--line)] bg-[var(--surface-muted)] px-2 py-0.5 text-[10.5px] font-bold hover:border-[var(--brand)] hover:text-[var(--brand)]"
                          >
                            {tr(dep ? `${dep.label}: ${dep.value ?? "—"}` : depId)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                {activeItem.sourceUrl && (
                  <a
                    href={activeItem.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 pt-1 text-xs font-bold text-[var(--brand)] hover:underline"
                  >
                    {tr("Abrir filings oficiales en SEC EDGAR")}
                    <ExternalLink size={12} />
                  </a>
                )}
              </div>
            </section>
          )}

          {/* Deterministic Data Quality Diagnostic */}
          <section className="rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/40 p-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <strong className="flex items-center gap-1.5 font-bold">
                <ShieldCheck size={14} className="text-[var(--positive)]" />
                {tr("Diagnóstico determinista de integridad")}
              </strong>
              <span className="num font-extrabold text-[var(--brand)]">
                {tr("Completitud:")} {tr(completenessPct)}%
              </span>
            </div>
            <p className="mt-1.5 text-[11px] leading-4 text-[var(--muted)]">
              {tr("Basado exclusivamente en la presencia real de las 12 métricas troncales (sin porcentajes de confianza arbitrarios).")}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2 text-[10.5px] font-bold">
              <span className="rounded-full bg-emerald-500/12 px-2 py-0.5 text-[var(--positive)]">
                {tr(registry.diagnostic.reportedCount)} {tr("reportados")}
              </span>
              <span className="rounded-full bg-sky-500/12 px-2 py-0.5 text-[var(--brand)]">
                {tr(registry.diagnostic.calculatedCount)} {tr("calculados")}
              </span>
              <span className="rounded-full bg-amber-500/12 px-2 py-0.5 text-[var(--warning)]">
                {tr(registry.diagnostic.estimatedCount)} {tr("estimados")}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] px-2 py-0.5 text-[var(--muted)]">
                {registry.diagnostic.pointInTimeExact ? (
                  <><CheckCircle2 size={11} className="text-[var(--positive)]" /> {tr("Point-in-time exacto")}</>
                ) : (
                  <><Info size={11} className="text-[var(--warning)]" /> {tr("Incluye periodos aproximados")}</>
                )}
              </span>
            </div>
            {registry.diagnostic.missingMetrics.length > 0 && (
              <p className="mt-2 flex items-start gap-1.5 text-[11px] text-[var(--warning)]">
                <AlertTriangle size={13} className="mt-0.5 shrink-0" />
                {tr("Faltan:")} {tr(registry.diagnostic.missingMetrics.join(", "))}
              </p>
            )}
            {registry.diagnostic.providerNotes.map((note) => (
              <p key={note} className="mt-1 text-[11px] text-[var(--muted)]">· {tr(note)}</p>
            ))}
          </section>

          {/* All Evidence Browser */}
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="eyebrow">{tr("Evidencias registradas (")}{visibleItems.length})</p>
              <div className="flex rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] p-0.5 text-[10px] font-bold">
                {([
                  ["all", "Todas"],
                  ["reported", "Rep."],
                  ["calculated", "Calc."],
                  ["estimated", "Est."],
                ] as ["all" | EvidenceKind, string][]).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilterKind(key)}
                    className={cn(
                      "rounded px-2 py-0.5",
                      filterKind === key ? "bg-[var(--brand)] text-white" : "text-[var(--muted)]",
                    )}
                  >
                    {tr(label)}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-[var(--line)] overflow-hidden rounded-xl border border-[var(--line)]">
              {visibleItems.map((item) => {
                const active = activeItem?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={cn(
                      "flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs transition-colors",
                      active ? "bg-[var(--brand-soft)]" : "hover:bg-[var(--surface-muted)]/60",
                    )}
                  >
                    <div className="min-w-0">
                      <strong className="block truncate font-bold">{tr(item.label)}</strong>
                      <span className="text-[10px] text-[var(--muted)]">
                        {tr(item.fiscalPeriod ?? "—")} · {tr(KIND_META[item.kind].label)}
                      </span>
                    </div>
                    <span className="num shrink-0 font-extrabold">{tr(item.value ?? "—")}</span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
