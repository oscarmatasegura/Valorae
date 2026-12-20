"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  Building2,
  Download,
  LoaderCircle,
  Search,
  Target,
  TrendingUp,
} from "lucide-react";
import { calculateDcf, calculateReverseDcf, type TerminalMethod } from "@/lib/financial/dcf";
import { formatCompact, formatCurrency, formatPercent, formatSignedPercent } from "@/lib/formatting/numbers";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CalculatorCompanyPreset } from "@/types/calculator";
import type { CompanySearchResult } from "@/types/financial";

function NumInput({
  label,
  value,
  onChange,
  suffix,
  step = 1,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  suffix?: string;
  step?: number;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[10.5px] font-semibold text-[var(--muted)]">{label}</span>
      <span className="relative block">
        <input
          type="number"
          step={step}
          value={Number.isFinite(value) ? value : 0}
          onChange={(e) => onChange(Number(e.target.value))}
          className="focus-ring num h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-2.5 pr-11 text-right text-sm font-semibold"
        />
        {suffix && (
          <span className="pointer-events-none absolute right-2.5 top-2.5 text-[10px] font-bold text-[var(--muted)]">
            {suffix}
          </span>
        )}
      </span>
    </label>
  );
}

export function DcfCalculator() {
  const searchParams = useSearchParams();
  const initialTicker = searchParams.get("ticker")?.trim().toUpperCase() ?? "NOVA";

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CompanySearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<CalculatorCompanyPreset | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [currentPrice, setCurrentPrice] = useState(96.4);
  const [baseFcf, setBaseFcf] = useState(536);
  const [years, setYears] = useState(5);
  const [growthRates, setGrowthRates] = useState<number[]>([0.16, 0.14, 0.13, 0.11, 0.1]);
  const [wacc, setWacc] = useState(0.1);
  const [terminalMethod, setTerminalMethod] = useState<TerminalMethod>("perpetuity");
  const [terminalGrowth, setTerminalGrowth] = useState(0.03);
  const [exitMultiple, setExitMultiple] = useState(20);
  const [debt, setDebt] = useState(120);
  const [cash, setCash] = useState(920);
  const [shares, setShares] = useState(142);
  const [marginOfSafety, setMarginOfSafety] = useState(0.2);

  const loadCompany = useCallback(async (ticker: string) => {
    setLoading(true);
    setError(null);
    setResults([]);
    try {
      const response = await fetch(`/api/calculator-preset?mode=fcf&ticker=${encodeURIComponent(ticker)}`);
      const payload = await response.json() as CalculatorCompanyPreset | { error?: string };
      if (!response.ok || !("ticker" in payload)) {
        throw new Error("error" in payload ? payload.error : "Empresa no disponible");
      }
      const g = Math.max(-0.1, Math.min(0.35, payload.expectedGrowth ?? 0.1));
      setSelected(payload);
      setCurrentPrice(payload.price || 1);
      setBaseFcf(payload.totalFcf ?? 100);
      setDebt(payload.totalDebt ?? 0);
      setCash(payload.cash ?? 0);
      setShares(payload.companyShares ?? 100);
      setGrowthRates(Array.from({ length: 5 }, (_, i) => Number((g * (1 - i * 0.08)).toFixed(3))));
      setYears(5);
      setQuery("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron cargar los datos");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadCompany(initialTicker);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialTicker, loadCompany]);

  useEffect(() => {
    const term = query.trim();
    if (!term) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/companies?q=${encodeURIComponent(term)}`, { signal: controller.signal });
        if (res.ok) setResults(await res.json() as CompanySearchResult[]);
      } catch {
        if (!controller.signal.aborted) setResults([]);
      }
    }, 200);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [query]);

  const safeYears = Math.max(1, Math.min(10, Math.trunc(years) || 5));
  const activeRates = useMemo(
    () => Array.from({ length: safeYears }, (_, i) => growthRates[i] ?? growthRates.at(-1) ?? 0.08),
    [safeYears, growthRates],
  );

  const dcfResult = useMemo(() => {
    try {
      return {
        data: calculateDcf({
          baseFcf,
          annualGrowthRates: activeRates,
          wacc,
          terminalGrowth,
          terminalMethod,
          exitMultiple,
          debt,
          cash,
          dilutedShares: shares,
          marginOfSafety,
          currentPrice,
        }),
        error: null as string | null,
      };
    } catch (err) {
      return {
        data: null,
        error: err instanceof Error ? err.message : "Revisa los parámetros DCF",
      };
    }
  }, [baseFcf, activeRates, wacc, terminalGrowth, terminalMethod, exitMultiple, debt, cash, shares, marginOfSafety, currentPrice]);

  const reverseDcf = useMemo(
    () => calculateReverseDcf({
      currentPrice,
      baseFcf,
      years: safeYears,
      wacc,
      terminalGrowth,
      terminalMethod,
      exitMultiple,
      debt,
      cash,
      dilutedShares: shares,
    }),
    [currentPrice, baseFcf, safeYears, wacc, terminalGrowth, terminalMethod, exitMultiple, debt, cash, shares],
  );

  const waccSteps = [-0.02, -0.01, 0, 0.01, 0.02].map((d) => Number(Math.max(0.03, wacc + d).toFixed(3)));
  const termSteps = terminalMethod === "perpetuity"
    ? [-0.01, -0.005, 0, 0.005, 0.01].map((d) => Number(Math.max(0, terminalGrowth + d).toFixed(3)))
    : [-4, -2, 0, 2, 4].map((d) => Math.max(4, exitMultiple + d));

  const sensitivityMatrix = useMemo(() => {
    return waccSteps.map((w) => ({
      wacc: w,
      cells: termSteps.map((t) => {
        try {
          return calculateDcf({
            baseFcf,
            annualGrowthRates: activeRates,
            wacc: w,
            terminalGrowth: terminalMethod === "perpetuity" ? t : terminalGrowth,
            terminalMethod,
            exitMultiple: terminalMethod === "multiple" ? t : exitMultiple,
            debt,
            cash,
            dilutedShares: shares,
            marginOfSafety: 0,
          }).fairValuePerShare;
        } catch {
          return null;
        }
      }),
    }));
  }, [waccSteps, termSteps, baseFcf, activeRates, terminalMethod, terminalGrowth, exitMultiple, debt, cash, shares]);

  function exportCsv() {
    const header = [
      terminalMethod === "perpetuity" ? "WACC \\ g term." : "WACC \\ Múlt. EV/FCF",
      ...termSteps.map((t) => (terminalMethod === "perpetuity" ? formatPercent(t) : `${t.toFixed(1)}x`)),
    ].join(",");
    const lines = sensitivityMatrix.map((row) => [
      formatPercent(row.wacc),
      ...row.cells.map((c) => (c === null ? "" : c.toFixed(2))),
    ].join(","));
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `valorae-dcf-${selected?.ticker ?? "custom"}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const currency = selected?.currency ?? "USD";
  const fair = dcfResult.data?.fairValuePerShare ?? null;
  const buyPrice = dcfResult.data?.buyPrice ?? null;
  const historicalBenchmark = selected?.expectedGrowth ?? null;
  const reverseSpread = reverseDcf.impliedFcfCagr !== null && historicalBenchmark !== null
    ? historicalBenchmark - reverseDcf.impliedFcfCagr
    : null;

  return (
    <div className="page">
      <div className="mb-6">
        <p className="eyebrow">Valoración intrínseca</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight">DCF y Reverse DCF</h1>
        <p className="mt-1 max-w-3xl text-sm text-[var(--muted)]">
          Descuenta flujos de caja libres editables año a año y comprueba con el <strong>Reverse DCF</strong> qué crecimiento exige hoy el precio de mercado frente al histórico.
        </p>
      </div>

      <div className="mb-5 grid gap-5 xl:grid-cols-[370px_minmax(0,1fr)]">
        <aside className="panel self-start p-4">
          <p className="eyebrow">Cargar empresa</p>
          <div className="relative mt-2 mb-3">
            <Search className="pointer-events-none absolute left-3 top-2.5 text-[var(--muted)]" size={14} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar ticker (NOVA, HARV, AAPL…)"
              className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] pl-9 pr-8 text-sm"
            />
            {loading && <LoaderCircle className="absolute right-2.5 top-2.5 animate-spin text-[var(--brand)]" size={14} />}
            {query.trim() && results.length > 0 && (
              <div className="absolute left-0 right-0 top-10 z-30 max-h-60 overflow-y-auto rounded-xl border border-[var(--line-strong)] bg-[var(--surface-raised)] shadow-2xl scrollbar-thin">
                {results.map((c) => (
                  <button
                    key={c.ticker}
                    type="button"
                    onClick={() => void loadCompany(c.ticker)}
                    className="flex w-full items-center justify-between border-b border-[var(--line)] px-3 py-2 text-left text-xs last:border-0 hover:bg-[var(--surface-muted)]"
                  >
                    <span className="truncate font-semibold">{c.name}</span>
                    <span className="num ml-2 font-bold text-[var(--brand)]">{c.ticker}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="mb-4 flex flex-wrap gap-1.5">
            {["NOVA", "HARV", "VRTX", "ORBT", "CYCX"].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => void loadCompany(t)}
                className={cn(
                  "num rounded-md px-2 py-1 text-[10.5px] font-bold transition-colors",
                  selected?.ticker === t
                    ? "bg-[var(--brand)] text-white"
                    : "bg-[var(--surface-muted)] text-[var(--muted)] hover:text-[var(--foreground)]",
                )}
              >
                {t}
              </button>
            ))}
          </div>

          {error && (
            <p className="mb-3 flex gap-2 rounded-lg bg-rose-500/10 p-2.5 text-xs text-[var(--negative)]">
              <AlertTriangle size={14} className="shrink-0" />
              {error}
            </p>
          )}

          <div className="mb-3 grid grid-cols-2 rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] p-0.5">
            {([
              ["perpetuity", "Crec. perpetuo"],
              ["multiple", "Múltiplo salida"],
            ] as [TerminalMethod, string][]).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTerminalMethod(key)}
                className={cn(
                  "rounded-md py-1.5 text-[11px] font-bold",
                  terminalMethod === key ? "bg-[var(--brand)] text-white" : "text-[var(--muted)]",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <NumInput label="Precio actual" value={currentPrice} onChange={setCurrentPrice} suffix={currency} step={0.5} />
            <NumInput label="FCF base (M)" value={baseFcf} onChange={setBaseFcf} step={5} />
            <NumInput label="WACC" value={Number((wacc * 100).toFixed(1))} onChange={(v) => setWacc(v / 100)} suffix="%" step={0.5} />
            {terminalMethod === "perpetuity" ? (
              <NumInput label="Crec. terminal" value={Number((terminalGrowth * 100).toFixed(1))} onChange={(v) => setTerminalGrowth(v / 100)} suffix="%" step={0.25} />
            ) : (
              <NumInput label="Múlt. EV/FCF" value={exitMultiple} onChange={setExitMultiple} suffix="x" step={1} />
            )}
            <NumInput label="Caja (M)" value={cash} onChange={setCash} step={10} />
            <NumInput label="Deuda total (M)" value={debt} onChange={setDebt} step={10} />
            <NumInput label="Acciones dil. (M)" value={shares} onChange={setShares} step={1} />
            <NumInput label="Margen seguridad" value={Number((marginOfSafety * 100).toFixed(0))} onChange={(v) => setMarginOfSafety(v / 100)} suffix="%" step={5} />
          </div>

          <div className="mt-4 border-t border-[var(--line)] pt-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--muted)]">
                Crecimiento FCF año por año
              </span>
              <select
                value={safeYears}
                onChange={(e) => setYears(Number(e.target.value))}
                className="rounded border border-[var(--line)] bg-[var(--surface-muted)] px-2 py-0.5 text-[11px] font-bold"
              >
                <option value={5}>5 años</option>
                <option value={7}>7 años</option>
                <option value={10}>10 años</option>
              </select>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {activeRates.map((rate, i) => (
                <label key={i} className="block text-center">
                  <span className="text-[9px] font-semibold text-[var(--muted)]">A{i + 1}</span>
                  <input
                    type="number"
                    step="1"
                    value={Number((rate * 100).toFixed(1))}
                    onChange={(e) => {
                      const next = Number(e.target.value) / 100;
                      setGrowthRates((prev) => {
                        const copy = Array.from({ length: safeYears }, (_, idx) => prev[idx] ?? 0.08);
                        copy[i] = next;
                        return copy;
                      });
                    }}
                    className="focus-ring num h-8 w-full rounded border border-[var(--line)] bg-[var(--surface-muted)] px-1 text-center text-[11px] font-bold"
                  />
                </label>
              ))}
            </div>
          </div>
        </aside>

        <div className="min-w-0 space-y-5">
          {/* Reverse DCF Spotlight */}
          <section className="panel-hero p-5">
            <div className="grid gap-5 md:grid-cols-[1.2fr_1fr] md:items-center">
              <div>
                <p className="eyebrow flex items-center gap-1.5 text-[var(--accent)]">
                  <Target size={13} />
                  Reverse DCF · Expectativas del mercado
                </p>
                <h2 className="mt-1.5 text-lg font-extrabold tracking-tight">
                  Al precio actual ({formatCurrency(currentPrice, currency)}), el mercado descuenta:
                </h2>
                <p className="mt-1.5 text-xs leading-5 text-[var(--muted)]">
                  Crecimiento anual compuesto constante del Free Cash Flow durante {safeYears} años necesario para justificar exactamente el precio de hoy con WACC {formatPercent(wacc)}.
                </p>
                {historicalBenchmark !== null && (
                  <p className="mt-2.5 text-xs">
                    Referencia histórica ({selected?.ticker}):{" "}
                    <strong className="num">{formatPercent(historicalBenchmark)}</strong>{" "}
                    {reverseSpread !== null && (
                      <span className={reverseSpread >= 0 ? "positive font-bold" : "warning font-bold"}>
                        ({reverseSpread >= 0 ? `+${(reverseSpread * 100).toFixed(1)} pp de colchón` : `${(reverseSpread * 100).toFixed(1)} pp más exigente`})
                      </span>
                    )}
                  </p>
                )}
              </div>
              <div className="rounded-xl border border-[var(--line-strong)] bg-[var(--surface)]/80 p-4 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  CAGR de FCF implícito
                </p>
                <strong className="num mt-1 block text-4xl font-extrabold text-[var(--brand)]">
                  {formatPercent(reverseDcf.impliedFcfCagr)}
                </strong>
                {!reverseDcf.reachable && (
                  <p className="mt-1 text-[10px] text-[var(--warning)]">Fuera del rango estándar (−40% a +150%)</p>
                )}
              </div>
            </div>
          </section>

          {/* Fair Value Summary */}
          {dcfResult.error ? (
            <div className="panel flex items-center gap-2 border-rose-500/30 p-5 text-sm text-[var(--negative)]">
              <AlertTriangle size={16} />
              {dcfResult.error}
            </div>
          ) : (
            <div className="grid gap-3.5 sm:grid-cols-3">
              <div className="panel p-4">
                <p className="eyebrow flex items-center gap-1.5"><TrendingUp size={12} />Valor intrínseco</p>
                <strong className="num mt-1 block text-3xl font-extrabold text-[var(--foreground)]">
                  {formatCurrency(fair, currency)}
                </strong>
                <p className={cn("num mt-1 text-xs font-bold", (dcfResult.data?.impliedUpside ?? 0) >= 0 ? "positive" : "negative")}>
                  Potencial: {formatSignedPercent(dcfResult.data?.impliedUpside)}
                </p>
              </div>

              <div className="panel p-4">
                <p className="eyebrow">Precio objetivo (MoS {formatPercent(marginOfSafety, 0)})</p>
                <strong className="num mt-1 block text-3xl font-extrabold text-[var(--positive)]">
                  {formatCurrency(buyPrice, currency)}
                </strong>
                <p className="mt-1 text-[11px] text-[var(--muted)]">
                  {buyPrice !== null && buyPrice >= currentPrice ? "En zona de compra" : "Por debajo del precio actual"}
                </p>
              </div>

              <div className="panel p-4">
                <p className="eyebrow flex items-center gap-1.5"><Building2 size={12} />Composición EV</p>
                <strong className="num mt-1 block text-2xl font-extrabold">
                  {formatCompact((dcfResult.data?.enterpriseValue ?? 0) * 1_000_000, currency)}
                </strong>
                <p className="mt-1 text-[11px] text-[var(--muted)]">
                  VP terminal:{" "}
                  <span className="num font-bold text-[var(--foreground)]">
                    {dcfResult.data && dcfResult.data.enterpriseValue > 0
                      ? formatPercent(dcfResult.data.presentValueTerminal / dcfResult.data.enterpriseValue, 0)
                      : "—"}
                  </span>{" "}
                  del valor total
                </p>
              </div>
            </div>
          )}

          {/* Projected FCF Chart */}
          {dcfResult.data && (
            <section className="panel p-4">
              <div className="mb-3">
                <p className="eyebrow">Proyección de flujos</p>
                <h3 className="mt-0.5 text-sm font-bold">FCF proyectado vs Valor presente (M)</h3>
              </div>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dcfResult.data.projectedFcfs} margin={{ left: -12, right: 8 }}>
                    <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="year" tickFormatter={(v: number) => `Año ${v}`} axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} />
                    <Tooltip contentStyle={{ background: "var(--surface-raised)", border: "1px solid var(--line-strong)", borderRadius: 10, fontSize: 12 }} formatter={(v, name) => [`${formatCompact(Number(v))} M`, name === "fcf" ? "FCF nominal" : "Valor presente"]} />
                    <Bar dataKey="fcf" fill="#5b8cff" radius={[4, 4, 0, 0]} maxBarSize={28} />
                    <Bar dataKey="pv" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}
        </div>
      </div>

      {/* 5x5 Sensitivity Table */}
      <section className="panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
          <div>
            <p className="eyebrow">Sensibilidad de valoración intrínseca</p>
            <h2 className="mt-0.5 text-sm font-bold">
              Valor por acción: WACC vs {terminalMethod === "perpetuity" ? "Crecimiento terminal" : "Múltiplo de salida EV/FCF"}
            </h2>
          </div>
          <Button onClick={exportCsv}>
            <Download size={13} />
            CSV
          </Button>
        </div>
        <div className="overflow-x-auto p-4 scrollbar-thin">
          <table className="w-full min-w-[540px] text-xs">
            <thead>
              <tr>
                <th className="p-2 text-left text-[var(--muted)]">
                  WACC ↓ / {terminalMethod === "perpetuity" ? "g term." : "EV/FCF"} →
                </th>
                {termSteps.map((step) => (
                  <th key={step} className="num p-2 text-right">
                    {terminalMethod === "perpetuity" ? formatPercent(step) : `${step.toFixed(1)}x`}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sensitivityMatrix.map((row, rowIndex) => (
                <tr key={row.wacc}>
                  <th className="num border-t border-[var(--line)] p-2 text-left">{formatPercent(row.wacc)}</th>
                  {row.cells.map((cell, colIndex) => {
                    const cheap = cell !== null && cell >= currentPrice * (1 + marginOfSafety);
                    const expensive = cell !== null && cell < currentPrice;
                    return (
                      <td
                        key={colIndex}
                        className={cn(
                          "num border-t border-[var(--line)] p-2 text-right font-semibold",
                          cheap && "bg-emerald-500/12 text-[var(--positive)]",
                          expensive && "bg-rose-500/10 text-[var(--negative)]",
                          rowIndex === 2 && colIndex === 2 && "outline outline-2 outline-[var(--brand)]",
                        )}
                      >
                        {cell !== null ? formatCurrency(cell, currency) : "N/M"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
