"use client";

import { useTranslate } from "@/lib/i18n/language";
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
  BookmarkCheck,
  Check,
  Download,
  Edit3,
  LoaderCircle,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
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
import { useUserWorkspace, workspaceActions } from "@/lib/storage/user-workspace";
import { formatCurrency, formatPercent, formatSignedPercent } from "@/lib/formatting/numbers";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { CalculatorCompanyPreset } from "@/types/calculator";
import type { CompanySearchResult } from "@/types/financial";

type ComplexityMode = "simple" | "advanced";
type OutputTab = "summary" | "sensitivity" | "scenarios";

type Scenario = {
  name: "Bear" | "Base" | "Bull";
  growth: number;
  multiple: number;
  probability: number;
};

const scenarioStyles = { Bear: "#f43f5e", Base: "#4f8dff", Bull: "#10b981" };
const scenarioLabels = { Bear: "Pesimista", Base: "Base", Bull: "Optimista" };

function initialScenarios(growth: number, multiple: number): Scenario[] {
  const g = Math.max(-0.25, Math.min(0.45, growth));
  return [
    { name: "Bear", growth: g - 0.04, multiple: Math.max(4, multiple - 4), probability: 0.25 },
    { name: "Base", growth: g, multiple, probability: 0.5 },
    { name: "Bull", growth: g + 0.04, multiple: multiple + 4, probability: 0.25 },
  ];
}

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
        <span className="num rounded-md bg-[var(--surface-muted)] px-2 py-0.5 text-xs font-extrabold text-[var(--foreground)]">
          {tr(display)}
        </span>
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

