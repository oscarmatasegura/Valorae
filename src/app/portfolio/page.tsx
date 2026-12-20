import { PortfolioWorkspace } from "@/components/portfolio/portfolio-workspace";
import { analyzeCompany } from "@/lib/financial/insights";
import type { PortfolioCompanyMeta } from "@/lib/financial/portfolio";
import { mockCompanies } from "@/lib/providers/mock/data";

export default function PortfolioPage() {
  const initialPrices: Record<string, number> = {};
  const companyMeta: Record<string, PortfolioCompanyMeta> = {};

  for (const c of mockCompanies) {
    const analysis = analyzeCompany(c);
    initialPrices[c.profile.ticker] = c.profile.price;
    companyMeta[c.profile.ticker] = {
      name: c.profile.name,
      currency: c.profile.currency,
      sector: c.profile.sector,
      archetype: analysis.archetype.label,
      accent: c.profile.accent,
      qualityScore: analysis.healthScore.total,
      valuationScore: analysis.valuationScore.total,
      roic: analysis.metrics.roicMedian5y ?? analysis.metrics.roic,
      fcfYield: analysis.metrics.fcfYieldEv ?? analysis.metrics.fcfYieldVal,
      reverseDcfImpliedGrowth: analysis.reverseDcfImpliedGrowth,
    };
  }

  return <PortfolioWorkspace initialPrices={initialPrices} companyMeta={companyMeta} />;
}
