import type { FinancialDataProvider } from "@/lib/providers/provider";

/**
 * Boundary for a future paid provider. Deliberately fails closed instead of
 * returning invented data. Implementations normalize vendor payloads here.
 */
export abstract class ExternalFinancialDataProvider implements FinancialDataProvider {
  constructor(protected readonly apiKey: string) {
    if (!apiKey) throw new Error("A server-side provider API key is required");
  }

  abstract searchCompanies: FinancialDataProvider["searchCompanies"];
  abstract getCompanyProfile: FinancialDataProvider["getCompanyProfile"];
  abstract getHistoricalFinancials: FinancialDataProvider["getHistoricalFinancials"];
  abstract getAnalystEstimates: FinancialDataProvider["getAnalystEstimates"];
  abstract getMarketData: FinancialDataProvider["getMarketData"];
  abstract getShareCountHistory: FinancialDataProvider["getShareCountHistory"];
  abstract getCompanyDataset: FinancialDataProvider["getCompanyDataset"];
}
