import type { FinancialPeriod } from "@/types/financial";

export function safeDivide(numerator: number | null | undefined, denominator: number | null | undefined) {
  if (
    numerator === null
    || numerator === undefined
    || denominator === null
    || denominator === undefined
    || !Number.isFinite(numerator)
    || !Number.isFinite(denominator)
    || denominator === 0
  ) {
    return null;
  }
  return numerator / denominator;
}

export function growth(current: number | null | undefined, previous: number | null | undefined) {
  if (
    current === null
    || current === undefined
    || previous === null
    || previous === undefined
    || !Number.isFinite(current)
    || !Number.isFinite(previous)
    || previous <= 0
  ) {
    return null;
  }
  return current / previous - 1;
}

export function cagr(start: number | null | undefined, end: number | null | undefined, years: number) {
  if (
    start === null
    || start === undefined
    || end === null
    || end === undefined
    || !Number.isFinite(start)
    || !Number.isFinite(end)
    || start <= 0
    || end < 0
    || years <= 0
  ) {
    return null;
  }
  return (end / start) ** (1 / years) - 1;
}

export const grossMargin = (period: FinancialPeriod) =>
  safeDivide(period.grossProfit, period.revenue);

export const operatingMargin = (period: FinancialPeriod) =>
  safeDivide(period.operatingIncome, period.revenue);

export const netMargin = (period: FinancialPeriod) =>
  safeDivide(period.netIncome, period.revenue);

export const fcfMargin = (period: FinancialPeriod) =>
  safeDivide(period.freeCashFlow, period.revenue);

export function ebitda(period: FinancialPeriod) {
  if (period.ebitda !== null && period.ebitda !== undefined && Number.isFinite(period.ebitda)) {
    return period.ebitda;
  }
  if (
    period.operatingIncome === null
    || period.depreciationAndAmortization === null
    || period.depreciationAndAmortization === undefined
  ) {
    return null;
  }
  return period.operatingIncome + Math.abs(period.depreciationAndAmortization);
}

export const ebitdaMargin = (period: FinancialPeriod) =>
  safeDivide(ebitda(period), period.revenue);

export const netDebt = (period: FinancialPeriod) =>
  period.totalDebt === null || period.cash === null ? null : period.totalDebt - period.cash;

export const netDebtToOperatingIncome = (period: FinancialPeriod) => {
  const nd = netDebt(period);
  if (nd === null || period.operatingIncome === null || period.operatingIncome <= 0) return null;
  return nd / period.operatingIncome;
};

export const netDebtToEbitda = (period: FinancialPeriod) => {
  const nd = netDebt(period);
  const value = ebitda(period);
  if (nd === null || value === null || value <= 0) return null;
  return nd / value;
};

export const interestCoverage = (period: FinancialPeriod) => {
  if (
    period.operatingIncome === null
    || period.interestExpense === null
    || period.interestExpense === undefined
    || period.interestExpense === 0
  ) {
    return null;
  }
  return period.operatingIncome / Math.abs(period.interestExpense);
};

export const fcfYield = (period: FinancialPeriod, marketCap: number) =>
  period.freeCashFlow === null || marketCap <= 0
    ? null
    : safeDivide(period.freeCashFlow * 1_000_000, marketCap);

export const earningsYield = (eps: number | null | undefined, price: number | null | undefined) => {
  if (eps === null || eps === undefined || price === null || price === undefined || price <= 0) {
    return null;
  }
  return eps / price;
};

export const fcfPerShare = (period: FinancialPeriod) => {
  if (period.freeCashFlow === null || period.dilutedShares === null || period.dilutedShares <= 0) {
    return null;
  }
  return period.freeCashFlow / period.dilutedShares;
};

export const fcfConversion = (period: FinancialPeriod) => {
  if (period.freeCashFlow === null || period.netIncome === null || period.netIncome <= 0) {
    return null;
  }
  return period.freeCashFlow / period.netIncome;
};

export const capexIntensity = (period: FinancialPeriod) =>
  period.capitalExpenditures === null || period.revenue === null || period.revenue <= 0
    ? null
    : Math.abs(period.capitalExpenditures) / period.revenue;

export const sbcToRevenue = (period: FinancialPeriod) =>
  period.stockBasedCompensation === null || period.stockBasedCompensation === undefined || period.revenue === null || period.revenue <= 0
    ? null
    : period.stockBasedCompensation / period.revenue;

export const sbcToFcf = (period: FinancialPeriod) =>
  period.stockBasedCompensation === null || period.stockBasedCompensation === undefined || period.freeCashFlow === null || period.freeCashFlow <= 0
    ? null
    : period.stockBasedCompensation / period.freeCashFlow;

