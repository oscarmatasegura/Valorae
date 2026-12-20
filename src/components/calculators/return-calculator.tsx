"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  Building2,
  Download,
  Edit3,
  Info,
  LoaderCircle,
  RotateCcw,
  Search,
  ShieldAlert,
  Target,
} from "lucide-react";
import {
  calculateReturnScenario,
  createSensitivity,
  impliedGrowthForTargetReturn,
  impliedMultipleForTargetReturn,
  maximumPurchasePrice,
  probabilityWeightedResult,
} from "@/lib/financial/returns";
import { formatCurrency, formatPercent, formatSignedPercent } from "@/lib/formatting/numbers";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { CalculatorCompanyPreset } from "@/types/calculator";
import type { CompanySearchResult } from "@/types/financial";

type Scenario = {
  name: "Bear" | "Base" | "Bull";
  growth: number;
  multiple: number;
  probability: number;
};

const scenarioStyles = { Bear: "#f43f5e", Base: "#5b8cff", Bull: "#10b981" };
const scenarioLabels = { Bear: "Pesimista (Bear)", Base: "Base", Bull: "Optimista (Bull)" };

function initialScenarios(growth: number, multiple: number): Scenario[] {
  const normalizedGrowth = Math.max(-0.3, Math.min(0.45, growth));
  return [
    { name: "Bear", growth: normalizedGrowth - 0.04, multiple: Math.max(4, multiple - 4), probability: 0.25 },
    { name: "Base", growth: normalizedGrowth, multiple, probability: 0.5 },
    { name: "Bull", growth: normalizedGrowth + 0.04, multiple: multiple + 4, probability: 0.25 },
  ];
}

