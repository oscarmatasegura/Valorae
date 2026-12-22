"use client";

import { useTranslate } from "@/lib/i18n/language";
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
  BookmarkCheck,
  Check,
  Download,
  LoaderCircle,
  Search,
  SlidersHorizontal,
  Sparkles,
  Target,
} from "lucide-react";
import { calculateDcf, calculateReverseDcf, type TerminalMethod } from "@/lib/financial/dcf";
import { useUserWorkspace, workspaceActions } from "@/lib/storage/user-workspace";
import { formatCurrency, formatMillions, formatPercent, formatSignedPercent } from "@/lib/formatting/numbers";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CalculatorCompanyPreset } from "@/types/calculator";
import type { CompanySearchResult } from "@/types/financial";

type ComplexityMode = "simple" | "advanced";
type OutputTab = "valuation" | "flows" | "sensitivity";

function SliderInput({
  label,
  value,
  onChange,
  min,
  max,
  step,
  display,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step: number;
  display: string;
}) {
  const tr = useTranslate();
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--muted)]">{tr(label)}</span>
        <span className="num rounded-md bg-[var(--surface-muted)] px-2 py-0.5 text-xs font-extrabold">{tr(display)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.max(min, Math.min(max, value))}
        onChange={(e) => onChange(Number(e.target.value))}
        className="vericap-slider"
      />
    </div>
  );
}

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
  const tr = useTranslate();
  return (
    <label className="block">
      <span className="mb-1 block text-[10.5px] font-semibold text-[var(--muted)]">{tr(label)}</span>
      <span className="relative block">
        <input
          type="number"
          step={step}
          value={Number.isFinite(value) ? value : 0}
          onChange={(e) => onChange(Number(e.target.value))}
          className="focus-ring num h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-2.5 pr-10 text-right text-sm font-semibold"
        />
        {suffix && (
          <span className="pointer-events-none absolute right-2.5 top-2.5 text-[10px] font-bold text-[var(--muted)]">
            {tr(suffix)}
          </span>
        )}
      </span>
    </label>
  );
}

