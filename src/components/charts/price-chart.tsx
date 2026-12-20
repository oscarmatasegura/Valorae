"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { PricePoint } from "@/types/financial";
import { formatCurrency, formatSignedPercent } from "@/lib/formatting/numbers";
import { cn } from "@/lib/utils";

export function PriceChart({ data, currency }: { data: PricePoint[]; currency: string }) {
  const first = data[0]?.price;
  const last = data.at(-1)?.price;
  const periodReturn = first && last && first > 0 ? last / first - 1 : null;
  const isPositive = periodReturn === null ? true : periodReturn >= 0;
  const stroke = isPositive ? "#10b981" : "#f43f5e";

  return (
    <section className="panel min-w-0 p-4">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <p className="eyebrow">Histórico de mercado</p>
          <h3 className="mt-0.5 text-sm font-bold">Precio de la acción · {data.length} periodos</h3>
        </div>
        {periodReturn !== null && (
          <span
            className={cn(
              "num rounded-full px-2 py-0.5 text-[11px] font-bold",
              isPositive ? "bg-emerald-500/12 text-[var(--positive)]" : "bg-rose-500/12 text-[var(--negative)]",
            )}
          >
            {formatSignedPercent(periodReturn)}
          </span>
        )}
      </div>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
            <defs>
              <linearGradient id="priceAreaFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={stroke} stopOpacity={0.28} />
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
              strokeWidth={2.2}
              fill="url(#priceAreaFill)"
              activeDot={{ r: 4, fill: stroke }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
