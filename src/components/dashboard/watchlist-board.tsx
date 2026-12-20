"use client";

import { useTranslate } from "@/lib/i18n/language";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpDown, Calculator, GitCompareArrows, TrendingUp } from "lucide-react";
import { Sparkline } from "@/components/charts/sparkline";
import { useUserWorkspace } from "@/lib/storage/user-workspace";
import { formatCompact, formatCurrency, formatMultiple, formatPercent, formatSignedPercent } from "@/lib/formatting/numbers";
import { cn } from "@/lib/utils";

export type WatchlistRow = {
  ticker: string;
  name: string;
  sector: string;
  currency: string;
  accent: string;
  price: number;
  dailyChange: number | null;
  marketCap: number;
  roic: number | null;
  opMargin: number | null;
  fcfYield: number | null;
  pe: number | null;
  expectedRevCagr: number | null;
  impliedFcfCagr: number | null;
  qualityScore: number | null;
  qualityGrade: string;
  archetypeLabel: string;
  archetypeTone: "brand" | "positive" | "warning" | "negative" | "neutral";
  priceSeries: number[];
  gapToAttractive: number | null;
};

type SortKey = "qualityScore" | "fcfYield" | "roic" | "expectedRevCagr" | "impliedFcfCagr" | "gapToAttractive";

const toneClasses: Record<WatchlistRow["archetypeTone"], string> = {
  positive: "bg-emerald-500/12 text-[var(--positive)] ring-1 ring-emerald-500/20",
  brand: "bg-[var(--brand-soft)] text-[var(--brand)] ring-1 ring-[var(--brand)]/25",
  warning: "bg-amber-500/12 text-[var(--warning)] ring-1 ring-amber-500/20",
  negative: "bg-rose-500/12 text-[var(--negative)] ring-1 ring-rose-500/20",
  neutral: "bg-[var(--surface-muted)] text-[var(--muted)] ring-1 ring-[var(--line)]",
};

function scoreColor(score: number | null) {
  if (score === null) return "bg-[var(--line-strong)]";
  if (score >= 75) return "bg-[var(--positive)]";
  if (score >= 58) return "bg-[var(--brand)]";
  if (score >= 42) return "bg-[var(--warning)]";
  return "bg-[var(--negative)]";
}

