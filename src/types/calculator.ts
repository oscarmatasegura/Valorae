export type CalculatorCompanyPreset = {
  ticker: string;
  name: string;
  currency: string;
  price: number;
  demo: boolean;
  baseMetric: number | null;
  currentMultiple: number | null;
  expectedGrowth: number | null;
  companyShares: number | null;
  annualShareChange: number | null;
  totalFcf?: number | null;
  cash?: number | null;
  totalDebt?: number | null;
  periodLabel: string | null;
  source: string;
  warnings: string[];
};
