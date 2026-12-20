import { DashboardView } from "@/components/dashboard/dashboard-view";
import type { WatchlistRow } from "@/components/dashboard/watchlist-board";
import { analyzeCompany } from "@/lib/financial/insights";
import { cagr, fcfYield, operatingMargin, returnOnInvestedCapital } from "@/lib/financial/metrics";
import { calculateTtm } from "@/lib/financial/ttm";
import { mockCompanies } from "@/lib/providers/mock/data";

export default function DashboardPage() {
  const demoRows: WatchlistRow[] = mockCompanies.map((company) => {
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

    return {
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
  });

  return <DashboardView demoRows={demoRows} />;
}