export function DcfCalculator() {
  const tr = useTranslate();
  const workspace = useUserWorkspace();
  const searchParams = useSearchParams();
  const initialTicker = searchParams.get("ticker")?.trim().toUpperCase() ?? "GOOGL";

  const [complexity, setComplexity] = useState<ComplexityMode>(workspace.settings.defaultCalculatorMode);
  const [outputTab, setOutputTab] = useState<OutputTab>("valuation");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CompanySearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<CalculatorCompanyPreset | null>(null);
  const [savedFv, setSavedFv] = useState(false);

  const [currentPrice, setCurrentPrice] = useState(96.4);
  const [cashFlowBasis, setCashFlowBasis] = useState<"reported" | "owner_earnings" | "normalized_fcf">("reported");
  const [baseFcf, setBaseFcf] = useState(536);
  const [simpleGrowth, setSimpleGrowth] = useState(0.14);
  const [years, setYears] = useState(5);
  const [growthRates, setGrowthRates] = useState<number[]>([0.16, 0.14, 0.13, 0.11, 0.1]);
  const [wacc, setWacc] = useState(workspace.settings.defaultWacc);
  const [terminalMethod, setTerminalMethod] = useState<TerminalMethod>("perpetuity");
  const [terminalGrowth, setTerminalGrowth] = useState(0.03);
  const [exitMultiple, setExitMultiple] = useState(20);
  const [debt, setDebt] = useState(120);
  const [cash, setCash] = useState(920);
  const [shares, setShares] = useState(142);
  const [marginOfSafety, setMarginOfSafety] = useState(workspace.settings.defaultMarginOfSafety);

  const loadCompany = useCallback(async (ticker: string) => {
    setLoading(true);
    setResults([]);
    setSavedFv(false);
    try {
      const response = await fetch(`/api/calculator-preset?mode=fcf&ticker=${encodeURIComponent(ticker)}`);
      const payload = await response.json() as CalculatorCompanyPreset | { error?: string };
      if (!response.ok || !("ticker" in payload)) return;
      const g = Math.max(-0.08, Math.min(0.35, payload.expectedGrowth ?? 0.1));
      const rec = payload.recommendedCashFlowBasis ?? "reported";
      const initialFlow =
        rec === "owner_earnings" && payload.ownerEarnings && payload.ownerEarnings > 0
          ? payload.ownerEarnings
          : rec === "normalized_fcf" && payload.normalizedFcf && payload.normalizedFcf > 0
            ? payload.normalizedFcf
            : payload.totalFcf ?? 100;
      setSelected(payload);
      setCurrentPrice(payload.price || 1);
      setCashFlowBasis(rec);
      setBaseFcf(initialFlow);
      setSimpleGrowth(Number(g.toFixed(3)));
      setDebt(payload.totalDebt ?? 0);
      setCash(payload.cash ?? 0);
      setShares(payload.companyShares ?? 100);
      setGrowthRates(Array.from({ length: 5 }, (_, i) => Number((g * (1 - i * 0.08)).toFixed(3))));
      setYears(5);
      setQuery("");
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
    }, 180);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [query]);

  const isAdvanced = complexity === "advanced";
  const safeYears = isAdvanced ? Math.max(1, Math.min(10, Math.trunc(years) || 5)) : 5;
  const activeRates = useMemo(
    () => (isAdvanced
      ? Array.from({ length: safeYears }, (_, i) => growthRates[i] ?? growthRates.at(-1) ?? 0.08)
      : Array.from({ length: 5 }, () => simpleGrowth)),
    [isAdvanced, safeYears, growthRates, simpleGrowth],
  );

  const dcfResult = useMemo(() => {
    try {
      return {
        data: calculateDcf({
          baseFcf,
          annualGrowthRates: activeRates,
          wacc,
          terminalGrowth,
          terminalMethod: isAdvanced ? terminalMethod : "perpetuity",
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
        error: err instanceof Error ? err.message : "Revisa los supuestos DCF",
      };
    }
  }, [baseFcf, activeRates, wacc, terminalGrowth, isAdvanced, terminalMethod, exitMultiple, debt, cash, shares, marginOfSafety, currentPrice]);

  const reverseDcf = useMemo(
    () => calculateReverseDcf({
      currentPrice,
      baseFcf,
      years: safeYears,
      wacc,
      terminalGrowth,
      terminalMethod: isAdvanced ? terminalMethod : "perpetuity",
      exitMultiple,
      debt,
      cash,
      dilutedShares: shares,
    }),
    [currentPrice, baseFcf, safeYears, wacc, terminalGrowth, isAdvanced, terminalMethod, exitMultiple, debt, cash, shares],
  );

  const waccSteps = [-0.02, -0.01, 0, 0.01, 0.02].map((d) => Number(Math.max(0.03, wacc + d).toFixed(3)));
  const activeMethod = isAdvanced ? terminalMethod : "perpetuity";
  const termSteps = activeMethod === "perpetuity"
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
            terminalGrowth: activeMethod === "perpetuity" ? t : terminalGrowth,
            terminalMethod: activeMethod,
            exitMultiple: activeMethod === "multiple" ? t : exitMultiple,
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
  }, [waccSteps, termSteps, baseFcf, activeRates, activeMethod, terminalGrowth, exitMultiple, debt, cash, shares]);

  const currency = selected?.currency ?? "USD";
  const fair = dcfResult.data?.fairValuePerShare ?? null;
  const buyPrice = dcfResult.data?.buyPrice ?? null;
  const historicalBenchmark = selected?.expectedGrowth ?? null;
  const reverseSpread = reverseDcf.impliedFcfCagr !== null && historicalBenchmark !== null
    ? historicalBenchmark - reverseDcf.impliedFcfCagr
    : null;

  // Gauge positioning
  const gaugeMax = Math.max(currentPrice, fair ?? 1, buyPrice ?? 1) * 1.2;
  const pctFor = (val: number | null) => (val === null ? 0 : Math.max(4, Math.min(96, (val / Math.max(1, gaugeMax)) * 100)));

  function selectCashFlowBasis(next: "reported" | "owner_earnings" | "normalized_fcf") {
    setCashFlowBasis(next);
    if (!selected) return;
    if (next === "owner_earnings" && selected.ownerEarnings && selected.ownerEarnings > 0) {
      setBaseFcf(selected.ownerEarnings);
    } else if (next === "normalized_fcf" && selected.normalizedFcf && selected.normalizedFcf > 0) {
      setBaseFcf(selected.normalizedFcf);
    } else if (selected.totalFcf !== null && selected.totalFcf !== undefined) {
      setBaseFcf(selected.totalFcf);
    }
  }

  const cashFlowInputLabel = cashFlowBasis === "owner_earnings"
    ? "Owner Earnings (OCF − D&A, M)"
    : cashFlowBasis === "normalized_fcf"
      ? "FCF normalizado (millones)"
      : "FCF actual (millones)";

  const hasAltCashFlowBases = Boolean(
    (selected?.ownerEarnings && selected.ownerEarnings > 0)
    || (selected?.normalizedFcf && selected.normalizedFcf > 0),
  );

  function saveFairValue() {
    if (!selected || fair === null || buyPrice === null) return;
    const basisTag = cashFlowBasis === "owner_earnings"
      ? " · Owner Earnings"
      : cashFlowBasis === "normalized_fcf"
        ? " · FCF norm."
        : "";
    workspaceActions.upsertFairValue(
      selected.ticker,
      fair,
      buyPrice,
      `DCF ${safeYears}A${basisTag} · WACC ${formatPercent(wacc)} · MoS ${formatPercent(marginOfSafety, 0)}`,
    );
    setSavedFv(true);
    window.setTimeout(() => setSavedFv(false), 2600);
  }

  function exportCsv() {
    const header = [
      activeMethod === "perpetuity" ? "WACC \\ g term." : "WACC \\ Múlt. EV/FCF",
      ...termSteps.map((t) => (activeMethod === "perpetuity" ? formatPercent(t) : `${t.toFixed(1)}x`)),
    ].join(",");
    const lines = sensitivityMatrix.map((row) => [
      formatPercent(row.wacc),
      ...row.cells.map((c) => (c === null ? "" : c.toFixed(2))),
    ].join(","));
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `vericap-dcf-${selected?.ticker ?? "custom"}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="page">
      <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="eyebrow">{tr("Valoración intrínseca")}</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{tr("DCF y Reverse DCF")}</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {tr(isAdvanced
              ? "Modelo completo con proyección año por año, balance y valor terminal dual."
              : "Estima valor intrínseco en segundos y descubre qué crecimiento exige el precio actual.")}
          </p>
        </div>

        <div className="flex rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] p-1 self-start md:self-auto">
          <button
            type="button"
            onClick={() => setComplexity("simple")}
            className={cn("focus-ring inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold", !isAdvanced ? "bg-[var(--brand)] text-white" : "text-[var(--muted)]")}
          >
            <Sparkles size={13} />
            {tr("Simple")}
          </button>
          <button
            type="button"
            onClick={() => setComplexity("advanced")}
            className={cn("focus-ring inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold", isAdvanced ? "bg-gradient-to-r from-[#3b82f6] to-[#06b6d4] text-white" : "text-[var(--muted)]")}
          >
            <SlidersHorizontal size={13} />
            {tr("Avanzado")}
          </button>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
        <aside className="panel self-start p-5">
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-3 top-2.5 text-[var(--muted)]" size={14} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr("Buscar empresa (GOOGL, NVDA, TSM…)")}
              className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] pl-9 pr-8 text-xs font-medium"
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
            {["GOOGL", "META", "NVDA", "TSM", "ORCL", "MSFT"].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => void loadCompany(t)}
                className={cn(
                  "num rounded-lg px-2.5 py-1 text-[11px] font-bold",
                  selected?.ticker === t ? "bg-[var(--brand)] text-white" : "bg-[var(--surface-muted)] text-[var(--muted)] hover:text-[var(--foreground)]",
                )}
              >
                {tr(t)}
              </button>
            ))}
          </div>

          {hasAltCashFlowBases && (
            <div className="mb-4 space-y-2 border-t border-[var(--line)] pt-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  {tr("Base del flujo de caja")}
                </span>
                {selected?.recommendedCashFlowBasis && selected.recommendedCashFlowBasis !== "reported" && (
                  <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9.5px] font-bold text-[var(--positive)]">
                    {tr("Growth CapEx")}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {([
                  ["reported", "FCF reportado", selected?.totalFcf !== null && selected?.totalFcf !== undefined],
                  ["owner_earnings", "Owner Earnings", Boolean(selected?.ownerEarnings && selected.ownerEarnings > 0)],
                  ["normalized_fcf", "FCF normalizado", Boolean(selected?.normalizedFcf && selected.normalizedFcf > 0)],
                ] as const).filter(([, , available]) => available).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => selectCashFlowBasis(key)}
                    className={cn(
                      "rounded-lg border px-2 py-1 text-[10.5px] font-bold transition-colors",
                      cashFlowBasis === key
                        ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]"
                        : "border-[var(--line)] bg-[var(--surface-muted)] text-[var(--muted)] hover:text-[var(--foreground)]",
                    )}
                  >
                    {tr(label)}
                    {selected?.recommendedCashFlowBasis === key && key !== "reported" && (
                      <span className="ml-1 text-[9px] text-[var(--positive)]">· {tr("Rec.")}</span>
                    )}
                  </button>
                ))}
              </div>
              {cashFlowBasis !== "reported" && (
                <p className="rounded-lg border border-cyan-500/25 bg-cyan-500/[0.07] px-2.5 py-2 text-[10.5px] leading-4 text-[var(--muted)]">
                  {cashFlowBasis === "owner_earnings"
                    ? tr(`Usando Owner Earnings (OCF − D&A)${selected?.capexToOcf ? ` ante CapEx = ${formatPercent(selected.capexToOcf, 0)} del OCF` : ""}. FCF reportado: ${formatMillions(selected?.totalFcf ?? null)}.`)
                    : tr(`Usando FCF normalizado (margen mediano 5A)${selected?.capexToOcf ? ` ante CapEx = ${formatPercent(selected.capexToOcf, 0)} del OCF` : ""}. FCF reportado: ${formatMillions(selected?.totalFcf ?? null)}.`)}
                </p>
              )}
            </div>
          )}

          {!isAdvanced ? (
            <div className="space-y-5 border-t border-[var(--line)] pt-4">
              <NumInput label={cashFlowInputLabel} value={baseFcf} onChange={setBaseFcf} step={10} />

              <SliderInput
                label="Crecimiento anual FCF (5A)"
                value={simpleGrowth * 100}
                onChange={(v) => setSimpleGrowth(v / 100)}
                min={-5}
                max={35}
                step={0.5}
                display={`${simpleGrowth >= 0 ? "+" : ""}${(simpleGrowth * 100).toFixed(1)}%`}
              />

              <SliderInput
                label="Tasa de descuento (WACC)"
                value={wacc * 100}
                onChange={(v) => setWacc(v / 100)}
                min={6}
                max={16}
                step={0.25}
                display={formatPercent(wacc)}
              />

              <SliderInput
                label="Crecimiento terminal"
                value={terminalGrowth * 100}
                onChange={(v) => setTerminalGrowth(v / 100)}
                min={1}
                max={5}
                step={0.25}
                display={formatPercent(terminalGrowth)}
              />

              <div className="rounded-xl bg-[var(--surface-muted)]/70 p-3 text-[11px] text-[var(--muted)]">
                {tr("Caja (")}{formatMillions(cash)}{tr("), deuda (")}{formatMillions(debt)}{tr(") y acciones (")}{shares.toFixed(0)} {tr("M) cargadas automáticamente. Edítalas en")} <strong className="text-[var(--brand)]">{tr("Avanzado")}</strong>.
              </div>
            </div>
          ) : (
            <div className="space-y-4 border-t border-[var(--line)] pt-4">
              <div className="grid grid-cols-2 rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] p-0.5">
                {([
                  ["perpetuity", "Perpetuidad"],
                  ["multiple", "Múltiplo salida"],
                ] as [TerminalMethod, string][]).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTerminalMethod(key)}
                    className={cn("rounded-md py-1.5 text-[11px] font-bold", terminalMethod === key ? "bg-[var(--brand)] text-white" : "text-[var(--muted)]")}
                  >
                    {tr(label)}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <NumInput label="Precio actual" value={currentPrice} onChange={setCurrentPrice} suffix={currency} step={0.5} />
                <NumInput label={cashFlowInputLabel} value={baseFcf} onChange={setBaseFcf} step={5} />
                <NumInput label="WACC" value={Number((wacc * 100).toFixed(1))} onChange={(v) => setWacc(v / 100)} suffix="%" step={0.5} />
                {terminalMethod === "perpetuity" ? (
                  <NumInput label="Crec. terminal" value={Number((terminalGrowth * 100).toFixed(2))} onChange={(v) => setTerminalGrowth(v / 100)} suffix="%" step={0.25} />
                ) : (
                  <NumInput label="EV / FCF salida" value={exitMultiple} onChange={setExitMultiple} suffix="x" />
                )}
                <NumInput label="Caja (M)" value={cash} onChange={setCash} step={10} />
                <NumInput label="Deuda total (M)" value={debt} onChange={setDebt} step={10} />
                <NumInput label="Acciones dil. (M)" value={shares} onChange={setShares} step={1} />
                <NumInput label="Margen seguridad" value={Number((marginOfSafety * 100).toFixed(0))} onChange={(v) => setMarginOfSafety(v / 100)} suffix="%" step={5} />
              </div>

              <div className="border-t border-[var(--line)] pt-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--muted)]">{tr("FCF año por año")}</span>
                  <select value={safeYears} onChange={(e) => setYears(Number(e.target.value))} className="rounded border border-[var(--line)] bg-[var(--surface-muted)] px-2 py-0.5 text-[11px] font-bold">
                    <option value={5}>{tr("5 años")}</option>
                    <option value={7}>{tr("7 años")}</option>
                    <option value={10}>{tr("10 años")}</option>
                  </select>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {activeRates.map((rate, i) => (
                    <label key={i} className="block text-center">
                      <span className="text-[9px] text-[var(--muted)]">{tr("A")}{tr(i + 1)}</span>
                      <input
                        type="number"
                        step="1"
                        value={Number((rate * 100).toFixed(0))}
                        onChange={(e) => setGrowthRates((prev) => {
                          const copy = Array.from({ length: safeYears }, (_, idx) => prev[idx] ?? 0.08);
                          copy[i] = Number(e.target.value) / 100;
                          return copy;
                        })}
                        className="focus-ring num h-8 w-full rounded border border-[var(--line)] bg-[var(--surface-muted)] px-1 text-center text-[11px] font-bold"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}
        </aside>

        {/* RIGHT: Clean Hero + Output Tabs */}
        <div className="min-w-0 space-y-5">
          {/* Fair Value + Reverse DCF Hero */}
          {dcfResult.error ? (
            <div className="panel flex items-center gap-2 border-rose-500/30 p-6 text-sm text-[var(--negative)]">
              <AlertTriangle size={18} />
              {tr(dcfResult.error)}
            </div>
          ) : (
            <section className="panel-hero p-6">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <span className="eyebrow">{tr(selected ? `${selected.ticker} · ${selected.name}` : "DCF")}</span>
                  <div className="mt-2 flex flex-wrap items-baseline gap-4">
                    <strong className="num text-5xl font-extrabold tracking-tight">
                      {formatCurrency(fair, currency)}
                    </strong>
                    <span className={cn("num rounded-full px-3 py-1 text-xs font-extrabold", (dcfResult.data?.impliedUpside ?? 0) >= 0 ? "bg-emerald-500/15 text-[var(--positive)]" : "bg-rose-500/15 text-[var(--negative)]")}>
                      {formatSignedPercent(dcfResult.data?.impliedUpside)} {tr("potencial")}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--muted)]">
                    {tr("Precio actual:")} <strong className="num text-[var(--foreground)]">{formatCurrency(currentPrice, currency)}</strong> {tr("· Compra con MoS (")}{formatPercent(marginOfSafety, 0)}):{tr(" ")}
                    <strong className="num text-[var(--positive)]">{formatCurrency(buyPrice, currency)}</strong>
                  </p>
                </div>

                {selected && (
                  <button
                    type="button"
                    onClick={saveFairValue}
                    className={cn(
                      "focus-ring inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold transition-all",
                      savedFv
                        ? "bg-emerald-500/20 text-[var(--positive)] ring-1 ring-emerald-500/40"
                        : "bg-[var(--brand)] text-white shadow-lg shadow-blue-500/20 hover:opacity-90",
                    )}
                  >
                    {savedFv ? <Check size={15} /> : <BookmarkCheck size={15} />}
                    {tr(savedFv ? "Guardado en tu Cartera" : "Guardar como mi Fair Value")}
                  </button>
                )}
              </div>

              {/* Visual Thermometer */}
              <div className="mt-6">
                <div className="relative h-3.5 rounded-full bg-gradient-to-r from-emerald-500/30 via-amber-500/25 to-rose-500/30">
                  <div
                    title={tr(`Precio compra MoS: ${formatCurrency(buyPrice, currency)}`)}
                    className="absolute top-1/2 h-5 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--positive)]"
                    style={{ left: `${pctFor(buyPrice)}%` }}
                  />
                  <div
                    title={tr(`Valor intrínseco: ${formatCurrency(fair, currency)}`)}
                    className="absolute top-1/2 h-5 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--brand)]"
                    style={{ left: `${pctFor(fair)}%` }}
                  />
                  <div
                    title={tr(`Precio actual: ${formatCurrency(currentPrice, currency)}`)}
                    className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--surface)] bg-white shadow-lg"
                    style={{ left: `${pctFor(currentPrice)}%` }}
                  />
                </div>
                <div className="mt-2 flex flex-wrap justify-between gap-2 text-[10.5px] font-bold">
                  <span className="text-[var(--positive)]">{tr("● Compra MoS")} {formatCurrency(buyPrice, currency)}</span>
                  <span className="text-[var(--foreground)]">{tr("● Precio actual")} {formatCurrency(currentPrice, currency)}</span>
                  <span className="text-[var(--brand)]">{tr("● Valor intrínseco")} {formatCurrency(fair, currency)}</span>
                </div>
              </div>
            </section>
          )}

          {/* Clean Tabs */}
          <div className="flex flex-wrap gap-1 border-b border-[var(--line)]">
            {([
              ["valuation", "Reverse DCF y resumen"],
              ["flows", "Flujos proyectados"],
              ["sensitivity", "Sensibilidad 5×5"],
            ] as [OutputTab, string][]).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setOutputTab(key)}
                className={cn(
                  "focus-ring border-b-2 px-4 pb-3 pt-1 text-xs font-bold transition-colors",
                  outputTab === key
                    ? "border-[var(--brand)] text-[var(--brand)]"
                    : "border-transparent text-[var(--muted)] hover:text-[var(--foreground)]",
                )}
              >
                {tr(label)}
              </button>
            ))}
          </div>

          {outputTab === "valuation" && (
            <section className="panel grid gap-5 p-6 md:grid-cols-[1.3fr_1fr] md:items-center">
              <div>
                <p className="eyebrow flex items-center gap-1.5 text-[var(--accent)]">
                  <Target size={13} />
                  {tr("Reverse DCF · Expectativa implícita")}
                </p>
                <h2 className="mt-1 text-base font-extrabold">{tr("¿Qué crecimiento exige el precio actual?")}</h2>
                <p className="mt-1.5 text-xs leading-5 text-[var(--muted)]">
                  {tr("Para justificar")} <strong className="num text-[var(--foreground)]">{formatCurrency(currentPrice, currency)}</strong> {tr("hoy con WACC")} {formatPercent(wacc)}{tr(", el FCF tendría que crecer al ritmo de la derecha durante")} {tr(safeYears)} {tr("años.")}
                </p>
                {historicalBenchmark !== null && (
                  <p className="mt-3 text-xs">
                    {tr("Crecimiento histórico de referencia:")}{tr(" ")}
                    <strong className="num">{formatPercent(historicalBenchmark)}</strong>{tr(" ")}
                    {reverseSpread !== null && (
                      <span className={reverseSpread >= 0 ? "positive font-bold" : "warning font-bold"}>
                        ({tr(reverseSpread >= 0 ? `+${(reverseSpread * 100).toFixed(1)} pp de margen` : `${(reverseSpread * 100).toFixed(1)} pp exigente`)})
                      </span>
                    )}
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-[var(--line-strong)] bg-[var(--surface-muted)]/70 p-5 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">{tr("CAGR FCF implícito")}</p>
                <strong className="num mt-1 block text-4xl font-extrabold text-[var(--accent)]">
                  {formatPercent(reverseDcf.impliedFcfCagr)}
                </strong>
                {!reverseDcf.reachable && (
                  <p className="mt-1 text-[10px] text-[var(--warning)]">{tr("Fuera de rango estándar")}</p>
                )}
              </div>
            </section>
          )}

          {outputTab === "flows" && dcfResult.data && (
            <section className="panel p-5">
              <p className="eyebrow">{tr("Descuento de flujos")}</p>
              <h2 className="mt-0.5 mb-3 text-sm font-bold">{tr("FCF proyectado vs Valor presente (M)")}</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dcfResult.data.projectedFcfs} margin={{ left: -12, right: 8 }}>
                    <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="year" tickFormatter={(v: number) => `${tr("Año")} ${v}`} axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} />
                    <Tooltip contentStyle={{ background: "var(--surface-raised)", border: "1px solid var(--line-strong)", borderRadius: 10, fontSize: 12 }} formatter={(v, name) => [formatMillions(Number(v)), name === "fcf" ? "FCF nominal" : "Valor presente"]} />
                    <Bar dataKey="fcf" fill="#3b82f6" radius={[5, 5, 0, 0]} maxBarSize={32} />
                    <Bar dataKey="pv" fill="#10b981" radius={[5, 5, 0, 0]} maxBarSize={32} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {outputTab === "sensitivity" && (
            <section className="panel overflow-hidden">
              <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-3.5">
                <div>
                  <p className="eyebrow">{tr("Sensibilidad DCF")}</p>
                  <h2 className="mt-0.5 text-sm font-bold">
                    {tr("WACC vs")} {tr(activeMethod === "perpetuity" ? "Crecimiento terminal" : "EV/FCF de salida")}
                  </h2>
                </div>
                <Button onClick={exportCsv}>
                  <Download size={13} />
                  {tr("CSV")}
                </Button>
              </div>
              <div className="overflow-x-auto p-5 scrollbar-thin">
                <table className="w-full min-w-[520px] text-xs">
                  <thead>
                    <tr>
                      <th className="p-2.5 text-left text-[var(--muted)]">{tr("WACC ↓ /")} {tr(activeMethod === "perpetuity" ? "g term." : "EV/FCF")} →</th>
                      {termSteps.map((s) => (
                        <th key={s} className="num p-2.5 text-right">{tr(activeMethod === "perpetuity" ? formatPercent(s) : `${s.toFixed(1)}x`)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {sensitivityMatrix.map((row, rowIndex) => (
                      <tr key={row.wacc}>
                        <th className="num border-t border-[var(--line)] p-2.5 text-left">{formatPercent(row.wacc)}</th>
                        {row.cells.map((cell, colIndex) => (
                          <td
                            key={colIndex}
                            className={cn(
                              "num border-t border-[var(--line)] p-2.5 text-right font-bold",
                              cell !== null && cell >= currentPrice * (1 + marginOfSafety) && "bg-emerald-500/15 text-[var(--positive)]",
                              cell !== null && cell < currentPrice && "bg-rose-500/10 text-[var(--negative)]",
                              rowIndex === 2 && colIndex === 2 && "outline outline-2 outline-[var(--brand)]",
                            )}
                          >
                            {tr(cell !== null ? formatCurrency(cell, currency) : "N/M")}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
