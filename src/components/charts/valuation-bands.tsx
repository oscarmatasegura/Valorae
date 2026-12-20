"use client";

import { useTranslate } from "@/lib/i18n/language";
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowRight, Target } from "lucide-react";
import { buildValuationHistory, type ValuationStats } from "@/lib/financial/valuation-history";
import { formatMultiple, formatPercent } from "@/lib/formatting/numbers";
import type { CompanyDataset } from "@/types/financial";
import { cn } from "@/lib/utils";

type MultipleKey = "pe" | "pfcf" | "evEbit";

const meta: Record<MultipleKey, { label: string; description: string }> = {
  pe: { label: "P / E", description: "Precio / EPS diluido histórico disponible en cada fecha" },
  pfcf: { label: "P / FCF", description: "Precio / Free Cash Flow por acción disponible en cada fecha" },
  evEbit: { label: "EV / EBIT", description: "Enterprise Value / Beneficio operativo histórico" },
};

function StatTile({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  const tr = useTranslate();
  return (
    <div
      className={cn(
        "rounded-lg border p-3",
        highlight
          ? "border-[var(--brand)]/40 bg-[var(--brand-soft)]"
          : "border-[var(--line)] bg-[var(--surface-muted)]/60",
      )}
    >
      <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">{tr(label)}</p>
      <strong className={cn("num mt-1 block text-base font-extrabold", highlight && "text-[var(--brand)]")}>
        {tr(value)}
      </strong>
    </div>
  );
}

export function ValuationBands({
  company,
  reverseDcfImpliedGrowth,
  historicalFcfCagr,
}: {
  company: CompanyDataset;
  reverseDcfImpliedGrowth: number | null;
  historicalFcfCagr: number | null;
}) {
  const tr = useTranslate();
  const [selected, setSelected] = useState<MultipleKey>("pe");
  const history = useMemo(() => buildValuationHistory(company), [company]);
  const stats: ValuationStats = history.stats[selected];

  const spread = reverseDcfImpliedGrowth !== null && historicalFcfCagr !== null
    ? historicalFcfCagr - reverseDcfImpliedGrowth
    : null;

  return (
    <div className="space-y-5">
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className="panel min-w-0 p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="eyebrow">{tr("Valoración histórica · Point-in-time")}</p>
                <span
                  title={tr(history.metadata.policy)}
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[10px] font-bold",
                    history.metadata.mode === "strict_point_in_time"
                      ? "bg-emerald-500/15 text-[var(--positive)]"
                      : "bg-amber-500/15 text-[var(--warning)]",
                  )}
                >
                  {tr(history.metadata.mode === "strict_point_in_time"
                    ? "Estricto (filingDate +1d)"
                    : "Aproximado (+60d lag)")}
                </span>
              </div>
              <h2 className="mt-0.5 text-sm font-bold">{tr(meta[selected].label)} {tr("y bandas de percentiles")}</h2>
              <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                {tr(meta[selected].description)}
                {history.metadata.omittedPoints > 0 && (
                  <span> · {tr(history.metadata.omittedPoints)} {tr("puntos omitidos sin filing previo")}</span>
                )}
              </p>
            </div>
            <div className="flex rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] p-0.5">
              {(Object.keys(meta) as MultipleKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelected(key)}
                  className={cn(
                    "focus-ring rounded-md px-3 py-1 text-[11px] font-bold transition-colors",
                    selected === key
                      ? "bg-[var(--brand)] text-white"
                      : "text-[var(--muted)] hover:text-[var(--foreground)]",
                  )}
                >
                  {tr(meta[key].label)}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            <StatTile label="Actual" value={formatMultiple(stats.current)} highlight />
            <StatTile label="Media" value={formatMultiple(stats.mean)} />
            <StatTile label="Mediana" value={formatMultiple(stats.median)} />
            <StatTile
              label="Percentil"
              value={stats.currentPercentile !== null ? `P${stats.currentPercentile}` : "—"}
            />
            <StatTile
              label="Rango P25–P75"
              value={stats.p25 !== null && stats.p75 !== null ? `${stats.p25.toFixed(1)}–${stats.p75.toFixed(1)}x` : "—"}
            />
          </div>

          {history.points.length === 0 ? (
            <div className="grid h-64 place-items-center rounded-lg border border-dashed border-[var(--line-strong)] text-xs text-[var(--muted)]">
              {tr("No hay suficiente histórico de precios y estados para calcular bandas de valoración.")}
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={history.points} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="valBandFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#5b8cff" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#5b8cff" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" minTickGap={42} axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} />
                  <YAxis domain={["auto", "auto"]} axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} tickFormatter={(v: number) => `${v.toFixed(0)}x`} />
                  {stats.mean !== null && (
                    <ReferenceLine
                      y={stats.mean}
                      stroke="#f59e0b"
                      strokeDasharray="4 4"
                      label={{ value: `Media ${stats.mean.toFixed(1)}x`, position: "insideTopRight", fill: "#f59e0b", fontSize: 10 }}
                    />
                  )}
                  {stats.p25 !== null && (
                    <ReferenceLine y={stats.p25} stroke="#10b981" strokeDasharray="2 4" strokeOpacity={0.7} />
                  )}
                  {stats.p75 !== null && (
                    <ReferenceLine y={stats.p75} stroke="#f43f5e" strokeDasharray="2 4" strokeOpacity={0.7} />
                  )}
                  <Tooltip
                    contentStyle={{
                      background: "var(--surface-raised)",
                      border: "1px solid var(--line-strong)",
                      borderRadius: 10,
                      fontSize: 12,
                      color: "var(--foreground)",
                    }}
                    formatter={(value) => [formatMultiple(Number(value)), meta[selected].label]}
                  />
                  <Area
                    type="monotone"
                    dataKey={selected}
                    stroke="#5b8cff"
                    strokeWidth={2.3}
                    fill="url(#valBandFill)"
                    connectNulls
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
          <p className="mt-3 text-[10.5px] text-[var(--muted)]">
            {tr("Cálculo estricto")} <em>{tr("point-in-time")}</em>{tr(": en cada fecha solo se utiliza el último periodo cuya fecha de publicación (")}<span className="num">{tr("filingDate")}</span>{tr(") es anterior o igual al precio.")}
          </p>
        </section>

        {/* Reverse DCF Snapshot */}
        <section className="panel flex flex-col justify-between p-5">
          <div>
            <div className="mb-3 flex items-center gap-2 text-[var(--accent)]">
              <Target size={16} />
              <p className="eyebrow text-[var(--accent)]">{tr("Reverse DCF rápido")}</p>
            </div>
            <h3 className="text-sm font-bold">{tr("¿Qué descuenta el precio actual?")}</h3>
            <p className="mt-1.5 text-xs leading-5 text-[var(--muted)]">
              {tr("Con WACC del 10%, crecimiento terminal del 3% y horizonte de 5 años, el mercado exige hoy:")}
            </p>

            <div className="my-5 rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-4 text-center">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                {tr("CAGR de FCF implícito")}
              </p>
              <strong className="num mt-1 block text-4xl font-extrabold tracking-tight text-[var(--brand)]">
                {formatPercent(reverseDcfImpliedGrowth)}
              </strong>
              <p className="mt-1 text-[11px] text-[var(--muted)]">{tr("anual durante 5 años")}</p>
            </div>

            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-[var(--muted)]">{tr("CAGR FCF histórico (3A)")}</dt>
                <dd className="num font-bold">{formatPercent(historicalFcfCagr)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--muted)]">{tr("Diferencial vs histórico")}</dt>
                <dd
                  className={cn(
                    "num font-bold",
                    spread === null ? "text-[var(--muted)]" : spread >= 0 ? "positive" : "warning",
                  )}
                >
                  {tr(spread === null ? "—" : `${spread >= 0 ? "+" : ""}${(spread * 100).toFixed(1)} pp`)}
                </dd>
              </div>
            </dl>
          </div>

          <Link
            href={`/calculators/dcf?ticker=${company.profile.ticker}`}
            className="focus-ring mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand)] px-4 text-xs font-bold text-white transition-opacity hover:opacity-90"
          >
            {tr("Editar modelo DCF completo")}
            <ArrowRight size={14} />
          </Link>
        </section>
      </div>
    </div>
  );
}
