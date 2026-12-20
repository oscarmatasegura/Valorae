"use client";

import { useTranslate } from "@/lib/i18n/language";
import { useMemo, useRef, useState } from "react";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Camera, Plus, Trash2 } from "lucide-react";
import type { FinancialPeriod } from "@/types/financial";
import {
  ebitda,
  fcfMargin,
  grossMargin,
  operatingMargin,
  netMargin,
  returnOnEquity,
  returnOnInvestedCapital,
} from "@/lib/financial/metrics";
import { formatCompact, formatMillions, formatPercent } from "@/lib/formatting/numbers";
import { downloadBlob, exportSvgElementToPng } from "@/lib/export/chart-png";
import type { ChartHorizon } from "@/components/charts/chart-export-modal";
import { cn } from "@/lib/utils";

type UnitKind = "millions" | "perShare" | "percent" | "shares";
type SeriesKind = "bar" | "line" | "area";

type CatalogItem = {
  id: string;
  label: string;
  unit: UnitKind;
  defaultColor: string;
  defaultType: SeriesKind;
  getter: (p: FinancialPeriod) => number | null | undefined;
};

const CATALOG: CatalogItem[] = [
  { id: "revenue", label: "Ingresos (M)", unit: "millions", defaultColor: "#3b82f6", defaultType: "bar", getter: (p) => p.revenue },
  { id: "grossProfit", label: "Beneficio bruto (M)", unit: "millions", defaultColor: "#22d3ee", defaultType: "bar", getter: (p) => p.grossProfit },
  { id: "ebit", label: "EBIT (M)", unit: "millions", defaultColor: "#06b6d4", defaultType: "bar", getter: (p) => p.operatingIncome },
  { id: "ebitda", label: "EBITDA (M)", unit: "millions", defaultColor: "#0ea5e9", defaultType: "bar", getter: (p) => ebitda(p) },
  { id: "netIncome", label: "Beneficio neto (M)", unit: "millions", defaultColor: "#8b5cf6", defaultType: "bar", getter: (p) => p.netIncome },
  { id: "fcf", label: "Free Cash Flow (M)", unit: "millions", defaultColor: "#10b981", defaultType: "bar", getter: (p) => p.freeCashFlow },
  { id: "ocf", label: "OCF (M)", unit: "millions", defaultColor: "#34d399", defaultType: "line", getter: (p) => p.operatingCashFlow },
  { id: "capex", label: "CapEx (M)", unit: "millions", defaultColor: "#f59e0b", defaultType: "bar", getter: (p) => p.capitalExpenditures },
  { id: "sbc", label: "SBC (M)", unit: "millions", defaultColor: "#f43f5e", defaultType: "bar", getter: (p) => p.stockBasedCompensation },
  { id: "eps", label: "EPS diluido", unit: "perShare", defaultColor: "#c084fc", defaultType: "bar", getter: (p) => p.eps },
  { id: "shares", label: "Acciones diluidas (M)", unit: "shares", defaultColor: "#fb7185", defaultType: "line", getter: (p) => p.dilutedShares },
  { id: "cash", label: "Caja (M)", unit: "millions", defaultColor: "#10b981", defaultType: "bar", getter: (p) => p.cash },
  { id: "debt", label: "Deuda total (M)", unit: "millions", defaultColor: "#f43f5e", defaultType: "bar", getter: (p) => p.totalDebt },
  { id: "grossMargin", label: "Margen bruto (%)", unit: "percent", defaultColor: "#22d3ee", defaultType: "line", getter: (p) => grossMargin(p) },
  { id: "opMargin", label: "Margen operativo (%)", unit: "percent", defaultColor: "#3b82f6", defaultType: "line", getter: (p) => operatingMargin(p) },
  { id: "netMargin", label: "Margen neto (%)", unit: "percent", defaultColor: "#8b5cf6", defaultType: "line", getter: (p) => netMargin(p) },
  { id: "fcfMargin", label: "Margen FCF (%)", unit: "percent", defaultColor: "#10b981", defaultType: "line", getter: (p) => fcfMargin(p) },
  { id: "roic", label: "ROIC (%)", unit: "percent", defaultColor: "#f59e0b", defaultType: "line", getter: (p) => returnOnInvestedCapital(p) },
  { id: "roe", label: "ROE (%)", unit: "percent", defaultColor: "#ec4899", defaultType: "line", getter: (p) => returnOnEquity(p) },
];

const SWATCHES = ["#3b82f6", "#10b981", "#8b5cf6", "#06b6d4", "#f59e0b", "#f43f5e", "#c084fc"];

type SelectedSeries = {
  metricId: string;
  type: SeriesKind;
  color: string;
};

