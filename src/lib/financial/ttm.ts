import type { FinancialPeriod } from "@/types/financial";

const requiredFlowFields = [
  "revenue",
  "grossProfit",
  "operatingIncome",
  "netIncome",
  "operatingCashFlow",
  "capitalExpenditures",
  "freeCashFlow",
] as const;

const optionalFlowFields = [
  "ebitda",
  "depreciationAndAmortization",
  "interestExpense",
  "stockBasedCompensation",
  "shareRepurchases",
  "dividendsPaid",
] as const;

const balanceFields = ["cash", "totalDebt", "totalEquity"] as const;

export function calculateTtm(quarters: FinancialPeriod[]): FinancialPeriod | null {
  const latest = [...quarters]
    .filter((period) => period.kind === "historical")
    .sort((a, b) => b.periodEnd.localeCompare(a.periodEnd))
    .slice(0, 4);

  if (latest.length !== 4) return null;

  const unique = new Set(latest.map((period) => period.periodEnd));
  if (unique.size !== 4) return null;

  const result: FinancialPeriod = {
    id: `ttm-${latest[0].periodEnd}`,
    label: "TTM",
    fiscalYear: latest[0].fiscalYear,
    periodEnd: latest[0].periodEnd,
    kind: "ttm",
    source: `Calculado desde ${latest.map((period) => period.label).reverse().join(", ")}`,
    currency: latest[0].currency,
    revenue: null,
    grossProfit: null,
    operatingIncome: null,
    netIncome: null,
    eps: null,
    operatingCashFlow: null,
    capitalExpenditures: null,
    freeCashFlow: null,
    dilutedShares: latest[0].dilutedShares,
    cash: null,
    totalDebt: null,
    totalEquity: null,
    ebitda: null,
    depreciationAndAmortization: null,
    interestExpense: null,
    stockBasedCompensation: null,
    shareRepurchases: null,
    dividendsPaid: null,
    totalAssets: latest[0].totalAssets ?? null,
    filingDate: latest[0].filingDate ?? null,
  };

  for (const field of requiredFlowFields) {
    const values = latest.map((period) => period[field]);
    result[field] = values.some((value) => value === null)
      ? null
      : values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  }

  for (const field of optionalFlowFields) {
    const values = latest.map((period) => period[field] ?? null);
    result[field] = values.some((value) => value === null)
      ? null
      : values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  }

  for (const field of balanceFields) result[field] = latest[0][field];

  result.eps = result.netIncome !== null && result.dilutedShares && result.dilutedShares > 0
    ? result.netIncome / result.dilutedShares
    : null;

  return result;
}
