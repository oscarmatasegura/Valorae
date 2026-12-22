"use client";

import { useTranslate } from "@/lib/i18n/language";
import { useCallback, useState } from "react";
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
import { Camera, LayoutGrid, SlidersHorizontal } from "lucide-react";
import type { CompanyDataset, FinancialPeriod } from "@/types/financial";
import { type YoYContext } from "@/lib/financial/growth";
import {
  fcfMargin,
  grossMargin,
  operatingMargin,
  netMargin,
  returnOnAssets,
  returnOnEquity,
  returnOnInvestedCapital,
} from "@/lib/financial/metrics";
import { MetricBarCard } from "@/components/charts/metric-bar-card";
import { ChartStudio } from "@/components/charts/chart-studio";
import { ChartExportModal, type ChartHorizon } from "@/components/charts/chart-export-modal";
import { PriceChart } from "@/components/charts/price-chart";
import { formatCompact, formatMillions, formatPercent } from "@/lib/formatting/numbers";
import { useUserWorkspace } from "@/lib/storage/user-workspace";
import { cn } from "@/lib/utils";

const tooltipStyle = {
  background: "var(--surface-raised)",
  border: "1px solid var(--line-strong)",
  borderRadius: 10,
  fontSize: 12,
  color: "var(--foreground)",
};

const tooltipLabelStyle = { color: "var(--muted)", marginBottom: 4, fontWeight: 600 };

const CARD_HORIZONS: [ChartHorizon, string][] = [
  ["3y", "3A"],
  ["5y", "5A"],
  ["10y", "10A"],
  ["quarterly", "Trim."],
];

