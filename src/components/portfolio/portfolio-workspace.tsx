"use client";

import { useTranslate } from "@/lib/i18n/language";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import {
  ArrowRight,
  BellRing,
  BookOpen,
  Briefcase,
  Eye,
  EyeOff,
  Plus,
  Settings,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
} from "lucide-react";
import {
  calculatePortfolio,
  calculatePortfolioQuality,
  type PortfolioCompanyMeta,
  type TransactionType,
} from "@/lib/financial/portfolio";
import { useUserWorkspace, workspaceActions } from "@/lib/storage/user-workspace";
import { formatCurrency, formatPercent, formatSignedPercent } from "@/lib/formatting/numbers";
import { PortfolioAiAuditor } from "@/components/portfolio/portfolio-ai-auditor";
import { cn } from "@/lib/utils";

type LowerTab = "fairvalues" | "movements" | "theses" | "audit";
type DonutView = "company" | "sector" | "archetype";

const DONUT_COLORS = ["#3b82f6", "#10b981", "#8b5cf6", "#f59e0b", "#06b6d4", "#f43f5e", "#ec4899"];

const VERDICT_BADGE = {
  solida: { label: "IA: Sólida", className: "bg-emerald-500/15 text-[var(--positive)]" },
  con_matices: { label: "IA: Matices", className: "bg-amber-500/15 text-[var(--warning)]" },
  vulnerable: { label: "IA: Vulnerable", className: "bg-rose-500/15 text-[var(--negative)]" },
};

