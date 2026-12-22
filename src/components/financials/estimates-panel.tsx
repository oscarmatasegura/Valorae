"use client";

import { useTranslate } from "@/lib/i18n/language";
import Link from "next/link";
import { CalendarClock, Calculator, Info, Target, TrendingUp } from "lucide-react";
import type { AnalystConsensus } from "@/types/financial";
import {
  formatCurrency,
  formatMillions,
  formatMultiple,
  formatSignedPercent,
} from "@/lib/formatting/numbers";
import { cn } from "@/lib/utils";

const REC_LABELS: Record<string, { label: string; className: string }> = {
  strong_buy: { label: "Compra fuerte", className: "bg-emerald-500/15 text-[var(--positive)]" },
  buy: { label: "Comprar", className: "bg-emerald-500/12 text-[var(--positive)]" },
  hold: { label: "Mantener", className: "bg-amber-500/15 text-[var(--warning)]" },
  underperform: { label: "Infraponderar", className: "bg-rose-500/12 text-[var(--negative)]" },
  sell: { label: "Vender", className: "bg-rose-500/15 text-[var(--negative)]" },
};

export function EstimatesPanel({
  ticker,
  price,
  currency,
  consensus,
}: {
  ticker: string;
  price: number;
  currency: string;
  consensus?: AnalystConsensus | null;
}) {
  const tr = useTranslate();
  if (!consensus || consensus.periods.length === 0) {
    return (
      <section className="panel p-6">
        <p className="eyebrow">{tr("Consenso de mercado")}</p>
        <h2 className="mt-1 text-lg font-bold">{tr("Estimaciones no disponibles")}</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--muted)]">
          {tr("Este ticker no cuenta actualmente con estimaciones de consenso en Yahoo Finance (habitual en datos demo o emisores con baja cobertura). Puedes modelizar tus propios escenarios en la calculadora de Retorno EPS o DCF.")}
        </p>
        <div className="mt-4">
          <Link
            href={`/calculators/eps-return?ticker=${ticker}`}
            className="focus-ring inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--brand)] px-4 text-xs font-bold text-white hover:opacity-90"
          >
            <Calculator size={14} />
            {tr("Abrir Retorno EPS manual")}
          </Link>
        </div>
      </section>
    );
  }

  const hasTargetRange = consensus.targetLowPrice !== null
    && consensus.targetHighPrice !== null
    && consensus.targetHighPrice > consensus.targetLowPrice;
  const scaleMin = hasTargetRange ? Math.min(consensus.targetLowPrice!, price) : 0;
  const scaleMax = hasTargetRange ? Math.max(consensus.targetHighPrice!, price) : 1;
  const scaleSpan = Math.max(0.01, scaleMax - scaleMin);
  const toPct = (v: number) => Math.max(0, Math.min(100, ((v - scaleMin) / scaleSpan) * 100));
  const lowPosPct = hasTargetRange ? toPct(consensus.targetLowPrice!) : 0;
  const highPosPct = hasTargetRange ? toPct(consensus.targetHighPrice!) : 100;
  const pricePosPct = hasTargetRange ? toPct(price) : 50;
  const meanPosPct = hasTargetRange && consensus.targetMeanPrice !== null
    ? toPct(consensus.targetMeanPrice)
    : 50;
  const priceBelowMin = hasTargetRange && price < consensus.targetLowPrice!;
  const priceAboveMax = hasTargetRange && price > consensus.targetHighPrice!;

  const rec = consensus.recommendationKey ? REC_LABELS[consensus.recommendationKey] : null;
  const fy1Period = consensus.periods.find((p) => p.period === "0y") ?? null;
  const fy2Period = consensus.periods.find((p) => p.period === "+1y") ?? null;
  const hasOneOffDip = Boolean(
    fy1Period?.epsAvg !== null
    && fy1Period?.epsAvg !== undefined
    && fy2Period?.epsAvg !== null
    && fy2Period?.epsAvg !== undefined
    && fy1Period.epsAvg > 0
    && fy2Period.epsAvg < fy1Period.epsAvg,
  );

  return (
    <div className="space-y-5">
      {/* Top Forward Valuation Strip */}
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="panel p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">{tr("Forward P/E · FY1")}</p>
          <strong className="num mt-1 block text-2xl font-extrabold text-[var(--brand)]">
            {formatMultiple(consensus.forwardPeFy1)}
          </strong>
          <p className="mt-1 text-[11px] text-[var(--muted)]">{tr("Precio actual / EPS est. FY1")}</p>
        </div>
        <div className="panel p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">{tr("Forward P/E · FY2")}</p>
          <strong className="num mt-1 block text-2xl font-extrabold text-[var(--accent)]">
            {formatMultiple(consensus.forwardPeFy2)}
          </strong>
          <p className="mt-1 text-[11px] text-[var(--muted)]">{tr("Precio actual / EPS est. FY2")}</p>
        </div>
        <div className="panel p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">{tr("P/E NTM (interpolado)")}</p>
          <strong className="num mt-1 block text-2xl font-extrabold">
            {formatMultiple(consensus.ntmPe)}
          </strong>
          <p className="num mt-1 text-[11px] text-[var(--muted)]">
            {tr("EPS NTM:")} {formatCurrency(consensus.ntmEps, currency)}
          </p>
        </div>
        <div className="panel p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">{tr("Próximos resultados")}</p>
            <CalendarClock size={14} className="text-[var(--warning)]" />
          </div>
          <strong className="num mt-1 block text-xl font-extrabold">
            {tr(consensus.nextEarningsDate ?? "—")}
          </strong>
          <div className="mt-1 flex items-center gap-2 text-[11px] text-[var(--muted)]">
            {rec && (
              <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold", rec.className)}>
                {tr(rec.label)}
              </span>
            )}
            {consensus.numberOfAnalysts !== null && <span>{tr(consensus.numberOfAnalysts)} {tr("analistas")}</span>}
          </div>
        </div>
      </div>

      {/* Analyst Price Target Range */}
      {consensus.targetMeanPrice !== null && (
        <section className="panel p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Target size={16} className="text-[var(--brand)]" />
              <h3 className="text-sm font-extrabold">{tr("Precio objetivo del consenso")}</h3>
            </div>
            <div className="flex items-center gap-3">
              <span className="num text-sm font-extrabold">
                {tr("Media:")} {formatCurrency(consensus.targetMeanPrice, currency)}
              </span>
              <span
                className={cn(
                  "num rounded-full px-2.5 py-0.5 text-xs font-extrabold",
                  (consensus.targetUpsidePct ?? 0) >= 0
                    ? "bg-emerald-500/15 text-[var(--positive)]"
                    : "bg-rose-500/15 text-[var(--negative)]",
                )}
              >
                {formatSignedPercent(consensus.targetUpsidePct)}
              </span>
            </div>
          </div>

          {hasTargetRange && (
            <div className="mt-4">
              <div className="relative h-2.5 rounded-full bg-[var(--line)]">
                <div
                  className="absolute inset-y-0 rounded-full bg-gradient-to-r from-[#f43f5e]/55 via-[#3b82f6]/60 to-[#10b981]/65"
                  style={{
                    left: `${lowPosPct}%`,
                    width: `${Math.max(2, highPosPct - lowPosPct)}%`,
                  }}
                />
                <span
                  title={tr(`Media consenso: ${formatCurrency(consensus.targetMeanPrice, currency)}`)}
                  style={{ left: `${meanPosPct}%` }}
                  className="absolute top-1/2 h-4 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--positive)] shadow"
                />
                <span
                  title={tr(`Precio actual: ${formatCurrency(price, currency)}`)}
                  style={{ left: `${pricePosPct}%` }}
                  className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[var(--brand)] shadow"
                />
              </div>
              <div className="num mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1.5 text-[var(--foreground)]">
                  <i className="size-2.5 rounded-full border border-white bg-[var(--brand)]" />
                  {tr("Actual:")} <strong>{formatCurrency(price, currency)}</strong>
                  {priceBelowMin && (
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9.5px] font-bold text-[var(--positive)]">
                      {tr("Bajo mínimo")}
                    </span>
                  )}
                  {priceAboveMax && (
                    <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[9.5px] font-bold text-[var(--negative)]">
                      {tr("Sobre máximo")}
                    </span>
                  )}
                </span>
                <div className="flex flex-wrap items-center gap-3 text-[var(--muted)]">
                  <span>{tr("Mín:")} {formatCurrency(consensus.targetLowPrice, currency)}</span>
                  <span className="inline-flex items-center gap-1.5 text-[var(--positive)]">
                    <i className="h-3 w-0.5 rounded-full bg-[var(--positive)]" />
                    {tr("Media:")} {formatCurrency(consensus.targetMeanPrice, currency)}
                  </span>
                  <span>{tr("Máx:")} {formatCurrency(consensus.targetHighPrice, currency)}</span>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* One-off FY1 alert */}
      {hasOneOffDip && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/[0.06] px-4 py-3 text-xs leading-5 text-[var(--warning)]">
          <Info size={15} className="mt-0.5 shrink-0" />
          <span>
            <strong>{tr("Posibles extraordinarios en FY1:")}</strong> {tr("el consenso espera un EPS de")}{tr(" ")}
            <strong className="num">{formatCurrency(fy2Period?.epsAvg ?? null, currency)}</strong> {tr("en FY2, inferior al de FY1 (")}
            <strong className="num">{formatCurrency(fy1Period?.epsAvg ?? null, currency)}</strong>{tr("). Revisa si el año actual incluye partidas no recurrentes antes de valorar por Forward P/E FY1.")}
          </span>
        </div>
      )}

      {/* Consensus Estimates & Revisions Table */}
      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] px-5 py-4">
          <div className="flex items-center gap-2">
            <TrendingUp size={16} className="text-[var(--positive)]" />
            <h3 className="text-sm font-extrabold">{tr("Estimaciones de Ingresos, EPS y Revisiones")}</h3>
          </div>
          <Link
            href="/estimates"
            className="text-[11px] font-bold text-[var(--brand)] hover:underline"
          >
            {tr("Ver comparador S&P 500 →")}
          </Link>
        </div>

        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-[780px] text-xs">
            <thead>
              <tr className="bg-[var(--surface-muted)]/75 text-[var(--muted)]">
                <th className="px-4 py-3 text-left">{tr("Periodo")}</th>
                <th className="px-3 py-3 text-right">{tr("Ingresos est.")}</th>
                <th className="px-3 py-3 text-right">{tr("Crec. Ing.")}</th>
                <th className="px-3 py-3 text-right">{tr("EPS est.")}</th>
                <th className="px-3 py-3 text-right">{tr("Rango EPS")}</th>
                <th className="px-3 py-3 text-right">{tr("Crec. EPS")}</th>
                <th className="px-3 py-3 text-right">{tr("Rev. 30d")}</th>
                <th className="px-3 py-3 text-right">{tr("Rev. 90d")}</th>
                <th className="px-4 py-3 text-right">{tr("Analistas")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {consensus.periods.map((p) => (
                <tr key={p.period} className="hover:bg-[var(--surface-muted)]/40">
                  <td className="px-4 py-3">
                    <strong className="block font-bold">{tr(p.label)}</strong>
                    {p.endDate && <span className="num text-[10px] text-[var(--muted)]">{tr(p.endDate)}</span>}
                  </td>
                  <td className="num px-3 py-3 text-right font-semibold">
                    {formatMillions(p.revenueAvgM, currency)}
                  </td>
                  <td className={cn("num px-3 py-3 text-right font-bold", (p.revenueGrowth ?? 0) >= 0 ? "positive" : "negative")}>
                    {formatSignedPercent(p.revenueGrowth)}
                  </td>
                  <td className="num px-3 py-3 text-right font-extrabold text-[var(--brand)]">
                    {formatCurrency(p.epsAvg, currency)}
                  </td>
                  <td className="num px-3 py-3 text-right text-[var(--muted)]">
                    {tr(p.epsLow !== null && p.epsHigh !== null
                      ? `${formatCurrency(p.epsLow, currency)} – ${formatCurrency(p.epsHigh, currency)}`
                      : "—")}
                  </td>
                  <td className={cn("num px-3 py-3 text-right font-bold", (p.epsGrowth ?? 0) >= 0 ? "positive" : "negative")}>
                    {formatSignedPercent(p.epsGrowth)}
                  </td>
                  <td className="px-3 py-3 text-right">
                    <span className={cn(
                      "num inline-block rounded px-1.5 py-0.5 text-[10.5px] font-bold",
                      (p.epsRevision30dPct ?? 0) > 0.001
                        ? "bg-emerald-500/15 text-[var(--positive)]"
                        : (p.epsRevision30dPct ?? 0) < -0.001
                          ? "bg-rose-500/15 text-[var(--negative)]"
                          : "bg-[var(--surface-muted)] text-[var(--muted)]",
                    )}>
                      {formatSignedPercent(p.epsRevision30dPct)}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right">
                    <span className={cn(
                      "num inline-block rounded px-1.5 py-0.5 text-[10.5px] font-bold",
                      (p.epsRevision90dPct ?? 0) > 0.001
                        ? "bg-emerald-500/15 text-[var(--positive)]"
                        : (p.epsRevision90dPct ?? 0) < -0.001
                          ? "bg-rose-500/15 text-[var(--negative)]"
                          : "bg-[var(--surface-muted)] text-[var(--muted)]",
                    )}>
                      {formatSignedPercent(p.epsRevision90dPct)}
                    </span>
                  </td>
                  <td className="num px-4 py-3 text-right text-[var(--muted)]">
                    {tr(p.epsAnalysts ?? "—")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="flex items-center gap-1.5 border-t border-[var(--line)] bg-[var(--surface-muted)]/35 px-5 py-2.5 text-[10.5px] text-[var(--muted)]">
          <Info size={12} className="shrink-0" />
          {tr("Fuente:")} {tr(consensus.source)} {tr("· Actualizado:")} {tr(consensus.updatedAt)} {tr("· Divisa de cotización:")} {tr(currency)} {tr("(ingresos ADR convertidos con tipo de cambio en vivo).")}
        </p>
      </section>
    </div>
  );
}
