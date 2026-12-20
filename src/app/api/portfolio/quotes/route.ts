import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { CompanyService } from "@/server/services/company-service";
import { analyzeCompany } from "@/lib/financial/insights";
import type { PortfolioCompanyMeta } from "@/lib/financial/portfolio";

const quotesRequestSchema = z.object({
  tickers: z
    .array(z.string().trim().toUpperCase().regex(/^[A-Z0-9.-]{1,15}$/))
    .min(1)
    .max(40),
  qualityWeights: z
    .object({
      profitability: z.number().min(0).max(100),
      growth: z.number().min(0).max(100),
      capital: z.number().min(0).max(100),
      solvency: z.number().min(0).max(100),
    })
    .optional(),
});

export async function POST(request: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON no válido" }, { status: 400 });
  }

  const parsed = quotesRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Lista de tickers no válida" }, { status: 400 });
  }

  const uniqueTickers = [...new Set(parsed.data.tickers)];
  const results = await Promise.all(
    uniqueTickers.map(async (ticker) => {
      try {
        const dataset = await CompanyService.get(ticker);
        if (!dataset) return null;
        const analysis = analyzeCompany(dataset, parsed.data.qualityWeights);
        return { ticker, dataset, analysis };
      } catch {
        return null;
      }
    }),
  );

  const prices: Record<string, number> = {};
  const meta: Record<string, PortfolioCompanyMeta> = {};

  for (const item of results) {
    if (!item) continue;
    const { ticker, dataset, analysis } = item;
    if (dataset.profile.price > 0) {
      prices[ticker] = dataset.profile.price;
    }
    meta[ticker] = {
      name: dataset.profile.name,
      currency: dataset.profile.currency,
      sector: dataset.profile.sector,
      archetype: analysis.archetype.label,
      accent: dataset.profile.accent,
      qualityScore: analysis.healthScore.total,
      valuationScore: analysis.valuationScore.total,
      roic: analysis.metrics.roicMedian5y ?? analysis.metrics.roic,
      fcfYield: analysis.metrics.fcfYieldEv ?? analysis.metrics.fcfYieldVal,
      reverseDcfImpliedGrowth: analysis.reverseDcfImpliedGrowth,
    };
  }

  return NextResponse.json({ prices, meta });
}
