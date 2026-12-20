"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BellRing,
  Briefcase,
  Download,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import {
  calculatePortfolio,
  type TransactionType,
} from "@/lib/financial/portfolio";
import { useUserWorkspace, workspaceActions } from "@/lib/storage/user-workspace";
import { formatCurrency, formatPercent, formatSignedPercent } from "@/lib/formatting/numbers";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PortfolioTab = "positions" | "transactions" | "closed";

const DONUT_COLORS = ["#3b82f6", "#10b981", "#8b5cf6", "#f59e0b", "#06b6d4", "#f43f5e", "#ec4899"];

export function PortfolioWorkspace({
  initialPrices,
  companyMeta,
}: {
  initialPrices: Record<string, number>;
  companyMeta: Record<string, { name: string; currency: string; sector: string; accent: string }>;
}) {
  const workspace = useUserWorkspace();
  const [tab, setTab] = useState<PortfolioTab>("positions");
  const [showAddForm, setShowAddForm] = useState(false);
  const [filterTicker, setFilterTicker] = useState("");
  const [editingFvTicker, setEditingFvTicker] = useState<string | null>(null);
  const [fvDraft, setFvDraft] = useState({ fairValue: "", targetBuy: "", note: "" });
  const fileInputRef = useRef<HTMLInputElement>(null);

  // New transaction form state
  const [txTicker, setTxTicker] = useState("NOVA");
  const [txType, setTxType] = useState<TransactionType>("BUY");
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [txShares, setTxShares] = useState("10");
  const [txPrice, setTxPrice] = useState("96.4");
  const [txFee, setTxFee] = useState("1.5");
  const [txNote, setTxNote] = useState("");

  const calc = useMemo(
    () => calculatePortfolio(workspace.transactions, initialPrices, workspace.fairValues),
    [workspace.transactions, initialPrices, workspace.fairValues],
  );

  const mask = (text: string) => (workspace.privacyMode ? "••••" : text);
  const alertCount = calc.positions.filter((p) => p.belowTargetBuy).length;

  const donutData = calc.positions
    .filter((p) => p.weight !== null && p.weight > 0)
    .map((p, idx) => ({
      name: p.ticker,
      value: Number(((p.weight ?? 0) * 100).toFixed(1)),
      color: companyMeta[p.ticker]?.accent ?? DONUT_COLORS[idx % DONUT_COLORS.length],
    }));

  const barData = calc.positions.map((p) => ({
    ticker: p.ticker,
    peso: Number(((p.weight ?? 0) * 100).toFixed(1)),
    potencial: p.upsideToFairValue !== null ? Number((p.upsideToFairValue * 100).toFixed(1)) : 0,
  }));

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
    setShowAddForm(false);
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

  function saveFv(ticker: string) {
    const fv = Number(fvDraft.fairValue);
    const tb = Number(fvDraft.targetBuy) || fv * 0.8;
    if (!Number.isFinite(fv) || fv <= 0) return;
    workspaceActions.upsertFairValue(ticker, fv, tb, fvDraft.note || undefined);
    setEditingFvTicker(null);
  }

  function exportJson() {
    const blob = new Blob([workspaceActions.exportWorkspaceJson()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `valorae-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        workspaceActions.importWorkspaceJson(reader.result);
      }
    };
    reader.readAsText(file);
  }

  const visibleTx = filterTicker
    ? calc.enrichedTransactions.filter((t) => t.ticker.includes(filterTicker.toUpperCase()))
    : calc.enrichedTransactions;

  return (
    <div className="page">
      {/* Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="eyebrow">Mi perfil · Seguimiento real</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Mi Cartera</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Controla pesos, compras, ventas, P&amp;L realizado y no realizado, y tu Fair Value personal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => workspaceActions.togglePrivacyMode()}
            className={cn(
              "focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-colors",
              workspace.privacyMode
                ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]"
                : "border-[var(--line-strong)] bg-[var(--surface)] text-[var(--foreground)] hover:border-[var(--brand)]",
            )}
          >
            {workspace.privacyMode ? <EyeOff size={14} /> : <Eye size={14} />}
            {workspace.privacyMode ? "Patrimonio oculto" : "Ocultar importes"}
          </button>

          <Button onClick={exportJson}>
            <Download size={13} />
            Backup
          </Button>
          <Button onClick={() => fileInputRef.current?.click()}>
            <Upload size={13} />
            Importar
          </Button>
          <input ref={fileInputRef} type="file" accept="application/json" className="hidden" onChange={handleImportFile} />

          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--brand)] px-3.5 text-xs font-bold text-white shadow-sm hover:opacity-90"
          >
            <Plus size={14} strokeWidth={2.5} />
            Movimiento
          </button>
        </div>
      </div>

      {/* Add Transaction Drawer */}
      {showAddForm && (
        <form onSubmit={submitTransaction} className="panel mb-6 border-[var(--brand)]/40 p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold">Registrar operación</h2>
            <button type="button" onClick={() => setShowAddForm(false)} className="text-xs text-[var(--muted)] hover:text-[var(--foreground)]">
              Cancelar
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold uppercase text-[var(--muted)]">Ticker</span>
              <input value={txTicker} onChange={(e) => setTxTicker(e.target.value.toUpperCase())} className="focus-ring num h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-3 text-xs font-bold" required />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold uppercase text-[var(--muted)]">Tipo</span>
              <select value={txType} onChange={(e) => setTxType(e.target.value as TransactionType)} className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-2.5 text-xs font-bold">
                <option value="BUY">Compra</option>
                <option value="SELL">Venta</option>
                <option value="DIVIDEND">Dividendo</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold uppercase text-[var(--muted)]">Fecha</span>
              <input type="date" value={txDate} onChange={(e) => setTxDate(e.target.value)} className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-2.5 text-xs" required />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold uppercase text-[var(--muted)]">Acciones</span>
              <input type="number" step="0.01" value={txShares} onChange={(e) => setTxShares(e.target.value)} className="focus-ring num h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-2.5 text-right text-xs font-bold" />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold uppercase text-[var(--muted)]">{txType === "DIVIDEND" ? "Div. / acción" : "Precio"}</span>
              <input type="number" step="0.01" value={txPrice} onChange={(e) => setTxPrice(e.target.value)} className="focus-ring num h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-2.5 text-right text-xs font-bold" required />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold uppercase text-[var(--muted)]">Comisión</span>
              <input type="number" step="0.01" value={txFee} onChange={(e) => setTxFee(e.target.value)} className="focus-ring num h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-2.5 text-right text-xs" />
            </label>
          </div>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="flex-1">
              <span className="mb-1 block text-[10px] font-bold uppercase text-[var(--muted)]">Nota / motivo (opcional)</span>
              <input value={txNote} onChange={(e) => setTxNote(e.target.value)} placeholder="Ej. Refuerzo tras caída temporal o cierre por valoración exigente" className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-3 text-xs" />
            </label>
            <button type="submit" className="focus-ring h-9 rounded-lg bg-[var(--positive)] px-5 text-xs font-bold text-white hover:opacity-90">
              Guardar operación
            </button>
          </div>
        </form>
      )}

      {/* Top KPI Cards */}
      <div className="mb-6 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="panel metric-card-accent p-4" style={{ "--accent-color": "#3b82f6" } as React.CSSProperties}>
          <p className="eyebrow">Valor de cartera</p>
          <strong className="num mt-1.5 block text-2xl font-extrabold">{mask(formatCurrency(calc.totals.marketValue, "USD", 0))}</strong>
          <p className="mt-1 text-[11px] text-[var(--muted)]">Invertido: {mask(formatCurrency(calc.totals.costBasis, "USD", 0))}</p>
        </div>

        <div className="panel metric-card-accent p-4" style={{ "--accent-color": calc.totals.totalPnl >= 0 ? "#10b981" : "#f43f5e" } as React.CSSProperties}>
          <p className="eyebrow">P&amp;L total</p>
          <strong className={cn("num mt-1.5 block text-2xl font-extrabold", calc.totals.totalPnl >= 0 ? "positive" : "negative")}>
            {workspace.privacyMode
              ? formatSignedPercent(calc.totals.totalReturnPct)
              : formatCurrency(calc.totals.totalPnl, "USD", 0)}
          </strong>
          <p className="mt-1 text-[11px] text-[var(--muted)]">
            {workspace.privacyMode ? "Rentabilidad acumulada" : `${formatSignedPercent(calc.totals.totalReturnPct)} · Realizado: ${formatCurrency(calc.totals.realizedPnl, "USD", 0)}`}
          </p>
        </div>

        <div className="panel metric-card-accent p-4" style={{ "--accent-color": "#8b5cf6" } as React.CSSProperties}>
          <p className="eyebrow">Posiciones abiertas</p>
          <strong className="num mt-1.5 block text-2xl font-extrabold">{calc.positions.length}</strong>
          <p className="mt-1 text-[11px] text-[var(--muted)]">
            Dividendos cobrados: {mask(formatCurrency(calc.totals.dividends, "USD", 0))}
          </p>
        </div>

        <div className="panel metric-card-accent p-4" style={{ "--accent-color": "#f59e0b" } as React.CSSProperties}>
          <p className="eyebrow flex items-center gap-1"><BellRing size={11} className="text-[var(--warning)]" />Alertas Fair Value</p>
          <strong className="num mt-1.5 block text-2xl font-extrabold">{alertCount}</strong>
          <p className="mt-1 text-[11px] text-[var(--muted)]">
            Bajo tu precio de compra objetivo
          </p>
        </div>
      </div>

      {/* Charts */}
      {calc.positions.length > 0 && (
        <div className="mb-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
          <section className="panel p-5">
            <p className="eyebrow">Concentración</p>
            <h2 className="mt-0.5 mb-2 text-sm font-bold">Distribución por empresa (% peso)</h2>
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              <div className="h-52 w-52 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={donutData} dataKey="value" nameKey="name" innerRadius={54} outerRadius={84} paddingAngle={3}>
                      {donutData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} stroke="none" />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => [`${v}%`, "Peso"]} contentStyle={{ background: "var(--surface-raised)", border: "1px solid var(--line-strong)", borderRadius: 10, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 space-y-2 text-xs w-full">
                {donutData.map((item) => (
                  <div key={item.name} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 font-bold">
                      <i className="size-2.5 rounded-full" style={{ background: item.color }} />
                      {item.name}
                    </span>
                    <span className="num font-bold text-[var(--muted)]">{item.value}%</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="panel p-5">
            <p className="eyebrow">Alineación de capital</p>
            <h2 className="mt-0.5 mb-2 text-sm font-bold">Peso en cartera (%) vs Upside a tu Fair Value (%)</h2>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData} margin={{ top: 8, right: 12, left: -14, bottom: 0 }}>
                  <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="ticker" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "var(--muted)" }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} tickFormatter={(v: number) => `${v}%`} />
                  <Tooltip contentStyle={{ background: "var(--surface-raised)", border: "1px solid var(--line-strong)", borderRadius: 10, fontSize: 12 }} formatter={(v, name) => [`${v}%`, name === "peso" ? "Peso en cartera" : "Upside a Fair Value"]} />
                  <Bar dataKey="peso" fill="#3b82f6" radius={[5, 5, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="potencial" fill="#10b981" radius={[5, 5, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}

      {/* Tabs */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)]">
        <nav className="flex gap-1">
          {([
            ["positions", `Posiciones (${calc.positions.length})`],
            ["transactions", `Movimientos (${calc.enrichedTransactions.length})`],
            ["closed", `Cerradas (${calc.closedPositions.length})`],
          ] as [PortfolioTab, string][]).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={cn(
                "focus-ring border-b-2 px-4 pb-3 pt-1 text-xs font-bold transition-colors",
                tab === key ? "border-[var(--brand)] text-[var(--brand)]" : "border-transparent text-[var(--muted)] hover:text-[var(--foreground)]",
              )}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="mb-2 flex items-center gap-2">
          <button
            type="button"
            onClick={() => workspaceActions.restoreSampleWorkspace()}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--muted)] hover:text-[var(--foreground)]"
          >
            <RotateCcw size={12} />
            Cargar ejemplo
          </button>
          <span className="text-[var(--line-strong)]">|</span>
          <button
            type="button"
            onClick={() => workspaceActions.clearWorkspace()}
            className="text-[11px] font-semibold text-[var(--negative)] hover:opacity-80"
          >
            Vaciar cartera
          </button>
        </div>
      </div>

      {tab === "positions" && (
        <section className="panel overflow-hidden">
          {calc.positions.length === 0 ? (
            <div className="grid place-items-center p-12 text-center">
              <Briefcase size={28} className="text-[var(--muted)]" />
              <p className="mt-3 text-sm font-bold">Tu cartera está vacía</p>
              <p className="mt-1 text-xs text-[var(--muted)]">Pulsa «+ Movimiento» arriba para registrar tu primera compra.</p>
            </div>
          ) : (
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full min-w-[920px] text-xs">
                <thead>
                  <tr className="bg-[var(--surface-muted)]/75 text-[var(--muted)]">
                    <th className="px-4 py-3 text-left">Empresa</th>
                    <th className="px-3 py-3 text-right">Peso</th>
                    <th className="px-3 py-3 text-right">Acciones</th>
                    <th className="px-3 py-3 text-right">P. Medio</th>
                    <th className="px-3 py-3 text-right">Actual</th>
                    <th className="px-3 py-3 text-right">Valor</th>
                    <th className="px-3 py-3 text-right">P&amp;L</th>
                    <th className="px-3 py-3 text-right">Tu Fair Value</th>
                    <th className="px-4 py-3 text-right">Upside FV</th>
                  </tr>
                </thead>
                <tbody>
                  {calc.positions.map((pos) => {
                    const meta = companyMeta[pos.ticker];
                    const currency = meta?.currency ?? "USD";
                    const editing = editingFvTicker === pos.ticker;
                    return (
                      <tr key={pos.ticker} className="border-t border-[var(--line)] hover:bg-[var(--surface-muted)]/45">
                        <td className="px-4 py-3">
                          <Link href={`/company/${pos.ticker}`} className="flex items-center gap-2.5 group">
                            <span style={{ background: meta?.accent ?? "#3b82f6" }} className="grid size-8 place-items-center rounded-lg text-[10px] font-extrabold text-white">
                              {pos.ticker.slice(0, 2)}
                            </span>
                            <span>
                              <strong className="num flex items-center gap-1.5 text-sm group-hover:text-[var(--brand)]">
                                {pos.ticker}
                                {pos.belowTargetBuy && (
                                  <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold text-[var(--positive)]">
                                    Zona compra
                                  </span>
                                )}
                              </strong>
                              <span className="text-[10px] text-[var(--muted)]">{meta?.name ?? pos.ticker}</span>
                            </span>
                          </Link>
                        </td>
                        <td className="num px-3 py-3 text-right font-bold">{formatPercent(pos.weight)}</td>
                        <td className="num px-3 py-3 text-right">{mask(pos.shares.toFixed(2))}</td>
                        <td className="num px-3 py-3 text-right text-[var(--muted)]">{formatCurrency(pos.avgCost, currency)}</td>
                        <td className="num px-3 py-3 text-right font-bold">{formatCurrency(pos.currentPrice, currency)}</td>
                        <td className="num px-3 py-3 text-right font-semibold">{mask(formatCurrency(pos.marketValue, currency, 0))}</td>
                        <td className="num px-3 py-3 text-right">
                          <span className={cn("font-bold", (pos.unrealizedPnlPct ?? 0) >= 0 ? "positive" : "negative")}>
                            {formatSignedPercent(pos.unrealizedPnlPct)}
                          </span>
                          {!workspace.privacyMode && (
                            <span className="block text-[10px] text-[var(--muted)]">
                              {formatCurrency(pos.unrealizedPnl, currency, 0)}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right">
                          {editing ? (
                            <div className="flex items-center justify-end gap-1">
                              <input
                                type="number"
                                step="0.5"
                                placeholder="FV"
                                value={fvDraft.fairValue}
                                onChange={(e) => setFvDraft((d) => ({ ...d, fairValue: e.target.value }))}
                                className="num h-7 w-16 rounded border border-[var(--brand)] bg-[var(--surface)] px-1.5 text-right text-[11px]"
                              />
                              <button type="button" onClick={() => saveFv(pos.ticker)} className="rounded bg-[var(--brand)] px-2 py-1 text-[10px] font-bold text-white">
                                OK
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => startEditFv(pos.ticker)}
                              className="num rounded-md px-2 py-1 font-bold text-[var(--brand)] hover:bg-[var(--brand-soft)]"
                            >
                              {pos.fairValue !== null ? formatCurrency(pos.fairValue, currency) : "+ Fijar FV"}
                            </button>
                          )}
                        </td>
                        <td className={cn("num px-4 py-3 text-right font-extrabold", (pos.upsideToFairValue ?? 0) >= 0 ? "positive" : "negative")}>
                          {formatSignedPercent(pos.upsideToFairValue)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === "transactions" && (
        <section className="panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
            <h2 className="text-sm font-bold">Historial de movimientos</h2>
            <input
              value={filterTicker}
              onChange={(e) => setFilterTicker(e.target.value)}
              placeholder="Filtrar ticker…"
              className="focus-ring h-8 rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-3 text-xs"
            />
          </div>
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full min-w-[760px] text-xs">
              <thead>
                <tr className="bg-[var(--surface-muted)]/75 text-[var(--muted)]">
                  <th className="px-4 py-2.5 text-left">Fecha</th>
                  <th className="px-3 py-2.5 text-left">Ticker</th>
                  <th className="px-3 py-2.5 text-left">Tipo</th>
                  <th className="px-3 py-2.5 text-right">Acciones</th>
                  <th className="px-3 py-2.5 text-right">Precio</th>
                  <th className="px-3 py-2.5 text-right">P&amp;L real.</th>
                  <th className="px-3 py-2.5 text-left">Nota</th>
                  <th className="px-4 py-2.5 text-right" />
                </tr>
              </thead>
              <tbody>
                {visibleTx.map((tx) => (
                  <tr key={tx.id} className="border-t border-[var(--line)] hover:bg-[var(--surface-muted)]/40">
                    <td className="num px-4 py-2.5 text-[var(--muted)]">{tx.date}</td>
                    <td className="num px-3 py-2.5 font-extrabold">{tx.ticker}</td>
                    <td className="px-3 py-2.5">
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                          tx.type === "BUY"
                            ? "bg-blue-500/15 text-[var(--brand)]"
                            : tx.type === "SELL"
                              ? "bg-rose-500/15 text-[var(--negative)]"
                              : "bg-emerald-500/15 text-[var(--positive)]",
                        )}
                      >
                        {tx.type === "BUY" ? "Compra" : tx.type === "SELL" ? "Venta" : "Dividendo"}
                      </span>
                    </td>
                    <td className="num px-3 py-2.5 text-right">{mask(tx.shares.toFixed(2))}</td>
                    <td className="num px-3 py-2.5 text-right font-semibold">{formatCurrency(tx.price, companyMeta[tx.ticker]?.currency ?? "USD")}</td>
                    <td className={cn("num px-3 py-2.5 text-right font-bold", tx.realizedPnl === null ? "text-[var(--muted)]" : tx.realizedPnl >= 0 ? "positive" : "negative")}>
                      {tx.realizedPnl === null ? "—" : mask(formatCurrency(tx.realizedPnl, "USD"))}
                    </td>
                    <td className="max-w-xs truncate px-3 py-2.5 text-[var(--muted)]">{tx.note ?? "—"}</td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        aria-label="Eliminar movimiento"
                        onClick={() => workspaceActions.deleteTransaction(tx.id)}
                        className="text-[var(--muted)] hover:text-[var(--negative)]"
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "closed" && (
        <section className="panel overflow-hidden">
          {calc.closedPositions.length === 0 ? (
            <p className="p-8 text-center text-xs text-[var(--muted)]">Aún no has cerrado posiciones por completo.</p>
          ) : (
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full min-w-[600px] text-xs">
                <thead>
                  <tr className="bg-[var(--surface-muted)]/75 text-[var(--muted)]">
                    <th className="px-4 py-3 text-left">Ticker</th>
                    <th className="px-3 py-3 text-right">Fecha salida</th>
                    <th className="px-3 py-3 text-right">Capital invertido</th>
                    <th className="px-3 py-3 text-right">P&amp;L realizado</th>
                    <th className="px-3 py-3 text-right">Rentabilidad</th>
                    <th className="px-4 py-3 text-right">Post-Mortem</th>
                  </tr>
                </thead>
                <tbody>
                  {calc.closedPositions.map((cp) => (
                    <tr key={cp.ticker} className="border-t border-[var(--line)]">
                      <td className="num px-4 py-3 font-extrabold">{cp.ticker}</td>
                      <td className="num px-3 py-3 text-right text-[var(--muted)]">{cp.lastExitDate}</td>
                      <td className="num px-3 py-3 text-right">{mask(formatCurrency(cp.totalInvested, "USD", 0))}</td>
                      <td className={cn("num px-3 py-3 text-right font-bold", cp.realizedPnl >= 0 ? "positive" : "negative")}>
                        {mask(formatCurrency(cp.realizedPnl, "USD", 0))}
                      </td>
                      <td className={cn("num px-3 py-3 text-right font-extrabold", (cp.returnPct ?? 0) >= 0 ? "positive" : "negative")}>
                        {formatSignedPercent(cp.returnPct)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link href={`/theses?ticker=${cp.ticker}`} className="font-bold text-[var(--brand)] hover:underline">
                          Ver aprendizaje
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