function CombinedChartCard({
  title,
  subtitle,
  accentColor,
  ticker,
  horizon,
  legend,
  renderChart,
}: {
  title: string;
  subtitle: string;
  accentColor: string;
  ticker: string;
  horizon: ChartHorizon;
  legend: { label: string; color: string }[];
  renderChart: (h: ChartHorizon, heightClass: string) => React.ReactNode;
}) {
  const tr = useTranslate();
  const [open, setOpen] = useState(false);
  const [localHorizon, setLocalHorizon] = useState<ChartHorizon | null>(null);
  const [prevGlobal, setPrevGlobal] = useState<ChartHorizon>(horizon);
  if (prevGlobal !== horizon) {
    setPrevGlobal(horizon);
    setLocalHorizon(null);
  }
  const activeHorizon = localHorizon ?? horizon;

  return (
    <>
      <section
        className="panel panel-hover metric-card-accent min-w-0 p-4"
        style={{ "--accent-color": accentColor } as React.CSSProperties}
      >
        <div className="mb-3 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="eyebrow">{tr(subtitle)}</p>
            <h3 className="mt-0.5 text-sm font-bold">{tr(title)}</h3>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[10px] font-semibold text-[var(--muted)]">
              {legend.map((item) => (
                <span key={item.label} className="flex items-center gap-1">
                  <i className="size-2 rounded-full" style={{ background: item.color }} />
                  {tr(item.label)}
                </span>
              ))}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <div className="hidden items-center rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] p-0.5 sm:flex">
              {CARD_HORIZONS.map(([key, label]) => (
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
            <button
              type="button"
              aria-label={tr(`Exportar ${title} en PNG`)}
              onClick={() => setOpen(true)}
              className="focus-ring grid size-7 shrink-0 place-items-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--brand-soft)] hover:text-[var(--brand)]"
            >
              <Camera size={13} />
            </button>
          </div>
        </div>
        {tr(renderChart(activeHorizon, "h-56"))}
      </section>

      <ChartExportModal
        open={open}
        onClose={() => setOpen(false)}
        defaultTitle={title}
        defaultSubtitle={subtitle}
        defaultHorizon={activeHorizon}
        ticker={ticker}
        renderChart={(h) => renderChart(h, "h-full")}
      />
    </>
  );
}

export function ChartWall({
  company,
  ttm,
}: {
  company: CompanyDataset;
  ttm: FinancialPeriod | null;
}) {
  const tr = useTranslate();
  const workspace = useUserWorkspace();
  const [horizon, setHorizon] = useState<ChartHorizon>(workspace.settings.defaultChartHorizon);
  const [viewMode, setViewMode] = useState<"individual" | "studio">("individual");

  const latestAnnual = company.annual.at(-1) ?? null;
  const ttmIsDistinct = Boolean(
    ttm && (
      !latestAnnual
      || ttm.periodEnd > latestAnnual.periodEnd
      || ttm.revenue !== latestAnnual.revenue
      || ttm.freeCashFlow !== latestAnnual.freeCashFlow
    ),
  );

  const periodsForHorizon = useCallback(
    (h: ChartHorizon): FinancialPeriod[] => {
      if (h === "quarterly") return company.quarterly.slice(-12);
      const ttmSlice = ttmIsDistinct && ttm ? [ttm] : [];
      if (h === "3y") return [...company.annual.slice(-3), ...ttmSlice, ...company.estimates.slice(0, 2)];
      if (h === "5y") return [...company.annual.slice(-5), ...ttmSlice, ...company.estimates.slice(0, 2)];
      return [...company.annual.slice(-10), ...ttmSlice, ...company.estimates];
    },
    [company, ttm, ttmIsDistinct],
  );

  const ticker = company.profile.ticker;
  const currency = company.profile.currency;
  const yoyContext: YoYContext = {
    annual: company.annual,
    quarterly: company.quarterly,
    estimates: company.estimates,
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-xl border border-[var(--line)] bg-[var(--surface)] p-1">
          <button
            type="button"
            onClick={() => setViewMode("individual")}
            className={cn(
              "focus-ring inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all",
              viewMode === "individual"
                ? "bg-[var(--brand)] text-white shadow-sm"
                : "text-[var(--muted)] hover:text-[var(--foreground)]",
            )}
          >
            <LayoutGrid size={13} />
            {tr("Gráficas individuales")}
          </button>
          <button
            type="button"
            onClick={() => setViewMode("studio")}
            className={cn(
              "focus-ring inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all",
              viewMode === "studio"
                ? "bg-gradient-to-r from-[#3b82f6] to-[#06b6d4] text-white shadow-sm"
                : "text-[var(--muted)] hover:text-[var(--foreground)]",
            )}
          >
            <SlidersHorizontal size={13} />
            {tr("Combinar métricas (Studio)")}
          </button>
        </div>

        {viewMode === "individual" && (
          <div className="flex items-center gap-2">
            <span className="hidden text-[10.5px] font-semibold text-[var(--muted)] sm:inline">
              {tr("Horizonte:")}
            </span>
            <div className="flex rounded-xl border border-[var(--line)] bg-[var(--surface)] p-1">
              {([
                ["3y", "3A"],
                ["5y", "5A"],
                ["10y", "10A"],
                ["quarterly", "Trimestral"],
              ] as [ChartHorizon, string][]).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setHorizon(key)}
                  className={cn(
                    "focus-ring rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors",
                    horizon === key
                      ? "bg-[var(--foreground)] text-[var(--surface)]"
                      : "text-[var(--muted)] hover:text-[var(--foreground)]",
                  )}
                >
                  {tr(label)}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {viewMode === "studio" ? (
        <ChartStudio
          ticker={ticker}
          currency={currency}
          periodsForHorizon={periodsForHorizon}
          defaultHorizon={horizon}
        />
      ) : (
        <div className="space-y-4">
          {/* Row 1: Price + Revenue */}
          <div className="grid gap-4 xl:grid-cols-2">
            <PriceChart data={company.priceHistory} currency={currency} ticker={ticker} />
            <MetricBarCard
              title={tr("Ingresos (Revenue)")}
              subtitle="Sólidas = histórico · Ámbar = TTM · Discontinuas = estim."
              ticker={ticker}
              currency={currency}
              color="#3b82f6"
              format="millions"
              getter={(p) => p.revenue}
              periodsForHorizon={periodsForHorizon}
              currentHorizon={horizon}
              yoyContext={yoyContext}
            />
          </div>

          {/* Row 2: The 3 Core Per-Share & Cash Engines (individual, super clear!) */}
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <MetricBarCard
              title={tr("EPS Diluido")}
              subtitle="Beneficio por acción"
              ticker={ticker}
              currency={currency}
              color="#a855f7"
              format="perShare"
              getter={(p) => p.eps}
              periodsForHorizon={periodsForHorizon}
              currentHorizon={horizon}
              yoyContext={yoyContext}
              compact
            />
            <MetricBarCard
              title={tr("Free Cash Flow")}
              subtitle="Caja libre generada (OCF − CapEx)"
              ticker={ticker}
              currency={currency}
              color="#10b981"
              format="millions"
              getter={(p) => p.freeCashFlow}
              periodsForHorizon={periodsForHorizon}
              currentHorizon={horizon}
              yoyContext={yoyContext}
              compact
            />
            <MetricBarCard
              title={tr("Acciones Diluidas")}
              subtitle="Verde = recompras netas · Coral = dilución"
              ticker={ticker}
              currency={currency}
              color="#f43f5e"
              format="shares"
              getter={(p) => p.dilutedShares}
              periodsForHorizon={periodsForHorizon}
              currentHorizon={horizon}
              yoyContext={yoyContext}
              smartShareColor
              compact
            />
          </div>

          {/* Row 3: Operating Income + Net Income */}
          <div className="grid gap-4 xl:grid-cols-2">
            <MetricBarCard
              title={tr("Beneficio Operativo (EBIT)")}
              subtitle="Resultado operativo recurrente"
              ticker={ticker}
              currency={currency}
              color="#06b6d4"
              format="millions"
              getter={(p) => p.operatingIncome}
              periodsForHorizon={periodsForHorizon}
              currentHorizon={horizon}
              yoyContext={yoyContext}
            />
            <MetricBarCard
              title={tr("Beneficio Neto")}
              subtitle="Resultado final atribuible"
              ticker={ticker}
              currency={currency}
              color="#6366f1"
              format="millions"
              getter={(p) => p.netIncome}
              periodsForHorizon={periodsForHorizon}
              currentHorizon={horizon}
              yoyContext={yoyContext}
            />
          </div>

          {/* Row 4: Margins + Returns on Capital */}
          <div className="grid gap-4 xl:grid-cols-2">
            <CombinedChartCard
              title={tr("Evolución de márgenes")}
              subtitle="Sostenibilidad y ciclo operativo"
              accentColor="#22d3ee"
              ticker={ticker}
              horizon={horizon}
              legend={[
                { label: "Bruto", color: "#22d3ee" },
                { label: "Operativo", color: "#3b82f6" },
                { label: "FCF", color: "#10b981" },
                { label: "Neto", color: "#a855f7" },
              ]}
              renderChart={(h, heightClass) => {
                const marginData = periodsForHorizon(h)
                  .map((p) => ({
                    label: p.label.replace("FY ", ""),
                    kind: p.kind,
                    gross: grossMargin(p),
                    operating: operatingMargin(p),
                    fcf: fcfMargin(p),
                    net: netMargin(p),
                  }))
                  .filter((row) => row.kind !== "estimate" || row.gross !== null || row.operating !== null || row.fcf !== null || row.net !== null);
                return (
                  <div className={cn("w-full", heightClass)}>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={marginData} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                        <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} tickFormatter={(v: number) => `${Math.round(v * 100)}%`} />
                        <Tooltip
                          contentStyle={tooltipStyle}
                          labelStyle={tooltipLabelStyle}
                          formatter={(v, name) => [
                            v === null || v === undefined || !Number.isFinite(Number(v)) ? "—" : formatPercent(Number(v)),
                            name === "gross" ? "Bruto" : name === "operating" ? "Operativo" : name === "fcf" ? "FCF" : "Neto",
                          ]}
                        />
                        <Line type="monotone" dataKey="gross" stroke="#22d3ee" strokeWidth={2.4} dot={{ r: 2.5 }} connectNulls />
                        <Line type="monotone" dataKey="operating" stroke="#3b82f6" strokeWidth={2.4} dot={{ r: 2.5 }} connectNulls />
                        <Line type="monotone" dataKey="fcf" stroke="#10b981" strokeWidth={2.4} dot={{ r: 2.5 }} connectNulls />
                        <Line type="monotone" dataKey="net" stroke="#a855f7" strokeWidth={2} strokeDasharray="4 2" dot={false} connectNulls />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                );
              }}
            />

            <CombinedChartCard
              title={tr("ROIC, ROE y ROA (%)")}
              subtitle="Retorno sobre el capital (referencia 15%)"
              accentColor="#10b981"
              ticker={ticker}
              horizon={horizon}
              legend={[
                { label: "ROIC", color: "#10b981" },
                { label: "ROE", color: "#3b82f6" },
                { label: "ROA", color: "#f59e0b" },
              ]}
              renderChart={(h, heightClass) => {
                const returnsData = periodsForHorizon(h)
                  .filter((p) => p.kind !== "estimate")
                  .map((p) => ({
                    label: p.label.replace("FY ", ""),
                    roic: returnOnInvestedCapital(p),
                    roe: returnOnEquity(p),
                    roa: returnOnAssets(p),
                  }));
                return (
                  <div className={cn("w-full", heightClass)}>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={returnsData} margin={{ top: 8, right: 12, left: -14, bottom: 0 }}>
                        <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} tickFormatter={(v: number) => `${Math.round(v * 100)}%`} />
                        <ReferenceLine y={0.15} stroke="#10b981" strokeDasharray="4 4" strokeOpacity={0.7} label={{ value: "15%", position: "right", fill: "#10b981", fontSize: 10 }} />
                        <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle} formatter={(v, name) => [v === null || v === undefined ? "—" : formatPercent(Number(v)), name === "roic" ? "ROIC" : name === "roe" ? "ROE" : "ROA"]} />
                        <Line type="monotone" dataKey="roic" stroke="#10b981" strokeWidth={2.6} dot={{ r: 3 }} connectNulls />
                        <Line type="monotone" dataKey="roe" stroke="#3b82f6" strokeWidth={2.2} dot={{ r: 2.5 }} connectNulls />
                        <Line type="monotone" dataKey="roa" stroke="#f59e0b" strokeWidth={1.8} dot={{ r: 2 }} connectNulls />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                );
              }}
            />
          </div>

          {/* Row 5: Cash vs Debt + SBC vs FCF */}
          <div className="grid gap-4 xl:grid-cols-2">
            <CombinedChartCard
              title={tr("Caja vs Deuda Total (M)")}
              subtitle="Fortaleza de balance"
              accentColor="#f59e0b"
              ticker={ticker}
              horizon={horizon}
              legend={[
                { label: "Caja", color: "#10b981" },
                { label: "Deuda total", color: "#f43f5e" },
              ]}
              renderChart={(h, heightClass) => {
                const balanceData = periodsForHorizon(h)
                  .filter((p) => p.kind !== "estimate")
                  .map((p) => ({
                    label: p.label.replace("FY ", ""),
                    cash: p.cash,
                    debt: p.totalDebt,
                  }));
                return (
                  <div className={cn("w-full", heightClass)}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={balanceData} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                        <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} tickFormatter={(v: number) => formatCompact(v)} />
                        <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle} formatter={(v, name) => [formatMillions(Number(v)), name === "cash" ? "Caja" : "Deuda total"]} />
                        <Bar dataKey="cash" fill="#10b981" radius={[5, 5, 0, 0]} maxBarSize={28} />
                        <Bar dataKey="debt" fill="#f43f5e" radius={[5, 5, 0, 0]} maxBarSize={28} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                );
              }}
            />

            <CombinedChartCard
              title={tr("SBC vs Free Cash Flow (M)")}
              subtitle="Calidad real del flujo de caja"
              accentColor="#f43f5e"
              ticker={ticker}
              horizon={horizon}
              legend={[
                { label: "Free Cash Flow", color: "#10b981" },
                { label: "SBC (Comp. acciones)", color: "#f43f5e" },
              ]}
              renderChart={(h, heightClass) => {
                const sbcData = periodsForHorizon(h)
                  .map((p) => ({
                    label: p.label.replace("FY ", ""),
                    kind: p.kind,
                    fcf: p.freeCashFlow,
                    sbc: p.stockBasedCompensation ?? null,
                  }))
                  .filter((row) => row.kind !== "estimate" || row.fcf !== null || row.sbc !== null);
                return (
                  <div className={cn("w-full", heightClass)}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={sbcData} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                        <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} tickFormatter={(v: number) => formatCompact(v)} />
                        <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle} formatter={(v, name) => [formatMillions(Number(v)), name === "fcf" ? "FCF" : "SBC"]} />
                        <Bar dataKey="fcf" fill="#10b981" radius={[5, 5, 0, 0]} maxBarSize={28} />
                        <Bar dataKey="sbc" fill="#f43f5e" radius={[5, 5, 0, 0]} maxBarSize={28} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                );
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
