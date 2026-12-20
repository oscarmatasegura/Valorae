import { MockFinancialDataProvider } from "@/lib/providers/mock/mock-provider";
import { MassiveFinancialDataProvider } from "@/lib/providers/massive/massive-provider";
import { SecYahooFinancialDataProvider } from "@/lib/providers/live/sec-yahoo-provider";

const providerName = process.env.FINANCIAL_DATA_PROVIDER?.trim().toLowerCase();
const apiKey = process.env.FINANCIAL_DATA_API_KEY?.trim();

// Supports Massive (paid key), free live SEC EDGAR + Yahoo Finance, or mock demo data.
export const financialDataProvider = providerName === "massive" && apiKey
  ? new MassiveFinancialDataProvider(apiKey)
  : providerName === "mock"
    ? new MockFinancialDataProvider()
    : new SecYahooFinancialDataProvider();
