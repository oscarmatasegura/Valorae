"use client";

import { useTranslate } from "@/lib/i18n/language";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { LoaderCircle, Plus, Search, X } from "lucide-react";
import { analyzeCompany } from "@/lib/financial/insights";
import {
  fcfMargin,
  grossMargin,
  operatingMargin,
  returnOnEquity,
  returnOnInvestedCapital,
  sbcToFcf,
} from "@/lib/financial/metrics";
import { calculateTtm } from "@/lib/financial/ttm";
import { formatCompact, formatCurrency, formatMultiple, formatPercent } from "@/lib/formatting/numbers";
import type { CompanyDataset, CompanySearchResult } from "@/types/financial";
import { cn } from "@/lib/utils";

type IndexedMetric = "price" | "revenue" | "freeCashFlow";

const palette = ["#5b8cff", "#10b981", "#f59e0b", "#f43f5e"];

type ComparisonRowDef = {
  label: string;
  higherIsBetter: boolean;
  format: (v: number | null) => string;
  getValue: (c: CompanyDataset, a: ReturnType<typeof analyzeCompany>) => number | null;
};

const comparisonRows: ComparisonRowDef[] = [
  { label: "Quality Score (0–100)", higherIsBetter: true, format: (v) => (v !== null ? `${Math.round(v)}` : "—"), getValue: (_, a) => a.healthScore.total },
  { label: "Score Valoración (0–100)", higherIsBetter: true, format: (v) => (v !== null ? `${Math.round(v)}` : "—"), getValue: (_, a) => a.valuationScore.total },
  { label: "Cap. bursátil", higherIsBetter: true, format: (v) => formatCompact(v), getValue: (c) => c.profile.marketCap },
  { label: "CAGR ingresos (3A)", higherIsBetter: true, format: (v) => formatPercent(v), getValue: (_, a) => a.metrics.revenueCagr3y },
  { label: "CAGR FCF (3A)", higherIsBetter: true, format: (v) => formatPercent(v), getValue: (_, a) => a.metrics.fcfCagr3y },
  { label: "CAGR EPS (3A)", higherIsBetter: true, format: (v) => formatPercent(v), getValue: (_, a) => a.metrics.epsCagr3y },
  { label: "Margen bruto", higherIsBetter: true, format: (v) => formatPercent(v), getValue: (c) => { const p = c.ttm ?? c.annual.at(-1); return p ? grossMargin(p) : null; } },
  { label: "Margen operativo", higherIsBetter: true, format: (v) => formatPercent(v), getValue: (c) => { const p = c.ttm ?? c.annual.at(-1); return p ? operatingMargin(p) : null; } },
  { label: "Margen FCF", higherIsBetter: true, format: (v) => formatPercent(v), getValue: (c) => { const p = c.ttm ?? c.annual.at(-1); return p ? fcfMargin(p) : null; } },
  { label: "ROIC (25% imp.)", higherIsBetter: true, format: (v) => formatPercent(v), getValue: (c) => { const p = c.ttm ?? c.annual.at(-1); return p ? returnOnInvestedCapital(p) : null; } },
  { label: "ROE", higherIsBetter: true, format: (v) => formatPercent(v), getValue: (c) => { const p = c.ttm ?? c.annual.at(-1); return p ? returnOnEquity(p) : null; } },
  { label: "SBC / FCF", higherIsBetter: false, format: (v) => formatPercent(v), getValue: (c) => { const p = c.ttm ?? c.annual.at(-1); return p ? sbcToFcf(p) : null; } },
  { label: "Cambio acciones (3A CAGR)", higherIsBetter: false, format: (v) => formatPercent(v), getValue: (_, a) => a.metrics.shareChangeCagr },
  { label: "P / E", higherIsBetter: false, format: (v) => formatMultiple(v), getValue: (_, a) => a.metrics.pe },
  { label: "Forward P/E (FY1)", higherIsBetter: false, format: (v) => formatMultiple(v), getValue: (c) => c.consensus?.forwardPeFy1 ?? null },
  { label: "Forward P/E (FY2)", higherIsBetter: false, format: (v) => formatMultiple(v), getValue: (c) => c.consensus?.forwardPeFy2 ?? null },
  { label: "Revisión EPS 90d", higherIsBetter: true, format: (v) => (v !== null ? `${v >= 0 ? "+" : ""}${(v * 100).toFixed(1)}%` : "—"), getValue: (c) => c.consensus?.periods.find((p) => p.period === "0y")?.epsRevision90dPct ?? null },
  { label: "EV / EBIT", higherIsBetter: false, format: (v) => formatMultiple(v), getValue: (_, a) => a.metrics.evEbit },
  { label: "FCF Yield", higherIsBetter: true, format: (v) => formatPercent(v), getValue: (_, a) => a.metrics.fcfYieldVal },
  { label: "FCF impl. (Reverse DCF)", higherIsBetter: false, format: (v) => formatPercent(v), getValue: (_, a) => a.reverseDcfImpliedGrowth },
];

