"use client";

import { useTranslate } from "@/lib/i18n/language";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  Building2,
  Calculator,
  CircleDollarSign,
  GitCompareArrows,
  LoaderCircle,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { MetricCard } from "@/components/financials/metric-card";
import { WatchlistBoard, type WatchlistRow } from "@/components/dashboard/watchlist-board";
import { formatPercent } from "@/lib/formatting/numbers";
import { cn } from "@/lib/utils";

type Mode = "real" | "demo";

export function DashboardView({ demoRows }: { demoRows: WatchlistRow[] }) {
  const tr = useTranslate();
  const [mode, setMode] = useState<Mode>("real");
  const [realRows, setRealRows] = useState<WatchlistRow[] | null>(null);
  const [loadingReal, setLoadingReal] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoadingReal(true);
      try {
        const res = await fetch("/api/dashboard/watchlist");
        if (!res.ok) return;
        const data = await res.json() as { rows?: WatchlistRow[] };
        if (active && Array.isArray(data.rows) && data.rows.length > 0) {
          setRealRows(data.rows);
        }
      } catch {} finally {
        if (active) setLoadingReal(false);
      }
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  const showingReal = mode === "real" && realRows !== null && realRows.length > 0;
  const rows = showingReal ? realRows : demoRows;

  const stats = useMemo(() => {
    const validScores = rows.map((r) => r.qualityScore).filter((v): v is number => v !== null);
    const avgScore = validScores.length > 0
      ? Math.round(validScores.reduce((s, v) => s + v, 0) / validScores.length)
      : null;

    const validGrowth = rows.map((r) => r.expectedRevCagr).filter((v): v is number => v !== null);
    const avgGrowth = validGrowth.length > 0
      ? validGrowth.reduce((s, v) => s + v, 0) / validGrowth.length
      : null;

    const validFcf = rows.map((r) => r.fcfYield).filter((v): v is number => v !== null);
    const avgFcfYield = validFcf.length > 0
      ? validFcf.reduce((s, v) => s + v, 0) / validFcf.length
      : null;

    const attractiveCount = rows.filter((r) => (r.gapToAttractive ?? -1) > 0.02).length;
    return { avgScore, avgGrowth, avgFcfYield, attractiveCount };
  }, [rows]);

  const flagshipTicker = showingReal ? "GOOGL" : "NOVA";
  const secondaryTicker = showingReal ? "META" : "HARV";
  const compareParam = showingReal ? "GOOGL,META,NVDA" : "NOVA,HARV,VRTX";

  return (
    <div className="page">
      <div className="mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="eyebrow">{tr("Centro de análisis · Quality & GARP")}</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            {tr("Panel de control VeriCap")}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[var(--muted)]">
            {tr("Prioriza negocios de calidad, compara su crecimiento frente al precio actual y gestiona tus posiciones y tesis en un solo lugar.")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] p-0.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setMode("real")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors",
                mode === "real" ? "bg-[var(--brand)] text-white" : "text-[var(--muted)] hover:text-[var(--foreground)]",
              )}
            >
              {loadingReal && !realRows && <LoaderCircle size={12} className="animate-spin" />}
              {tr("Cotizadas reales (")}{tr(realRows?.length ?? 9)})
            </button>
            <button
              type="button"
              onClick={() => setMode("demo")}
              className={cn(
                "rounded-lg px-3 py-1.5 transition-colors",
                mode === "demo" ? "bg-[var(--foreground)] text-[var(--surface)]" : "text-[var(--muted)] hover:text-[var(--foreground)]",
              )}
            >
              {tr("Demo (")}{demoRows.length})
            </button>
          </div>

          <Link
            href="/theses"
            className="focus-ring inline-flex h-9 items-center gap-2 rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-xs font-bold transition-colors hover:border-[var(--brand)] hover:text-[var(--brand)]"
          >
            <BookOpen size={14} className="text-[var(--brand)]" />
            {tr("Diario de Tesis")}
            <ArrowRight size={13} />
          </Link>
        </div>
      </div>

      {/* Visible AI Research Entry */}
      <section className="panel mb-6 flex flex-col gap-3 border-[var(--brand)]/30 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#3b82f6] to-[#06b6d4] text-white">
            <Sparkles size={16} />
          </span>
          <div>
            <strong className="block text-xs font-extrabold">{tr("¿Qué empresa quieres investigar?")}</strong>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {[
                "Compara Google, Meta y NVIDIA",
                "Reverse DCF de TSM al 10%",
                "Riesgos en el 10-K de ORCL",
              ].map((q) => (
                <Link
                  key={q}
                  href={`/research?q=${encodeURIComponent(tr(q))}`}
                  className="rounded-full border border-[var(--line)] bg-[var(--surface-muted)]/60 px-2 py-0.5 text-[10px] font-semibold text-[var(--muted)] hover:border-[var(--brand)] hover:text-[var(--foreground)]"
                >
                  {tr(q)}
                </Link>
              ))}
            </div>
          </div>
        </div>
        <Link
          href="/research"
          className="focus-ring inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[var(--brand)] px-4 text-xs font-bold text-white hover:opacity-90"
        >
          {tr("Abrir Investigación IA")}
          <ArrowRight size={13} />
        </Link>
      </section>

      <div className="mb-6 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <MetricCard
          label="Empresas seguidas"
          value={String(rows.length)}
          footer={showingReal ? "Datos reales SEC + Yahoo" : "5 perfiles demo offline"}
          icon={<Building2 size={14} />}
          tone="brand"
        />
        <MetricCard
          label="Quality Score medio"
          value={stats.avgScore !== null ? `${stats.avgScore} / 100` : "—"}
          footer="Ponderación en 4 pilares"
          icon={<Award size={14} />}
          tone="positive"
        />
        <MetricCard
          label="FCF Yield promedio"
          value={formatPercent(stats.avgFcfYield)}
          footer="Sobre capitalización actual"
          icon={<CircleDollarSign size={14} />}
          tone="brand"
        />
        <MetricCard
          label="Atractivo GARP"
          value={`${stats.attractiveCount} / ${rows.length}`}
          footer="Crec. esp. > Rev. DCF +2 pp"
          icon={<Sparkles size={14} />}
          tone="positive"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <WatchlistBoard rows={rows} />

        <div className="space-y-4">
          <section className="panel p-4">
            <div className="mb-3.5 flex items-center justify-between">
              <div>
                <p className="eyebrow">{tr("Acciones rápidas")}</p>
                <h2 className="mt-0.5 text-sm font-bold">{tr("Modelización")}</h2>
              </div>
              <Calculator size={16} className="text-[var(--brand)]" />
            </div>
            <div className="space-y-2">
              <Link
                href={`/calculators/eps-return?ticker=${flagshipTicker}`}
                className="flex items-center gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/50 p-3 transition-colors hover:border-[var(--brand)]"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--brand-soft)] text-[var(--brand)]">
                  <Sparkles size={15} />
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block text-xs">{tr("Retorno EPS año a año")}</strong>
                  <span className="block truncate text-[10px] text-[var(--muted)]">
                    {tr("Ejemplo:")} {tr(flagshipTicker)}
                  </span>
                </span>
                <ArrowRight size={14} className="text-[var(--muted)]" />
              </Link>

              <Link
                href={`/calculators/fcf-return?ticker=${secondaryTicker}`}
                className="flex items-center gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/50 p-3 transition-colors hover:border-[var(--positive)]"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-emerald-500/12 text-[var(--positive)]">
                  <CircleDollarSign size={15} />
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block text-xs">{tr("Retorno FCF y recompras")}</strong>
                  <span className="block truncate text-[10px] text-[var(--muted)]">
                    {tr("Ejemplo:")} {tr(secondaryTicker)}
                  </span>
                </span>
                <ArrowRight size={14} className="text-[var(--muted)]" />
              </Link>

              <Link
                href={`/calculators/dcf?ticker=${flagshipTicker}`}
                className="flex items-center gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/50 p-3 transition-colors hover:border-[var(--accent)]"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-cyan-500/12 text-[var(--accent)]">
                  <TrendingUp size={15} />
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block text-xs">{tr("DCF y Reverse DCF")}</strong>
                  <span className="block truncate text-[10px] text-[var(--muted)]">
                    {tr("¿Qué descuenta el precio?")}
                  </span>
                </span>
                <ArrowRight size={14} className="text-[var(--muted)]" />
              </Link>

              <Link
                href="/estimates"
                className="flex items-center gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/50 p-3 transition-colors hover:border-[var(--warning)]"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-amber-500/12 text-[var(--warning)]">
                  <TrendingUp size={15} />
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block text-xs">{tr("Estimaciones S&P 500")}</strong>
                  <span className="block truncate text-[10px] text-[var(--muted)]">
                    {tr("503 empresas · Forward P/E")}
                  </span>
                </span>
                <ArrowRight size={14} className="text-[var(--muted)]" />
              </Link>

              <Link
                href={`/compare?tickers=${compareParam}`}
                className="flex items-center gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/50 p-3 transition-colors hover:border-[var(--line-strong)]"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-purple-500/12 text-purple-400">
                  <GitCompareArrows size={15} />
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block text-xs">{tr("Comparador multi-empresa")}</strong>
                  <span className="block truncate text-[10px] text-[var(--muted)]">
                    {tr(compareParam.replaceAll(",", " vs "))}
                  </span>
                </span>
                <ArrowRight size={14} className="text-[var(--muted)]" />
              </Link>
            </div>
          </section>

          <section className="panel border-[var(--brand)]/25 p-4">
            <div className="mb-3 flex items-center gap-2 text-[var(--brand)]">
              <Briefcase size={15} />
              <strong className="text-xs">{tr("Mi Perfil de Inversor")}</strong>
            </div>
            <div className="space-y-2">
              <Link
                href="/portfolio"
                className="flex items-center justify-between rounded-lg bg-[var(--surface-muted)]/70 px-3 py-2 text-xs font-bold transition-colors hover:bg-[var(--brand-soft)] hover:text-[var(--brand)]"
              >
                <span className="flex items-center gap-2"><Briefcase size={13} />{tr("Mi Cartera y Auditor IA")}</span>
                <ArrowRight size={13} />
              </Link>
              <Link
                href="/theses"
                className="flex items-center justify-between rounded-lg bg-[var(--surface-muted)]/70 px-3 py-2 text-xs font-bold transition-colors hover:bg-[var(--brand-soft)] hover:text-[var(--brand)]"
              >
                <span className="flex items-center gap-2"><BookOpen size={13} />{tr("Diario de Tesis")}</span>
                <ArrowRight size={13} />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
