"use client";

import { useTranslate } from "@/lib/i18n/language";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpDown,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Download,
  LoaderCircle,
  RefreshCw,
  Search,
  TrendingUp,
} from "lucide-react";
import {
  SP500_COMPANIES,
  SP500_FEATURED_TICKERS,
  SP500_SECTORS,
} from "@/lib/data/sp500";
import {
  formatCurrency,
  formatMillions,
  formatMultiple,
  formatSignedPercent,
} from "@/lib/formatting/numbers";
import { cn } from "@/lib/utils";

type EstimateRow = {
  ticker: string;
  price: number | null;
  dailyChange: number | null;
  currency: string;
  forwardPeFy1: number | null;
  forwardPeFy2: number | null;
  ntmPe: number | null;
  epsFy1: number | null;
  epsFy2: number | null;
  epsGrowthFy2: number | null;
  revFy1M: number | null;
  revFy2M: number | null;
  revGrowthFy2: number | null;
  epsRevision30dPct: number | null;
  epsRevision90dPct: number | null;
  targetMeanPrice: number | null;
  targetUpsidePct: number | null;
  analysts: number | null;
  recommendationKey: string | null;
  nextEarningsDate: string | null;
};

type SortKey =
  | "default"
  | "forwardPeFy1"
  | "forwardPeFy2"
  | "epsGrowthFy2"
  | "epsRevision90dPct"
  | "targetUpsidePct"
  | "analysts";

const PAGE_SIZE = 15;