export function CompanyComparator() {
  const tr = useTranslate();
  const searchParams = useSearchParams();
  const initialParam = searchParams.get("tickers") ?? "GOOGL,META,NVDA";
  const initialTickers = useMemo(
    () => [...new Set(initialParam.split(",").map((t) => t.trim().toUpperCase()).filter(Boolean))].slice(0, 4),
    [initialParam],
  );

  const [tickers, setTickers] = useState<string[]>(initialTickers.length > 0 ? initialTickers : ["GOOGL", "META", "NVDA"]);
  const [datasets, setDatasets] = useState<Record<string, CompanyDataset>>({});
  const [loadingTickers, setLoadingTickers] = useState(false);
  const [indexedMetric, setIndexedMetric] = useState<IndexedMetric>("revenue");
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<CompanySearchResult[]>([]);

  const fetchMissing = useCallback(async (list: string[]) => {
    const missing = list.filter((t) => !datasets[t]);
    if (missing.length === 0) return;
    setLoadingTickers(true);
    try {
      const entries = await Promise.all(
        missing.map(async (ticker) => {
          const res = await fetch(`/api/company-dataset?ticker=${encodeURIComponent(ticker)}`);
          if (!res.ok) return null;
          const data = await res.json() as CompanyDataset;
          return [ticker, { ...data, ttm: data.ttm ?? calculateTtm(data.quarterly) }] as const;
        }),
      );
      setDatasets((prev) => {
        const next = { ...prev };
        for (const entry of entries) {
          if (entry) next[entry[0]] = entry[1];
        }
        return next;
      });
    } finally {
      setLoadingTickers(false);
    }
  }, [datasets]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchMissing(tickers);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [tickers, fetchMissing]);

  useEffect(() => {
    const term = query.trim();
    if (!term) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/companies?q=${encodeURIComponent(term)}`, { signal: controller.signal });
        if (res.ok) setSearchResults(await res.json() as CompanySearchResult[]);
      } catch {
        if (!controller.signal.aborted) setSearchResults([]);
      }
    }, 200);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [query]);

  function addTicker(ticker: string) {
    const clean = ticker.trim().toUpperCase();
    if (!clean || tickers.includes(clean) || tickers.length >= 4) return;
    setTickers((prev) => [...prev, clean]);
    setQuery("");
    setSearchResults([]);
  }

  function removeTicker(ticker: string) {
    if (tickers.length <= 1) return;
    setTickers((prev) => prev.filter((t) => t !== ticker));
  }

  const activeItems = useMemo(
    () => tickers
      .map((t, idx) => {
        const dataset = datasets[t];
        if (!dataset) return null;
        return {
          ticker: t,
          color: palette[idx % palette.length],
          dataset,
          analysis: analyzeCompany(dataset),
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null),
    [tickers, datasets],
  );

  const radarData = useMemo(() => {
    const pillarKeys = ["growth", "profitability", "solvency", "capital", "valuation"] as const;
    const pillarLabels = {
      growth: "Crecimiento",
      profitability: "Rentabilidad",
      solvency: "Solvencia",
      capital: "Capital",
      valuation: "Valoración",
    };
    return pillarKeys.map((key) => {
      const point: Record<string, string | number> = { pillar: pillarLabels[key] };
      activeItems.forEach((item) => {
        const allPillars = [...item.analysis.healthScore.pillars, item.analysis.valuationScore.pillar];
        const pillar = allPillars.find((p) => p.key === key);
        point[item.ticker] = pillar?.score ?? 0;
      });
      return point;
    });
  }, [activeItems]);

  const indexedSeries = useMemo(() => {
    if (activeItems.length === 0) return [];
    if (indexedMetric === "price") {
      const maxLen = Math.max(...activeItems.map((i) => i.dataset.priceHistory.length));
      const basePoints = activeItems[0].dataset.priceHistory;
      return Array.from({ length: maxLen }, (_, idx) => {
        const label = basePoints[idx]?.date.slice(0, 7) ?? `M${idx + 1}`;
        const row: Record<string, string | number> = { label };
        activeItems.forEach((item) => {
          const hist = item.dataset.priceHistory;
          const start = hist[0]?.price;
          const val = hist[idx]?.price;
          if (start && start > 0 && val !== undefined) {
            row[item.ticker] = Number(((val / start) * 100).toFixed(1));
          }
        });
        return row;
      });
    }

    const yearsSet = new Set<number>();
    activeItems.forEach((item) => item.dataset.annual.slice(-6).forEach((p) => yearsSet.add(p.fiscalYear)));
    const years = [...yearsSet].sort((a, b) => a - b);

    return years.map((year) => {
      const row: Record<string, string | number> = { label: String(year) };
      activeItems.forEach((item) => {
        const slice = item.dataset.annual.filter((p) => p.fiscalYear >= years[0]);
        const start = slice[0]?.[indexedMetric];
        const current = slice.find((p) => p.fiscalYear === year)?.[indexedMetric];
        if (start && start > 0 && current !== null && current !== undefined) {
          row[item.ticker] = Number(((current / start) * 100).toFixed(1));
        }
      });
      return row;
    });
  }, [activeItems, indexedMetric]);

  return (
    <div className="page">
      <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="eyebrow">{tr("Coste de oportunidad")}</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">{tr("Comparador multi-empresa")}</h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--muted)]">
            {tr("Evalúa hasta 4 compañías lado a lado en calidad, crecimiento, márgenes, solvencia, valoración y Reverse DCF.")}
          </p>
        </div>

        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-2.5 text-[var(--muted)]" size={14} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr(tickers.length >= 4 ? "Máximo 4 empresas" : "Añadir empresa (ORBT, CYCX…)")}
            disabled={tickers.length >= 4}
            className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] pl-9 pr-8 text-xs disabled:opacity-50"
          />
          {loadingTickers && <LoaderCircle className="absolute right-2.5 top-2.5 animate-spin text-[var(--brand)]" size={14} />}
          {query.trim() && searchResults.length > 0 && (
            <div className="absolute left-0 right-0 top-10 z-30 max-h-60 overflow-y-auto rounded-xl border border-[var(--line-strong)] bg-[var(--surface-raised)] shadow-2xl scrollbar-thin">
              {searchResults.map((c) => (
                <button
                  key={c.ticker}
                  type="button"
                  onClick={() => addTicker(c.ticker)}
                  className="flex w-full items-center justify-between border-b border-[var(--line)] px-3 py-2 text-left text-xs last:border-0 hover:bg-[var(--surface-muted)]"
                >
                  <span className="truncate">{c.name}</span>
                  <span className="num ml-2 flex items-center gap-1 font-bold text-[var(--brand)]">
                    <Plus size={12} />
                    {c.ticker}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Selected chips */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {tickers.map((ticker, idx) => (
          <span
            key={ticker}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-1 text-xs font-bold"
          >
            <i className="size-2.5 rounded-full" style={{ background: palette[idx % palette.length] }} />
            <Link href={`/company/${ticker}`} className="num hover:text-[var(--brand)]">
              {ticker}
            </Link>
            {datasets[ticker] && (
              <span className="hidden text-[11px] font-medium text-[var(--muted)] sm:inline">
                {formatCurrency(datasets[ticker].profile.price, datasets[ticker].profile.currency)}
              </span>
            )}
            {tickers.length > 1 && (
              <button
                type="button"
                aria-label={tr(`Quitar ${ticker}`)}
                onClick={() => removeTicker(ticker)}
                className="text-[var(--muted)] hover:text-[var(--negative)]"
              >
                <X size={13} />
              </button>
            )}
          </span>
        ))}
      </div>

      {/* Charts row */}
      <div className="mb-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
        <section className="panel p-5">
          <div className="mb-2">
            <p className="eyebrow">{tr("Perfil comparativo")}</p>
            <h2 className="mt-0.5 text-sm font-bold">{tr("Radar de 5 pilares (0–100)")}</h2>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid stroke="var(--line-strong)" />
                <PolarAngleAxis dataKey="pillar" tickFormatter={tr} tick={{ fontSize: 11, fill: "var(--muted)" }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 9, fill: "var(--muted)" }} />
                {activeItems.map((item) => (
                  <Radar
                    key={item.ticker}
                    name={item.ticker}
                    dataKey={item.ticker}
                    stroke={item.color}
                    fill={item.color}
                    fillOpacity={0.18}
                    strokeWidth={2}
                  />
                ))}
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ background: "var(--surface-raised)", border: "1px solid var(--line-strong)", borderRadius: 10, fontSize: 12 }} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="panel p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="eyebrow">{tr("Evolución relativa")}</p>
              <h2 className="mt-0.5 text-sm font-bold">{tr("Trayectoria indexada (Base 100)")}</h2>
            </div>
            <div className="flex rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] p-0.5">
              {([
                ["revenue", "Ingresos"],
                ["freeCashFlow", "FCF"],
                ["price", "Precio"],
              ] as [IndexedMetric, string][]).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setIndexedMetric(key)}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-[11px] font-bold",
                    indexedMetric === key ? "bg-[var(--brand)] text-white" : "text-[var(--muted)]",
                  )}
                >
                  {tr(label)}
                </button>
              ))}
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={indexedSeries} margin={{ left: -12, right: 12 }}>
                <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" minTickGap={24} axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} />
                <YAxis domain={["auto", "auto"]} axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} />
                <Tooltip contentStyle={{ background: "var(--surface-raised)", border: "1px solid var(--line-strong)", borderRadius: 10, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {activeItems.map((item) => (
                  <Line
                    key={item.ticker}
                    type="monotone"
                    dataKey={item.ticker}
                    stroke={item.color}
                    strokeWidth={2.3}
                    dot={indexedMetric !== "price" ? { r: 2.5 } : false}
                    connectNulls
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Comparison Matrix */}
      <section className="panel overflow-hidden">
        <div className="border-b border-[var(--line)] px-4 py-3">
          <p className="eyebrow">{tr("Matriz de decisión")}</p>
          <h2 className="mt-0.5 text-sm font-bold">{tr("Métricas clave (verde = líder de la fila)")}</h2>
        </div>
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-[640px] text-xs">
            <thead>
              <tr className="bg-[var(--surface-muted)]/80">
                <th className="sticky left-0 z-10 bg-[var(--surface-muted)] px-4 py-3 text-left font-bold text-[var(--muted)]">
                  {tr("Métrica")}
                </th>
                {activeItems.map((item) => (
                  <th key={item.ticker} className="px-4 py-3 text-right">
                    <Link href={`/company/${item.ticker}`} className="inline-flex items-center gap-1.5 font-extrabold hover:text-[var(--brand)]">
                      <i className="size-2 rounded-full" style={{ background: item.color }} />
                      <span className="num">{item.ticker}</span>
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {comparisonRows.map((row) => {
                const values = activeItems.map((item) => row.getValue(item.dataset, item.analysis));
                const validValues = values.filter((v): v is number => v !== null && Number.isFinite(v));
                const best = validValues.length > 1
                  ? (row.higherIsBetter ? Math.max(...validValues) : Math.min(...validValues))
                  : null;
                return (
                  <tr key={row.label} className="border-t border-[var(--line)] hover:bg-[var(--surface-muted)]/40">
                    <th className="sticky left-0 z-10 bg-[var(--surface)] px-4 py-2.5 text-left font-medium">
                      {tr(row.label)}
                    </th>
                    {values.map((val, idx) => {
                      const isBest = best !== null && val !== null && Math.abs(val - best) < 1e-6;
                      return (
                        <td
                          key={activeItems[idx].ticker}
                          className={cn(
                            "num px-4 py-2.5 text-right",
                            isBest ? "bg-emerald-500/10 font-extrabold text-[var(--positive)]" : "font-medium",
                          )}
                        >
                          {tr(row.format(val))}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
