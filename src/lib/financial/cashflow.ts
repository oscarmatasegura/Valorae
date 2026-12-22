import Decimal from "decimal.js";
import { ebitda, fcfMargin, returnOnAverageInvestedCapital } from "@/lib/financial/metrics";
import { calculateTtm } from "@/lib/financial/ttm";
import type { CompanyDataset, FinancialPeriod } from "@/types/financial";

export type CashFlowBasis = "reported" | "owner_earnings" | "normalized_fcf";

export type CashFlowBases = {
  periodLabel: string | null;
  period: FinancialPeriod | null;
  reportedFcfM: number | null;
  operatingCashFlowM: number | null;
  depreciationAndAmortizationM: number | null;
  capexM: number | null;
  capexToOcf: number | null;
  ownerEarningsM: number | null;
  normalizedFcfM: number | null;
  roicMedian5y: number | null;
  isHighRoicReinvestment: boolean;
  recommendedBasis: CashFlowBasis;
  recommendedCashFlowM: number | null;
};

function median(values: (number | null | undefined)[]): number | null {
  const valid = values
    .filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v))
    .sort((a, b) => a - b);
  if (valid.length === 0) return null;
  const mid = Math.floor(valid.length / 2);
  if (valid.length % 2 === 1) return valid[mid];
  return (valid[mid - 1] + valid[mid]) / 2;
}

/**
 * Computes deterministic cash-flow bases (reported FCF, Buffett-style Owner Earnings = OCF - D&A,
 * and 5Y median margin normalized FCF) to distinguish high-ROIC Growth CapEx from value destruction.
 */
export function calculateCashFlowBases(dataset: CompanyDataset): CashFlowBases {
  const ttm = dataset.ttm ?? calculateTtm(dataset.quarterly);
  const latestAnnual = dataset.annual.at(-1) ?? null;
  const prevAnnual = dataset.annual.length >= 2 ? dataset.annual[dataset.annual.length - 2] : null;
  const period =
    ttm && (ttm.freeCashFlow !== null || ttm.operatingCashFlow !== null)
      ? ttm
      : latestAnnual ?? ttm ?? null;

  const reportedFcfM = period?.freeCashFlow ?? null;
  const ocf = period?.operatingCashFlow ?? null;
  const ocfPrev = prevAnnual?.operatingCashFlow ?? null;
  const capexM =
    period?.capitalExpenditures !== null && period?.capitalExpenditures !== undefined
      ? Math.abs(period.capitalExpenditures)
      : null;

  let daM: number | null = null;
  if (
    period?.depreciationAndAmortization !== null &&
    period?.depreciationAndAmortization !== undefined &&
    period.depreciationAndAmortization >= 0
  ) {
    daM = period.depreciationAndAmortization;
  } else if (period) {
    const eb = ebitda(period);
    if (eb !== null && period.operatingIncome !== null && eb > period.operatingIncome) {
      daM = new Decimal(eb).minus(period.operatingIncome).toNumber();
    }
  }

  const ownerEarningsM =
    ocf !== null && daM !== null ? new Decimal(ocf).minus(daM).toNumber() : null;

  const window5 = dataset.annual.slice(-5);
  const fcfMarginMedian5y =
    median(window5.map(fcfMargin)) ?? (period ? fcfMargin(period) : null);
  const normalizedFcfM =
    period?.revenue !== null &&
    period?.revenue !== undefined &&
    period.revenue > 0 &&
    fcfMarginMedian5y !== null &&
    fcfMarginMedian5y > 0
      ? new Decimal(period.revenue).times(fcfMarginMedian5y).toNumber()
      : null;

  const roicSeries5y: (number | null)[] = window5.map((p) => {
    const idx = dataset.annual.findIndex((item) => item.id === p.id);
    const prev = idx > 0 ? dataset.annual[idx - 1] : null;
    return returnOnAverageInvestedCapital(p, prev);
  });
  const roicLatest = period ? returnOnAverageInvestedCapital(period, prevAnnual) : null;
  const roicMedian5y = median(roicSeries5y) ?? roicLatest;

  const capexToOcf =
    capexM !== null && ocf !== null && ocf > 0
      ? new Decimal(capexM).dividedBy(ocf).toNumber()
      : null;

  const isHighRoicReinvestment = Boolean(
    roicMedian5y !== null &&
      roicMedian5y >= 0.15 &&
      ocf !== null &&
      ocf > 0 &&
      (ocfPrev === null || ocfPrev <= 0 || ocf >= ocfPrev * 0.9) &&
      ((capexToOcf !== null && capexToOcf >= 0.45) ||
        (capexM !== null && daM !== null && daM > 0 && capexM >= daM * 1.5)),
  );

  let recommendedBasis: CashFlowBasis = "reported";
  let recommendedCashFlowM: number | null = reportedFcfM;

  if (isHighRoicReinvestment) {
    if (
      ownerEarningsM !== null &&
      ownerEarningsM > 0 &&
      ownerEarningsM > (reportedFcfM ?? -Infinity)
    ) {
      recommendedBasis = "owner_earnings";
      recommendedCashFlowM = ownerEarningsM;
    } else if (
      normalizedFcfM !== null &&
      normalizedFcfM > 0 &&
      normalizedFcfM > (reportedFcfM ?? -Infinity)
    ) {
      recommendedBasis = "normalized_fcf";
      recommendedCashFlowM = normalizedFcfM;
    }
  }

  return {
    periodLabel: period?.label ?? null,
    period,
    reportedFcfM,
    operatingCashFlowM: ocf,
    depreciationAndAmortizationM: daM,
    capexM,
    capexToOcf,
    ownerEarningsM,
    normalizedFcfM,
    roicMedian5y,
    isHighRoicReinvestment,
    recommendedBasis,
    recommendedCashFlowM,
  };
}
