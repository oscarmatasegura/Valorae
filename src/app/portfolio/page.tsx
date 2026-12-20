import { PortfolioWorkspace } from "@/components/portfolio/portfolio-workspace";
import { mockCompanies } from "@/lib/providers/mock/data";

export default function PortfolioPage() {
  const initialPrices: Record<string, number> = {};
  const companyMeta: Record<string, { name: string; currency: string; sector: string; accent: string }> = {};

  for (const c of mockCompanies) {
    initialPrices[c.profile.ticker] = c.profile.price;
    companyMeta[c.profile.ticker] = {
      name: c.profile.name,
      currency: c.profile.currency,
      sector: c.profile.sector,
      accent: c.profile.accent,
    };
  }

  return <PortfolioWorkspace initialPrices={initialPrices} companyMeta={companyMeta} />;
}