function CompactInput({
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
          value={Number.isFinite(value) ? value : 0}
          step={step}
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

export function ReturnCalculator({ mode }: { mode: "eps" | "fcf" }) {
  const tr = useTranslate();
  const workspace = useUserWorkspace();
  const searchParams = useSearchParams();
  const initialTicker = searchParams.get("ticker")?.trim().toUpperCase() ?? "GOOGL";

  const [complexity, setComplexity] = useState<ComplexityMode>(workspace.settings.defaultCalculatorMode);
  const [outputTab, setOutputTab] = useState<OutputTab>("summary");
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<CompanySearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<CalculatorCompanyPreset | null>(null);
  const [savedFv, setSavedFv] = useState(false);

  const [price, setPrice] = useState(96.4);
  const [baseMetric, setBaseMetric] = useState(3.2);
  const [currentMultiple, setCurrentMultiple] = useState(25);
  const [years, setYears] = useState(5);
  const [simpleGrowth, setSimpleGrowth] = useState(0.16);
  const [simpleExitMultiple, setSimpleExitMultiple] = useState(24);
  const [requiredReturn, setRequiredReturn] = useState(workspace.settings.targetAnnualReturn);

  // Advanced-only controls
  const [dividend, setDividend] = useState(0);
  const [dividendGrowth, setDividendGrowth] = useState(0.03);
  const [withholdingTax, setWithholdingTax] = useState(0);
  const [sharesOwned, setSharesOwned] = useState(100);
  const [totalMode, setTotalMode] = useState(false);
  const [companyShares, setCompanyShares] = useState(142);
  const [shareChange, setShareChange] = useState(0);
  const [scenarios, setScenarios] = useState<Scenario[]>(initialScenarios(0.16, 24));
  const [yearByYear, setYearByYear] = useState(false);
  const [yearlyRates, setYearlyRates] = useState<number[]>([0.16, 0.15, 0.14, 0.13, 0.12]);

  const loadCompany = useCallback(async (ticker: string) => {
    setLoading(true);
    setSearchResults([]);
    setSavedFv(false);
    try {
      const response = await fetch(`/api/calculator-preset?mode=${mode}&ticker=${encodeURIComponent(ticker)}`);
      const payload = await response.json() as CalculatorCompanyPreset | { error?: string };
      if (!response.ok || !("ticker" in payload)) return;
      const metric = payload.baseMetric && payload.baseMetric > 0 ? payload.baseMetric : 1;
      const mult = payload.currentMultiple && payload.currentMultiple > 0 ? payload.currentMultiple : 18;
      const g = Math.max(-0.15, Math.min(0.4, payload.expectedGrowth ?? 0.12));
      setSelected(payload);
      setPrice(payload.price || 1);
      setBaseMetric(metric);
      setCurrentMultiple(mult);
      setSimpleGrowth(Number(g.toFixed(3)));
      setSimpleExitMultiple(Math.max(6, Math.round(Math.min(35, mult))));
      setCompanyShares(payload.companyShares ?? 100);
      setShareChange(payload.annualShareChange ?? 0);
      setTotalMode(false);
      setDividend(0);
      setScenarios(initialScenarios(g, Math.round(mult)));
      setYearlyRates(Array.from({ length: 5 }, (_, i) => Number((g - i * 0.01).toFixed(3))));
      setQuery("");
    } finally {
      setLoading(false);
    }
  }, [mode]);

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
        if (res.ok) setSearchResults(await res.json() as CompanySearchResult[]);
      } catch {
        if (!controller.signal.aborted) setSearchResults([]);
      }
    }, 180);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [query]);

  function activateManual() {
    setSelected(null);
    setPrice(250);
    setBaseMetric(10);
    setCurrentMultiple(25);
    setSimpleGrowth(0.2);
    setSimpleExitMultiple(25);
    setYears(3);
    setScenarios([
      { name: "Bear", growth: 0.15, multiple: 20, probability: 0.25 },
      { name: "Base", growth: 0.28, multiple: 25, probability: 0.5 },
      { name: "Bull", growth: 0.35, multiple: 30, probability: 0.25 },
    ]);
    setYearlyRates([0.3, 0.3, 0.25]);
  }

  function changeComplexity(next: ComplexityMode) {
    setComplexity(next);
    if (next === "simple" && outputTab === "scenarios") setOutputTab("summary");
    if (next === "advanced") {
      setScenarios((prev) => [
        prev[0],
        { ...prev[1], growth: simpleGrowth, multiple: simpleExitMultiple },
        prev[2],
      ]);
    }
  }

  function changeYears(nextRaw: number) {
    const next = Math.max(1, Math.min(10, Math.trunc(nextRaw) || 1));
    setYears(next);
    setYearlyRates((prev) => Array.from({ length: next }, (_, idx) => prev[idx] ?? simpleGrowth));
  }

  const safeYears = Math.max(1, Math.min(10, Math.trunc(years) || 1));
  const isAdvanced = complexity === "advanced";
  const safePrice = price > 0 ? price : 1;
  const safeMetric = baseMetric > 0 ? baseMetric : 0.01;
  const safeCurrentMultiple = currentMultiple > 0 ? currentMultiple : 15;

  const common = useMemo(() => ({
    currentPrice: safePrice,
    baseMetric: safeMetric,
    currentMultiple: safeCurrentMultiple,
    years: safeYears,
    annualDividend: isAdvanced ? dividend : 0,
    dividendGrowth: isAdvanced ? dividendGrowth : 0,
    withholdingTax: isAdvanced ? withholdingTax : 0,
    sharesOwned,
    requiredReturn,
    totalMetricMode: isAdvanced && mode === "fcf" && totalMode,
    applyShareChangeInPerShareMode: isAdvanced && !(mode === "fcf" && totalMode) && shareChange !== 0,
    currentCompanyShares: companyShares > 0 ? companyShares : 100,
    annualShareChange: isAdvanced ? shareChange : 0,
  }), [safePrice, safeMetric, safeCurrentMultiple, safeYears, isAdvanced, dividend, dividendGrowth, withholdingTax, sharesOwned, requiredReturn, mode, totalMode, shareChange, companyShares]);

  const activeScenarios = useMemo(
    () => (isAdvanced
      ? scenarios
      : [
        { name: "Bear" as const, growth: simpleGrowth - 0.04, multiple: Math.max(4, simpleExitMultiple - 4), probability: 0.25 },
        { name: "Base" as const, growth: simpleGrowth, multiple: simpleExitMultiple, probability: 0.5 },
        { name: "Bull" as const, growth: simpleGrowth + 0.04, multiple: simpleExitMultiple + 4, probability: 0.25 },
      ]),
    [isAdvanced, scenarios, simpleGrowth, simpleExitMultiple],
  );

  const results = useMemo(
    () => activeScenarios.map((scenario) => calculateReturnScenario({
      ...common,
      name: scenario.name,
      growthRate: scenario.growth,
      annualGrowthRates: isAdvanced && scenario.name === "Base" && yearByYear ? yearlyRates.slice(0, safeYears) : undefined,
      exitMultiple: scenario.multiple,
      probability: scenario.probability,
    })),
    [common, activeScenarios, isAdvanced, yearByYear, yearlyRates, safeYears],
  );

  const baseResult = results[1];
  const expected = probabilityWeightedResult(results);
  const maxPrice = maximumPurchasePrice(baseResult.finalValuePerShare, requiredReturn, safeYears);
  const reqGrowth = impliedGrowthForTargetReturn({ ...common, exitMultiple: activeScenarios[1].multiple }, requiredReturn);
  const reqMultiple = impliedMultipleForTargetReturn({
    ...common,
    growthRate: activeScenarios[1].growth,
    annualGrowthRates: isAdvanced && yearByYear ? yearlyRates.slice(0, safeYears) : undefined,
  }, requiredReturn);

  const evolution = Array.from({ length: safeYears + 1 }, (_, year) => {
    const point: Record<string, number> = { year };
    activeScenarios.forEach((scenario) => {
      if (year === 0) {
        point[scenario.name] = safePrice;
        return;
      }
      const partial = calculateReturnScenario({
        ...common,
        years: year,
        name: scenario.name,
        growthRate: scenario.growth,
        annualGrowthRates: isAdvanced && scenario.name === "Base" && yearByYear ? yearlyRates.slice(0, year) : undefined,
        exitMultiple: safeCurrentMultiple + (scenario.multiple - safeCurrentMultiple) * (year / safeYears),
        probability: scenario.probability,
      });
      point[scenario.name] = Number(partial.finalValuePerShare.toFixed(2));
    });
    return point;
  });

  const sensitivityGrowth = Array.from({ length: 5 }, (_, i) => baseResult.attribution.fundamentalCagr + (i - 2) * 0.03);
  const sensitivityMultiples = Array.from({ length: 5 }, (_, i) => Math.max(2, activeScenarios[1].multiple + (i - 2) * 2.5));
  const sensitivity = createSensitivity({ ...common, probability: 1 }, sensitivityGrowth, sensitivityMultiples);

  const attributionData = [
    { name: tr("Negocio"), value: Number((baseResult.attribution.fundamentalCagr * 100).toFixed(1)), fill: "#3b82f6" },
    ...(isAdvanced && shareChange !== 0
      ? [{ name: "Acciones", value: Number((baseResult.attribution.shareCountCagr * 100).toFixed(1)), fill: "#22d3ee" }]
      : []),
    { name: tr("Múltiplo"), value: Number((baseResult.attribution.multipleCagr * 100).toFixed(1)), fill: "#f59e0b" },
    ...(isAdvanced && dividend > 0
      ? [{ name: "Dividendos", value: Number((baseResult.attribution.dividendContribution * 100).toFixed(1)), fill: "#10b981" }]
      : []),
  ];

  const currency = selected?.currency ?? "USD";
  const hitsTarget = baseResult.annualizedReturn >= requiredReturn;
  const probabilitySum = scenarios.reduce((s, item) => s + item.probability, 0);

  function saveFairValue() {
    if (!selected || maxPrice === null) return;
    const fairVal = baseResult.finalValuePerShare / (1 + 0.1) ** safeYears;
    workspaceActions.upsertFairValue(
      selected.ticker,
      fairVal,
      maxPrice,
      `${mode.toUpperCase()} · ${safeYears}A · objetivo ${formatPercent(requiredReturn, 0)}`,
    );
    setSavedFv(true);
    window.setTimeout(() => setSavedFv(false), 2600);
  }

  function exportCsv() {
    const header = ["Crecimiento \\ Múltiplo", ...sensitivityMultiples.map((m) => `${m.toFixed(1)}x`)].join(",");
    const lines = sensitivity.map((row) => [
      `${(row.growthRate * 100).toFixed(1)}%`,
      ...row.values.map((v) => `${(v.annualizedReturn * 100).toFixed(2)}%`),
    ].join(","));
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `vericap-${mode}-sensibilidad-${selected?.ticker ?? "manual"}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="page">
      {/* Header + Simple/Advanced Toggle */}
      <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="eyebrow">{tr("Valoración futura")}</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            {tr(mode === "eps" ? "Retorno EPS" : "Retorno Free Cash Flow")}
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {tr(isAdvanced
              ? "Control completo: año por año, recompras/dilución, dividendos y escenarios."
              : "Empieza rápido con 5 variables claras o cambia a Avanzado para afinar cada detalle.")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] p-1">
            <button
              type="button"
              onClick={() => changeComplexity("simple")}
              className={cn(
                "focus-ring inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all",
                !isAdvanced ? "bg-[var(--brand)] text-white shadow-sm" : "text-[var(--muted)] hover:text-[var(--foreground)]",
              )}
            >
              <Sparkles size={13} />
              {tr("Simple")}
            </button>
            <button
              type="button"
              onClick={() => changeComplexity("advanced")}
              className={cn(
                "focus-ring inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all",
                isAdvanced ? "bg-gradient-to-r from-[#3b82f6] to-[#8b5cf6] text-white shadow-sm" : "text-[var(--muted)] hover:text-[var(--foreground)]",
              )}
            >
              <SlidersHorizontal size={13} />
              {tr("Avanzado")}
            </button>
          </div>
          <Button onClick={activateManual}>
            <Edit3 size={14} />
            {tr("Manual")}
          </Button>
        </div>
      </div>

      {/* Main 2-column Workspace */}
      <div className="grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
        {/* LEFT: Clean Inputs Panel */}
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
            {query.trim() && searchResults.length > 0 && (
              <div className="absolute left-0 right-0 top-10 z-30 max-h-60 overflow-y-auto rounded-xl border border-[var(--line-strong)] bg-[var(--surface-raised)] shadow-2xl scrollbar-thin">
                {searchResults.map((c) => (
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

          <div className="mb-4 flex flex-wrap items-center gap-1.5">
            {["GOOGL", "META", "NVDA", "TSM", "ORCL", "MSFT"].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => void loadCompany(t)}
                className={cn(
                  "num rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors",
                  selected?.ticker === t
                    ? "bg-[var(--brand)] text-white"
                    : "bg-[var(--surface-muted)] text-[var(--muted)] hover:text-[var(--foreground)]",
                )}
              >
                {tr(t)}
              </button>
            ))}
          </div>

          {!isAdvanced ? (
            /* SIMPLE MODE: Just 5 calm, tactile controls */
            <div className="space-y-5 border-t border-[var(--line)] pt-4">
              <div className="grid grid-cols-2 gap-3">
                <CompactInput label="Precio actual" value={price} onChange={setPrice} suffix={currency} step={0.5} />
                <CompactInput
                  label={mode === "eps" ? "EPS base" : "FCF / acción"}
                  value={baseMetric}
                  onChange={setBaseMetric}
                  step={0.1}
                />
              </div>

              <SliderInput
                label={mode === "eps" ? "Crecimiento anual EPS" : "Crecimiento anual FCF"}
                value={simpleGrowth * 100}
                onChange={(v) => setSimpleGrowth(v / 100)}
                min={-10}
                max={40}
                step={0.5}
                display={`${simpleGrowth >= 0 ? "+" : ""}${(simpleGrowth * 100).toFixed(1)}%`}
              />

              <SliderInput
                label={mode === "eps" ? "P/E de salida" : "P/FCF de salida"}
                value={simpleExitMultiple}
                onChange={setSimpleExitMultiple}
                min={5}
                max={45}
                step={0.5}
                display={`${simpleExitMultiple.toFixed(1)}x`}
              />

              <SliderInput
                label="Horizonte temporal"
                value={safeYears}
                onChange={changeYears}
                min={1}
                max={10}
                step={1}
                display={`${safeYears} ${safeYears === 1 ? "año" : "años"}`}
              />

              <div className="rounded-xl bg-[var(--surface-muted)]/70 p-3 text-[11px] text-[var(--muted)]">
                {tr("¿Quieres añadir")} <strong className="text-[var(--foreground)]">{tr("recompras, dividendos o año por año")}</strong>{tr("? Cambia a modo")} <strong className="text-[var(--brand)]">{tr("Avanzado")}</strong> {tr("arriba.")}
              </div>
            </div>
          ) : (
            /* ADVANCED MODE: Full granular control */
            <div className="space-y-4 border-t border-[var(--line)] pt-4">
              {mode === "fcf" && (
                <div className="grid grid-cols-2 rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] p-0.5">
                  {[false, true].map((val) => (
                    <button
                      key={String(val)}
                      type="button"
                      onClick={() => {
                        if (val === totalMode) return;
                        if (val) setBaseMetric(Number((baseMetric * companyShares).toFixed(2)));
                        else setBaseMetric(Number((baseMetric / Math.max(1, companyShares)).toFixed(4)));
                        setTotalMode(val);
                      }}
                      className={cn("rounded-md py-1.5 text-[11px] font-bold", totalMode === val ? "bg-[var(--brand)] text-white" : "text-[var(--muted)]")}
                    >
                      {tr(val ? "FCF total" : "Por acción")}
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <CompactInput label="Precio actual" value={price} onChange={setPrice} suffix={currency} step={0.5} />
                <CompactInput label={mode === "eps" ? "EPS base" : totalMode ? "FCF total (M)" : "FCF / acc."} value={baseMetric} onChange={setBaseMetric} step={0.1} />
                <CompactInput label="Múltiplo actual" value={currentMultiple} onChange={setCurrentMultiple} suffix="x" step={0.5} />
                <CompactInput label="Horizonte" value={years} onChange={changeYears} suffix="años" />
                <CompactInput
                  label="Var. acciones / año"
                  value={Number((shareChange * 100).toFixed(1))}
                  onChange={(v) => setShareChange(v / 100)}
                  suffix="%"
                  step={0.5}
                />
                <CompactInput
                  label="Objetivo anual"
                  value={Number((requiredReturn * 100).toFixed(1))}
                  onChange={(v) => setRequiredReturn(Math.max(0.01, v / 100))}
                  suffix="%"
                  step={1}
                />
                <CompactInput label="Dividendo anual" value={dividend} onChange={setDividend} step={0.1} />
                <CompactInput
                  label="Crec. dividendo"
                  value={Number((dividendGrowth * 100).toFixed(1))}
                  onChange={(v) => setDividendGrowth(v / 100)}
                  suffix="%"
                  step={0.5}
                />
                <CompactInput
                  label="Retención div."
                  value={Number((withholdingTax * 100).toFixed(0))}
                  onChange={(v) => setWithholdingTax(v / 100)}
                  suffix="%"
                />
                <CompactInput label="Acciones propias" value={sharesOwned} onChange={setSharesOwned} suffix="acc." />
              </div>

              {mode === "fcf" && totalMode && (
                <CompactInput label="Acciones diluidas totales (M)" value={companyShares} onChange={setCompanyShares} suffix="M" />
              )}

              <p className="text-[10px] leading-4 text-[var(--muted)]">
                {tr("Var. acciones negativa (ej.")} <span className="num font-bold text-[var(--positive)]">-3%</span>{tr(") simula recompras netas; positiva simula dilución.")}
              </p>

              {/* Year-by-year option */}
              <div className="border-t border-[var(--line)] pt-3">
                <label className="mb-2 flex cursor-pointer items-center justify-between text-xs font-bold">
                  <span>{tr("Crecimiento año por año (Base)")}</span>
                  <input
                    type="checkbox"
                    checked={yearByYear}
                    onChange={(e) => setYearByYear(e.target.checked)}
                    className="accent-[var(--brand)]"
                  />
                </label>
                {yearByYear && (
                  <div className="grid grid-cols-5 gap-1.5">
                    {Array.from({ length: safeYears }, (_, i) => (
                      <label key={i} className="block text-center">
                        <span className="text-[9px] text-[var(--muted)]">{tr("A")}{tr(i + 1)}</span>
                        <input
                          type="number"
                          step="1"
                          value={Number(((yearlyRates[i] ?? 0) * 100).toFixed(0))}
                          onChange={(e) => setYearlyRates((prev) => {
                            const next = Array.from({ length: safeYears }, (_, idx) => prev[idx] ?? 0.1);
                            next[i] = Number(e.target.value) / 100;
                            return next;
                          })}
                          className="focus-ring num h-8 w-full rounded border border-[var(--line)] bg-[var(--surface-muted)] px-1 text-center text-[11px] font-bold"
                        />
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </aside>

        {/* RIGHT: Hero Outcome + Clean Tabbed Details */}
        <div className="min-w-0 space-y-5">
          {/* Hero Card */}
          <section className="panel-hero p-6">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="eyebrow">
                    {tr(selected ? `${selected.ticker} · ${selected.name}` : "Escenario manual")}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                      hitsTarget
                        ? "bg-emerald-500/15 text-[var(--positive)]"
                        : baseResult.annualizedReturn >= 0.08
                          ? "bg-amber-500/15 text-[var(--warning)]"
                          : "bg-rose-500/15 text-[var(--negative)]",
                    )}
                  >
                    {tr(hitsTarget
                      ? `Supera tu ${formatPercent(requiredReturn, 0)}`
                      : baseResult.annualizedReturn >= 0.08
                        ? "Rentabilidad moderada"
                        : "Por debajo de tu objetivo")}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-baseline gap-4">
                  <strong
                    className={cn(
                      "num text-5xl font-extrabold tracking-tight",
                      hitsTarget ? "positive" : baseResult.annualizedReturn < 0 ? "negative" : "text-[var(--foreground)]",
                    )}
                  >
                    {formatPercent(baseResult.annualizedReturn)}
                  </strong>
                  <span className="text-sm font-semibold text-[var(--muted)]">
                    {tr("anualizado a")} {tr(safeYears)} {tr(safeYears === 1 ? "año" : "años")}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-6 text-xs">
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">{tr("Valor final estimado")}</span>
                    <strong className="num text-base font-extrabold">{formatCurrency(baseResult.finalValuePerShare, currency)}</strong>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">{tr("Retorno total")}</span>
                    <strong className={cn("num text-base font-extrabold", baseResult.totalReturn >= 0 ? "positive" : "negative")}>
                      {formatSignedPercent(baseResult.totalReturn)}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">{tr("Precio máx. (")}{formatPercent(requiredReturn, 0)})</span>
                    <strong className="num text-base font-extrabold text-[var(--brand)]">
                      {tr(maxPrice !== null ? formatCurrency(maxPrice, currency) : "—")}
                    </strong>
                  </div>
                </div>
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
          </section>

          {/* Clean Output Tabs */}
          <div className="flex flex-wrap gap-1 border-b border-[var(--line)]">
            {([
              ["summary", "Trayectoria y desglose"],
              ["sensitivity", "Sensibilidad 5×5"],
              ...(isAdvanced ? [["scenarios", "Escenarios y estrés"]] : []),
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

          {outputTab === "summary" && (
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
              <section className="panel p-5">
                <p className="eyebrow">{tr("Evolución por escenario")}</p>
                <h2 className="mt-0.5 mb-3 text-sm font-bold">{tr("Precio estimado por acción")}</h2>
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={evolution} margin={{ left: -12, right: 10 }}>
                      <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="year" tickFormatter={(v: number) => `${tr("Año")} ${v}`} axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} />
                      <Tooltip contentStyle={{ background: "var(--surface-raised)", border: "1px solid var(--line-strong)", borderRadius: 10, fontSize: 12 }} />
                      {activeScenarios.map((s) => (
                        <Line key={s.name} type="monotone" dataKey={s.name} stroke={scenarioStyles[s.name]} strokeWidth={s.name === "Base" ? 3 : 1.7} dot={false} />
                      ))}
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </section>

              <section className="panel flex flex-col justify-between p-5">
                <div>
                  <p className="eyebrow">{tr("Origen de tu rentabilidad")}</p>
                  <h2 className="mt-0.5 mb-3 text-sm font-bold">{tr("Descomposición anual (Base)")}</h2>
                  <div className="h-36">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={attributionData} layout="vertical" margin={{ left: 6, right: 18 }}>
                        <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" horizontal={false} />
                        <XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} tickFormatter={(v: number) => `${v}%`} />
                        <YAxis type="category" dataKey="name" width={72} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "var(--foreground)" }} />
                        <ReferenceLine x={0} stroke="var(--line-strong)" />
                        <Tooltip
                          contentStyle={{ background: "var(--surface-raised)", border: "1px solid var(--line-strong)", borderRadius: 10, fontSize: 12, color: "var(--foreground)" }}
                          labelStyle={{ color: "var(--muted)", fontWeight: 600 }}
                          itemStyle={{ color: "var(--foreground)", fontWeight: 600 }}
                          formatter={(v) => [`${v}% / año`, "Aporte"]}
                        />
                        <Bar dataKey="value" radius={[0, 5, 5, 0]} maxBarSize={20}>
                          {attributionData.map((entry) => (
                            <Cell key={entry.name} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[var(--line)] pt-3.5 text-xs">
                  <div className="rounded-lg bg-[var(--surface-muted)] p-2.5">
                    <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-[var(--muted)]">
                      <Target size={11} className="text-[var(--brand)]" />
                      {tr("Crec. para")} {formatPercent(requiredReturn, 0)}
                    </span>
                    <strong className="num mt-0.5 block text-sm font-extrabold text-[var(--brand)]">{formatPercent(reqGrowth)}</strong>
                  </div>
                  <div className="rounded-lg bg-[var(--surface-muted)] p-2.5">
                    <span className="block text-[10px] font-bold uppercase text-[var(--muted)]">{tr("Múltiplo para")} {formatPercent(requiredReturn, 0)}</span>
                    <strong className="num mt-0.5 block text-sm font-extrabold text-[var(--accent)]">
                      {tr(reqMultiple !== null ? `${reqMultiple.toFixed(1)}x` : "—")}
                    </strong>
                  </div>
                </div>
              </section>
            </div>
          )}

          {outputTab === "sensitivity" && (
            <section className="panel overflow-hidden">
              <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-3.5">
                <div>
                  <p className="eyebrow">{tr("Matriz de sensibilidad")}</p>
                  <h2 className="mt-0.5 text-sm font-bold">{tr("Rentabilidad anual según crecimiento y múltiplo de salida")}</h2>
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
                      <th className="p-2.5 text-left text-[var(--muted)]">{tr("Crec. ↓ / Múlt. →")}</th>
                      {sensitivityMultiples.map((m) => (
                        <th key={m} className="num p-2.5 text-right">{m.toFixed(1)}{tr("x")}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {sensitivity.map((row, rowIndex) => (
                      <tr key={row.growthRate}>
                        <th className="num border-t border-[var(--line)] p-2.5 text-left">{formatPercent(row.growthRate)}</th>
                        {row.values.map((val, colIndex) => (
                          <td
                            key={colIndex}
                            className={cn(
                              "num border-t border-[var(--line)] p-2.5 text-right font-bold",
                              val.annualizedReturn < 0 && "bg-rose-500/12 text-[var(--negative)]",
                              val.annualizedReturn >= requiredReturn && "bg-emerald-500/15 text-[var(--positive)]",
                              rowIndex === 2 && colIndex === 2 && "outline outline-2 outline-[var(--brand)]",
                            )}
                          >
                            {formatPercent(val.annualizedReturn)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {outputTab === "scenarios" && isAdvanced && (
            <section className="panel overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] px-5 py-3.5">
                <div>
                  <p className="eyebrow">{tr("Bear / Base / Bull")}</p>
                  <h2 className="mt-0.5 text-sm font-bold">
                    {tr("Resultado ponderado:")}{tr(" ")}
                    <span className="num text-[var(--brand)]">{tr(expected ? formatCurrency(expected.finalValuePerShare, currency) : "—")}</span>
                    {tr(" ")}({tr(expected ? formatPercent(expected.annualizedReturn) : "—")})
                  </h2>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setScenarios((items) => items.map((s) => ({ ...s, growth: s.growth / 2 })));
                      setYearlyRates((r) => r.map((x) => x / 2));
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--line-strong)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-[11px] font-bold hover:border-[var(--warning)] hover:text-[var(--warning)]"
                  >
                    <ShieldAlert size={12} />
                    {tr("Crecimiento ÷ 2")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setScenarios((items) => items.map((s) => ({ ...s, multiple: Math.max(2, s.multiple * 0.75) })))}
                    className="rounded-lg border border-[var(--line-strong)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-[11px] font-bold hover:border-[var(--negative)] hover:text-[var(--negative)]"
                  >
                    {tr("Múltiplo −25%")}
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto scrollbar-thin">
                <table className="w-full min-w-[680px] text-xs">
                  <thead>
                    <tr className="bg-[var(--surface-muted)]/70 text-[var(--muted)]">
                      <th className="px-4 py-2.5 text-left">{tr("Escenario")}</th>
                      <th className="px-3 py-2.5 text-right">{tr("Crec. anual")}</th>
                      <th className="px-3 py-2.5 text-right">{tr("Múlt. salida")}</th>
                      <th className="px-3 py-2.5 text-right">{tr("Valor final")}</th>
                      <th className="px-3 py-2.5 text-right">{tr("CAGR")}</th>
                      <th className="px-4 py-2.5 text-right">{tr("Prob.")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((result, idx) => (
                      <tr key={result.name} className="border-t border-[var(--line)]">
                        <td className="px-4 py-3 font-bold">
                          <span className="mr-2 inline-block size-2 rounded-full" style={{ background: scenarioStyles[result.name as keyof typeof scenarioStyles] }} />
                          {tr(scenarioLabels[result.name as keyof typeof scenarioLabels])}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {result.name === "Base" && yearByYear ? (
                            <span className="num text-[11px] font-bold text-[var(--brand)]">{formatPercent(result.attribution.fundamentalCagr)} {tr("eq.")}</span>
                          ) : (
                            <>
                              <input
                                type="number"
                                step="0.5"
                                value={Number((scenarios[idx].growth * 100).toFixed(1))}
                                onChange={(e) => setScenarios((items) => items.map((it, i) => (i === idx ? { ...it, growth: Number(e.target.value) / 100 } : it)))}
                                className="num w-16 rounded border border-[var(--line)] bg-[var(--surface-muted)] px-1.5 py-1 text-right font-semibold"
                              />%
                            </>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <input
                            type="number"
                            step="0.5"
                            value={Number(scenarios[idx].multiple.toFixed(1))}
                            onChange={(e) => setScenarios((items) => items.map((it, i) => (i === idx ? { ...it, multiple: Number(e.target.value) } : it)))}
                            className="num w-14 rounded border border-[var(--line)] bg-[var(--surface-muted)] px-1.5 py-1 text-right font-semibold"
                          />{tr("x")}
                        </td>
                        <td className="num px-3 py-3 text-right font-bold">{formatCurrency(result.finalValuePerShare, currency)}</td>
                        <td className={cn("num px-3 py-3 text-right font-bold", result.annualizedReturn >= requiredReturn ? "positive" : result.annualizedReturn < 0 ? "negative" : "")}>
                          {formatPercent(result.annualizedReturn)}
                        </td>
                        <td className="px-4 py-2 text-right">
                          <input
                            type="number"
                            step="5"
                            value={Math.round(scenarios[idx].probability * 100)}
                            onChange={(e) => setScenarios((items) => items.map((it, i) => (i === idx ? { ...it, probability: Number(e.target.value) / 100 } : it)))}
                            className="num w-14 rounded border border-[var(--line)] bg-[var(--surface-muted)] px-1.5 py-1 text-right"
                          />%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {Math.abs(probabilitySum - 1) > 0.0001 && (
                <p className="flex items-center gap-2 border-t border-[var(--line)] bg-rose-500/10 px-5 py-2 text-xs text-[var(--negative)]">
                  <AlertTriangle size={13} />
                  {tr("Las probabilidades deben sumar 100%.")}
                </p>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