export const fcfExSbc = (period: FinancialPeriod) =>
  period.freeCashFlow === null || period.stockBasedCompensation === null || period.stockBasedCompensation === undefined
    ? null
    : period.freeCashFlow - period.stockBasedCompensation;

export const dilutionRate = (currentShares: number | null | undefined, previousShares: number | null | undefined) =>
  growth(currentShares, previousShares);

export function investedCapital(period: FinancialPeriod) {
  if (period.totalDebt === null || period.totalEquity === null || period.cash === null) {
    return null;
  }
  return period.totalDebt + period.totalEquity - period.cash;
}

export function returnOnInvestedCapital(period: FinancialPeriod) {
  const ic = investedCapital(period);
  if (period.operatingIncome === null || ic === null || ic <= 0) {
    return null;
  }
  const nopat = period.operatingIncome * 0.75;
  return nopat / ic;
}

export function returnOnAverageInvestedCapital(
  current: FinancialPeriod,
  previous?: FinancialPeriod | null,
) {
  if (current.operatingIncome === null) return null;
  const icCurr = investedCapital(current);
  if (icCurr === null || icCurr <= 0) return null;
  const icPrev = previous ? investedCapital(previous) : null;
  const denom = icPrev !== null && icPrev > 0 ? (icCurr + icPrev) / 2 : icCurr;
  if (denom <= 0) return null;
  const nopat = current.operatingIncome * 0.75;
  return nopat / denom;
}

export function fcfExSbcConversion(period: FinancialPeriod) {
  if (period.freeCashFlow === null || period.netIncome === null || period.netIncome <= 0) {
    return null;
  }
  const realFcf = period.stockBasedCompensation !== null && period.stockBasedCompensation !== undefined
    ? period.freeCashFlow - period.stockBasedCompensation
    : period.freeCashFlow;
  return realFcf / period.netIncome;
}

export function fcfYieldOnEv(period: FinancialPeriod, ev: number | null | undefined) {
  if (period.freeCashFlow === null || ev === null || ev === undefined || !Number.isFinite(ev) || ev <= 0) {
    return null;
  }
  return (period.freeCashFlow * 1_000_000) / ev;
}

export function returnOnEquity(period: FinancialPeriod) {
  if (period.netIncome === null || period.totalEquity === null || period.totalEquity <= 0) {
    return null;
  }
  return period.netIncome / period.totalEquity;
}

export function returnOnAssets(period: FinancialPeriod) {
  if (period.netIncome === null || period.totalAssets === null || period.totalAssets === undefined || period.totalAssets <= 0) {
    return null;
  }
  return period.netIncome / period.totalAssets;
}

export function enterpriseValue(marketCap: number | null | undefined, period: FinancialPeriod | null | undefined) {
  if (marketCap === null || marketCap === undefined || !Number.isFinite(marketCap) || marketCap <= 0) {
    return null;
  }
  const nd = period ? netDebt(period) : null;
  if (nd === null) return marketCap;
  return marketCap + nd * 1_000_000;
}

export function evToSales(ev: number | null | undefined, period: FinancialPeriod) {
  if (ev === null || ev === undefined || ev <= 0 || period.revenue === null || period.revenue <= 0) {
    return null;
  }
  return ev / (period.revenue * 1_000_000);
}

export function evToEbit(ev: number | null | undefined, period: FinancialPeriod) {
  if (ev === null || ev === undefined || ev <= 0 || period.operatingIncome === null || period.operatingIncome <= 0) {
    return null;
  }
  return ev / (period.operatingIncome * 1_000_000);
}

export function evToEbitda(ev: number | null | undefined, period: FinancialPeriod) {
  const value = ebitda(period);
  if (ev === null || ev === undefined || ev <= 0 || value === null || value <= 0) {
    return null;
  }
  return ev / (value * 1_000_000);
}

export function evToFcf(ev: number | null | undefined, period: FinancialPeriod) {
  if (ev === null || ev === undefined || ev <= 0 || period.freeCashFlow === null || period.freeCashFlow <= 0) {
    return null;
  }
  return ev / (period.freeCashFlow * 1_000_000);
}

export function pegRatio(pe: number | null | undefined, expectedGrowth: number | null | undefined) {
  if (
    pe === null
    || pe === undefined
    || pe <= 0
    || expectedGrowth === null
    || expectedGrowth === undefined
    || expectedGrowth <= 0
  ) {
    return null;
  }
  return pe / (expectedGrowth * 100);
}
