import type { FinancialDataProvider } from "@/lib/providers/provider";
import { mockCompanies } from "@/lib/providers/mock/data";

const normalized = (value: string) => value.trim().toUpperCase();

export class MockFinancialDataProvider implements FinancialDataProvider {
  async searchCompanies(query: string) {
    const search = normalized(query);
    return mockCompanies
      .filter(({ profile }) =>
        !search ||
        profile.ticker.includes(search) ||
        profile.name.toUpperCase().includes(search),
      )
      .map(({ profile }) => ({
        ticker: profile.ticker,
        name: profile.name,
        exchange: profile.exchange,
        sector: profile.sector,
        currency: profile.currency,
        demo: profile.demo,
      }));
  }

  private find(ticker: string) {
    return mockCompanies.find(({ profile }) => profile.ticker === normalized(ticker));
  }

  async getCompanyProfile(ticker: string) {
    return this.find(ticker)?.profile ?? null;
  }

  async getHistoricalFinancials(ticker: string, period: "annual" | "quarterly") {
    return this.find(ticker)?.[period] ?? [];
  }

  async getAnalystEstimates(ticker: string) {
    return this.find(ticker)?.estimates ?? [];
  }

  async getMarketData(ticker: string) {
    return this.find(ticker)?.priceHistory ?? [];
  }

  async getShareCountHistory(ticker: string) {
    const company = this.find(ticker);
    return company ? [...company.annual, ...company.estimates] : [];
  }

  async getCompanyDataset(ticker: string) {
    return this.find(ticker) ?? null;
  }
}
