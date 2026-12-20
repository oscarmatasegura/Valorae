import { financialDataProvider } from "@/lib/providers";
import { calculateTtm } from "@/lib/financial/ttm";
import { MockFinancialDataProvider } from "@/lib/providers/mock/mock-provider";

const mockFallback = new MockFinancialDataProvider();

export const CompanyService = {
  search(query: string) {
    return financialDataProvider.searchCompanies(query);
  },

  async get(ticker: string) {
    const dataset = await financialDataProvider.getCompanyDataset(ticker)
      ?? await mockFallback.getCompanyDataset(ticker);
    if (!dataset) return null;
    return { ...dataset, ttm: calculateTtm(dataset.quarterly) };
  },

  list() {
    return financialDataProvider.searchCompanies("");
  },
};