export function ChartStudio({
  ticker,
  currency,
  periodsForHorizon,
  defaultHorizon = "5y",
}: {
  ticker: string;
  currency: string;
  periodsForHorizon: (h: ChartHorizon) => FinancialPeriod[];
  defaultHorizon?: ChartHorizon;
}) {
  const tr = useTranslate();
  const chartWrapRef = useRef<HTMLDivElement>(null);
  const [horizon, setHorizon] = useState<ChartHorizon>(defaultHorizon);
  const [title, setTitle] = useState(`${ticker} · Comparativa personalizada`);
  const [subtitle, setSubtitle] = useState(`Datos en ${currency} · Selecciona hasta 3 métricas`);
  const [series, setSeries] = useState<SelectedSeries[]>([
    { metricId: "eps", type: "bar", color: "#c084fc" },
    { metricId: "shares", type: "line", color: "#10b981" },
  ]);
  const [exporting, setExporting] = useState(false);

  const activeDefs = useMemo(
    () => series
      .map((s) => {
        const def = CATALOG.find((c) => c.id === s.metricId);
        return def ? { ...s, def } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null),
    [series],
  );

  const firstUnit = activeDefs[0]?.def.unit ?? "millions";
  const needsRightAxis = activeDefs.some((s) => s.def.unit !== firstUnit);

  const data = useMemo(() => {
    return periodsForHorizon(horizon).map((p) => {
      const row: Record<string, string | number | null> = {
        label: p.label.replace("FY ", ""),
      };
      activeDefs.forEach((s) => {
        const val = s.def.getter(p);
        row[s.metricId] = val === undefined ? null : val;
      });
      return row;
    });
  }, [periodsForHorizon, horizon, activeDefs]);

  function addSeries() {
    if (series.length >= 3) return;
    const unused = CATALOG.find((c) => !series.some((s) => s.metricId === c.id));
    if (!unused) return;
    setSeries((prev) => [...prev, { metricId: unused.id, type: unused.defaultType, color: unused.defaultColor }]);
  }

  async function handleExport() {
    const svg = chartWrapRef.current?.querySelector("svg");
    if (!svg) return;
    setExporting(true);
    try {
      const isDark = document.documentElement.classList.contains("dark");
      const blob = await exportSvgElementToPng({
        svgElement: svg,
        title,
        subtitle,
        ticker,
        theme: isDark ? "dark" : "light",
        showWatermark: true,
      });
      downloadBlob(blob, `${ticker.toLowerCase()}-chart-studio.png`);
    } finally {
      setExporting(false);
    }
  }

  const formatAxis = (unit: UnitKind, v: number) => {
    if (unit === "percent") return `${Math.round(v * 100)}%`;
    if (unit === "perShare") return v.toFixed(1);
    return formatCompact(v);
  };

  return (
    <section className="panel overflow-hidden p-5">
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex-1 space-y-1.5">
          <p className="eyebrow text-[var(--accent)]">{tr("Chart Studio · Combinador libre")}</p>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-label={tr("Título del gráfico personalizado")}
            className="focus-ring w-full max-w-xl rounded-lg border border-transparent bg-transparent px-1 text-lg font-extrabold tracking-tight hover:border-[var(--line)] focus:border-[var(--brand)] focus:bg-[var(--surface-muted)]"
          />
          <input
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            aria-label={tr("Leyenda del gráfico personalizado")}
            className="focus-ring w-full max-w-xl rounded-lg border border-transparent bg-transparent px-1 text-xs text-[var(--muted)] hover:border-[var(--line)] focus:border-[var(--brand)] focus:bg-[var(--surface-muted)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] p-0.5">
            {([
              ["3y", "3A"],
              ["5y", "5A"],
              ["10y", "10A"],
              ["quarterly", "Trim."],
            ] as [ChartHorizon, string][]).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setHorizon(key)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-[11px] font-bold",
                  horizon === key ? "bg-[var(--brand)] text-white" : "text-[var(--muted)]",
                )}
              >
                {tr(label)}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExport()}
            className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--brand)] px-3 text-xs font-bold text-white transition-opacity hover:opacity-90"
          >
            <Camera size={14} />
            {tr(exporting ? "Generando…" : "Foto PNG")}
          </button>
        </div>
      </div>

      {/* Series Builder Controls */}
      <div className="mb-5 grid gap-2.5 md:grid-cols-3">
        {activeDefs.map((item, idx) => (
          <div
            key={`${item.metricId}-${idx}`}
            className="flex flex-col gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/60 p-3"
          >
            <div className="flex items-center gap-2">
              <select
                value={item.metricId}
                onChange={(e) => setSeries((prev) => prev.map((s, i) => (i === idx ? { ...s, metricId: e.target.value } : s)))}
                className="focus-ring flex-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-bold"
              >
                {CATALOG.map((c) => (
                  <option key={c.id} value={c.id}>{tr(c.label)}</option>
                ))}
              </select>
              {series.length > 1 && (
                <button
                  type="button"
                  aria-label={tr("Eliminar serie")}
                  onClick={() => setSeries((prev) => prev.filter((_, i) => i !== idx))}
                  className="grid size-7 place-items-center rounded-md text-[var(--muted)] hover:bg-rose-500/15 hover:text-[var(--negative)]"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex rounded-md border border-[var(--line)] bg-[var(--surface)] p-0.5 text-[10px] font-bold">
                {(["bar", "line", "area"] as SeriesKind[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setSeries((prev) => prev.map((s, i) => (i === idx ? { ...s, type: t } : s)))}
                    className={cn(
                      "rounded px-2 py-0.5 capitalize",
                      item.type === t ? "bg-[var(--foreground)] text-[var(--surface)]" : "text-[var(--muted)]",
                    )}
                  >
                    {tr(t === "bar" ? "Barras" : t === "line" ? "Línea" : "Área")}
                  </button>
                ))}
              </div>
              <div className="flex gap-1">
                {SWATCHES.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={tr(`Color ${swatch}`)}
                    onClick={() => setSeries((prev) => prev.map((s, i) => (i === idx ? { ...s, color: swatch } : s)))}
                    className={cn("size-4 rounded-full transition-transform", item.color === swatch && "scale-125 ring-2 ring-white")}
                    style={{ background: swatch }}
                  />
                ))}
              </div>
            </div>
          </div>
        ))}

        {series.length < 3 && (
          <button
            type="button"
            onClick={addSeries}
            className="focus-ring flex min-h-[78px] items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--surface-muted)]/30 text-xs font-bold text-[var(--muted)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand)]"
          >
            <Plus size={15} />
            {tr("Añadir métrica (")}{series.length}/3)
          </button>
        )}
      </div>

      {/* Combined Chart */}
      <div ref={chartWrapRef} className="h-[340px] w-full rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/35 p-3">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 12, right: needsRightAxis ? 12 : 8, left: -10, bottom: 0 }}>
            <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "var(--muted)" }} />
            <YAxis
              yAxisId="left"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 10, fill: "var(--muted)" }}
              tickFormatter={(v: number) => formatAxis(firstUnit, v)}
            />
            {needsRightAxis && (
              <YAxis
                yAxisId="right"
                orientation="right"
                domain={["auto", "auto"]}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: "var(--accent)" }}
                tickFormatter={(v: number) => {
                  const rightDef = activeDefs.find((s) => s.def.unit !== firstUnit)?.def.unit ?? "millions";
                  return formatAxis(rightDef, v);
                }}
              />
            )}
            <Tooltip
              contentStyle={{
                background: "var(--surface-raised)",
                border: "1px solid var(--line-strong)",
                borderRadius: 10,
                fontSize: 12,
                color: "var(--foreground)",
              }}
              formatter={(value, name) => {
                const def = CATALOG.find((c) => c.id === String(name));
                const num = Number(value);
                if (!def || !Number.isFinite(num)) return ["—", String(name)];
                if (def.unit === "percent") return [formatPercent(num), def.label];
                if (def.unit === "perShare") return [`${num.toFixed(2)} ${currency}`, def.label];
                if (def.unit === "shares") return [`${num.toFixed(1)} M`, def.label];
                return [formatMillions(num), def.label];
              }}
            />
            <Legend wrapperStyle={{ fontSize: 11 }} formatter={(value) => CATALOG.find((c) => c.id === String(value))?.label ?? value} />
            {activeDefs.map((item) => {
              const axisId = item.def.unit === firstUnit ? "left" : "right";
              if (item.type === "bar") {
                return (
                  <Bar
                    key={item.metricId}
                    yAxisId={axisId}
                    dataKey={item.metricId}
                    fill={item.color}
                    fillOpacity={0.85}
                    radius={[5, 5, 0, 0]}
                    maxBarSize={44}
                  />
                );
              }
              if (item.type === "area") {
                return (
                  <Area
                    key={item.metricId}
                    yAxisId={axisId}
                    type="monotone"
                    dataKey={item.metricId}
                    stroke={item.color}
                    fill={item.color}
                    fillOpacity={0.2}
                    strokeWidth={2.4}
                    connectNulls
                  />
                );
              }
              return (
                <Line
                  key={item.metricId}
                  yAxisId={axisId}
                  type="monotone"
                  dataKey={item.metricId}
                  stroke={item.color}
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: item.color }}
                  connectNulls
                />
              );
            })}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
