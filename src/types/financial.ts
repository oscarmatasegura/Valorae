export type PeriodView = "annual" | "quarterly" | "ttm";
export type PeriodKind = "historical" | "estimate" | "ttm";

export type FinancialPeriod = {
  id: string;
  label: string;
  fiscalYear: number;
  fiscalQuarter?: number;
  periodEnd: string;
  kind: PeriodKind;
  source: string;
  currency: string;
  revenue: number | null;
  grossProfit: number | null;
  operatingIncome: number | null;
  netIncome: number | null;
  eps: number | null;
  operatingCashFlow: number | null;
  capitalExpenditures: number | null;
  freeCashFlow: number | null;
  dilutedShares: number | null;
  cash: number | null;
  totalDebt: number | null;
  totalEquity: number | null;
  ebitda?: number | null;
  depreciationAndAmortization?: number | null;
  interestExpense?: number | null;
  stockBasedCompensation?: number | null;
  shareRepurchases?: number | null;
  dividendsPaid?: number | null;
  totalAssets?: number | null;
  filingDate?: string | null;
};

export type CompanyProfile = {
  ticker: string;
  name: string;
  exchange: string;
  sector: string;
  industry: string;
  country: string;
  currency: string;
  fiscalYearEnd: string;
  description: string;
  businessModel?: string;
  website: string;
  price: number;
  dailyChange: number | null;
  high52w?: number | null;
  low52w?: number | null;
  marketCap: number;
  enterpriseValue: number;
  updatedAt: string;
  demo: boolean;
  accent: string;
};

export type PricePoint = { date: string; price: number };

export type AnalystEstimatePeriod = {
  period: "0q" | "+1q" | "0y" | "+1y";
  label: string;
  endDate: string | null;
  epsAvg: number | null;
  epsLow: number | null;
  epsHigh: number | null;
  epsAnalysts: number | null;
  epsGrowth: number | null;
  eps7dAgo: number | null;
  eps30dAgo: number | null;
  eps60dAgo: number | null;
  eps90dAgo: number | null;
  epsRevision30dPct: number | null;
  epsRevision90dPct: number | null;
  revenueAvgM: number | null;
  revenueLowM: number | null;
  revenueHighM: number | null;
  revenueAnalysts: number | null;
  revenueGrowth: number | null;
};

export type AnalystConsensus = {
  updatedAt: string;
  source: string;
  currency: string;
  targetMeanPrice: number | null;
  targetHighPrice: number | null;
  targetLowPrice: number | null;
  targetUpsidePct: number | null;
  recommendationKey: string | null;
  numberOfAnalysts: number | null;
  nextEarningsDate: string | null;
  forwardPeFy1: number | null;
  forwardPeFy2: number | null;
  ntmEps: number | null;
  ntmPe: number | null;
  periods: AnalystEstimatePeriod[];
};

export type CompanyDataset = {
  profile: CompanyProfile;
  annual: FinancialPeriod[];
  quarterly: FinancialPeriod[];
  estimates: FinancialPeriod[];
  priceHistory: PricePoint[];
  ttm?: FinancialPeriod | null;
  consensus?: AnalystConsensus | null;
};

export type CompanySearchResult = Pick<
  CompanyProfile,
  "ticker" | "name" | "exchange" | "sector" | "currency" | "demo"
>;

export type DataQualityIssue = {
  severity: "info" | "warning";
  message: string;
  period?: string;
};
