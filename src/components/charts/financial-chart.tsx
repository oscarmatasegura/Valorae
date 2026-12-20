"use client";

import { useTranslate } from "@/lib/i18n/language";
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { FinancialPeriod } from "@/types/financial";
import { formatCompact, formatCurrency, formatMillions } from "@/lib/formatting/numbers";

export type FinancialMetricKey = "revenue" | "freeCashFlow" | "eps" | "dilutedShares" | "operatingIncome" | "netIncome";

const labels: Record<FinancialMetricKey, string> = {
  revenue: "Ingresos",
  freeCashFlow: "FCF",
  eps: "EPS diluido",
  dilutedShares: "Acciones diluidas (M)",
  operatingIncome: "EBIT",
  netIncome: "Beneficio neto",
};

function formatSeriesValue(key: FinancialMetricKey, value: number, currency?: string) {
  if (key === "eps") return formatCurrency(value, currency ?? "USD", 2);
  if (key === "dilutedShares") return `${value.toFixed(1)} M`;
  return formatMillions(value);
}

export function FinancialChart({
  data,
  primary = "revenue",
  secondary = "freeCashFlow",
  title,
  subtitle,
  currency,
  dualAxis = false,
}: {
  data: FinancialPeriod[];
  primary?: FinancialMetricKey;
  secondary?: FinancialMetricKey;
  title: string;
  subtitle?: string;
  currency?: string;
  dualAxis?: boolean;
}) {
  const tr = useTranslate();
  const points = data.map((period) => ({
    label: period.label.replace("FY ", ""),
    kind: period.kind,
    [primary]: period[primary],
    [secondary]: period[secondary],
  }));

  return (
    <section className="panel min-w-0 p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="eyebrow">{tr(subtitle ?? "Tendencia")}</p>
          <h3 className="mt-0.5 text-sm font-bold">{tr(title)}</h3>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[10px] font-semibold text-[var(--muted)]">
          <span className="flex items-center gap-1.5">
            <i className="size-2 rounded-sm bg-[#5b8cff]" />
            {tr(labels[primary])}
          </span>
          <span className="flex items-center gap-1.5">
            <i className="size-2 rounded-full bg-[#10b981]" />
            {tr(labels[secondary])}
          </span>
          <span className="hidden items-center gap-1.5 sm:flex">
            <i className="size-2 rounded-sm border border-dashed border-[#5b8cff] bg-[#5b8cff]/25" />
            {tr("Estimado")}
          </span>
        </div>
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={points} margin={{ top: 8, right: dualAxis ? 4 : 8, left: -12, bottom: 0 }}>
            <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 10, fill: "var(--muted)" }}
            />
            <YAxis
              yAxisId="left"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 10, fill: "var(--muted)" }}
              tickFormatter={(value: number) => (primary === "eps" ? `${value.toFixed(1)}` : formatCompact(value))}
            />
            {dualAxis && (
              <YAxis
                yAxisId="right"
                orientation="right"
                domain={["auto", "auto"]}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: "#10b981" }}
                tickFormatter={(value: number) => (secondary === "dilutedShares" ? `${Math.round(value)}M` : formatCompact(value))}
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
                const key = String(name) as FinancialMetricKey;
                const num = Number(value);
                if (!Number.isFinite(num)) return ["—", labels[key] ?? name];
                return [formatSeriesValue(key, num, currency), labels[key] ?? name];
              }}
            />
            <Bar yAxisId="left" dataKey={primary} radius={[4, 4, 0, 0]} maxBarSize={36}>
              {points.map((entry, idx) => (
                <Cell
                  key={`${entry.label}-${idx}`}
                  fill={
                    entry.kind === "ttm"
                      ? "#f59e0b"
                      : entry.kind === "estimate"
                        ? "#5b8cff"
                        : "#5b8cff"
                  }
                  fillOpacity={entry.kind === "estimate" ? 0.35 : 0.88}
                  stroke={entry.kind === "estimate" ? "#5b8cff" : "none"}
                  strokeDasharray={entry.kind === "estimate" ? "3 2" : undefined}
                />
              ))}
            </Bar>
            <Line
              yAxisId={dualAxis ? "right" : "left"}
              type="monotone"
              dataKey={secondary}
              stroke="#10b981"
              strokeWidth={2.4}
              dot={{ r: 2.5, fill: "#10b981" }}
              activeDot={{ r: 4.5 }}
              connectNulls
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
