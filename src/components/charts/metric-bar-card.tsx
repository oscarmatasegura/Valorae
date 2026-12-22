"use client";

import { useTranslate } from "@/lib/i18n/language";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Camera, Maximize2 } from "lucide-react";
import type { FinancialPeriod } from "@/types/financial";
import { ChartExportModal, type ChartHorizon } from "@/components/charts/chart-export-modal";
import { computePeriodYoY, type YoYContext } from "@/lib/financial/growth";
import { cagr } from "@/lib/financial/metrics";
import { formatCompact, formatCurrency, formatMillions, formatSignedPercent } from "@/lib/formatting/numbers";
import { useUserWorkspace } from "@/lib/storage/user-workspace";
import { cn } from "@/lib/utils";

type MetricFormat = "millions" | "perShare" | "shares";
type DisplayMode = "abs" | "yoy";

type ChartDatum = {
  label: string;
  value: number | null;
  yoy: number | null;
  yoyPct: number | null;
  yoyNotMeaningful: boolean;
  kind: FinancialPeriod["kind"];
};

function MetricBarTooltip({
  active,
  payload,
  title,
  displayMode,
  smartShareColor,
  formatHero,
}: {
  active?: boolean;
  payload?: { payload?: ChartDatum }[];
  title: string;
  displayMode: DisplayMode;
  smartShareColor: boolean;
  formatHero: (v: number | null) => string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  const isPositiveYoy = row.yoy !== null && row.yoy >= 0;
  const isFavorable = smartShareColor ? (row.yoy !== null && row.yoy <= 0) : isPositiveYoy;
  const yoyText = row.yoy !== null
    ? `${row.yoy >= 0 ? "+" : ""}${(row.yoy * 100).toFixed(1)}%`
    : row.yoyNotMeaningful
      ? "N/M"
      : null;

  return (
    <div className="rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface-raised)] px-3 py-2 text-xs shadow-xl">
      <p className="mb-1 text-[11px] font-bold text-[var(--muted)]">{row.label}</p>
      {displayMode === "abs" ? (
        <>
          <p className="num font-semibold text-[var(--foreground)]">
            {title}: <span className="font-extrabold">{formatHero(row.value)}</span>
          </p>
          {yoyText && (
            <p className="num mt-0.5 text-[11px] font-semibold text-[var(--muted)]">
              Var. YoY:{" "}
              <span
                className={cn(
                  "font-extrabold",
                  row.yoy === null
                    ? "text-[var(--muted)]"
                    : isFavorable
                      ? "text-[var(--positive)]"
                      : "text-[var(--negative)]",
                )}
              >
                {yoyText}
              </span>
            </p>
          )}
        </>
      ) : (
        <>
          <p className="num font-semibold text-[var(--foreground)]">
            Var. YoY:{" "}
            <span
              className={cn(
                "font-extrabold",
                row.yoy === null
                  ? "text-[var(--muted)]"
                  : isFavorable
                    ? "text-[var(--positive)]"
                    : "text-[var(--negative)]",
              )}
            >
              {yoyText ?? "—"}
            </span>
          </p>
          <p className="num mt-0.5 text-[11px] font-semibold text-[var(--muted)]">
            {title}: <span className="text-[var(--foreground)]">{formatHero(row.value)}</span>
          </p>
        </>
      )}
    </div>
  );
}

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
  yoyContext,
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
  yoyContext?: YoYContext;
  smartShareColor?: boolean;
  compact?: boolean;
}) {
  const tr = useTranslate();
  const workspace = useUserWorkspace();
  const [modalOpen, setModalOpen] = useState(false);
  const [displayMode, setDisplayMode] = useState<DisplayMode>("abs");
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
    const rawPeriods = periodsForHorizon(horizon);
    const data: ChartDatum[] = rawPeriods.map((p) => {
      const value = getter(p) ?? null;
      const yoyInfo = yoyContext
        ? computePeriodYoY(p, yoyContext, getter)
        : { yoy: null, notMeaningful: false };
      return {
        label: p.label.replace("FY ", ""),
        value,
        yoy: yoyInfo.yoy,
        yoyPct: yoyInfo.yoy !== null ? Number((yoyInfo.yoy * 100).toFixed(1)) : null,
        yoyNotMeaningful: yoyInfo.notMeaningful,
        kind: p.kind,
      };
    });
    const isYoy = displayMode === "yoy";
    const hasNegative = data.some((d) => {
      const v = isYoy ? d.yoyPct : d.value;
      return v !== null && v < 0;
    });
    const showLabels = workspace.settings.showBarLabels && data.length <= 8;
    const gradId = `bar-grad-${title.replace(/\W+/g, "")}-${horizon}`;

    return (
      <div className={cn("w-full", heightClass)}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: showLabels ? 20 : 8, right: 8, left: 0, bottom: 0 }}>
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
              width={isYoy ? 42 : format === "perShare" ? 38 : 56}
              domain={isYoy || hasNegative ? ["auto", "auto"] : [0, "auto"]}
              tick={{ fontSize: 10, fill: "var(--muted)" }}
              tickFormatter={(v: number) => (isYoy ? `${Math.round(v)}%` : format === "perShare" ? v.toFixed(1) : formatCompact(v))}
            />
            {(isYoy || hasNegative) && <ReferenceLine y={0} stroke="var(--line-strong)" />}
            <Tooltip
              cursor={{ fill: "rgba(148, 163, 184, 0.08)" }}
              content={
                <MetricBarTooltip
                  title={tr(title)}
                  displayMode={displayMode}
                  smartShareColor={smartShareColor}
                  formatHero={formatHero}
                />
              }
            />
            <Bar
              dataKey={isYoy ? "yoyPct" : "value"}
              fill={effectiveColor}
              radius={[6, 6, 0, 0]}
              maxBarSize={48}
            >
              {data.map((entry, idx) => {
                let fill = entry.kind === "ttm" ? "#f59e0b" : `url(#${gradId})`;
                if (isYoy) {
                  const pctVal = entry.yoyPct ?? 0;
                  const favorable = smartShareColor ? pctVal <= 0 : pctVal >= 0;
                  fill = favorable ? "#10b981" : "#f43f5e";
                }
                return (
                  <Cell
                    key={`${entry.label}-${idx}`}
                    fill={fill}
                    fillOpacity={entry.kind === "estimate" ? 0.4 : 1}
                    stroke={
                      entry.kind === "estimate"
                        ? isYoy
                          ? (smartShareColor ? (entry.yoyPct ?? 0) <= 0 : (entry.yoyPct ?? 0) >= 0) ? "#10b981" : "#f43f5e"
                          : effectiveColor
                        : isYoy && entry.kind === "ttm"
                          ? "#f59e0b"
                          : "none"
                    }
                    strokeWidth={isYoy && entry.kind === "ttm" ? 1.5 : 1}
                    strokeDasharray={entry.kind === "estimate" ? "4 3" : undefined}
                  />
                );
              })}
              {showLabels && (
                <LabelList
                  dataKey={isYoy ? "yoyPct" : "value"}
                  position="top"
                  formatter={(v) => {
                    if (typeof v !== "number" || !Number.isFinite(v)) return "";
                    if (isYoy) return `${v >= 0 ? "+" : ""}${v.toFixed(0)}%`;
                    return formatBarLabel(v);
                  }}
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

  const absLabel = format === "shares" ? "M" : "$";
  const exportTitle = displayMode === "yoy" ? `${title} (YoY %)` : title;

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
            {yoyContext && (
              <div
                className="flex items-center rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] p-0.5"
                title={tr("Alternar entre valores absolutos y crecimiento YoY (%)")}
              >
                {([["abs", absLabel], ["yoy", "%"]] as [DisplayMode, string][]).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setDisplayMode(key)}
                    className={cn(
                      "focus-ring rounded-md px-1.5 py-0.5 text-[9.5px] font-bold transition-colors",
                      displayMode === key
                        ? "bg-[var(--brand)] text-white"
                        : "text-[var(--muted)] hover:text-[var(--foreground)]",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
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
        {subtitle && (
          <p className="mt-2 text-[10px] text-[var(--muted)]">
            {displayMode === "yoy"
              ? tr(activeHorizon === "quarterly" ? "Crecimiento frente al mismo trimestre del año anterior (Q vs Q−4)" : "Crecimiento interanual (YoY %) · N/M si base ≤ 0")
              : tr(subtitle)}
          </p>
        )}
      </section>

      <ChartExportModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        defaultTitle={exportTitle}
        defaultSubtitle={subtitle ?? `Evolución ${activeHorizon === "quarterly" ? "trimestral" : `anual (${activeHorizon.toUpperCase()})`} · ${currency}`}
        defaultHorizon={activeHorizon}
        ticker={ticker}
        renderChart={(h) => renderChart(h, "h-full")}
      />
    </>
  );
}
