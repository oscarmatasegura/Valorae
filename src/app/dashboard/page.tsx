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
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { MetricCard } from "@/components/financials/metric-card";
import { WatchlistBoard, type WatchlistRow } from "@/components/dashboard/watchlist-board";
import { analyzeCompany } from "@/lib/financial/insights";
import { cagr, fcfYield, operatingMargin, returnOnInvestedCapital } from "@/lib/financial/metrics";
import { calculateTtm } from "@/lib/financial/ttm";
import { formatPercent } from "@/lib/formatting/numbers";
import { mockCompanies } from "@/lib/providers/mock/data";

export default function DashboardPage() {
  const enriched = mockCompanies.map((company) => {
    const ttm = calculateTtm(company.quarterly);
    const latest = ttm ?? company.annual.at(-1)!;
    const analysis = analyzeCompany({ ...company, ttm });
    const latestAnnual = company.annual.at(-1);
    const lastEstimate = company.estimates.at(-1);
    const forecastYears = latestAnnual && lastEstimate
      ? Math.max(1, lastEstimate.fiscalYear - latestAnnual.fiscalYear)
      : 3;
    const expectedRevCagr = cagr(latestAnnual?.revenue ?? null, lastEstimate?.revenue ?? null, forecastYears);
    const fcfYieldVal = fcfYield(latest, company.profile.marketCap);
    const roic = returnOnInvestedCapital(latest);
    const gapToAttractive = expectedRevCagr !== null && analysis.reverseDcfImpliedGrowth !== null
      ? expectedRevCagr - analysis.reverseDcfImpliedGrowth
      : null;

    const row: WatchlistRow = {
      ticker: company.profile.ticker,
      name: company.profile.name,
      sector: company.profile.sector,
      currency: company.profile.currency,
      accent: company.profile.accent,
      price: company.profile.price,
      dailyChange: company.profile.dailyChange,
      marketCap: company.profile.marketCap,
      roic,
      opMargin: operatingMargin(latest),
      fcfYield: fcfYieldVal,
      pe: analysis.metrics.pe,
      expectedRevCagr,
      impliedFcfCagr: analysis.reverseDcfImpliedGrowth,
      qualityScore: analysis.healthScore.total,
      qualityGrade: analysis.healthScore.grade,
      archetypeLabel: analysis.archetype.label,
      archetypeTone: analysis.archetype.tone,
      priceSeries: company.priceHistory.map((p) => p.price),
      gapToAttractive,
    };

    return { company, analysis, row };
  });

  const validScores = enriched.map((e) => e.row.qualityScore).filter((v): v is number => v !== null);
  const avgScore = validScores.length > 0
    ? Math.round(validScores.reduce((sum, v) => sum + v, 0) / validScores.length)
    : null;
  const avgGrowth = enriched.reduce((sum, e) => sum + (e.row.expectedRevCagr ?? 0), 0) / enriched.length;
  const avgFcfYield = enriched.reduce((sum, e) => sum + (e.row.fcfYield ?? 0), 0) / enriched.length;
  const attractiveCount = enriched.filter((e) => (e.row.gapToAttractive ?? -1) > 0.02).length;

  return (
    <div className="page">
      <div className="mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="eyebrow">Centro de análisis · Quality &amp; GARP</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Panel de control Valorae
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[var(--muted)]">
            Prioriza negocios de calidad, compara su crecimiento frente al precio actual y gestiona tus posiciones y tesis en un solo lugar.
          </p>
        </div>
        <Link
          href="/portfolio"
          className="focus-ring inline-flex items-center gap-2 self-start rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold transition-colors hover:border-[var(--positive)] hover:text-[var(--positive)] md:self-auto"
        >
          <Briefcase size={14} className="text-[var(--positive)]" />
          Abrir Mi Cartera
          <ArrowRight size={13} />
        </Link>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <MetricCard
          label="Empresas seguidas"
          value={String(enriched.length)}
          footer="5 perfiles contrastados"
          icon={<Building2 size={14} />}
          tone="brand"
        />
        <MetricCard
          label="Quality Score medio"
          value={avgScore !== null ? `${avgScore} / 100` : "—"}
          footer="Ponderación en 5 pilares"
          icon={<Award size={14} />}
          tone="positive"
        />
        <MetricCard
          label="FCF Yield promedio"
          value={formatPercent(avgFcfYield)}
          change={avgGrowth}
          footer="CAGR ingresos 2025–28E medio"
          icon={<CircleDollarSign size={14} />}
          tone="brand"
        />
        <MetricCard
          label="Posible margen atractivo"
          value={`${attractiveCount} / ${enriched.length}`}
          footer="CAGR esp. > FCF implícito +2 pp"
          icon={<Sparkles size={14} />}
          tone="positive"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <WatchlistBoard rows={enriched.map((e) => e.row)} />

        <div className="space-y-4">
          <section className="panel p-4">
            <div className="mb-3.5 flex items-center justify-between">
              <div>
                <p className="eyebrow">Acciones rápidas</p>
                <h2 className="mt-0.5 text-sm font-bold">Modelización</h2>
              </div>
              <Calculator size={16} className="text-[var(--brand)]" />
            </div>
            <div className="space-y-2">
              <Link
                href="/calculators/eps-return?ticker=NOVA"
                className="flex items-center gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/50 p-3 transition-colors hover:border-[var(--brand)]"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--brand-soft)] text-[var(--brand)]">
                  <Sparkles size={15} />
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block text-xs">Retorno EPS año a año</strong>
                  <span className="block truncate text-[10px] text-[var(--muted)]">
                    Descomposición y estrés
                  </span>
                </span>
                <ArrowRight size={14} className="text-[var(--muted)]" />
              </Link>

              <Link
                href="/calculators/fcf-return?ticker=HARV"
                className="flex items-center gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/50 p-3 transition-colors hover:border-[var(--positive)]"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-emerald-500/12 text-[var(--positive)]">
                  <CircleDollarSign size={15} />
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block text-xs">Retorno FCF y recompras</strong>
                  <span className="block truncate text-[10px] text-[var(--muted)]">
                    Evita doble conteo
                  </span>
                </span>
                <ArrowRight size={14} className="text-[var(--muted)]" />
              </Link>

              <Link
                href="/calculators/dcf?ticker=NOVA"
                className="flex items-center gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/50 p-3 transition-colors hover:border-[var(--accent)]"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-cyan-500/12 text-[var(--accent)]">
                  <TrendingUp size={15} />
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block text-xs">DCF y Reverse DCF</strong>
                  <span className="block truncate text-[10px] text-[var(--muted)]">
                    ¿Qué descuenta el precio?
                  </span>
                </span>
                <ArrowRight size={14} className="text-[var(--muted)]" />
              </Link>

              <Link
                href="/compare?tickers=NOVA,HARV,VRTX"
                className="flex items-center gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/50 p-3 transition-colors hover:border-[var(--line-strong)]"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-purple-500/12 text-purple-400">
                  <GitCompareArrows size={15} />
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block text-xs">Comparador multi-empresa</strong>
                  <span className="block truncate text-[10px] text-[var(--muted)]">
                    Coste de oportunidad
                  </span>
                </span>
                <ArrowRight size={14} className="text-[var(--muted)]" />
              </Link>
            </div>
          </section>

          <section className="panel border-[var(--brand)]/25 p-4">
            <div className="mb-3 flex items-center gap-2 text-[var(--brand)]">
              <Briefcase size={15} />
              <strong className="text-xs">Mi Perfil de Inversor</strong>
            </div>
            <div className="space-y-2">
              <Link
                href="/portfolio"
                className="flex items-center justify-between rounded-lg bg-[var(--surface-muted)]/70 px-3 py-2 text-xs font-bold transition-colors hover:bg-[var(--brand-soft)] hover:text-[var(--brand)]"
              >
                <span className="flex items-center gap-2"><Briefcase size={13} />Mi Cartera y P&amp;L</span>
                <ArrowRight size={13} />
              </Link>
              <Link
                href="/theses"
                className="flex items-center justify-between rounded-lg bg-[var(--surface-muted)]/70 px-3 py-2 text-xs font-bold transition-colors hover:bg-[var(--brand-soft)] hover:text-[var(--brand)]"
              >
                <span className="flex items-center gap-2"><BookOpen size={13} />Diario de Tesis</span>
                <ArrowRight size={13} />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
