import Decimal from "decimal.js";
import type { FinancialPeriod } from "@/types/financial";

export type YoYContext = {
  annual: FinancialPeriod[];
  quarterly: FinancialPeriod[];
  estimates?: FinancialPeriod[];
};

export type YoYResult = {
  yoy: number | null;
  notMeaningful: boolean;
};

function validNumber(value: number | null | undefined): value is number {
  return value !== null && value !== undefined && Number.isFinite(value);
}

function windowValues(
  periods: FinancialPeriod[],
  getter: (p: FinancialPeriod) => number | null | undefined,
): number[] | null {
  const values: number[] = [];
  for (const p of periods) {
    const v = getter(p);
    if (!validNumber(v)) return null;
    values.push(v);
  }
  return values;
}

function sumDecimals(values: number[]): number {
  return values.reduce((acc, v) => acc.plus(v), new Decimal(0)).toNumber();
}

function avgDecimals(values: number[]): number {
  if (values.length === 0) return 0;
  return new Decimal(sumDecimals(values)).dividedBy(values.length).toNumber();
}

/**
 * Pure YoY percentage growth calculation using Decimal.js.
 * - Quarterly periods compare against the same fiscal quarter 1 year earlier (Q_t vs Q_{t-4}).
 * - TTM periods compare last 4 quarters vs prior 4 quarters (sum for flow metrics, avg for stock metrics like dilutedShares).
 * - Annual historical/estimate periods look up fiscalYear - 1 across full context.
 * - Non-positive prior base returns { yoy: null, notMeaningful: true } instead of dividing by zero or inverting signs.
 */
export function computePeriodYoY(
  period: FinancialPeriod,
  context: YoYContext,
  getter: (p: FinancialPeriod) => number | null | undefined,
): YoYResult {
  const curr = getter(period);
  if (!validNumber(curr)) return { yoy: null, notMeaningful: false };

  let prev: number | null | undefined = null;

  // 1) Quarterly: seasonal same-quarter comparison (Q_t vs Q_{t-4})
  if (period.fiscalQuarter !== undefined || context.quarterly.some((q) => q.id === period.id)) {
    const matchByFiscal =
      period.fiscalQuarter !== undefined
        ? context.quarterly.find(
            (q) =>
              q.fiscalYear === period.fiscalYear - 1 &&
              q.fiscalQuarter === period.fiscalQuarter,
          )
        : undefined;
    if (matchByFiscal) {
      prev = getter(matchByFiscal);
    } else {
      const idx = context.quarterly.findIndex((q) => q.id === period.id);
      if (idx >= 4) {
        prev = getter(context.quarterly[idx - 4]);
      }
    }
  } else if (period.kind === "ttm") {
    // 2) TTM: compare rolling 4 quarters vs prior 4 quarters
    if (context.quarterly.length >= 8) {
      const recentVals = windowValues(context.quarterly.slice(-4), getter);
      const priorVals = windowValues(context.quarterly.slice(-8, -4), getter);
      if (recentVals && priorVals) {
        const recentSum = sumDecimals(recentVals);
        const recentAvg = avgDecimals(recentVals);
        const isStockMetric =
          Math.abs(curr - recentSum) > Math.abs(curr - recentAvg);
        prev = isStockMetric ? avgDecimals(priorVals) : sumDecimals(priorVals);
      }
    }
    if (prev === null || prev === undefined) {
      const latestAnnual = context.annual.at(-1);
      if (latestAnnual && period.periodEnd > latestAnnual.periodEnd) {
        prev = getter(latestAnnual);
      }
    }
  } else if (period.kind === "estimate") {
    // 3) Estimate annual: search annual + estimates for fiscalYear - 1
    const allAnnual = [...context.annual, ...(context.estimates ?? [])];
    const prior = allAnnual.find((p) => p.fiscalYear === period.fiscalYear - 1);
    if (prior) prev = getter(prior);
  } else {
    // 4) Historical annual: exact fiscalYear - 1
    const prior = context.annual.find((p) => p.fiscalYear === period.fiscalYear - 1);
    if (prior) prev = getter(prior);
  }

  if (!validNumber(prev)) return { yoy: null, notMeaningful: false };
  if (prev <= 0) return { yoy: null, notMeaningful: true };

  const yoy = new Decimal(curr).minus(prev).dividedBy(prev).toNumber();
  return { yoy, notMeaningful: false };
}
