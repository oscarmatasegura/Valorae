import type {
  CompanyDataset,
  CompanyProfile,
  CompanySearchResult,
  FinancialPeriod,
  PricePoint,
} from "@/types/financial";

export interface FinancialDataProvider {
  searchCompanies(query: string): Promise<CompanySearchResult[]>;
  getCompanyProfile(ticker: string): Promise<CompanyProfile | null>;
  getHistoricalFinancials(
    ticker: string,
    period: "annual" | "quarterly",
  ): Promise<FinancialPeriod[]>;
  getAnalystEstimates(ticker: string): Promise<FinancialPeriod[]>;
  getMarketData(ticker: string): Promise<PricePoint[]>;
  getShareCountHistory(ticker: string): Promise<FinancialPeriod[]>;
  getCompanyDataset(ticker: string): Promise<CompanyDataset | null>;
}
