"use client";

import { useTranslate } from "@/lib/i18n/language";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Camera, Maximize2 } from "lucide-react";
import type { FinancialPeriod } from "@/types/financial";
import { ChartExportModal, type ChartHorizon } from "@/components/charts/chart-export-modal";
import { cagr } from "@/lib/financial/metrics";
import { formatCompact, formatCurrency, formatMillions, formatSignedPercent } from "@/lib/formatting/numbers";
import { useUserWorkspace } from "@/lib/storage/user-workspace";
import { cn } from "@/lib/utils";

type MetricFormat = "millions" | "perShare" | "shares";

export function MetricBarCard({
  title,
  subtitle,
  ticker,
  currency,
  color,
  format,
  getter,
  periodsForHorizon,
  currentHorizon,
  smartShareColor = false,
  compact = false,
}: {
  title: string;
  subtitle?: string;
  ticker: string;
  currency: string;
  color: string;
  format: MetricFormat;
  getter: (p: FinancialPeriod) => number | null | undefined;
  periodsForHorizon: (h: ChartHorizon) => FinancialPeriod[];
  currentHorizon: ChartHorizon;
  smartShareColor?: boolean;
  compact?: boolean;
}) {
  const tr = useTranslate();
  const workspace = useUserWorkspace();
  const [modalOpen, setModalOpen] = useState(false);
  const [localHorizon, setLocalHorizon] = useState<ChartHorizon | null>(null);
  const [prevGlobal, setPrevGlobal] = useState<ChartHorizon>(currentHorizon);
  if (prevGlobal !== currentHorizon) {
    setPrevGlobal(currentHorizon);
    setLocalHorizon(null);
  }
  const activeHorizon = localHorizon ?? currentHorizon;

  const periods = periodsForHorizon(activeHorizon);
  const realPeriods = periods.filter((p) => p.kind === "historical");
  const latest = periods.filter((p) => p.kind !== "estimate").at(-1) ?? periods.at(-1);
  const latestVal = latest ? getter(latest) ?? null : null;
  const firstReal = realPeriods[0];
  const lastReal = realPeriods.at(-1);
  const years = firstReal && lastReal
    ? Math.max(1, lastReal.fiscalYear - firstReal.fiscalYear)
    : 0;
  const seriesCagr = firstReal && lastReal && years >= 1 && activeHorizon !== "quarterly"
    ? cagr(getter(firstReal) ?? null, getter(lastReal) ?? null, years)
    : null;

  const isShareShrinking = smartShareColor && seriesCagr !== null && seriesCagr < -0.005;
  const isShareDiluting = smartShareColor && seriesCagr !== null && seriesCagr > 0.005;
  const effectiveColor = smartShareColor
    ? isShareShrinking
      ? "#10b981"
      : isShareDiluting
        ? "#f43f5e"
        : "#22d3ee"
    : color;

  function formatHero(val: number | null) {
    if (val === null || !Number.isFinite(val)) return "—";
    if (format === "perShare") return formatCurrency(val, currency, 2);
    if (format === "shares") return `${val.toFixed(1)} M`;
    return formatMillions(val, currency);
  }

  function formatBarLabel(val: number) {
    if (!Number.isFinite(val)) return "";
    if (format === "perShare") return val.toFixed(2);
    if (format === "shares") return `${Math.round(val)}`;
    return formatCompact(val);
  }

  const renderChart = (horizon: ChartHorizon, heightClass = "h-52") => {
    const data = periodsForHorizon(horizon).map((p) => ({
      label: p.label.replace("FY ", ""),
      value: getter(p) ?? null,
      kind: p.kind,
    }));
    const showLabels = workspace.settings.showBarLabels && data.length <= 8;
    const gradId = `bar-grad-${title.replace(/\W+/g, "")}-${horizon}`;

    return (
      <div className={cn("w-full", heightClass)}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: showLabels ? 20 : 8, right: 6, left: -16, bottom: 0 }}>
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={effectiveColor} stopOpacity={1} />
                <stop offset="100%" stopColor={effectiveColor} stopOpacity={0.55} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 10, fill: "var(--muted)" }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              domain={smartShareColor ? ["auto", "auto"] : [0, "auto"]}
              tick={{ fontSize: 10, fill: "var(--muted)" }}
              tickFormatter={(v: number) => (format === "perShare" ? v.toFixed(1) : formatCompact(v))}
            />
            <Tooltip
              cursor={{ fill: "rgba(148, 163, 184, 0.08)" }}
              contentStyle={{
                background: "var(--surface-raised)",
                border: "1px solid var(--line-strong)",
                borderRadius: 10,
                fontSize: 12,
                color: "var(--foreground)",
              }}
              labelStyle={{ color: "var(--muted)", marginBottom: 4, fontWeight: 600 }}
              itemStyle={{ color: "var(--foreground)", fontWeight: 600 }}
              formatter={(v) => [formatHero(Number(v)), title]}
            />
            <Bar dataKey="value" fill={effectiveColor} radius={[6, 6, 0, 0]} maxBarSize={48}>
              {data.map((entry, idx) => (
                <Cell
                  key={`${entry.label}-${idx}`}
                  fill={entry.kind === "ttm" ? "#f59e0b" : `url(#${gradId})`}
                  fillOpacity={entry.kind === "estimate" ? 0.36 : 1}
                  stroke={entry.kind === "estimate" ? effectiveColor : "none"}
                  strokeDasharray={entry.kind === "estimate" ? "4 3" : undefined}
                />
              ))}
              {showLabels && (
                <LabelList
                  dataKey="value"
                  position="top"
                  formatter={(v) => (typeof v === "number" ? formatBarLabel(v) : "")}
                  style={{ fontSize: 10, fontWeight: 700, fill: "var(--foreground)" }}
                />
              )}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  };

  const badgeText = smartShareColor && isShareShrinking
    ? `Recompras ${formatSignedPercent(seriesCagr)}/a`
    : smartShareColor && isShareDiluting
      ? `Dilución ${formatSignedPercent(seriesCagr)}/a`
      : seriesCagr !== null
        ? `${formatSignedPercent(seriesCagr)} CAGR`
        : null;

  return (
    <>
      <section
        className="panel panel-hover metric-card-accent min-w-0 p-4"
        style={{ "--accent-color": effectiveColor } as React.CSSProperties}
      >
        <div className="mb-3 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="size-2 shrink-0 rounded-full" style={{ background: effectiveColor }} />
              <p className="truncate text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                {tr(title)}
              </p>
            </div>
            <div className="mt-1 flex flex-wrap items-baseline gap-2">
              <strong className={cn("num font-extrabold tracking-tight", compact ? "text-lg" : "text-xl")}>
                {formatHero(latestVal)}
              </strong>
              {badgeText && (
                <span
                  className={cn(
                    "num rounded-full px-2 py-0.5 text-[10px] font-bold",
                    smartShareColor
                      ? isShareShrinking
                        ? "bg-emerald-500/15 text-[var(--positive)]"
                        : isShareDiluting
                          ? "bg-rose-500/15 text-[var(--negative)]"
                          : "bg-[var(--surface-muted)] text-[var(--muted)]"
                      : seriesCagr !== null && seriesCagr >= 0
                        ? "bg-emerald-500/15 text-[var(--positive)]"
                        : "bg-rose-500/15 text-[var(--negative)]",
                  )}
                >
                  {tr(badgeText)}
                </span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {!compact && (
              <div className="hidden items-center rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] p-0.5 sm:flex">
                {([["5y", "5A"], ["10y", "10A"], ["quarterly", "Trim."]] as [ChartHorizon, string][]).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setLocalHorizon(key)}
                    className={cn(
                      "focus-ring rounded-md px-1.5 py-0.5 text-[9.5px] font-bold transition-colors",
                      activeHorizon === key
                        ? "bg-[var(--foreground)] text-[var(--surface)]"
                        : "text-[var(--muted)] hover:text-[var(--foreground)]",
                    )}
                  >
                    {tr(label)}
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              title={tr("Ampliar gráfico")}
              aria-label={tr(`Ampliar ${title}`)}
              onClick={() => setModalOpen(true)}
              className="focus-ring grid size-7 place-items-center rounded-lg border border-transparent text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
            >
              <Maximize2 size={13} />
            </button>
            <button
              type="button"
              title={tr("Descargar foto PNG")}
              aria-label={tr(`Exportar ${title} en PNG`)}
              onClick={() => setModalOpen(true)}
              className="focus-ring grid size-7 place-items-center rounded-lg border border-transparent text-[var(--muted)] transition-colors hover:border-[var(--brand)] hover:bg-[var(--brand-soft)] hover:text-[var(--brand)]"
            >
              <Camera size={13} />
            </button>
          </div>
        </div>

        {tr(renderChart(activeHorizon, compact ? "h-44" : "h-52"))}
        {subtitle && <p className="mt-2 text-[10px] text-[var(--muted)]">{tr(subtitle)}</p>}
      </section>

      <ChartExportModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        defaultTitle={title}
        defaultSubtitle={subtitle ?? `Evolución ${activeHorizon === "quarterly" ? "trimestral" : `anual (${activeHorizon.toUpperCase()})`} · ${currency}`}
        defaultHorizon={activeHorizon}
        ticker={ticker}
        renderChart={(h) => renderChart(h, "h-full")}
      />
    </>
  );
}