function NumericInput({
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
          value={Number.isFinite(value) ? value : 0}
          step={step}
          onChange={(event) => onChange(Number(event.target.value))}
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

export function ReturnCalculator({ mode }: { mode: "eps" | "fcf" }) {
  const searchParams = useSearchParams();
  const initialTicker = searchParams.get("ticker")?.trim().toUpperCase() ?? "";

  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<CompanySearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<CalculatorCompanyPreset | null>(null);
  const [manualMode, setManualMode] = useState(false);

  const [price, setPrice] = useState(100);
  const [baseMetric, setBaseMetric] = useState(10);
  const [currentMultiple, setCurrentMultiple] = useState(15);
  const [years, setYears] = useState(5);
  const [dividend, setDividend] = useState(0);
  const [dividendGrowth, setDividendGrowth] = useState(0.03);
  const [withholdingTax, setWithholdingTax] = useState(0);
  const [sharesOwned, setSharesOwned] = useState(100);
  const [requiredReturn, setRequiredReturn] = useState(0.15);
  const [totalMode, setTotalMode] = useState(false);
  const [companyShares, setCompanyShares] = useState(100);
  const [shareChange, setShareChange] = useState(0);
  const [scenarios, setScenarios] = useState<Scenario[]>(initialScenarios(0.12, 18));
  const [yearByYear, setYearByYear] = useState(false);
  const [yearlyRates, setYearlyRates] = useState<number[]>([0.15, 0.14, 0.12, 0.11, 0.1]);

  const loadCompany = useCallback(async (ticker: string) => {
    setLoading(true);
    setError(null);
    setSearchResults([]);
    setManualMode(false);
    try {
      const response = await fetch(`/api/calculator-preset?mode=${mode}&ticker=${encodeURIComponent(ticker)}`);
      const payload = await response.json() as CalculatorCompanyPreset | { error?: string };
      if (!response.ok || !("ticker" in payload)) {
        throw new Error("error" in payload ? payload.error : "No se pudieron cargar los datos");
      }
      const metric = payload.baseMetric ?? 0;
      const multiple = payload.currentMultiple && payload.currentMultiple > 0 ? payload.currentMultiple : 15;
      const growth = payload.expectedGrowth ?? 0.08;
      setSelected(payload);
      setPrice(payload.price);
      setBaseMetric(metric);
      setCurrentMultiple(multiple);
      setCompanyShares(payload.companyShares ?? 0);
      setShareChange(payload.annualShareChange ?? 0);
      setTotalMode(false);
      setDividend(0);
      setScenarios(initialScenarios(growth, multiple));
      setYearlyRates(Array.from({ length: years }, (_, i) => Number(Math.max(-0.2, growth - i * 0.01).toFixed(3))));
      setQuery("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron cargar los datos");
    } finally {
      setLoading(false);
    }
  }, [mode, years]);

  useEffect(() => {
    if (!initialTicker) return;
    const timer = window.setTimeout(() => {
      void loadCompany(initialTicker);
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTicker]);

  useEffect(() => {
    const term = query.trim();
    if (!term) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setSearching(true);
      try {
        const response = await fetch(`/api/companies?q=${encodeURIComponent(term)}`, { signal: controller.signal });
        if (response.ok) {
          setSearchResults(await response.json() as CompanySearchResult[]);
        } else {
          setSearchResults([]);
        }
      } catch {
        if (!controller.signal.aborted) setSearchResults([]);
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 200);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [query]);

  function activateManualMode() {
    setSelected(null);
    setManualMode(true);
    setError(null);
    setPrice(250);
    setBaseMetric(10);
    setCurrentMultiple(25);
    setYears(3);
    setScenarios([
      { name: "Bear", growth: 0.15, multiple: 20, probability: 0.25 },
      { name: "Base", growth: 0.28, multiple: 25, probability: 0.5 },
      { name: "Bull", growth: 0.35, multiple: 30, probability: 0.25 },
    ]);
    setYearByYear(true);
    setYearlyRates([0.3, 0.3, 0.25]);
  }

  function changeYears(nextYearsRaw: number) {
    const nextYears = Math.max(1, Math.min(10, Math.trunc(nextYearsRaw) || 1));
    setYears(nextYears);
    setYearlyRates((prev) => {
      const baseRate = scenarios[1].growth;
      return Array.from({ length: nextYears }, (_, idx) => prev[idx] ?? baseRate);
    });
  }

  function submitSearch() {
    const term = query.trim();
    const ticker = searchResults[0]?.ticker ?? (/^[A-Za-z0-9.-]{1,15}$/.test(term) ? term.toUpperCase() : null);
    if (ticker) void loadCompany(ticker);
    else setError("Selecciona una empresa de la lista o escribe un ticker válido.");
  }

  function changeTotalMode(value: boolean) {
    if (value === totalMode) return;
    if (value) setBaseMetric(companyShares > 0 ? Number((baseMetric * companyShares).toFixed(2)) : 0);
    else setBaseMetric(companyShares > 0 ? Number((baseMetric / companyShares).toFixed(4)) : 0);
    setTotalMode(value);
  }

  const calculationReady = Boolean(
    (selected || manualMode)
    && price > 0
    && baseMetric > 0
    && currentMultiple > 0
    && years >= 1
    && (!totalMode || companyShares > 0),
  );

  const safeYears = Math.max(1, Math.min(10, Math.trunc(years) || 1));
  const common = useMemo(() => ({
    currentPrice: calculationReady ? price : 1,
    baseMetric: calculationReady ? baseMetric : 1,
    currentMultiple: calculationReady ? currentMultiple : 15,
    years: safeYears,
    annualDividend: dividend,
    dividendGrowth,
    withholdingTax,
    sharesOwned,
    requiredReturn,
    totalMetricMode: mode === "fcf" && totalMode,
    currentCompanyShares: calculationReady ? companyShares : 1,
    annualShareChange: shareChange,
  }), [calculationReady, price, baseMetric, currentMultiple, safeYears, dividend, dividendGrowth, withholdingTax, sharesOwned, requiredReturn, mode, totalMode, companyShares, shareChange]);

  const results = useMemo(
    () => scenarios.map((scenario) => calculateReturnScenario({
      ...common,
      name: scenario.name,
      growthRate: scenario.growth,
      annualGrowthRates: scenario.name === "Base" && yearByYear ? yearlyRates.slice(0, safeYears) : undefined,
      exitMultiple: scenario.multiple,
      probability: scenario.probability,
    })),
    [common, scenarios, yearByYear, yearlyRates, safeYears],
  );

  const expected = probabilityWeightedResult(results);
  const baseResult = results[1];
  const maxPrice = maximumPurchasePrice(baseResult.finalValuePerShare, requiredReturn, safeYears);
  const reqGrowth = calculationReady
    ? impliedGrowthForTargetReturn({ ...common, exitMultiple: scenarios[1].multiple }, requiredReturn)
    : null;
  const reqMultiple = calculationReady
    ? impliedMultipleForTargetReturn({
      ...common,
      growthRate: scenarios[1].growth,
      annualGrowthRates: yearByYear ? yearlyRates.slice(0, safeYears) : undefined,
    }, requiredReturn)
    : null;

  const probabilitySum = scenarios.reduce((sum, scenario) => sum + scenario.probability, 0);
  const sensitivityGrowth = Array.from({ length: 5 }, (_, index) => baseResult.attribution.fundamentalCagr + (index - 2) * 0.03);
  const sensitivityMultiples = Array.from({ length: 5 }, (_, index) => Math.max(2, scenarios[1].multiple + (index - 2) * 2.5));
  const sensitivity = createSensitivity({ ...common, probability: 1 }, sensitivityGrowth, sensitivityMultiples);

  const evolution = Array.from({ length: safeYears + 1 }, (_, year) => {
    const point: Record<string, number> = { year };
    scenarios.forEach((scenario) => {
      if (year === 0) {
        point[scenario.name] = price;
        return;
      }
      const partial = calculateReturnScenario({
        ...common,
        years: year,
        name: scenario.name,
        growthRate: scenario.growth,
        annualGrowthRates: scenario.name === "Base" && yearByYear ? yearlyRates.slice(0, year) : undefined,
        exitMultiple: currentMultiple + (scenario.multiple - currentMultiple) * (year / safeYears),
        probability: scenario.probability,
      });
      point[scenario.name] = Number(partial.finalValuePerShare.toFixed(2));
    });
    return point;
  });

  const attributionData = [
    { name: "Negocio", value: Number((baseResult.attribution.fundamentalCagr * 100).toFixed(1)), fill: "#5b8cff" },
    ...(totalMode && mode === "fcf"
      ? [{ name: "Acciones", value: Number((baseResult.attribution.shareCountCagr * 100).toFixed(1)), fill: "#22d3ee" }]
      : []),
    { name: "Múltiplo", value: Number((baseResult.attribution.multipleCagr * 100).toFixed(1)), fill: "#f59e0b" },
    { name: "Dividendos", value: Number((baseResult.attribution.dividendContribution * 100).toFixed(1)), fill: "#10b981" },
  ];

  function exportSensitivityCsv() {
    const header = ["Crecimiento \\ Múltiplo", ...sensitivityMultiples.map((m) => `${m.toFixed(1)}x`)].join(",");
    const lines = sensitivity.map((row) => [
      `${(row.growthRate * 100).toFixed(1)}%`,
      ...row.values.map((val) => `${(val.annualizedReturn * 100).toFixed(2)}%`),
    ].join(","));
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `valorae-${mode}-sensibilidad-${selected?.ticker ?? "manual"}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function applyStressHalfGrowth() {
    setScenarios((items) => items.map((item) => ({ ...item, growth: item.growth / 2 })));
    setYearlyRates((rates) => rates.map((r) => r / 2));
  }

  function applyStressMultipleCompression() {
    setScenarios((items) => items.map((item) => ({ ...item, multiple: Math.max(1, item.multiple * 0.75) })));
  }

  const currency = selected?.currency ?? "USD";

  return (
    <div className="page">
      <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="eyebrow">Modelización de rentabilidad · Estilo GARP</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">
            {mode === "eps" ? "Calculadora de retorno EPS" : "Calculadora de retorno FCF"}
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-[var(--muted)]">
            Proyecta escenarios Bear/Base/Bull con crecimiento fijo o año por año, descompón la fuente del retorno y comprueba qué exige tu objetivo del{" "}
            <strong className="num text-[var(--foreground)]">{formatPercent(requiredReturn, 0)}</strong> anual.
          </p>
        </div>
        <Button onClick={activateManualMode} className="self-start md:self-auto">
          <Edit3 size={14} />
          Modo manual (ej. EPS 10$)
        </Button>
      </div>

      <div className="mb-5 grid gap-5 xl:grid-cols-[370px_minmax(0,1fr)]">
        <aside className="panel self-start p-4">
          <div className="mb-3.5 flex items-center justify-between">
            <div>
              <p className="eyebrow">Empresa y punto de partida</p>
              <h2 className="mt-0.5 text-sm font-bold">Inputs editables</h2>
            </div>
            {selected && (
              <button
                type="button"
                aria-label="Recargar datos"
                onClick={() => void loadCompany(selected.ticker)}
                className="focus-ring grid size-8 place-items-center rounded-lg text-[var(--muted)] hover:bg-[var(--surface-muted)]"
              >
                <RotateCcw size={15} />
              </button>
            )}
          </div>

          <div className="relative mb-3">
            <label htmlFor={`${mode}-company-search`} className="mb-1 block text-[10.5px] font-semibold text-[var(--muted)]">
              Buscar empresa (Demo o Live)
            </label>
            <Search className="pointer-events-none absolute left-3 top-7.5 text-[var(--muted)]" size={14} />
            <input
              id={`${mode}-company-search`}
              value={query}
              onChange={(event) => {
                const value = event.target.value;
                setQuery(value);
                setError(null);
                if (!value.trim()) {
                  setSearchResults([]);
                  setSearching(false);
                }
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") submitSearch();
              }}
              placeholder="NOVA, HARV, AAPL, MSFT…"
              className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] pl-9 pr-9 text-sm"
            />
            {(searching || loading) && (
              <LoaderCircle className="absolute right-3 top-7.5 animate-spin text-[var(--brand)]" size={14} />
            )}
            {query.trim() && searchResults.length > 0 && (
              <div className="absolute left-0 right-0 top-[62px] z-30 max-h-64 overflow-y-auto rounded-xl border border-[var(--line-strong)] bg-[var(--surface-raised)] shadow-2xl scrollbar-thin">
                {searchResults.map((company) => (
                  <button
                    key={company.ticker}
                    type="button"
                    onClick={() => void loadCompany(company.ticker)}
                    className="flex w-full items-center gap-2.5 border-b border-[var(--line)] px-3 py-2 text-left last:border-0 hover:bg-[var(--surface-muted)]"
                  >
                    <span className="grid size-7 shrink-0 place-items-center rounded bg-[var(--brand-soft)] text-[9px] font-extrabold text-[var(--brand)]">
                      {company.ticker.slice(0, 3)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <strong className="block truncate text-xs">{company.name}</strong>
                      <span className="block truncate text-[10px] text-[var(--muted)]">{company.sector}</span>
                    </span>
                    <span className={company.demo ? "rounded bg-amber-500/12 px-1.5 py-0.5 text-[9px] font-bold text-[var(--warning)]" : "rounded bg-emerald-500/12 px-1.5 py-0.5 text-[9px] font-bold text-[var(--positive)]"}>
                      {company.demo ? "Demo" : "Live"}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <Button onClick={submitSearch} disabled={!query.trim() || loading} className="mb-4 w-full">
            <Building2 size={14} />
            {loading ? "Cargando…" : "Cargar empresa"}
          </Button>

          {error && (
            <p className="mb-3 flex gap-2 rounded-lg bg-rose-500/10 p-2.5 text-xs text-[var(--negative)]">
              <AlertTriangle size={14} className="shrink-0" />
              {error}
            </p>
          )}

          {(selected || manualMode) ? (
            <>
              <div className="mb-3.5 rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/70 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <strong className="block truncate text-sm">
                      {selected ? selected.name : "Modelo personalizado manual"}
                    </strong>
                    <span className="num text-[11px] font-bold text-[var(--brand)]">
                      {selected ? `${selected.ticker} · ${selected.periodLabel ?? "Último periodo"}` : "Escenario libre"}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[9px] font-bold uppercase",
                      manualMode
                        ? "bg-[var(--brand-soft)] text-[var(--brand)]"
                        : selected?.demo
                          ? "bg-amber-500/12 text-[var(--warning)]"
                          : "bg-emerald-500/12 text-[var(--positive)]",
                    )}
                  >
                    {manualMode ? "Manual" : selected?.demo ? "Demo" : "Live"}
                  </span>
                </div>
              </div>

              {selected && selected.warnings.length > 0 && (
                <div className="mb-3 space-y-1.5">
                  {selected.warnings.map((w) => (
                    <p key={w} className="flex gap-1.5 rounded-lg bg-amber-500/10 p-2 text-[10px] leading-4 text-[var(--warning)]">
                      <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                      {w}
                    </p>
                  ))}
                </div>
              )}

              {mode === "fcf" && (
                <div className="mb-3.5 grid grid-cols-2 rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] p-0.5">
                  {[false, true].map((value) => (
                    <button
                      key={String(value)}
                      type="button"
                      onClick={() => changeTotalMode(value)}
                      className={cn(
                        "rounded-md px-2 py-1.5 text-[11px] font-bold transition-colors",
                        totalMode === value ? "bg-[var(--brand)] text-white" : "text-[var(--muted)]",
                      )}
                    >
                      {value ? "FCF total" : "Por acción"}
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <NumericInput label="Precio actual" value={price} onChange={setPrice} suffix={currency} step={0.5} />
                <NumericInput
                  label={mode === "eps" ? "EPS inicial" : totalMode ? "FCF total (M)" : "FCF / acción"}
                  value={baseMetric}
                  onChange={setBaseMetric}
                  step={0.1}
                />
                <NumericInput label="Múltiplo actual" value={currentMultiple} onChange={setCurrentMultiple} suffix="x" step={0.5} />
                <NumericInput label="Horizonte" value={years} onChange={changeYears} suffix="años" />
                <NumericInput label="Dividendo anual" value={dividend} onChange={setDividend} step={0.1} />
                <NumericInput label="Crec. dividendo" value={Number((dividendGrowth * 100).toFixed(1))} onChange={(v) => setDividendGrowth(v / 100)} suffix="%" step={0.5} />
                <NumericInput label="Retención div." value={Number((withholdingTax * 100).toFixed(0))} onChange={(v) => setWithholdingTax(v / 100)} suffix="%" step={1} />
                <NumericInput label="Acciones posición" value={sharesOwned} onChange={setSharesOwned} suffix="acc." />
              </div>

              {mode === "fcf" && totalMode && (
                <div className="mt-3 grid grid-cols-2 gap-3 border-t border-[var(--line)] pt-3">
                  <NumericInput label="Acciones empresa" value={companyShares} onChange={setCompanyShares} suffix="M" />
                  <NumericInput
                    label="Var. acciones / año"
                    value={Number((shareChange * 100).toFixed(1))}
                    onChange={(v) => setShareChange(v / 100)}
                    suffix="%"
                    step={0.5}
                  />
                </div>
              )}

              {/* Stress Test Quick Presets */}
              <div className="mt-4 border-t border-[var(--line)] pt-3.5">
                <p className="mb-2 flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-[var(--warning)]">
                  <ShieldAlert size={13} />
                  Pruebas de estrés (anti-sesgo)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={applyStressHalfGrowth}
                    className="rounded-md border border-[var(--line-strong)] bg-[var(--surface-muted)] px-2.5 py-1 text-[10px] font-bold hover:border-[var(--warning)] hover:text-[var(--warning)]"
                  >
                    Crecimiento ÷ 2
                  </button>
                  <button
                    type="button"
                    onClick={applyStressMultipleCompression}
                    className="rounded-md border border-[var(--line-strong)] bg-[var(--surface-muted)] px-2.5 py-1 text-[10px] font-bold hover:border-[var(--negative)] hover:text-[var(--negative)]"
                  >
                    Múltiplo −25%
                  </button>
                  {selected && (
                    <button
                      type="button"
                      onClick={() => void loadCompany(selected.ticker)}
                      className="rounded-md border border-[var(--line)] px-2.5 py-1 text-[10px] font-bold text-[var(--muted)] hover:text-[var(--foreground)]"
                    >
                      Restaurar
                    </button>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-dashed border-[var(--line-strong)] p-5 text-center">
              <p className="text-xs leading-5 text-[var(--muted)]">
                Busca cualquier empresa demo (<strong>NOVA, HARV, VRTX, ORBT, CYCX</strong>) o live, o pulsa <strong>Modo manual</strong>.
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                {["NOVA", "HARV", "VRTX", "CYCX"].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => void loadCompany(t)}
                    className="num rounded-md bg-[var(--brand-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--brand)] hover:opacity-80"
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>

        {!calculationReady ? (
          <section className="panel grid min-h-[420px] place-items-center p-8 text-center">
            <div className="max-w-sm">
              <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand)]">
                <Building2 size={22} />
              </span>
              <h2 className="mt-4 text-lg font-bold">
                {selected ? "Completa los datos de partida" : "Elige una empresa para modelizar"}
              </h2>
              <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                Se requiere un precio actual, {mode === "eps" ? "EPS" : "FCF"} y múltiplo positivos para proyectar los escenarios.
              </p>
            </div>
          </section>
        ) : (
          <div className="min-w-0 space-y-5">
            {/* Inverse Mode Highlights */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="panel p-4">
                <p className="eyebrow">Retorno anual Base</p>
                <strong className={cn("num mt-1 block text-3xl font-extrabold", baseResult.annualizedReturn >= requiredReturn ? "positive" : baseResult.annualizedReturn < 0 ? "negative" : "")}>
                  {formatPercent(baseResult.annualizedReturn)}
                </strong>
                <p className="mt-1 text-[11px] text-[var(--muted)]">
                  Valor final: <span className="num font-semibold text-[var(--foreground)]">{formatCurrency(baseResult.finalValuePerShare, currency)}</span>
                </p>
              </div>
              <div className="panel p-4">
                <p className="eyebrow">Crecimiento necesario ({formatPercent(requiredReturn, 0)})</p>
                <strong className="num mt-1 block text-3xl font-extrabold text-[var(--brand)]">
                  {formatPercent(reqGrowth)}
                </strong>
                <p className="mt-1 text-[11px] text-[var(--muted)]">
                  anual con múltiplo de salida {scenarios[1].multiple.toFixed(1)}x
                </p>
              </div>
              <div className="panel p-4">
                <p className="eyebrow">Múltiplo necesario ({formatPercent(requiredReturn, 0)})</p>
                <strong className="num mt-1 block text-3xl font-extrabold text-[var(--accent)]">
                  {reqMultiple !== null ? `${reqMultiple.toFixed(1)}x` : "—"}
                </strong>
                <p className="mt-1 text-[11px] text-[var(--muted)]">
                  manteniendo tu crecimiento Base
                </p>
              </div>
            </div>

            {/* Scenarios Table + Year-by-year toggle */}
            <section className="panel overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] px-4 py-3">
                <div>
                  <p className="eyebrow">Escenarios</p>
                  <h2 className="mt-0.5 text-sm font-bold">Bear / Base / Bull</h2>
                </div>
                <div className="flex rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] p-0.5">
                  <button
                    type="button"
                    onClick={() => setYearByYear(false)}
                    className={cn("rounded-md px-2.5 py-1 text-[11px] font-bold", !yearByYear ? "bg-[var(--brand)] text-white" : "text-[var(--muted)]")}
                  >
                    CAGR fijo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setYearlyRates(Array.from({ length: safeYears }, (_, i) => yearlyRates[i] ?? scenarios[1].growth));
                      setYearByYear(true);
                    }}
                    className={cn("rounded-md px-2.5 py-1 text-[11px] font-bold", yearByYear ? "bg-[var(--brand)] text-white" : "text-[var(--muted)]")}
                  >
                    Año por año (Base)
                  </button>
                </div>
              </div>

              {yearByYear && (
                <div className="border-b border-[var(--line)] bg-[var(--brand-soft)]/30 px-4 py-3">
                  <p className="mb-2 text-[10.5px] font-bold uppercase tracking-wider text-[var(--brand)]">
                    Crecimiento anual editable del escenario Base
                  </p>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">
                    {Array.from({ length: safeYears }, (_, idx) => (
                      <label key={idx} className="block">
                        <span className="mb-1 block text-[10px] font-semibold text-[var(--muted)]">Año {idx + 1}</span>
                        <div className="relative">
                          <input
                            type="number"
                            step="1"
                            value={Number(((yearlyRates[idx] ?? 0) * 100).toFixed(1))}
                            onChange={(e) => {
                              const next = Number(e.target.value) / 100;
                              setYearlyRates((prev) => {
                                const copy = [...prev];
                                copy[idx] = next;
                                return copy;
                              });
                            }}
                            className="focus-ring num h-8 w-full rounded-md border border-[var(--line)] bg-[var(--surface)] px-2 pr-6 text-right text-xs font-bold"
                          />
                          <span className="pointer-events-none absolute right-2 top-2 text-[10px] text-[var(--muted)]">%</span>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="overflow-x-auto scrollbar-thin">
                <table className="w-full min-w-[740px] text-xs">
                  <thead>
                    <tr className="bg-[var(--surface-muted)]/80 text-[var(--muted)]">
                      <th className="px-4 py-2.5 text-left">Escenario</th>
                      <th className="px-3 py-2.5 text-right">Crec. anual</th>
                      <th className="px-3 py-2.5 text-right">Múlt. salida</th>
                      <th className="px-3 py-2.5 text-right">{mode === "eps" ? "EPS final" : "FCF/acc. final"}</th>
                      <th className="px-3 py-2.5 text-right">Valor final</th>
                      <th className="px-3 py-2.5 text-right">CAGR total</th>
                      <th className="px-4 py-2.5 text-right">Prob.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((result, index) => (
                      <tr key={result.name} className="border-t border-[var(--line)]">
                        <td className="px-4 py-3 font-bold">
                          <span
                            style={{ background: scenarioStyles[result.name as keyof typeof scenarioStyles] }}
                            className="mr-2 inline-block size-2 rounded-full"
                          />
                          {scenarioLabels[result.name as keyof typeof scenarioLabels]}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {result.name === "Base" && yearByYear ? (
                            <span className="num text-[11px] font-bold text-[var(--brand)]">
                              {formatPercent(result.attribution.fundamentalCagr)} eq.
                            </span>
                          ) : (
                            <>
                              <input
                                aria-label={`${result.name} crecimiento`}
                                className="num w-16 rounded border border-[var(--line)] bg-[var(--surface-muted)] px-1.5 py-1 text-right font-semibold"
                                type="number"
                                step="0.5"
                                value={Number((scenarios[index].growth * 100).toFixed(1))}
                                onChange={(e) => setScenarios((items) => items.map((item, i) => (i === index ? { ...item, growth: Number(e.target.value) / 100 } : item)))}
                              />%
                            </>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <input
                            aria-label={`${result.name} múltiplo`}
                            className="num w-14 rounded border border-[var(--line)] bg-[var(--surface-muted)] px-1.5 py-1 text-right font-semibold"
                            type="number"
                            step="0.5"
                            value={Number(scenarios[index].multiple.toFixed(1))}
                            onChange={(e) => setScenarios((items) => items.map((item, i) => (i === index ? { ...item, multiple: Number(e.target.value) } : item)))}
                          />x
                        </td>
                        <td className="num px-3 py-3 text-right">{result.finalMetricPerShare.toFixed(2)}</td>
                        <td className="num px-3 py-3 text-right font-bold">{formatCurrency(result.finalValuePerShare, currency)}</td>
                        <td className={cn("num px-3 py-3 text-right font-bold", result.annualizedReturn >= requiredReturn ? "positive" : result.annualizedReturn < 0 ? "negative" : "")}>
                          {formatPercent(result.annualizedReturn)}
                        </td>
                        <td className="px-4 py-2 text-right">
                          <input
                            aria-label={`${result.name} probabilidad`}
                            className="num w-14 rounded border border-[var(--line)] bg-[var(--surface-muted)] px-1.5 py-1 text-right"
                            type="number"
                            step="5"
                            value={Math.round(scenarios[index].probability * 100)}
                            onChange={(e) => setScenarios((items) => items.map((item, i) => (i === index ? { ...item, probability: Number(e.target.value) / 100 } : item)))}
                          />%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {Math.abs(probabilitySum - 1) > 0.0001 && (
                <p className="flex items-center gap-2 border-t border-[var(--line)] bg-rose-500/10 px-4 py-2 text-xs text-[var(--negative)]">
                  <AlertTriangle size={13} />
                  Las probabilidades deben sumar exactamente 100%.
                </p>
              )}
            </section>

            {/* Scenario Path + Return Attribution */}
            <div className="grid gap-5 lg:grid-cols-2">
              <section className="panel p-4">
                <div className="mb-3">
                  <p className="eyebrow">Trayectoria por escenario</p>
                  <h2 className="mt-0.5 text-sm font-bold">Valor por acción (convergencia lineal)</h2>
                </div>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={evolution} margin={{ left: -12, right: 8 }}>
                      <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="year" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} tickFormatter={(v: number) => `A${v}`} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} />
                      <Tooltip contentStyle={{ background: "var(--surface-raised)", border: "1px solid var(--line-strong)", borderRadius: 10, fontSize: 12 }} />
                      {scenarios.map((scenario) => (
                        <Line
                          key={scenario.name}
                          type="monotone"
                          dataKey={scenario.name}
                          stroke={scenarioStyles[scenario.name]}
                          strokeWidth={scenario.name === "Base" ? 2.6 : 1.7}
                          dot={false}
                        />
                      ))}
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </section>

              <section className="panel p-4">
                <div className="mb-3">
                  <p className="eyebrow">Descomposición del retorno · Escenario Base</p>
                  <h2 className="mt-0.5 text-sm font-bold">¿De dónde viene la rentabilidad anual?</h2>
                </div>
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={attributionData} layout="vertical" margin={{ left: 10, right: 20 }}>
                      <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} tickFormatter={(v: number) => `${v}%`} />
                      <YAxis type="category" dataKey="name" width={72} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "var(--foreground)" }} />
                      <ReferenceLine x={0} stroke="var(--line-strong)" />
                      <Tooltip contentStyle={{ background: "var(--surface-raised)", border: "1px solid var(--line-strong)", borderRadius: 10, fontSize: 12 }} formatter={(v) => [`${v}% / año`, "Contribución"]} />
                      <Bar dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={22}>
                        {attributionData.map((entry) => (
                          <Cell key={entry.name} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="mt-2 text-[10px] leading-4 text-[var(--muted)]">
                  {totalMode && mode === "fcf"
                    ? "En modo FCF total se separa crecimiento operativo y efecto neto de recompras/dilución."
                    : "En modo por acción, las recompras ya están incluidas en el crecimiento del EPS/FCF por acción (sin doble conteo)."}
                </p>
              </section>
            </div>
          </div>
        )}
      </div>

      {calculationReady && (
        <div className="mb-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_370px]">
          <section className="panel min-w-0 overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
              <div>
                <p className="eyebrow">Matriz de sensibilidad</p>
                <h2 className="mt-0.5 text-sm font-bold">CAGR anual según crecimiento y múltiplo de salida</h2>
              </div>
              <Button onClick={exportSensitivityCsv}>
                <Download size={13} />
                CSV
              </Button>
            </div>
            <div className="overflow-x-auto p-4 scrollbar-thin">
              <table className="w-full min-w-[540px] text-xs">
                <thead>
                  <tr>
                    <th className="p-2 text-left text-[var(--muted)]">Crec. ↓ / Múlt. →</th>
                    {sensitivityMultiples.map((multiple) => (
                      <th key={multiple} className="num p-2 text-right">{multiple.toFixed(1)}x</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sensitivity.map((row, rowIndex) => (
                    <tr key={row.growthRate}>
                      <th className="num border-t border-[var(--line)] p-2 text-left">{formatPercent(row.growthRate)}</th>
                      {row.values.map((value, colIndex) => (
                        <td
                          key={colIndex}
                          className={cn(
                            "num border-t border-[var(--line)] p-2 text-right font-semibold",
                            value.annualizedReturn < 0 && "bg-rose-500/12 text-[var(--negative)]",
                            value.annualizedReturn >= requiredReturn && "bg-emerald-500/12 text-[var(--positive)]",
                            rowIndex === 2 && colIndex === 2 && "outline outline-2 outline-[var(--brand)]",
                          )}
                        >
                          {formatPercent(value.annualizedReturn)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel p-5">
            <div className="mb-4 flex items-center gap-2">
              <Target size={16} className="text-[var(--brand)]" />
              <div>
                <p className="eyebrow">Coste de oportunidad</p>
                <h2 className="mt-0.5 text-sm font-bold">Precio máximo de compra</h2>
              </div>
            </div>
            <NumericInput
              label="Rentabilidad anual objetivo"
              value={Number((requiredReturn * 100).toFixed(1))}
              onChange={(value) => setRequiredReturn(Math.max(-0.5, value / 100))}
              suffix="%"
              step={1}
            />
            <div className="my-4 rounded-xl border border-[var(--brand)]/30 bg-[var(--brand-soft)] p-4">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--brand)]">
                Precio máximo hoy (Base)
              </p>
              <strong className="num mt-1 block text-3xl font-extrabold text-[var(--brand)]">
                {maxPrice !== null ? formatCurrency(maxPrice, currency) : "—"}
              </strong>
              <p className="mt-1 text-[10.5px] text-[var(--muted)]">
                Valor ponderado esperado: <span className="num font-bold text-[var(--foreground)]">{expected ? formatCurrency(expected.finalValuePerShare, currency) : "—"}</span> ({expected ? formatPercent(expected.annualizedReturn) : "—"} CAGR)
              </p>
            </div>
            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-[var(--muted)]">Precio actual</dt>
                <dd className="num font-bold">{formatCurrency(price, currency)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--muted)]">Descuento / Prima vs máx.</dt>
                <dd className={cn("num font-bold", maxPrice !== null && maxPrice >= price ? "positive" : "negative")}>
                  {maxPrice !== null && maxPrice > 0 ? formatSignedPercent(price / maxPrice - 1) : "—"}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--muted)]">Valor de la posición ({sharesOwned})</dt>
                <dd className="num font-bold">{formatCurrency(baseResult.positionValue, currency, 0)}</dd>
              </div>
            </dl>
          </section>
        </div>
      )}

      <p className="flex max-w-4xl gap-2 text-[10.5px] leading-4 text-[var(--muted)]">
        <Info size={13} className="mt-0.5 shrink-0" />
        Herramienta analítica ilustrativa, no constituye recomendación de inversión. Las proyecciones no garantizan resultados futuros y los múltiplos pueden contraerse.
      </p>
    </div>
  );
}