export function PortfolioWorkspace({
  initialPrices,
  companyMeta,
}: {
  initialPrices: Record<string, number>;
  companyMeta: Record<string, PortfolioCompanyMeta>;
}) {
  const tr = useTranslate();
  const workspace = useUserWorkspace();
  const [lowerTab, setLowerTab] = useState<LowerTab>("fairvalues");
  const [auditRunSignal, setAuditRunSignal] = useState(0);
  const lowerTabsRef = useRef<HTMLDivElement>(null);
  const [donutView, setDonutView] = useState<DonutView>("company");
  const [livePrices, setLivePrices] = useState<Record<string, number>>(initialPrices);
  const [liveMeta, setLiveMeta] = useState<Record<string, PortfolioCompanyMeta>>(companyMeta);
  const [loadingQuotes, setLoadingQuotes] = useState(false);
  const [showAddTx, setShowAddTx] = useState(false);
  const [filterTicker, setFilterTicker] = useState("");
  const [editingFvTicker, setEditingFvTicker] = useState<string | null>(null);
  const [fvDraft, setFvDraft] = useState({ fairValue: "", targetBuy: "", note: "" });
  const [newFv, setNewFv] = useState({ ticker: "", fairValue: "", targetBuy: "", note: "" });

  // Transaction form state
  const [txTicker, setTxTicker] = useState("GOOGL");
  const [txType, setTxType] = useState<TransactionType>("BUY");
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [txShares, setTxShares] = useState("10");
  const [txPrice, setTxPrice] = useState("");
  const [txFee, setTxFee] = useState("1.5");
  const [txNote, setTxNote] = useState("");

  const baseCurr = workspace.settings.baseCurrency;
  const activeTickersKey = useMemo(() => {
    const set = new Set<string>([
      ...workspace.transactions.map((t) => t.ticker.trim().toUpperCase()),
      ...Object.keys(workspace.fairValues),
    ]);
    return [...set].sort().join(",");
  }, [workspace.transactions, workspace.fairValues]);

  const weightsKey = useMemo(
    () => JSON.stringify(workspace.settings.qualityWeights),
    [workspace.settings.qualityWeights],
  );

  useEffect(() => {
    if (!activeTickersKey) return;
    const tickers = activeTickersKey.split(",").filter(Boolean);
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoadingQuotes(true);
      try {
        const res = await fetch("/api/portfolio/quotes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tickers,
            qualityWeights: JSON.parse(weightsKey),
          }),
        });
        if (!res.ok || !active) return;
        const data = await res.json() as {
          prices: Record<string, number>;
          meta: Record<string, PortfolioCompanyMeta>;
        };
        if (active) {
          setLivePrices((prev) => ({ ...prev, ...data.prices }));
          setLiveMeta((prev) => ({ ...prev, ...data.meta }));
        }
      } catch {} finally {
        if (active) setLoadingQuotes(false);
      }
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [activeTickersKey, weightsKey]);

  const calc = useMemo(
    () => calculatePortfolio(workspace.transactions, livePrices, workspace.fairValues),
    [workspace.transactions, livePrices, workspace.fairValues],
  );
  const quality = useMemo(
    () => calculatePortfolioQuality(calc.positions, liveMeta),
    [calc.positions, liveMeta],
  );

  const mask = (text: string) => (workspace.privacyMode ? "••••" : text);
  const alertCount = calc.positions.filter((p) => p.belowTargetBuy).length;

  const donutData = useMemo(() => {
    if (donutView === "sector") {
      return quality.bySector.map((s) => ({ name: s.name, value: Number((s.weight * 100).toFixed(1)), color: s.color }));
    }
    if (donutView === "archetype") {
      return quality.byArchetype.map((s) => ({ name: s.name, value: Number((s.weight * 100).toFixed(1)), color: s.color }));
    }
    return calc.positions
      .filter((p) => p.weight !== null && p.weight > 0)
      .map((p, idx) => ({
        name: p.ticker,
        value: Number(((p.weight ?? 0) * 100).toFixed(1)),
        color: liveMeta[p.ticker]?.accent ?? DONUT_COLORS[idx % DONUT_COLORS.length],
      }));
  }, [donutView, quality, calc.positions, liveMeta]);

  // All Fair Values (held + watchlist)
  const fvTickers = useMemo(() => {
    const set = new Set<string>([
      ...Object.keys(workspace.fairValues),
      ...calc.positions.map((p) => p.ticker),
    ]);
    return [...set].sort();
  }, [workspace.fairValues, calc.positions]);

  function openTxFor(ticker: string) {
    setTxTicker(ticker);
    setTxPrice(String(livePrices[ticker] ?? initialPrices[ticker] ?? 0));
    setShowAddTx(true);
  }

  function submitTransaction(e: React.FormEvent) {
    e.preventDefault();
    const sharesNum = Number(txShares);
    const priceNum = Number(txPrice);
    if (!txTicker.trim() || !Number.isFinite(priceNum) || priceNum < 0) return;
    if (txType !== "DIVIDEND" && (!Number.isFinite(sharesNum) || sharesNum <= 0)) return;
    workspaceActions.addTransaction({
      ticker: txTicker.trim().toUpperCase(),
      type: txType,
      date: txDate,
      shares: Number.isFinite(sharesNum) ? sharesNum : 0,
      price: priceNum,
      fee: Number(txFee) || 0,
      note: txNote.trim() || undefined,
    });
    setTxNote("");
    setShowAddTx(false);
  }

  function startEditFv(ticker: string) {
    const existing = workspace.fairValues[ticker];
    setEditingFvTicker(ticker);
    setFvDraft({
      fairValue: existing ? String(existing.fairValue) : "",
      targetBuy: existing ? String(existing.targetBuyPrice) : "",
      note: existing?.note ?? "",
    });
  }

  function saveEditFv(ticker: string) {
    const fv = Number(fvDraft.fairValue);
    if (!Number.isFinite(fv) || fv <= 0) return;
    const tb = Number(fvDraft.targetBuy) || fv * (1 - workspace.settings.defaultMarginOfSafety);
    workspaceActions.upsertFairValue(ticker, fv, tb, fvDraft.note || undefined);
    setEditingFvTicker(null);
  }

  function handleAddNewFv(e: React.FormEvent) {
    e.preventDefault();
    const clean = newFv.ticker.trim().toUpperCase();
    const fv = Number(newFv.fairValue);
    if (!clean || !Number.isFinite(fv) || fv <= 0) return;
    const tb = Number(newFv.targetBuy) || fv * (1 - workspace.settings.defaultMarginOfSafety);
    workspaceActions.upsertFairValue(clean, fv, tb, newFv.note.trim() || undefined);
    setNewFv({ ticker: "", fairValue: "", targetBuy: "", note: "" });
  }

  const visibleTx = filterTicker
    ? calc.enrichedTransactions.filter((t) => t.ticker.includes(filterTicker.toUpperCase()))
    : calc.enrichedTransactions;

  function openPortfolioAudit() {
    setLowerTab("audit");
    if (!workspace.lastPortfolioAudit) {
      setAuditRunSignal((n) => n + 1);
    }
    window.setTimeout(() => {
      lowerTabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  }

  const thesesList = Object.values(workspace.theses).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return (
    <div className="page">
      {/* Compact Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">{tr("Perfil de inversor")}</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            {workspace.settings.profileName === "Mi Perfil GARP" ? tr("Mi Perfil GARP") : workspace.settings.profileName}
          </h1>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {tr("Objetivo anual:")} <strong className="num text-[var(--foreground)]">{formatPercent(workspace.settings.targetAnnualReturn, 0)}</strong> {tr("· Divisa base:")} <strong className="num text-[var(--foreground)]">{tr(baseCurr)}</strong> {tr("· MoS objetivo:")} <strong className="num text-[var(--foreground)]">{formatPercent(workspace.settings.defaultMarginOfSafety, 0)}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {loadingQuotes && (
            <span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-1 text-[10px] font-bold text-[var(--muted)]">
              {tr("Actualizando precios…")}
            </span>
          )}
          <button
            type="button"
            onClick={() => workspaceActions.loadRealSamplePortfolio()}
            className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-bold hover:border-[var(--accent)] hover:text-[var(--accent)]"
          >
            {tr("Ejemplo real (6)")}
          </button>
          <button
            type="button"
            onClick={openPortfolioAudit}
            className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#3b82f6] to-[#06b6d4] px-3.5 text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-90"
          >
            <Sparkles size={14} />
            {tr("Auditar cartera IA")}
          </button>
          <button
            type="button"
            onClick={() => workspaceActions.togglePrivacyMode()}
            className={cn(
              "focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-colors",
              workspace.privacyMode
                ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]"
                : "border-[var(--line-strong)] bg-[var(--surface)] hover:border-[var(--brand)]",
            )}
          >
            {workspace.privacyMode ? <EyeOff size={14} /> : <Eye size={14} />}
            {tr(workspace.privacyMode ? "Oculto" : "Privacidad")}
          </button>
          <Link
            href="/settings"
            className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-bold hover:border-[var(--brand)]"
          >
            <Settings size={14} />
            {tr("Configurar")}
          </Link>
          <button
            type="button"
            onClick={() => setShowAddTx((v) => !v)}
            className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--brand)] px-3.5 text-xs font-bold text-white shadow-sm hover:opacity-90"
          >
            <Plus size={14} strokeWidth={2.5} />
            {tr("Movimiento")}
          </button>
        </div>
      </div>

      {/* Quick Add Transaction Form */}
      {showAddTx && (
        <form onSubmit={submitTransaction} className="panel mb-6 border-[var(--brand)]/40 p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold">{tr("Registrar compra, venta o dividendo")}</h2>
            <button type="button" onClick={() => setShowAddTx(false)} className="text-xs text-[var(--muted)] hover:text-[var(--foreground)]">
              {tr("Cerrar")}
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold uppercase text-[var(--muted)]">{tr("Ticker")}</span>
              <input value={txTicker} onChange={(e) => setTxTicker(e.target.value.toUpperCase())} className="focus-ring num h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-3 text-xs font-bold" required />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold uppercase text-[var(--muted)]">{tr("Tipo")}</span>
              <select value={txType} onChange={(e) => setTxType(e.target.value as TransactionType)} className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-2.5 text-xs font-bold">
                <option value="BUY">{tr("Compra")}</option>
                <option value="SELL">{tr("Venta")}</option>
                <option value="DIVIDEND">{tr("Dividendo")}</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold uppercase text-[var(--muted)]">{tr("Fecha")}</span>
              <input type="date" value={txDate} onChange={(e) => setTxDate(e.target.value)} className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-2.5 text-xs" required />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold uppercase text-[var(--muted)]">{tr("Acciones")}</span>
              <input type="number" step="0.01" value={txShares} onChange={(e) => setTxShares(e.target.value)} className="focus-ring num h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-2.5 text-right text-xs font-bold" />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold uppercase text-[var(--muted)]">{tr(txType === "DIVIDEND" ? "Div./acc." : "Precio")}</span>
              <input type="number" step="0.01" value={txPrice} onChange={(e) => setTxPrice(e.target.value)} className="focus-ring num h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-2.5 text-right text-xs font-bold" required />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold uppercase text-[var(--muted)]">{tr("Comisión")}</span>
              <input type="number" step="0.01" value={txFee} onChange={(e) => setTxFee(e.target.value)} className="focus-ring num h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-2.5 text-right text-xs" />
            </label>
          </div>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="flex-1">
              <span className="mb-1 block text-[10px] font-bold uppercase text-[var(--muted)]">{tr("Nota (opcional)")}</span>
              <input value={txNote} onChange={(e) => setTxNote(e.target.value)} placeholder={tr("Motivo de la operación…")} className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-3 text-xs" />
            </label>
            <button type="submit" className="focus-ring h-9 rounded-lg bg-[var(--positive)] px-5 text-xs font-bold text-white hover:opacity-90">
              {tr("Guardar")}
            </button>
          </div>
        </form>
      )}

      {/* MAIN VISUAL SECTION: LEFT = Portfolio KPIs, RIGHT = Positions */}
      <div className="mb-7 grid gap-5 xl:grid-cols-[410px_minmax(0,1fr)]">
        {/* LEFT COLUMN: Portfolio KPIs + Quality X-Ray + Donut */}
        <div className="space-y-4">
          <section className="panel-hero p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="eyebrow">{tr("Patrimonio en cartera")}</p>
                <strong className="num mt-1 block text-4xl font-extrabold tracking-tight">
                  {tr(mask(formatCurrency(calc.totals.marketValue, baseCurr, 0)))}
                </strong>
              </div>
              <span
                className={cn(
                  "num rounded-full px-2.5 py-1 text-xs font-extrabold",
                  (calc.totals.totalReturnPct ?? 0) >= 0
                    ? "bg-emerald-500/15 text-[var(--positive)]"
                    : "bg-rose-500/15 text-[var(--negative)]",
                )}
              >
                {formatSignedPercent(calc.totals.totalReturnPct)}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[var(--line)] pt-3.5 text-xs">
              <div>
                <span className="block text-[10px] font-semibold text-[var(--muted)]">{tr("No realizado")}</span>
                <strong className={cn("num font-bold", calc.totals.unrealizedPnl >= 0 ? "positive" : "negative")}>
                  {tr(mask(formatCurrency(calc.totals.unrealizedPnl, baseCurr, 0)))}
                </strong>
              </div>
              <div>
                <span className="block text-[10px] font-semibold text-[var(--muted)]">{tr("Realizado")}</span>
                <strong className={cn("num font-bold", calc.totals.realizedPnl >= 0 ? "positive" : "negative")}>
                  {tr(mask(formatCurrency(calc.totals.realizedPnl, baseCurr, 0)))}
                </strong>
              </div>
              <div>
                <span className="block text-[10px] font-semibold text-[var(--muted)]">{tr("Dividendos")}</span>
                <strong className="num font-bold text-[var(--accent)]">
                  {tr(mask(formatCurrency(calc.totals.dividends, baseCurr, 0)))}
                </strong>
              </div>
            </div>
          </section>

          {/* Weighted Portfolio KPIs */}
          <section className="panel p-4">
            <p className="eyebrow mb-3">{tr("Radiografía ponderada por peso")}</p>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/60 p-3">
                <span className="text-[10px] font-bold uppercase text-[var(--muted)]">{tr("Quality Score")}</span>
                <strong className="num mt-0.5 block text-xl font-extrabold text-[var(--positive)]">
                  {tr(quality.weightedQualityScore ?? "—")}
                </strong>
              </div>
              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/60 p-3">
                <span className="text-[10px] font-bold uppercase text-[var(--muted)]">{tr("ROIC medio")}</span>
                <strong className="num mt-0.5 block text-xl font-extrabold text-[var(--brand)]">
                  {formatPercent(quality.weightedRoic)}
                </strong>
              </div>
              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/60 p-3">
                <span className="text-[10px] font-bold uppercase text-[var(--muted)]">{tr("FCF Yield / EV")}</span>
                <strong className="num mt-0.5 block text-xl font-extrabold text-[var(--accent)]">
                  {formatPercent(quality.weightedFcfYield)}
                </strong>
              </div>
              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/60 p-3">
                <span className="text-[10px] font-bold uppercase text-[var(--muted)]">{tr("Upside a FV")}</span>
                <strong className={cn("num mt-0.5 block text-xl font-extrabold", (quality.weightedUpsideToFv ?? 0) >= 0 ? "positive" : "negative")}>
                  {formatSignedPercent(quality.weightedUpsideToFv)}
                </strong>
              </div>
            </div>

            <div className="mt-3.5">
              <div className="mb-1 flex justify-between text-[11px] font-semibold">
                <span className="text-[var(--muted)]">{tr("Concentración Top 3")}</span>
                <span className="num font-bold">{formatPercent(quality.top3Concentration, 0)}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[var(--line)]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#3b82f6] to-[#8b5cf6]"
                  style={{ width: `${Math.min(100, quality.top3Concentration * 100)}%` }}
                />
              </div>
            </div>
          </section>

          {/* Interactive Donut with 3 groupings */}
          {donutData.length > 0 && (
            <section className="panel p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="eyebrow">{tr("Distribución")}</p>
                <div className="flex rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] p-0.5 text-[10px] font-bold">
                  {([
                    ["company", "Empresa"],
                    ["sector", "Sector"],
                    ["archetype", "Tipo"],
                  ] as [DonutView, string][]).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setDonutView(key)}
                      className={cn("rounded px-2 py-0.5", donutView === key ? "bg-[var(--brand)] text-white" : "text-[var(--muted)]")}
                    >
                      {tr(label)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="h-40 w-40 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={donutData} dataKey="value" nameKey="name" innerRadius={42} outerRadius={66} paddingAngle={3}>
                        {donutData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} stroke="none" />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(v) => [`${v}%`, "Peso"]}
                        contentStyle={{ background: "var(--surface-raised)", border: "1px solid var(--line-strong)", borderRadius: 10, fontSize: 12, color: "var(--foreground)" }}
                        labelStyle={{ color: "var(--muted)", fontWeight: 600 }}
                        itemStyle={{ color: "var(--foreground)", fontWeight: 600 }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex-1 space-y-1.5 text-xs">
                  {donutData.map((slice) => (
                    <div key={slice.name} className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-1.5 truncate font-semibold">
                        <i className="size-2 shrink-0 rounded-full" style={{ background: slice.color }} />
                        <span className="truncate">{slice.name}</span>
                      </span>
                      <span className="num shrink-0 font-bold text-[var(--muted)]">{tr(slice.value)}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}
        </div>

        {/* RIGHT COLUMN: Open Positions (weight, vs buy price return) */}
        <section className="panel flex flex-col overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] px-5 py-4">
            <div>
              <p className="eyebrow">{tr("Posiciones abiertas (")}{calc.positions.length})</p>
              <h2 className="mt-0.5 text-base font-extrabold">{tr("Peso y rentabilidad respecto a compra")}</h2>
            </div>
            {alertCount > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-bold text-[var(--positive)]">
                <BellRing size={12} />
                {tr(alertCount)} {tr("en zona de compra")}
              </span>
            )}
          </div>

          {calc.positions.length === 0 ? (
            <div className="grid flex-1 place-items-center p-12 text-center">
              <div>
                <Briefcase size={32} className="mx-auto text-[var(--muted)]" />
                <p className="mt-3 text-sm font-bold">{tr("Sin posiciones abiertas")}</p>
                <p className="mt-1 text-xs text-[var(--muted)]">{tr("Pulsa «+ Movimiento» para registrar tu primera compra.")}</p>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[var(--line)]">
              {calc.positions.map((pos) => {
                const meta = liveMeta[pos.ticker];
                const curr = meta?.currency ?? baseCurr;
                const returnPct = pos.unrealizedPnlPct ?? 0;
                return (
                  <div
                    key={pos.ticker}
                    className="flex flex-col gap-4 p-4 transition-colors hover:bg-[var(--surface-muted)]/45 sm:flex-row sm:items-center"
                  >
                    {/* Identity */}
                    <Link href={`/company/${pos.ticker}`} className="flex min-w-[200px] items-center gap-3 group">
                      <span
                        style={{ background: meta?.accent ?? "#3b82f6" }}
                        className="grid size-11 shrink-0 place-items-center rounded-xl text-xs font-extrabold text-white shadow-sm"
                      >
                        {tr(pos.ticker.slice(0, 2))}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <strong className="num text-base font-extrabold group-hover:text-[var(--brand)]">
                            {pos.ticker}
                          </strong>
                          {pos.belowTargetBuy && (
                            <span className="rounded-full bg-emerald-500/18 px-2 py-0.5 text-[9px] font-bold text-[var(--positive)]">
                              {tr("Zona compra")}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[11px] text-[var(--muted)]">
                          {tr(meta?.name ?? pos.ticker)}
                        </p>
                      </div>
                    </Link>

                    {/* Weight bar */}
                    <div className="w-full sm:w-36">
                      <div className="mb-1 flex justify-between text-[11px]">
                        <span className="text-[var(--muted)]">{tr("Peso")}</span>
                        <strong className="num font-extrabold">{formatPercent(pos.weight)}</strong>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[var(--line)]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, (pos.weight ?? 0) * 100)}%`,
                            background: meta?.accent ?? "#3b82f6",
                          }}
                        />
                      </div>
                      {!workspace.privacyMode && (
                        <p className="num mt-1 text-[10px] text-[var(--muted)]">
                          {pos.shares.toFixed(1)} {tr("acc. ·")} {formatCurrency(pos.marketValue, curr, 0)}
                        </p>
                      )}
                    </div>

                    {/* Avg vs Current Price */}
                    <div className="grid flex-1 grid-cols-2 gap-3 text-xs sm:text-right">
                      <div>
                        <span className="block text-[10px] font-semibold text-[var(--muted)]">{tr("P. Compra medio")}</span>
                        <strong className="num font-bold text-[var(--foreground)]/85">
                          {formatCurrency(pos.avgCost, curr)}
                        </strong>
                      </div>
                      <div>
                        <span className="block text-[10px] font-semibold text-[var(--muted)]">{tr("Precio actual")}</span>
                        <strong className="num font-extrabold">
                          {formatCurrency(pos.currentPrice, curr)}
                        </strong>
                      </div>
                    </div>

                    {/* Return vs Purchase */}
                    <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end sm:min-w-[116px]">
                      <span
                        className={cn(
                          "num rounded-lg px-2.5 py-1 text-sm font-extrabold",
                          returnPct >= 0
                            ? "bg-emerald-500/15 text-[var(--positive)]"
                            : "bg-rose-500/15 text-[var(--negative)]",
                        )}
                      >
                        {formatSignedPercent(pos.unrealizedPnlPct)}
                      </span>
                      {!workspace.privacyMode && (
                        <span className="num text-[10.5px] font-semibold text-[var(--muted)]">
                          {formatCurrency(pos.unrealizedPnl, curr, 0)}
                        </span>
                      )}
                    </div>

                    {/* Quick actions */}
                    <div className="flex items-center gap-1 sm:flex-col">
                      <Link
                        href={`/theses?ticker=${pos.ticker}`}
                        title={tr("Abrir tesis y análisis")}
                        className="focus-ring grid size-7 place-items-center rounded-md border border-[var(--line)] text-[var(--muted)] hover:border-[var(--brand)] hover:text-[var(--brand)]"
                      >
                        <BookOpen size={12} />
                      </Link>
                      <button
                        type="button"
                        onClick={() => openTxFor(pos.ticker)}
                        title={tr("Añadir compra o venta")}
                        className="focus-ring grid size-7 place-items-center rounded-md border border-[var(--line)] text-[var(--muted)] hover:border-[var(--positive)] hover:text-[var(--positive)]"
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* LOWER SECTION: Fair Values & MoS | Movements | Theses | AI Portfolio Audit */}
      <div ref={lowerTabsRef} className="mb-4 flex flex-wrap gap-1 border-b border-[var(--line)] scroll-mt-4">
        {([
          ["fairvalues", `Fair Values y MoS (${fvTickers.length})`, Target],
          ["movements", `Movimientos y cerradas (${calc.enrichedTransactions.length})`, TrendingUp],
          ["theses", `Mis Tesis (${thesesList.length})`, BookOpen],
          ["audit", "Análisis IA", Sparkles],
        ] as [LowerTab, string, typeof Target][]).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setLowerTab(key)}
            className={cn(
              "focus-ring inline-flex items-center gap-1.5 border-b-2 px-4 pb-3 pt-1 text-xs font-bold transition-colors",
              lowerTab === key
                ? "border-[var(--brand)] text-[var(--brand)]"
                : "border-transparent text-[var(--muted)] hover:text-[var(--foreground)]",
            )}
          >
            <Icon size={14} />
            {tr(label)}
            {key === "audit" && workspace.lastPortfolioAudit && (
              <span
                className={cn(
                  "num ml-1 rounded-full px-1.5 py-0.5 text-[9px] font-extrabold",
                  workspace.lastPortfolioAudit.verdict === "equilibrada"
                    ? "bg-emerald-500/15 text-[var(--positive)]"
                    : workspace.lastPortfolioAudit.verdict === "con_matices"
                      ? "bg-amber-500/15 text-[var(--warning)]"
                      : "bg-rose-500/15 text-[var(--negative)]",
                )}
              >
                {tr(workspace.lastPortfolioAudit.portfolioScore)}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* TAB 1: Fair Values & Margin of Safety (MoS) */}
      {lowerTab === "fairvalues" && (
        <div className="space-y-4">
          <form onSubmit={handleAddNewFv} className="panel flex flex-wrap items-end gap-2.5 p-4">
            <label className="w-24">
              <span className="mb-1 block text-[10px] font-bold uppercase text-[var(--muted)]">{tr("Ticker")}</span>
              <input value={newFv.ticker} onChange={(e) => setNewFv((d) => ({ ...d, ticker: e.target.value.toUpperCase() }))} placeholder={tr("ORBT")} className="focus-ring num h-8 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-2.5 text-xs font-bold" />
            </label>
            <label className="w-28">
              <span className="mb-1 block text-[10px] font-bold uppercase text-[var(--muted)]">{tr("Fair Value")}</span>
              <input type="number" step="0.5" value={newFv.fairValue} onChange={(e) => setNewFv((d) => ({ ...d, fairValue: e.target.value }))} placeholder={tr("120")} className="focus-ring num h-8 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-2.5 text-right text-xs font-bold" />
            </label>
            <label className="w-28">
              <span className="mb-1 block text-[10px] font-bold uppercase text-[var(--muted)]">{tr("Compra obj.")}</span>
              <input type="number" step="0.5" value={newFv.targetBuy} onChange={(e) => setNewFv((d) => ({ ...d, targetBuy: e.target.value }))} placeholder={tr("Auto MoS")} className="focus-ring num h-8 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-2.5 text-right text-xs" />
            </label>
            <label className="min-w-[180px] flex-1">
              <span className="mb-1 block text-[10px] font-bold uppercase text-[var(--muted)]">{tr("Nota breve")}</span>
              <input value={newFv.note} onChange={(e) => setNewFv((d) => ({ ...d, note: e.target.value }))} placeholder={tr("Supuesto principal…")} className="focus-ring h-8 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-2.5 text-xs" />
            </label>
            <button type="submit" className="focus-ring h-8 rounded-lg bg-[var(--brand)] px-3.5 text-xs font-bold text-white hover:opacity-90">
              {tr("+ Guardar FV")}
            </button>
          </form>

          <section className="panel overflow-hidden">
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full min-w-[820px] text-xs">
                <thead>
                  <tr className="bg-[var(--surface-muted)]/75 text-[var(--muted)]">
                    <th className="px-4 py-3 text-left">{tr("Empresa")}</th>
                    <th className="px-3 py-3 text-right">{tr("Precio")}</th>
                    <th className="px-3 py-3 text-right">{tr("Tu Fair Value")}</th>
                    <th className="px-3 py-3 text-right">{tr("Compra Obj.")}</th>
                    <th className="px-3 py-3 text-right">{tr("MoS (%)")}</th>
                    <th className="px-3 py-3 text-right">{tr("Upside FV")}</th>
                    <th className="px-3 py-3 text-right">{tr("Rev. DCF")}</th>
                    <th className="px-4 py-3 text-right">{tr("Nota")}</th>
                  </tr>
                </thead>
                <tbody>
                  {fvTickers.map((ticker) => {
                    const entry = workspace.fairValues[ticker];
                    const meta = liveMeta[ticker];
                    const curr = meta?.currency ?? baseCurr;
                    const price = livePrices[ticker] ?? null;
                    const fv = entry?.fairValue ?? null;
                    const mos = fv && price !== null && fv > 0 ? 1 - price / fv : null;
                    const upside = fv && price !== null && price > 0 ? fv / price - 1 : null;
                    const inZone = Boolean(entry && price !== null && price <= entry.targetBuyPrice);
                    const isEditing = editingFvTicker === ticker;

                    return (
                      <tr key={ticker} className="border-t border-[var(--line)] hover:bg-[var(--surface-muted)]/40">
                        <td className="px-4 py-3">
                          <Link href={`/company/${ticker}`} className="flex items-center gap-2 font-extrabold hover:text-[var(--brand)]">
                            <span className="num">{ticker}</span>
                            {inZone && (
                              <span className="rounded-full bg-emerald-500/18 px-1.5 py-0.5 text-[9px] font-bold text-[var(--positive)]">
                                {tr("Comprar")}
                              </span>
                            )}
                          </Link>
                        </td>
                        <td className="num px-3 py-3 text-right font-semibold">{formatCurrency(price, curr)}</td>
                        <td className="px-3 py-3 text-right">
                          {isEditing ? (
                            <div className="flex justify-end gap-1">
                              <input type="number" step="0.5" value={fvDraft.fairValue} onChange={(e) => setFvDraft((d) => ({ ...d, fairValue: e.target.value }))} className="num h-7 w-16 rounded border border-[var(--brand)] bg-[var(--surface)] px-1.5 text-right text-[11px]" />
                              <button type="button" onClick={() => saveEditFv(ticker)} className="rounded bg-[var(--brand)] px-2 text-[10px] font-bold text-white">{tr("OK")}</button>
                            </div>
                          ) : (
                            <button type="button" onClick={() => startEditFv(ticker)} className="num font-bold text-[var(--brand)] hover:underline">
                              {tr(fv !== null ? formatCurrency(fv, curr) : "+ Fijar")}
                            </button>
                          )}
                        </td>
                        <td className="num px-3 py-3 text-right text-[var(--muted)]">
                          {tr(entry ? formatCurrency(entry.targetBuyPrice, curr) : "—")}
                        </td>
                        <td className={cn("num px-3 py-3 text-right font-bold", mos !== null && mos >= workspace.settings.defaultMarginOfSafety ? "positive" : mos !== null && mos < 0 ? "negative" : "")}>
                          {formatPercent(mos)}
                        </td>
                        <td className={cn("num px-3 py-3 text-right font-extrabold", (upside ?? 0) >= 0 ? "positive" : "negative")}>
                          {formatSignedPercent(upside)}
                        </td>
                        <td className="num px-3 py-3 text-right text-[var(--accent)]">
                          {formatPercent(meta?.reverseDcfImpliedGrowth)}
                        </td>
                        <td className="max-w-[200px] truncate px-4 py-3 text-right text-[var(--muted)]">
                          {entry?.note ?? "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: Movements & Closed Positions */}
      {lowerTab === "movements" && (
        <div className="space-y-5">
          <section className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
              <h2 className="text-sm font-bold">{tr("Historial de operaciones")}</h2>
              <input value={filterTicker} onChange={(e) => setFilterTicker(e.target.value)} placeholder={tr("Filtrar ticker…")} className="focus-ring h-8 rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-3 text-xs" />
            </div>
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full min-w-[740px] text-xs">
                <thead>
                  <tr className="bg-[var(--surface-muted)]/75 text-[var(--muted)]">
                    <th className="px-4 py-2.5 text-left">{tr("Fecha")}</th>
                    <th className="px-3 py-2.5 text-left">{tr("Ticker")}</th>
                    <th className="px-3 py-2.5 text-left">{tr("Tipo")}</th>
                    <th className="px-3 py-2.5 text-right">{tr("Acciones")}</th>
                    <th className="px-3 py-2.5 text-right">{tr("Precio")}</th>
                    <th className="px-3 py-2.5 text-right">{tr("P&L real.")}</th>
                    <th className="px-3 py-2.5 text-left">{tr("Nota")}</th>
                    <th className="px-4 py-2.5" />
                  </tr>
                </thead>
                <tbody>
                  {visibleTx.map((tx) => (
                    <tr key={tx.id} className="border-t border-[var(--line)] hover:bg-[var(--surface-muted)]/35">
                      <td className="num px-4 py-2.5 text-[var(--muted)]">{tr(tx.date)}</td>
                      <td className="num px-3 py-2.5 font-extrabold">{tx.ticker}</td>
                      <td className="px-3 py-2.5">
                        <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold uppercase", tx.type === "BUY" ? "bg-blue-500/15 text-[var(--brand)]" : tx.type === "SELL" ? "bg-rose-500/15 text-[var(--negative)]" : "bg-emerald-500/15 text-[var(--positive)]")}>
                          {tr(tx.type === "BUY" ? "Compra" : tx.type === "SELL" ? "Venta" : "Dividendo")}
                        </span>
                      </td>
                      <td className="num px-3 py-2.5 text-right">{tr(mask(tx.shares.toFixed(2)))}</td>
                      <td className="num px-3 py-2.5 text-right font-semibold">{formatCurrency(tx.price, liveMeta[tx.ticker]?.currency ?? baseCurr)}</td>
                      <td className={cn("num px-3 py-2.5 text-right font-bold", tx.realizedPnl === null ? "text-[var(--muted)]" : tx.realizedPnl >= 0 ? "positive" : "negative")}>
                        {tr(tx.realizedPnl === null ? "—" : mask(formatCurrency(tx.realizedPnl, baseCurr)))}
                      </td>
                      <td className="max-w-xs truncate px-3 py-2.5 text-[var(--muted)]">{tx.note ?? "—"}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button type="button" aria-label={tr("Eliminar movimiento")} onClick={() => workspaceActions.deleteTransaction(tx.id)} className="text-[var(--muted)] hover:text-[var(--negative)]">
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {calc.closedPositions.length > 0 && (
            <section className="panel overflow-hidden">
              <div className="border-b border-[var(--line)] px-4 py-3">
                <h2 className="text-sm font-bold">{tr("Posiciones cerradas")}</h2>
              </div>
              <div className="overflow-x-auto scrollbar-thin">
                <table className="w-full min-w-[580px] text-xs">
                  <thead>
                    <tr className="bg-[var(--surface-muted)]/75 text-[var(--muted)]">
                      <th className="px-4 py-2.5 text-left">{tr("Ticker")}</th>
                      <th className="px-3 py-2.5 text-right">{tr("Salida")}</th>
                      <th className="px-3 py-2.5 text-right">{tr("Invertido")}</th>
                      <th className="px-3 py-2.5 text-right">{tr("P&L realizado")}</th>
                      <th className="px-3 py-2.5 text-right">{tr("Retorno")}</th>
                      <th className="px-4 py-2.5 text-right">{tr("Aprendizaje")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {calc.closedPositions.map((cp) => (
                      <tr key={cp.ticker} className="border-t border-[var(--line)]">
                        <td className="num px-4 py-2.5 font-extrabold">{cp.ticker}</td>
                        <td className="num px-3 py-2.5 text-right text-[var(--muted)]">{tr(cp.lastExitDate)}</td>
                        <td className="num px-3 py-2.5 text-right">{tr(mask(formatCurrency(cp.totalInvested, baseCurr, 0)))}</td>
                        <td className={cn("num px-3 py-2.5 text-right font-bold", cp.realizedPnl >= 0 ? "positive" : "negative")}>{tr(mask(formatCurrency(cp.realizedPnl, baseCurr, 0)))}</td>
                        <td className={cn("num px-3 py-2.5 text-right font-extrabold", (cp.returnPct ?? 0) >= 0 ? "positive" : "negative")}>{formatSignedPercent(cp.returnPct)}</td>
                        <td className="px-4 py-2.5 text-right">
                          <Link href={`/theses?ticker=${cp.ticker}`} className="font-bold text-[var(--brand)] hover:underline">{tr("Ver tesis")}</Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 3: Theses Summary + AI Audit Verdict */}
      {lowerTab === "theses" && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {thesesList.map((thesis) => {
            const audit = thesis.lastAudit;
            const verdict = audit ? VERDICT_BADGE[audit.verdict] : null;
            return (
              <Link
                key={thesis.ticker}
                href={`/theses?ticker=${thesis.ticker}`}
                className="panel panel-hover flex flex-col justify-between p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <strong className="num text-lg font-extrabold">{thesis.ticker}</strong>
                    {verdict ? (
                      <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold", verdict.className)}>
                        <Sparkles size={10} />
                        {tr(verdict.label)}
                      </span>
                    ) : (
                      <span className="rounded-full bg-[var(--surface-muted)] px-2 py-0.5 text-[10px] font-bold text-[var(--muted)]">
                        {thesis.versions.length} {tr("ver.")}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 line-clamp-3 text-xs leading-5 text-[var(--muted)]">
                    {thesis.summary || tr("Sin resumen todavía.")}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-[var(--line)] pt-3 text-[11px] font-bold text-[var(--brand)]">
                  <span>{tr("Editar / Auditar con IA")}</span>
                  <ArrowRight size={13} />
                </div>
              </Link>
            );
          })}

          <Link
            href="/theses"
            className="flex min-h-[150px] flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--line-strong)] p-5 text-center text-xs font-bold text-[var(--muted)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand)]"
          >
            <Plus size={20} className="mb-1.5" />
            {tr("Abrir centro de Tesis")}
          </Link>
        </div>
      )}

      {/* TAB 4: AI Portfolio Auditor */}
      {lowerTab === "audit" && (
        <PortfolioAiAuditor positions={calc.positions} autoRunSignal={auditRunSignal} />
      )}
    </div>
  );
}
