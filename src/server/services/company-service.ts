import { financialDataProvider } from "@/lib/providers";
import { calculateTtm } from "@/lib/financial/ttm";
import { MockFinancialDataProvider } from "@/lib/providers/mock/mock-provider";
import type { CompanyDataset } from "@/types/financial";

const mockFallback = new MockFinancialDataProvider();
const inFlightRequests = new Map<string, Promise<CompanyDataset | null>>();

export const CompanyService = {
  search(query: string) {
    return financialDataProvider.searchCompanies(query);
  },

  get(ticker: string): Promise<CompanyDataset | null> {
    const key = ticker.trim().toUpperCase();
    const existing = inFlightRequests.get(key);
    if (existing) return existing;

    const promise = (async () => {
      const dataset = await financialDataProvider.getCompanyDataset(key)
        ?? await mockFallback.getCompanyDataset(key);
      if (!dataset) return null;
      return { ...dataset, ttm: calculateTtm(dataset.quarterly) };
    })().finally(() => {
      inFlightRequests.delete(key);
    });

    inFlightRequests.set(key, promise);
    return promise;
  },

  list() {
    return financialDataProvider.searchCompanies("");
  },
};
