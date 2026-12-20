"use client";

import { useTranslate } from "@/lib/i18n/language";
import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Camera } from "lucide-react";
import type { PricePoint } from "@/types/financial";
import { ChartExportModal } from "@/components/charts/chart-export-modal";
import { formatCurrency, formatSignedPercent } from "@/lib/formatting/numbers";
import { cn } from "@/lib/utils";

export function PriceChart({
  data,
  currency,
  ticker,
}: {
  data: PricePoint[];
  currency: string;
  ticker?: string;
}) {
  const tr = useTranslate();
  const [exportOpen, setExportOpen] = useState(false);
  const first = data[0]?.price;
  const last = data.at(-1)?.price;
  const periodReturn = first && last && first > 0 ? last / first - 1 : null;
  const isPositive = periodReturn === null ? true : periodReturn >= 0;
  const stroke = isPositive ? "#10b981" : "#f43f5e";

  const renderArea = (heightClass = "h-52") => (
    <div className={cn("w-full", heightClass)}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="priceAreaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={stroke} stopOpacity={0.32} />
              <stop offset="95%" stopColor={stroke} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={(value: string) => value.slice(0, 7)}
            minTickGap={42}
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 10, fill: "var(--muted)" }}
          />
          <YAxis
            domain={["auto", "auto"]}
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 10, fill: "var(--muted)" }}
            tickFormatter={(value: number) => `${Math.round(value)}`}
          />
          <Tooltip
            contentStyle={{
              background: "var(--surface-raised)",
              border: "1px solid var(--line-strong)",
              borderRadius: 10,
              fontSize: 12,
              color: "var(--foreground)",
            }}
            labelFormatter={(label) => `Fecha: ${String(label)}`}
            formatter={(value) => [formatCurrency(Number(value), currency), "Precio"]}
          />
          <Area
            type="monotone"
            dataKey="price"
            stroke={stroke}
            strokeWidth={2.4}
            fill="url(#priceAreaFill)"
            activeDot={{ r: 4.5, fill: stroke }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );

  return (
    <>
      <section
        className="panel panel-hover metric-card-accent min-w-0 p-4"
        style={{ "--accent-color": stroke } as React.CSSProperties}
      >
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="size-2 rounded-full" style={{ background: stroke }} />
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                {tr("Precio de la acción")}
              </p>
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <strong className="num text-xl font-extrabold">
                {tr(last !== undefined ? formatCurrency(last, currency) : "—")}
              </strong>
              {periodReturn !== null && (
                <span
                  className={cn(
                    "num rounded-full px-2 py-0.5 text-[10px] font-bold",
                    isPositive ? "bg-emerald-500/15 text-[var(--positive)]" : "bg-rose-500/15 text-[var(--negative)]",
                  )}
                >
                  {formatSignedPercent(periodReturn)}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            aria-label={tr("Exportar gráfico de precio")}
            onClick={() => setExportOpen(true)}
            className="focus-ring grid size-7 place-items-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--brand-soft)] hover:text-[var(--brand)]"
          >
            <Camera size={13} />
          </button>
        </div>
        {tr(renderArea("h-52"))}
        <p className="mt-2 text-[10px] text-[var(--muted)]">{tr("Histórico disponible ·")} {data.length} {tr("meses")}</p>
      </section>

      <ChartExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        defaultTitle="Evolución del precio"
        defaultSubtitle={`Histórico en ${currency}`}
        defaultHorizon="3y"
        ticker={ticker}
        renderChart={() => renderArea("h-full")}
      />
    </>
  );
}