export function WatchlistBoard({ rows }: { rows: WatchlistRow[] }) {
  const tr = useTranslate();
  const workspace = useUserWorkspace();
  const [sortBy, setSortBy] = useState<SortKey>("qualityScore");
  const [sortDesc, setSortDesc] = useState(true);
  const [filterText, setFilterText] = useState("");

  function toggleSort(key: SortKey) {
    if (sortBy === key) setSortDesc((v) => !v);
    else {
      setSortBy(key);
      setSortDesc(key !== "impliedFcfCagr");
    }
  }

  const filtered = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    const list = q
      ? rows.filter((r) =>
        r.ticker.toLowerCase().includes(q)
        || r.name.toLowerCase().includes(q)
        || r.archetypeLabel.toLowerCase().includes(q)
        || r.sector.toLowerCase().includes(q))
      : rows;
    return [...list].sort((a, b) => {
      const av = a[sortBy] ?? -999;
      const bv = b[sortBy] ?? -999;
      return sortDesc ? bv - av : av - bv;
    });
  }, [rows, filterText, sortBy, sortDesc]);

  const sortHeader = (label: string, key: SortKey, align = "text-right") => (
    <th className={cn("px-3 py-2.5", align)}>
      <button
        type="button"
        onClick={() => toggleSort(key)}
        className={cn(
          "inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider transition-colors hover:text-[var(--foreground)]",
          sortBy === key ? "text-[var(--brand)]" : "text-[var(--muted)]",
        )}
      >
        {tr(label)}
        <ArrowUpDown size={11} />
      </button>
    </th>
  );

  return (
    <section className="panel overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-[var(--line)] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="eyebrow">{tr("Watchlist inteligente")}</p>
          <h2 className="mt-0.5 text-sm font-bold">{tr("Ranking por calidad, valoración y Reverse DCF")}</h2>
        </div>
        <div className="flex items-center gap-2">
          <input
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder={tr("Filtrar ticker o arquetipo…")}
            className="focus-ring h-8 rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-3 text-xs placeholder:text-[var(--muted)]"
          />
          <Link
            href={`/compare?tickers=${rows.slice(0, 3).map((r) => r.ticker).join(",")}`}
            className="focus-ring inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--line-strong)] bg-[var(--surface-raised)] px-2.5 text-[11px] font-bold hover:border-[var(--brand)]"
          >
            <GitCompareArrows size={13} />
            {tr("Comparar")}
          </Link>
        </div>
      </div>

      <div className="overflow-x-auto scrollbar-thin">
        <table className="w-full min-w-[920px] text-xs">
          <thead>
            <tr className="border-b border-[var(--line)] bg-[var(--surface-muted)]/70">
              <th className="px-4 py-2.5 text-left text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                {tr("Empresa")}
              </th>
              <th className="px-3 py-2.5 text-right text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                {tr("Precio")}
              </th>
              <th className="px-3 py-2.5 text-center text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                {tr("Tendencia 3A")}
              </th>
              {sortHeader("Calidad", "qualityScore", "text-left")}
              {sortHeader("ROIC", "roic")}
              {sortHeader("FCF Yield", "fcfYield")}
              <th className="px-3 py-2.5 text-right text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                {tr("P/E")}
              </th>
              {sortHeader("Ing. 25–28E", "expectedRevCagr")}
              {sortHeader("FCF impl. (Rev.)", "impliedFcfCagr")}
              <th className="px-4 py-2.5 text-right text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                {tr("Acciones de empresa")}
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((row) => {
              const attractive = row.gapToAttractive !== null && row.gapToAttractive > 0.02;
              const fv = workspace.fairValues[row.ticker];
              const inBuyZone = Boolean(fv && row.price <= fv.targetBuyPrice);
              return (
                <tr
                  key={row.ticker}
                  className="border-t border-[var(--line)] transition-colors hover:bg-[var(--surface-muted)]/55"
                >
                  <td className="px-4 py-3">
                    <Link href={`/company/${row.ticker}`} className="flex items-center gap-3 group">
                      <span
                        style={{ background: row.accent }}
                        className="grid size-9 shrink-0 place-items-center rounded-lg text-[11px] font-extrabold text-white shadow-sm"
                      >
                        {tr(row.ticker.slice(0, 2))}
                      </span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-2">
                          <strong className="num text-sm group-hover:text-[var(--brand)]">{row.ticker}</strong>
                          <span className={cn("rounded-full px-1.5 py-0.5 text-[9px] font-bold", toneClasses[row.archetypeTone])}>
                            {tr(row.archetypeLabel)}
                          </span>
                          {inBuyZone && (
                            <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-[var(--positive)] ring-1 ring-emerald-500/35">
                              {tr("Bajo tu FV")}
                            </span>
                          )}
                        </span>
                        <span className="block truncate text-[11px] text-[var(--muted)]">
                          {row.name} · {formatCompact(row.marketCap, row.currency)}
                        </span>
                      </span>
                    </Link>
                  </td>

                  <td className="px-3 py-3 text-right">
                    <strong className="num block text-[13px]">{formatCurrency(row.price, row.currency)}</strong>
                    <span
                      className={cn(
                        "num text-[10px] font-bold",
                        row.dailyChange === null ? "text-[var(--muted)]" : row.dailyChange >= 0 ? "positive" : "negative",
                      )}
                    >
                      {formatSignedPercent(row.dailyChange)}
                    </span>
                  </td>

                  <td className="px-3 py-3 text-center">
                    <div className="inline-flex justify-center">
                      <Sparkline values={row.priceSeries} />
                    </div>
                  </td>

                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2">
                      <span className="num w-7 text-xs font-extrabold">{tr(row.qualityScore ?? "—")}</span>
                      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[var(--line)]">
                        <div
                          className={cn("h-full rounded-full", scoreColor(row.qualityScore))}
                          style={{ width: `${row.qualityScore ?? 0}%` }}
                        />
                      </div>
                      <span className="rounded bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--muted)]">
                        {tr(row.qualityGrade)}
                      </span>
                    </div>
                  </td>

                  <td className="num px-3 py-3 text-right font-semibold">
                    <span className={row.roic !== null && row.roic >= 0.15 ? "positive" : ""}>
                      {formatPercent(row.roic)}
                    </span>
                  </td>

                  <td className="num px-3 py-3 text-right font-semibold">
                    {formatPercent(row.fcfYield)}
                  </td>

                  <td className="num px-3 py-3 text-right text-[var(--muted)]">
                    {formatMultiple(row.pe)}
                  </td>

                  <td className="num px-3 py-3 text-right font-bold text-[var(--brand)]">
                    {formatPercent(row.expectedRevCagr)}
                  </td>

                  <td className="num px-3 py-3 text-right">
                    <span
                      title={tr("Crecimiento anual del FCF implícito en el precio actual (WACC 10%, g terminal 3%)")}
                      className={cn(
                        "inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold",
                        row.impliedFcfCagr === null
                          ? "text-[var(--muted)]"
                          : attractive
                            ? "bg-emerald-500/12 text-[var(--positive)]"
                            : "bg-amber-500/12 text-[var(--warning)]",
                      )}
                    >
                      {formatPercent(row.impliedFcfCagr)}
                    </span>
                  </td>

                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <Link
                        href={`/calculators/eps-return?ticker=${row.ticker}`}
                        title={tr("Modelar retorno EPS")}
                        className="focus-ring grid size-7 place-items-center rounded-md border border-[var(--line)] text-[var(--muted)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand)]"
                      >
                        <Calculator size={13} />
                      </Link>
                      <Link
                        href={`/calculators/dcf?ticker=${row.ticker}`}
                        title={tr("Abrir DCF / Reverse DCF")}
                        className="focus-ring grid size-7 place-items-center rounded-md border border-[var(--line)] text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
                      >
                        <TrendingUp size={13} />
                      </Link>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
