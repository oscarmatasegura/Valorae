import { MockFinancialDataProvider } from "@/lib/providers/mock/mock-provider";
import { MassiveFinancialDataProvider } from "@/lib/providers/massive/massive-provider";

const providerName = process.env.FINANCIAL_DATA_PROVIDER?.trim().toLowerCase();
const apiKey = process.env.FINANCIAL_DATA_API_KEY?.trim();

// The mock provider remains the safe fallback. API keys never cross the server boundary.
export const financialDataProvider = providerName === "massive" && apiKey
  ? new MassiveFinancialDataProvider(apiKey)
  : new MockFinancialDataProvider();
