"use client";

import { useTranslate } from "@/lib/i18n/language";
import { useState } from "react";
import { Download, Info } from "lucide-react";
import type { FinancialPeriod } from "@/types/financial";
import { Sparkline } from "@/components/charts/sparkline";
import {
  fcfConversion,
  fcfMargin,
  grossMargin,
  operatingMargin,
  netMargin,
  returnOnEquity,
  returnOnInvestedCapital,
  sbcToFcf,
  ebitda,
} from "@/lib/financial/metrics";
import { formatCompact, formatPercent } from "@/lib/formatting/numbers";
import { cn } from "@/lib/utils";

type TableTab = "summary" | "income" | "cashflow" | "balance" | "ratios";

type RowDef = {
  label: string;
  emphasis?: boolean;
  format: "millions" | "perShare" | "percent";
  formula: string;
  getter: (period: FinancialPeriod) => number | null | undefined;
};

const tabs: { key: TableTab; label: string }[] = [
  { key: "summary", label: "Resumen" },
  { key: "income", label: "Resultados" },
  { key: "cashflow", label: "Flujo de Caja" },
  { key: "balance", label: "Balance" },
  { key: "ratios", label: "Márgenes y Ratios" },
];

const rowSets: Record<TableTab, RowDef[]> = {
  summary: [
    { label: "Ingresos", emphasis: true, format: "millions", formula: "Facturación neta del periodo (M)", getter: (p) => p.revenue },
    { label: "Beneficio bruto", format: "millions", formula: "Ingresos − Coste de ventas", getter: (p) => p.grossProfit },
    { label: "EBIT (Beneficio op.)", emphasis: true, format: "millions", formula: "Resultado operativo antes de intereses e impuestos", getter: (p) => p.operatingIncome },
    { label: "EBITDA", format: "millions", formula: "EBIT + Depreciación y Amortización", getter: (p) => ebitda(p) },
    { label: "Beneficio neto", format: "millions", formula: "Resultado neto atribuible", getter: (p) => p.netIncome },
    { label: "EPS diluido", emphasis: true, format: "perShare", formula: "Beneficio neto / Acciones diluidas", getter: (p) => p.eps },
    { label: "Free Cash Flow", emphasis: true, format: "millions", formula: "Flujo operativo − CapEx", getter: (p) => p.freeCashFlow },
    { label: "Acciones diluidas", format: "millions", formula: "Media ponderada de acciones diluidas (M)", getter: (p) => p.dilutedShares },
  ],
  income: [
    { label: "Ingresos", emphasis: true, format: "millions", formula: "Facturación neta", getter: (p) => p.revenue },
    { label: "Beneficio bruto", format: "millions", formula: "Ingresos − Coste de ventas", getter: (p) => p.grossProfit },
    { label: "EBIT", emphasis: true, format: "millions", formula: "Resultado operativo", getter: (p) => p.operatingIncome },
    { label: "D&A", format: "millions", formula: "Depreciación y amortización", getter: (p) => p.depreciationAndAmortization },
    { label: "EBITDA", format: "millions", formula: "EBIT + D&A", getter: (p) => ebitda(p) },
    { label: "Gasto financiero", format: "millions", formula: "Intereses de la deuda", getter: (p) => p.interestExpense },
    { label: "Beneficio neto", emphasis: true, format: "millions", formula: "Resultado neto", getter: (p) => p.netIncome },
    { label: "EPS diluido", emphasis: true, format: "perShare", formula: "Beneficio neto / Acciones diluidas", getter: (p) => p.eps },
  ],
  cashflow: [
    { label: "Flujo operativo (OCF)", emphasis: true, format: "millions", formula: "Cash flow de operaciones", getter: (p) => p.operatingCashFlow },
    { label: "CapEx", format: "millions", formula: "Inversiones en capital (PPE)", getter: (p) => p.capitalExpenditures },
    { label: "Free Cash Flow (FCF)", emphasis: true, format: "millions", formula: "OCF − CapEx", getter: (p) => p.freeCashFlow },
    { label: "SBC (Comp. acciones)", format: "millions", formula: "Stock-Based Compensation", getter: (p) => p.stockBasedCompensation },
    { label: "Recompras de acciones", format: "millions", formula: "Efectivo destinado a recompras", getter: (p) => p.shareRepurchases },
    { label: "Dividendos pagados", format: "millions", formula: "Efectivo repartido en dividendos", getter: (p) => p.dividendsPaid },
  ],
  balance: [
    { label: "Caja y equivalentes", emphasis: true, format: "millions", formula: "Tesorería disponible", getter: (p) => p.cash },
    { label: "Deuda total", emphasis: true, format: "millions", formula: "Deuda corto + largo plazo", getter: (p) => p.totalDebt },
    { label: "Deuda neta", emphasis: true, format: "millions", formula: "Deuda total − Caja", getter: (p) => (p.totalDebt !== null && p.cash !== null ? p.totalDebt - p.cash : null) },
    { label: "Activos totales", format: "millions", formula: "Total activo del balance", getter: (p) => p.totalAssets },
    { label: "Patrimonio neto", format: "millions", formula: "Fondos propios", getter: (p) => p.totalEquity },
  ],
  ratios: [
    { label: "Margen bruto", format: "percent", formula: "Beneficio bruto / Ingresos", getter: (p) => grossMargin(p) },
    { label: "Margen operativo", emphasis: true, format: "percent", formula: "EBIT / Ingresos", getter: (p) => operatingMargin(p) },
    { label: "Margen neto", format: "percent", formula: "Beneficio neto / Ingresos", getter: (p) => netMargin(p) },
    { label: "Margen FCF", emphasis: true, format: "percent", formula: "FCF / Ingresos", getter: (p) => fcfMargin(p) },
    { label: "ROIC (25% imp.)", emphasis: true, format: "percent", formula: "NOPAT / (Deuda + Patrimonio − Caja)", getter: (p) => returnOnInvestedCapital(p) },
    { label: "ROE", format: "percent", formula: "Beneficio neto / Patrimonio neto", getter: (p) => returnOnEquity(p) },
    { label: "Conversión FCF / Bº", format: "percent", formula: "FCF / Beneficio neto", getter: (p) => fcfConversion(p) },
    { label: "SBC / FCF", format: "percent", formula: "Compensación en acciones / FCF", getter: (p) => sbcToFcf(p) },
  ],
};

