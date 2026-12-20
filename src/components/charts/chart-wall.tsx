"use client";

import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { CompanyDataset, FinancialPeriod } from "@/types/financial";
import {
  fcfMargin,
  grossMargin,
  growth,
  operatingMargin,
  netMargin,
  returnOnAssets,
  returnOnEquity,
  returnOnInvestedCapital,
} from "@/lib/financial/metrics";
import { FinancialChart } from "@/components/charts/financial-chart";
import { PriceChart } from "@/components/charts/price-chart";
import { formatCompact, formatPercent } from "@/lib/formatting/numbers";
import { cn } from "@/lib/utils";

type Horizon = "5y" | "10y" | "quarterly";
type Mode = "absolute" | "yoy";

const tooltipStyle = {
  background: "var(--surface-raised)",
  border: "1px solid var(--line-strong)",
  borderRadius: 10,
  fontSize: 12,
  color: "var(--foreground)",
};

export function ChartWall({ company, ttm }: { company: CompanyDataset; ttm: FinancialPeriod | null }) {
  const [horizon, setHorizon] = useState<Horizon>("10y");
  const [mode, setMode] = useState<Mode>("absolute");

  const series = useMemo(() => {
    if (horizon === "quarterly") return company.quarterly.slice(-8);
    const annualSlice = horizon === "5y" ? company.annual.slice(-5) : company.annual;
    return [...annualSlice, ...(ttm ? [ttm] : []), ...company.estimates];
  }, [company, horizon, ttm]);

  const yoyData = useMemo(() => {
    return series.map((period, idx) => {
      const prev = idx > 0 ? series[idx - 1] : null;
      return {
        label: period.label.replace("FY ", ""),
        revenueYoY: prev ? growth(period.revenue, prev.revenue) : null,
        fcfYoY: prev ? growth(period.freeCashFlow, prev.freeCashFlow) : null,
        epsYoY: prev ? growth(period.eps, prev.eps) : null,
      };
    });
  }, [series]);

  const marginData = useMemo(() => {
    return series.map((p) => ({
      label: p.label.replace("FY ", ""),
      gross: grossMargin(p),
      operating: operatingMargin(p),
      net: netMargin(p),
      fcf: fcfMargin(p),
    }));
  }, [series]);

  const capitalData = useMemo(() => {
    return series.map((p) => ({
      label: p.label.replace("FY ", ""),
      ocf: p.operatingCashFlow,
      capex: p.capitalExpenditures,
      fcf: p.freeCashFlow,
      sbc: p.stockBasedCompensation ?? null,
    }));
  }, [series]);

  const returnsData = useMemo(() => {
    return series
      .filter((p) => p.kind !== "estimate")
      .map((p) => ({
        label: p.label.replace("FY ", ""),
        roic: returnOnInvestedCapital(p),
        roe: returnOnEquity(p),
        roa: returnOnAssets(p),
      }));
  }, [series]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Chart Wall · Estilo Qualtrim</p>
          <h2 className="mt-0.5 text-sm font-bold">Tendencias visuales de negocio, márgenes y capital</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-[var(--line)] bg-[var(--surface)] p-0.5">
            {([
              ["5y", "5A"],
              ["10y", "10A"],
              ["quarterly", "Trimestral"],
            ] as [Horizon, string][]).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setHorizon(key)}
                className={cn(
                  "focus-ring rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors",
                  horizon === key
                    ? "bg-[var(--brand)] text-white"
                    : "text-[var(--muted)] hover:text-[var(--foreground)]",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex rounded-lg border border-[var(--line)] bg-[var(--surface)] p-0.5">
            {([
              ["absolute", "Absoluto"],
              ["yoy", "% YoY"],
            ] as [Mode, string][]).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setMode(key)}
                className={cn(
                  "focus-ring rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors",
                  mode === key
                    ? "bg-[var(--foreground)] text-[var(--surface)]"
                    : "text-[var(--muted)] hover:text-[var(--foreground)]",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <PriceChart data={company.priceHistory} currency={company.profile.currency} />

        {mode === "absolute" ? (
          <FinancialChart
            data={series}
            primary="revenue"
            secondary="freeCashFlow"
            title="Ingresos y Free Cash Flow"
            subtitle="Escala y caja (M)"
            currency={company.profile.currency}
          />
        ) : (
          <section className="panel min-w-0 p-4">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="eyebrow">Aceleración / Desaceleración</p>
                <h3 className="mt-0.5 text-sm font-bold">Crecimiento interanual (% YoY)</h3>
              </div>
              <div className="flex items-center gap-3 text-[10px] font-semibold text-[var(--muted)]">
                <span className="flex items-center gap-1"><i className="size-2 rounded-full bg-[#5b8cff]" />Ingresos</span>
                <span className="flex items-center gap-1"><i className="size-2 rounded-full bg-[#10b981]" />FCF</span>
                <span className="flex items-center gap-1"><i className="size-2 rounded-full bg-[#f59e0b]" />EPS</span>
              </div>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={yoyData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} tickFormatter={(v: number) => `${Math.round(v * 100)}%`} />
                  <ReferenceLine y={0} stroke="var(--line-strong)" />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v, name) => [formatPercent(Number(v)), name === "revenueYoY" ? "Ingresos YoY" : name === "fcfYoY" ? "FCF YoY" : "EPS YoY"]} />
                  <Line type="monotone" dataKey="revenueYoY" stroke="#5b8cff" strokeWidth={2.2} dot={{ r: 2.5 }} connectNulls />
                  <Line type="monotone" dataKey="fcfYoY" stroke="#10b981" strokeWidth={2} dot={{ r: 2 }} connectNulls />
                  <Line type="monotone" dataKey="epsYoY" stroke="#f59e0b" strokeWidth={2} dot={{ r: 2 }} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        {/* Multi-Margin Evolution */}
        <section className="panel min-w-0 p-4">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="eyebrow">Sostenibilidad y ciclo</p>
              <h3 className="mt-0.5 text-sm font-bold">Evolución de márgenes</h3>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 text-[10px] font-semibold text-[var(--muted)]">
              <span className="flex items-center gap-1"><i className="size-2 rounded-full bg-[#22d3ee]" />Bruto</span>
              <span className="flex items-center gap-1"><i className="size-2 rounded-full bg-[#5b8cff]" />Operativo</span>
              <span className="flex items-center gap-1"><i className="size-2 rounded-full bg-[#10b981]" />FCF</span>
              <span className="flex items-center gap-1"><i className="size-2 rounded-full bg-[#a78bfa]" />Neto</span>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={marginData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} tickFormatter={(v: number) => `${Math.round(v * 100)}%`} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v, name) => [
                    formatPercent(Number(v)),
                    name === "gross" ? "Bruto" : name === "operating" ? "Operativo" : name === "fcf" ? "FCF" : "Neto",
                  ]}
                />
                <Line type="monotone" dataKey="gross" stroke="#22d3ee" strokeWidth={2.2} dot={{ r: 2 }} connectNulls />
                <Line type="monotone" dataKey="operating" stroke="#5b8cff" strokeWidth={2.2} dot={{ r: 2 }} connectNulls />
                <Line type="monotone" dataKey="fcf" stroke="#10b981" strokeWidth={2.2} dot={{ r: 2 }} connectNulls />
                <Line type="monotone" dataKey="net" stroke="#a78bfa" strokeWidth={1.8} strokeDasharray="4 2" dot={false} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Dual-axis EPS vs Diluted Shares */}
        <FinancialChart
          data={series}
          primary="eps"
          secondary="dilutedShares"
          title="EPS diluido vs Acciones diluidas"
          subtitle="Doble eje Y · Recompras vs Dilución"
          currency={company.profile.currency}
          dualAxis
        />

        {/* Capital Allocation & Cash Quality */}
        <section className="panel min-w-0 p-4">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="eyebrow">Calidad de caja</p>
              <h3 className="mt-0.5 text-sm font-bold">OCF, CapEx, FCF y SBC (M)</h3>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 text-[10px] font-semibold text-[var(--muted)]">
              <span className="flex items-center gap-1"><i className="size-2 rounded-sm bg-[#5b8cff]" />OCF</span>
              <span className="flex items-center gap-1"><i className="size-2 rounded-sm bg-[#10b981]" />FCF</span>
              <span className="flex items-center gap-1"><i className="size-2 rounded-sm bg-[#f59e0b]" />CapEx</span>
              <span className="flex items-center gap-1"><i className="size-2 rounded-sm bg-[#f43f5e]" />SBC</span>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={capitalData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} tickFormatter={(v: number) => formatCompact(v)} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v, name) => [
                    `${formatCompact(Number(v))} M`,
                    name === "ocf" ? "OCF" : name === "fcf" ? "FCF" : name === "capex" ? "CapEx" : "SBC",
                  ]}
                />
                <Bar dataKey="ocf" fill="#5b8cff" radius={[3, 3, 0, 0]} maxBarSize={18} />
                <Bar dataKey="fcf" fill="#10b981" radius={[3, 3, 0, 0]} maxBarSize={18} />
                <Bar dataKey="capex" fill="#f59e0b" radius={[3, 3, 0, 0]} maxBarSize={18} />
                <Bar dataKey="sbc" fill="#f43f5e" radius={[3, 3, 0, 0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Returns on Capital */}
        <section className="panel min-w-0 p-4">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="eyebrow">Foso económico (Moat)</p>
              <h3 className="mt-0.5 text-sm font-bold">ROIC, ROE y ROA (%)</h3>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 text-[10px] font-semibold text-[var(--muted)]">
              <span className="flex items-center gap-1"><i className="size-2 rounded-full bg-[#10b981]" />ROIC</span>
              <span className="flex items-center gap-1"><i className="size-2 rounded-full bg-[#5b8cff]" />ROE</span>
              <span className="flex items-center gap-1"><i className="size-2 rounded-full bg-[#f59e0b]" />ROA</span>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={returnsData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} tickFormatter={(v: number) => `${Math.round(v * 100)}%`} />
                <ReferenceLine y={0.15} stroke="#10b981" strokeDasharray="4 4" strokeOpacity={0.6} label={{ value: "15%", position: "right", fill: "#10b981", fontSize: 10 }} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v, name) => [
                    formatPercent(Number(v)),
                    name === "roic" ? "ROIC (25% imp.)" : name === "roe" ? "ROE" : "ROA",
                  ]}
                />
                <Line type="monotone" dataKey="roic" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3 }} connectNulls />
                <Line type="monotone" dataKey="roe" stroke="#5b8cff" strokeWidth={2} dot={{ r: 2.5 }} connectNulls />
                <Line type="monotone" dataKey="roa" stroke="#f59e0b" strokeWidth={1.8} dot={{ r: 2 }} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
}
