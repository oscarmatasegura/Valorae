import { NextResponse } from "next/server";
import { CompanyService } from "@/server/services/company-service";
import { analyzeCompany } from "@/lib/financial/insights";
import { cagr, fcfYield, operatingMargin, returnOnInvestedCapital } from "@/lib/financial/metrics";
import type { WatchlistRow } from "@/components/dashboard/watchlist-board";

const FEATURED_REAL_TICKERS = [
  "GOOGL",
  "META",
  "NVDA",
  "TSM",
  "ORCL",
  "BABA",
  "MSFT",
  "AAPL",
  "AMZN",
];

let cache: { expiresAt: number; rows: WatchlistRow[] } | null = null;

export async function GET() {
  if (cache && cache.expiresAt > Date.now()) {
    return NextResponse.json({ rows: cache.rows, cached: true });
  }

  const results = await Promise.all(
    FEATURED_REAL_TICKERS.map(async (ticker) => {
      try {
        const company = await CompanyService.get(ticker);
        if (!company || company.profile.demo) return null;
        const latest = company.ttm ?? company.annual.at(-1);
        const analysis = analyzeCompany(company);
        const latestAnnual = company.annual.at(-1);
        const lastEstimate = company.estimates.at(-1);
        const forecastYears = latestAnnual && lastEstimate
          ? Math.max(1, lastEstimate.fiscalYear - latestAnnual.fiscalYear)
          : 2;
        const expectedRevCagr = cagr(latestAnnual?.revenue ?? null, lastEstimate?.revenue ?? null, forecastYears);
        const fcfYieldVal = latest ? fcfYield(latest, company.profile.marketCap) : null;
        const roic = latest ? returnOnInvestedCapital(latest) : null;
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
          opMargin: latest ? operatingMargin(latest) : null,
          fcfYield: fcfYieldVal,
          pe: company.consensus?.forwardPeFy1 ?? analysis.metrics.pe,
          expectedRevCagr,
          impliedFcfCagr: analysis.reverseDcfImpliedGrowth,
          qualityScore: analysis.healthScore.total,
          qualityGrade: analysis.healthScore.grade,
          archetypeLabel: analysis.archetype.label,
          archetypeTone: analysis.archetype.tone,
          priceSeries: company.priceHistory.map((p) => p.price),
          gapToAttractive,
        };
        return row;
      } catch {
        return null;
      }
    }),
  );

  const rows = results.filter((r): r is WatchlistRow => r !== null);
  if (rows.length > 0) {
    cache = { expiresAt: Date.now() + 900_000, rows };
  }
  return NextResponse.json({ rows, cached: false });
}
