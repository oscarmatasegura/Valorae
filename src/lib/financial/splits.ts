import Decimal from "decimal.js";
import type { FinancialPeriod } from "@/types/financial";

export type StockSplitEvent = {
  /** Effective split date in YYYY-MM-DD format. */
  date: string;
  /** numerator / denominator (e.g. 10 for 10:1 forward split, 0.1 for 1:10 reverse split). */
  ratio: number;
};

/**
 * Normalizes historical annual and quarterly `eps` and `dilutedShares` to a
 * consistent post-split basis using official split events and a current
 * post-split share-count reference.
 *
 * SEC EDGAR `companyfacts` only restates the 2–3 comparative periods included
 * in post-split filings, leaving older annual rows and pre-split quarterly
 * 10-Q rows on a pre-split basis. This function evaluates each period
 * individually against the legal suffix products of splits occurring after
 * `periodEnd`, preserving already-restated rows and genuine organic dilution
 * or buybacks untouched.
 *
 * When `dilutedShares` is `null` (e.g. GOOGL FY2018–2019), `netIncome / eps`
 * is used internally to detect the split factor for `eps`, without ever
 * fabricating `dilutedShares`.
 */
export function normalizeSplitAdjustedPeriods(
  periods: FinancialPeriod[],
  splits: StockSplitEvent[],
  referenceSharesM: number | null,
): FinancialPeriod[] {
  if (periods.length === 0 || splits.length === 0) return periods;

  const validSplits = splits
    .filter(
      (s) =>
        typeof s.date === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(s.date) &&
        typeof s.ratio === "number" &&
        Number.isFinite(s.ratio) &&
        s.ratio > 0 &&
        s.ratio !== 1,
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  if (validSplits.length === 0) return periods;

  const fallbackRef = [...periods]
    .sort((a, b) => b.periodEnd.localeCompare(a.periodEnd))
    .find((p) => p.dilutedShares !== null && p.dilutedShares > 0)?.dilutedShares ?? null;

  const refShares =
    referenceSharesM !== null && Number.isFinite(referenceSharesM) && referenceSharesM > 0
      ? referenceSharesM
      : fallbackRef;

  if (refShares === null || refShares <= 0) return periods;

  return periods.map((period) => {
    if (period.kind !== "historical") return period;

    const splitsAfter = validSplits
      .filter((s) => s.date > period.periodEnd)
      .reverse();

    if (splitsAfter.length === 0) return period;

    const candidateFactors: Decimal[] = [new Decimal(1)];
    let acc = new Decimal(1);
    for (const s of splitsAfter) {
      acc = acc.times(s.ratio);
      candidateFactors.push(acc);
    }

    let observedShares: number | null = null;
    if (period.dilutedShares !== null && Number.isFinite(period.dilutedShares) && period.dilutedShares > 0) {
      observedShares = period.dilutedShares;
    } else if (
      period.netIncome !== null &&
      Number.isFinite(period.netIncome) &&
      period.eps !== null &&
      Number.isFinite(period.eps) &&
      Math.abs(period.eps) > 0.01
    ) {
      const implied = period.netIncome / period.eps;
      if (Number.isFinite(implied) && implied > 0) {
        observedShares = implied;
      }
    }

    let bestFactor = new Decimal(1);
    if (observedShares !== null && observedShares > 0) {
      const baseErr = Math.abs(Math.log(observedShares / refShares));
      let bestErr = baseErr;

      for (let i = 1; i < candidateFactors.length; i++) {
        const factor = candidateFactors[i];
        const adjustedRatio = (observedShares * factor.toNumber()) / refShares;
        if (!Number.isFinite(adjustedRatio) || adjustedRatio <= 0) continue;
        const err = Math.abs(Math.log(adjustedRatio));
        if (err < bestErr) {
          bestErr = err;
          bestFactor = factor;
        }
      }

      if (!bestFactor.eq(1)) {
        const adjustedRatio = (observedShares * bestFactor.toNumber()) / refShares;
        const improvedEnough = bestErr < baseErr - 0.15;
        const withinSanityBand = adjustedRatio >= 0.4 && adjustedRatio <= 2.5;
        if (!improvedEnough || !withinSanityBand) {
          bestFactor = new Decimal(1);
        }
      }
    }

    const nextDilutedShares =
      !bestFactor.eq(1) && period.dilutedShares !== null
        ? new Decimal(period.dilutedShares).times(bestFactor).toDecimalPlaces(2).toNumber()
        : period.dilutedShares;

    let nextEps =
      !bestFactor.eq(1) && period.eps !== null
        ? new Decimal(period.eps).dividedBy(bestFactor).toDecimalPlaces(4).toNumber()
        : period.eps;

    // Secondary mixed-restatement guard: dilutedShares was restated post-split
    // while eps stayed on an un-restated XBRL fact (or vice versa).
    if (
      nextDilutedShares !== null &&
      nextDilutedShares > 0 &&
      period.netIncome !== null &&
      period.netIncome !== 0 &&
      nextEps !== null &&
      Math.abs(nextEps) > 0.01
    ) {
      const mismatch = (nextEps * nextDilutedShares) / period.netIncome;
      if (Number.isFinite(mismatch) && mismatch > 0 && Math.abs(Math.log(mismatch)) > 0.25) {
        let matchedEpsFactor: Decimal | null = null;
        let smallestDiff = Infinity;
        for (let i = 1; i < candidateFactors.length; i++) {
          const factor = candidateFactors[i];
          const diff = Math.abs(Math.log(mismatch / factor.toNumber()));
          if (diff < 0.14 && diff < smallestDiff) {
            smallestDiff = diff;
            matchedEpsFactor = factor;
          }
        }
        if (matchedEpsFactor !== null) {
          nextEps = new Decimal(nextEps).dividedBy(matchedEpsFactor).toDecimalPlaces(4).toNumber();
        }
      }
    }

    if (nextDilutedShares === period.dilutedShares && nextEps === period.eps) {
      return period;
    }

    return {
      ...period,
      dilutedShares: nextDilutedShares,
      eps: nextEps,
    };
  });
}