export function Sp500EstimatesExplorer() {
  const tr = useTranslate();
  const [query, setQuery] = useState("");
  const [sector, setSector] = useState<string>("Destacadas");
  const [page, setPage] = useState(0);
  const [sortKey, setSortKey] = useState<SortKey>("default");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [estimatesByTicker, setEstimatesByTicker] = useState<Record<string, EstimateRow>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const filteredCompanies = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term && sector === "Destacadas") {
      const byTicker = new Map(SP500_COMPANIES.map((c) => [c.ticker, c]));
      return SP500_FEATURED_TICKERS.map((t) => byTicker.get(t)).filter((c): c is NonNullable<typeof c> => Boolean(c));
    }
    return SP500_COMPANIES.filter((c) => {
      const matchesSector = sector === "Destacadas" || sector === "Todas" || c.sector === sector;
      const matchesQuery = !term
        || c.ticker.toLowerCase().includes(term)
        || c.name.toLowerCase().includes(term)
        || c.subIndustry.toLowerCase().includes(term);
      return matchesSector && matchesQuery;
    });
  }, [query, sector]);

  const totalPages = Math.max(1, Math.ceil(filteredCompanies.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const visibleSlice = useMemo(
    () => filteredCompanies.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE),
    [filteredCompanies, safePage],
  );

  const visibleTickersKey = useMemo(
    () => visibleSlice.map((c) => c.ticker).join(","),
    [visibleSlice],
  );

  useEffect(() => {
    if (!visibleTickersKey) return;
    const tickers = visibleTickersKey.split(",").filter(Boolean);
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/estimates/batch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tickers }),
        });
        if (!res.ok) throw new Error("No se pudieron cargar las estimaciones de este bloque.");
        const data = await res.json() as { items: EstimateRow[]; updatedAt: string };
        if (!active) return;
        setEstimatesByTicker((prev) => {
          const next = { ...prev };
          for (const item of data.items) next[item.ticker] = item;
          return next;
        });
        setUpdatedAt(data.updatedAt);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Error cargando estimaciones");
      } finally {
        if (active) setLoading(false);
      }
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [visibleTickersKey, reloadNonce]);

  function toggleSort(next: SortKey) {
    if (sortKey === next) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(next);
      setSortDir(next === "forwardPeFy1" || next === "forwardPeFy2" ? "asc" : "desc");
    }
  }

  const sortedRows = useMemo(() => {
    const base = visibleSlice.map((c) => ({ company: c, est: estimatesByTicker[c.ticker] ?? null }));
    if (sortKey === "default") return base;
    return [...base].sort((a, b) => {
      const av = a.est?.[sortKey] ?? null;
      const bv = b.est?.[sortKey] ?? null;
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      return sortDir === "asc" ? av - bv : bv - av;
    });
  }, [visibleSlice, estimatesByTicker, sortKey, sortDir]);

  const stats = useMemo(() => {
    const loaded = visibleSlice.map((c) => estimatesByTicker[c.ticker]).filter((e): e is EstimateRow => Boolean(e));
    const peValues = loaded.map((e) => e.forwardPeFy1).filter((v): v is number => v !== null && v > 0 && v < 200).sort((a, b) => a - b);
    const medianPe = peValues.length > 0 ? peValues[Math.floor(peValues.length / 2)] : null;
    const positiveRev90 = loaded.filter((e) => (e.epsRevision90dPct ?? 0) > 0.001).length;
    return { loadedCount: loaded.length, medianPe, positiveRev90 };
  }, [visibleSlice, estimatesByTicker]);

  function selectSector(next: string) {
    setSector(next);
    setPage(0);
  }

  function exportCsv() {
    const header = [
      "Ticker",
      "Empresa",
      "Sector",
      "Precio",
      "Fwd_PE_FY1",
      "Fwd_PE_FY2",
      "EPS_FY1",
      "EPS_FY2",
      "Crec_EPS_FY2_pct",
      "Ingresos_FY1_M",
      "Rev_90d_pct",
      "Upside_Obj_pct",
      "Analistas",
    ];
    const lines = sortedRows.map(({ company, est }) => [
      company.ticker,
      `"${company.name.replaceAll('"', '""')}"`,
      `"${company.sector}"`,
      est?.price ?? "",
      est?.forwardPeFy1 !== null && est?.forwardPeFy1 !== undefined ? est.forwardPeFy1.toFixed(2) : "",
      est?.forwardPeFy2 !== null && est?.forwardPeFy2 !== undefined ? est.forwardPeFy2.toFixed(2) : "",
      est?.epsFy1 !== null && est?.epsFy1 !== undefined ? est.epsFy1.toFixed(2) : "",
      est?.epsFy2 !== null && est?.epsFy2 !== undefined ? est.epsFy2.toFixed(2) : "",
      est?.epsGrowthFy2 !== null && est?.epsGrowthFy2 !== undefined ? (est.epsGrowthFy2 * 100).toFixed(2) : "",
      est?.revFy1M !== null && est?.revFy1M !== undefined ? Math.round(est.revFy1M) : "",
      est?.epsRevision90dPct !== null && est?.epsRevision90dPct !== undefined ? (est.epsRevision90dPct * 100).toFixed(2) : "",
      est?.targetUpsidePct !== null && est?.targetUpsidePct !== undefined ? (est.targetUpsidePct * 100).toFixed(2) : "",
      est?.analysts ?? "",
    ].join(","));
    const csv = [header.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `valorae-sp500-estimates-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="page">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">{tr("Consenso de analistas · Índice S&P 500")}</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            {tr("Estimaciones S&P 500")}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--muted)]">
            {tr("Explora Forward P/E (FY1/FY2), crecimiento esperado de EPS, revisiones a 90 días y precio objetivo para las")} {SP500_COMPANIES.length} {tr("empresas del índice.")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={exportCsv}
            className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-xs font-bold hover:border-[var(--positive)] hover:text-[var(--positive)]"
          >
            <Download size={14} />
            {tr("Exportar CSV")}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => setReloadNonce((n) => n + 1)}
            className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-xs font-bold hover:border-[var(--brand)] disabled:opacity-60"
          >
            {loading ? <LoaderCircle size={14} className="animate-spin" /> : <RefreshCw size={14} />}
            {tr(loading ? "Cargando…" : "Actualizar bloque")}
          </button>
        </div>
      </div>

      {/* Top KPI Strip */}
      <div className="mb-5 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="panel p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">{tr("Universo S&P 500")}</p>
          <strong className="num mt-1 block text-2xl font-extrabold">{SP500_COMPANIES.length}</strong>
          <p className="mt-0.5 text-[11px] text-[var(--muted)]">{filteredCompanies.length} {tr("coinciden con el filtro")}</p>
        </div>
        <div className="panel p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">{tr("Cargadas en vista")}</p>
          <strong className="num mt-1 block text-2xl font-extrabold text-[var(--brand)]">
            {tr(stats.loadedCount)} / {visibleSlice.length}
          </strong>
          <p className="mt-0.5 text-[11px] text-[var(--muted)]">{tr("Caché servidor 6 h")}</p>
        </div>
        <div className="panel p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">{tr("Fwd P/E FY1 mediano")}</p>
          <strong className="num mt-1 block text-2xl font-extrabold text-[var(--accent)]">
            {formatMultiple(stats.medianPe)}
          </strong>
          <p className="mt-0.5 text-[11px] text-[var(--muted)]">{tr("Del bloque visible")}</p>
        </div>
        <div className="panel p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">{tr("Revisiones 90d al alza")}</p>
          <strong className="num mt-1 block text-2xl font-extrabold text-[var(--positive)]">
            {tr(stats.positiveRev90)}
          </strong>
          <p className="mt-0.5 text-[11px] text-[var(--muted)]">{tr("De")} {tr(stats.loadedCount)} {tr("analizadas")}</p>
        </div>
      </div>

      {/* Search & Sector Filters */}
      <section className="panel mb-5 space-y-3 p-4">
        <div className="relative max-w-md">
          <Search size={15} className="pointer-events-none absolute left-3 top-2.5 text-[var(--muted)]" />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            placeholder={tr("Buscar ticker, empresa o subindustria (ej. MSFT, Semi, Banks)…")}
            className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] pl-9 pr-3 text-xs font-medium"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {["Destacadas", "Todas", ...SP500_SECTORS.map((s) => s.name)].map((label) => {
            const count = label === "Destacadas"
              ? SP500_FEATURED_TICKERS.length
              : label === "Todas"
                ? SP500_COMPANIES.length
                : SP500_SECTORS.find((s) => s.name === label)?.count ?? 0;
            const active = sector === label;
            return (
              <button
                key={label}
                type="button"
                onClick={() => selectSector(label)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[10.5px] font-bold transition-colors",
                  active
                    ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]"
                    : "border-[var(--line)] bg-[var(--surface-muted)]/50 text-[var(--muted)] hover:border-[var(--line-strong)] hover:text-[var(--foreground)]",
                )}
              >
                {tr(label)} <span className="num opacity-70">({tr(count)})</span>
              </button>
            );
          })}
        </div>
      </section>

      {error && (
        <p className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-[var(--negative)]">
          {tr(error)}
        </p>
      )}

      {/* Sortable Estimates Table */}
      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <TrendingUp size={15} className="text-[var(--positive)]" />
            <h2 className="text-sm font-extrabold">
              {tr(sector === "Destacadas" && !query.trim()
                ? "Líderes del S&P 500"
                : `Resultados (${filteredCompanies.length})`)}
            </h2>
            {loading && <LoaderCircle size={13} className="animate-spin text-[var(--brand)]" />}
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="num text-[var(--muted)]">
              {tr("Página")} {tr(safePage + 1)} / {tr(totalPages)}
            </span>
            <button
              type="button"
              disabled={safePage === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="grid size-7 place-items-center rounded-md border border-[var(--line)] hover:border-[var(--brand)] disabled:opacity-40"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              className="grid size-7 place-items-center rounded-md border border-[var(--line)] hover:border-[var(--brand)] disabled:opacity-40"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-[980px] text-xs">
            <thead>
              <tr className="bg-[var(--surface-muted)]/75 text-[var(--muted)]">
                <th className="px-4 py-3 text-left">{tr("Empresa")}</th>
                <th className="px-3 py-3 text-right">{tr("Precio")}</th>
                <th className="px-3 py-3 text-right">
                  <button type="button" onClick={() => toggleSort("forwardPeFy1")} className="inline-flex items-center gap-1 font-bold hover:text-[var(--foreground)]">
                    {tr("Fwd P/E FY1")} <ArrowUpDown size={11} />
                  </button>
                </th>
                <th className="px-3 py-3 text-right">
                  <button type="button" onClick={() => toggleSort("forwardPeFy2")} className="inline-flex items-center gap-1 font-bold hover:text-[var(--foreground)]">
                    {tr("Fwd P/E FY2")} <ArrowUpDown size={11} />
                  </button>
                </th>
                <th className="px-3 py-3 text-right">{tr("EPS FY1 / FY2")}</th>
                <th className="px-3 py-3 text-right">
                  <button type="button" onClick={() => toggleSort("epsGrowthFy2")} className="inline-flex items-center gap-1 font-bold hover:text-[var(--foreground)]">
                    {tr("Crec. EPS FY2")} <ArrowUpDown size={11} />
                  </button>
                </th>
                <th className="px-3 py-3 text-right">{tr("Ing. FY1")}</th>
                <th className="px-3 py-3 text-right">
                  <button type="button" onClick={() => toggleSort("epsRevision90dPct")} className="inline-flex items-center gap-1 font-bold hover:text-[var(--foreground)]">
                    {tr("Rev. 90d")} <ArrowUpDown size={11} />
                  </button>
                </th>
                <th className="px-3 py-3 text-right">
                  <button type="button" onClick={() => toggleSort("targetUpsidePct")} className="inline-flex items-center gap-1 font-bold hover:text-[var(--foreground)]">
                    {tr("Upside Obj.")} <ArrowUpDown size={11} />
                  </button>
                </th>
                <th className="px-3 py-3 text-right">
                  <button type="button" onClick={() => toggleSort("analysts")} className="inline-flex items-center gap-1 font-bold hover:text-[var(--foreground)]">
                    {tr("Anal.")} <ArrowUpDown size={11} />
                  </button>
                </th>
                <th className="px-4 py-3 text-right">{tr("Acciones")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {sortedRows.map(({ company, est }) => {
                const isRowLoading = loading && !est;
                return (
                  <tr key={company.ticker} className="transition-colors hover:bg-[var(--surface-muted)]/40">
                    <td className="px-4 py-3">
                      <Link href={`/company/${company.ticker}`} className="group block min-w-[170px]">
                        <strong className="num text-sm font-extrabold group-hover:text-[var(--brand)]">
                          {company.ticker}
                        </strong>
                        <span className="block truncate text-[11px] text-[var(--muted)]">
                          {company.name} · {tr(company.sector)}
                        </span>
                      </Link>
                    </td>
                    <td className="num px-3 py-3 text-right font-bold">
                      {tr(isRowLoading ? "…" : formatCurrency(est?.price ?? null, est?.currency ?? "USD"))}
                    </td>
                    <td className="num px-3 py-3 text-right font-extrabold text-[var(--brand)]">
                      {tr(isRowLoading ? "…" : formatMultiple(est?.forwardPeFy1 ?? null))}
                    </td>
                    <td className="num px-3 py-3 text-right font-bold text-[var(--accent)]">
                      {tr(isRowLoading ? "…" : formatMultiple(est?.forwardPeFy2 ?? null))}
                    </td>
                    <td className="num px-3 py-3 text-right text-[var(--muted)]">
                      {tr(isRowLoading
                        ? "…"
                        : est?.epsFy1 !== null && est?.epsFy2 !== null && est?.epsFy1 !== undefined && est?.epsFy2 !== undefined
                          ? `${formatCurrency(est.epsFy1, est.currency)} / ${formatCurrency(est.epsFy2, est.currency)}`
                          : "—")}
                    </td>
                    <td className={cn("num px-3 py-3 text-right font-bold", (est?.epsGrowthFy2 ?? 0) >= 0 ? "positive" : "negative")}>
                      {tr(isRowLoading ? "…" : formatSignedPercent(est?.epsGrowthFy2 ?? null))}
                    </td>
                    <td className="num px-3 py-3 text-right">
                      {tr(isRowLoading ? "…" : formatMillions(est?.revFy1M ?? null, est?.currency ?? "USD"))}
                    </td>
                    <td className="px-3 py-3 text-right">
                      {isRowLoading ? "…" : (
                        <span className={cn(
                          "num inline-block rounded px-1.5 py-0.5 text-[10.5px] font-bold",
                          (est?.epsRevision90dPct ?? 0) > 0.001
                            ? "bg-emerald-500/15 text-[var(--positive)]"
                            : (est?.epsRevision90dPct ?? 0) < -0.001
                              ? "bg-rose-500/15 text-[var(--negative)]"
                              : "bg-[var(--surface-muted)] text-[var(--muted)]",
                        )}>
                          {formatSignedPercent(est?.epsRevision90dPct ?? null)}
                        </span>
                      )}
                    </td>
                    <td className={cn("num px-3 py-3 text-right font-bold", (est?.targetUpsidePct ?? 0) >= 0 ? "positive" : "negative")}>
                      {tr(isRowLoading ? "…" : formatSignedPercent(est?.targetUpsidePct ?? null))}
                    </td>
                    <td className="num px-3 py-3 text-right text-[var(--muted)]">
                      {tr(isRowLoading ? "…" : (est?.analysts ?? "—"))}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/calculators/eps-return?ticker=${company.ticker}`}
                          title={tr("Abrir Retorno EPS")}
                          className="grid size-7 place-items-center rounded-md border border-[var(--line)] text-[var(--muted)] hover:border-[var(--positive)] hover:text-[var(--positive)]"
                        >
                          <Calculator size={12} />
                        </Link>
                        <Link
                          href={`/company/${company.ticker}`}
                          title={tr("Abrir ficha completa")}
                          className="grid size-7 place-items-center rounded-md border border-[var(--line)] text-[var(--muted)] hover:border-[var(--brand)] hover:text-[var(--brand)]"
                        >
                          <ArrowRight size={12} />
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="border-t border-[var(--line)] bg-[var(--surface-muted)]/35 px-5 py-2.5 text-[10.5px] text-[var(--muted)]">
          {tr("Fuente: Yahoo Finance (`quoteSummary` · consenso de analistas). Se cargan bloques de 15 empresas por página con caché en servidor de 6 h para máxima rapidez.")} {tr(updatedAt ? `Última consulta: ${updatedAt}.` : "")}
        </p>
      </section>
    </div>
  );
}