function formatCell(row: RowDef, value: number | null | undefined) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  if (row.format === "perShare") return value.toFixed(2);
  if (row.format === "percent") return formatPercent(value);
  return formatCompact(value);
}

export function FinancialTable({
  periods,
  currency,
  ticker,
}: {
  periods: FinancialPeriod[];
  currency: string;
  ticker?: string;
}) {
  const tr = useTranslate();
  const [tab, setTab] = useState<TableTab>("summary");
  const activeRows = rowSets[tab];

  function exportCsv() {
    const header = ["Métrica", ...periods.map((p) => p.label)].join(",");
    const lines = activeRows.map((row) => [
      `"${row.label}"`,
      ...periods.map((period) => {
        const val = row.getter(period);
        return val === null || val === undefined || !Number.isFinite(val) ? "" : String(val);
      }),
    ].join(","));
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${ticker ?? "vericap"}-${tab}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="panel overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-[var(--line)] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="eyebrow">{tr("Estados financieros · Estilo Fiscal.ai")}</p>
          <h3 className="mt-0.5 text-sm font-bold">
            {tr("Importes en millones ·")} {tr(currency)}
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] p-0.5">
            {tabs.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={cn(
                  "focus-ring rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors",
                  tab === item.key
                    ? "bg-[var(--brand)] text-white"
                    : "text-[var(--muted)] hover:text-[var(--foreground)]",
                )}
              >
                {tr(item.label)}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={exportCsv}
            className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--line-strong)] bg-[var(--surface-raised)] px-2.5 text-[11px] font-bold hover:border-[var(--brand)]"
          >
            <Download size={13} />
            {tr("CSV")}
          </button>
        </div>
      </div>

      <div className="overflow-x-auto scrollbar-thin">
        <table className="w-full min-w-[820px] border-collapse text-xs">
          <thead>
            <tr className="bg-[var(--surface-muted)]/80">
              <th className="sticky left-0 z-10 min-w-52 bg-[var(--surface-muted)] px-4 py-2.5 text-left font-bold text-[var(--muted)]">
                {tr("Métrica")}
              </th>
              <th className="w-24 border-l border-[var(--line)] px-2 py-2.5 text-center text-[10px] font-bold uppercase text-[var(--muted)]">
                {tr("Tendencia")}
              </th>
              {periods.map((period) => (
                <th
                  key={period.id}
                  className={cn(
                    "min-w-22 border-l border-[var(--line)] px-3 py-2.5 text-right",
                    period.kind === "estimate" && "bg-[var(--brand-soft)] text-[var(--brand)]",
                    period.kind === "ttm" && "bg-amber-500/10 text-[var(--warning)]",
                  )}
                >
                  <span className="num block font-bold">{tr(period.label.replace("FY ", ""))}</span>
                  <span className="text-[9px] font-semibold uppercase tracking-wider opacity-80">
                    {tr(period.kind === "estimate" ? "Est." : period.kind === "ttm" ? "TTM" : "Real")}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {activeRows.map((row) => {
              const sparkValues = periods.map((p) => row.getter(p));
              return (
                <tr
                  key={row.label}
                  className="border-t border-[var(--line)] transition-colors hover:bg-[var(--surface-muted)]/45"
                >
                  <th
                    className={cn(
                      "sticky left-0 z-10 bg-[var(--surface)] px-4 py-2.5 text-left",
                      row.emphasis ? "font-bold text-[var(--foreground)]" : "font-medium text-[var(--foreground)]/90",
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span>{tr(row.label)}</span>
                      <span title={tr(row.formula)} className="cursor-help text-[var(--muted)] hover:text-[var(--brand)]">
                        <Info size={12} />
                      </span>
                    </span>
                  </th>
                  <td className="border-l border-[var(--line)] px-2 py-2 text-center">
                    <div className="inline-flex justify-center">
                      <Sparkline values={sparkValues} width={68} height={20} />
                    </div>
                  </td>
                  {periods.map((period) => {
                    const value = row.getter(period);
                    return (
                      <td
                        key={period.id}
                        title={tr(`${period.source} · ${row.formula}`)}
                        className={cn(
                          "num border-l border-[var(--line)] px-3 py-2.5 text-right",
                          row.emphasis && "font-bold",
                          period.kind === "estimate" && "bg-[var(--brand-soft)]/35",
                          period.kind === "ttm" && "bg-amber-500/[0.06]",
                        )}
                      >
                        {formatCell(row, value)}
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
  );
}
