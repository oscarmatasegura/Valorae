import Decimal from "decimal.js";

export type ReturnScenarioInput = {
  name: string;
  currentPrice: number;
  baseMetric: number;
  currentMultiple: number;
  growthRate: number;
  annualGrowthRates?: number[];
  years: number;
  exitMultiple: number;
  annualDividend: number;
  dividendGrowth: number;
  withholdingTax: number;
  sharesOwned: number;
  requiredReturn?: number;
  probability?: number;
  annualShareChange?: number;
  applyShareChangeInPerShareMode?: boolean;
  totalMetricMode?: boolean;
  currentCompanyShares?: number;
};

export type ReturnAttribution = {
  fundamentalCagr: number;
  shareCountCagr: number;
  multipleCagr: number;
  dividendContribution: number;
};

export type ReturnScenarioResult = ReturnScenarioInput & {
  projectedMetrics: number[];
  finalMetric: number;
  finalCompanyShares: number | null;
  finalMetricPerShare: number;
  exitPrice: number;
  netDividends: number;
  finalValuePerShare: number;
  totalReturn: number;
  annualizedReturn: number;
  positionValue: number;
  maximumPurchasePriceAt10: number;
  maximumPurchasePrice: number;
  attribution: ReturnAttribution;
};

const n = (value: Decimal) => value.toDecimalPlaces(6).toNumber();

export function maximumPurchasePrice(
  finalValuePerShare: number,
  requiredReturn: number,
  years: number,
): number | null {
  if (!Number.isFinite(finalValuePerShare) || requiredReturn <= -1 || years <= 0) {
    return null;
  }
  return new Decimal(finalValuePerShare)
    .div(new Decimal(1).plus(requiredReturn).pow(Math.max(1, Math.trunc(years))))
    .toDecimalPlaces(6)
    .toNumber();
}

export function calculateReturnScenario(input: ReturnScenarioInput): ReturnScenarioResult {
  if (input.currentPrice <= 0 || !Number.isFinite(input.currentPrice)) {
    throw new Error("Current price must be positive");
  }

  const customRates = input.annualGrowthRates && input.annualGrowthRates.length > 0
    ? input.annualGrowthRates
    : null;
  const years = customRates ? customRates.length : Math.max(1, Math.trunc(input.years));

  let metricCursor = new Decimal(input.baseMetric);
  let sharesCursor = input.totalMetricMode ? new Decimal(input.currentCompanyShares ?? 0) : null;
  if (input.totalMetricMode && (!input.currentCompanyShares || input.currentCompanyShares <= 0)) {
    throw new Error("Current company shares are required in total metric mode");
  }
  if ((input.annualShareChange ?? 0) <= -1) {
    throw new Error("Annual share change must be greater than -100%");
  }

  const projectedMetrics: number[] = [];
  for (let yearIndex = 0; yearIndex < years; yearIndex += 1) {
    const rate = customRates ? customRates[yearIndex] : input.growthRate;
    metricCursor = metricCursor.times(new Decimal(1).plus(rate));
    if (sharesCursor) {
      sharesCursor = sharesCursor.times(new Decimal(1).plus(input.annualShareChange ?? 0));
      projectedMetrics.push(n(metricCursor.div(sharesCursor)));
    } else if (input.applyShareChangeInPerShareMode && input.annualShareChange) {
      const shareFactor = new Decimal(1).plus(input.annualShareChange).pow(yearIndex + 1);
      projectedMetrics.push(n(metricCursor.div(shareFactor)));
    } else {
      projectedMetrics.push(n(metricCursor));
    }
  }

  const finalMetric = metricCursor;
  const finalCompanyShares = sharesCursor;
  let finalMetricPerShare = finalMetric.div(finalCompanyShares ?? 1);
  if (!input.totalMetricMode && input.applyShareChangeInPerShareMode && input.annualShareChange) {
    finalMetricPerShare = finalMetricPerShare.div(
      new Decimal(1).plus(input.annualShareChange).pow(years),
    );
  }

  const exitPrice = finalMetricPerShare.times(input.exitMultiple);
  let grossDividends = new Decimal(0);
  for (let year = 0; year < years; year += 1) {
    grossDividends = grossDividends.plus(
      new Decimal(input.annualDividend).times(new Decimal(1).plus(input.dividendGrowth).pow(year)),
    );
  }
  const netDividends = grossDividends.times(new Decimal(1).minus(input.withholdingTax));
  const finalValue = exitPrice.plus(netDividends);
  const priceDec = new Decimal(input.currentPrice);
  const totalReturn = finalValue.div(priceDec).minus(1);
  const annualizedReturn = finalValue.gt(0)
    ? finalValue.div(priceDec).pow(new Decimal(1).div(years)).minus(1)
    : new Decimal(-1);

  const maximumPurchasePriceAt10 = finalValue.div(new Decimal(1.1).pow(years));
  const requiredReturn = input.requiredReturn !== undefined && input.requiredReturn > -1
    ? input.requiredReturn
    : 0.15;
  const maxPriceTarget = finalValue.div(new Decimal(1).plus(requiredReturn).pow(years));

  // Attribution (avoids double-counting buybacks when already embedded in per-share EPS/FCF)
  const effectiveFundamentalCagr = customRates
    ? customRates
      .reduce((acc, rate) => acc.times(new Decimal(1).plus(rate)), new Decimal(1))
      .pow(new Decimal(1).div(years))
      .minus(1)
      .toNumber()
    : input.growthRate;

  const shareCountCagr = (input.totalMetricMode || input.applyShareChangeInPerShareMode)
    ? new Decimal(1).div(new Decimal(1).plus(input.annualShareChange ?? 0)).minus(1).toNumber()
    : 0;

  const multipleCagr = input.currentMultiple > 0 && input.exitMultiple > 0
    ? new Decimal(input.exitMultiple)
      .div(input.currentMultiple)
      .pow(new Decimal(1).div(years))
      .minus(1)
      .toNumber()
    : 0;

  const priceOnlyCagr = exitPrice.gt(0)
    ? exitPrice.div(priceDec).pow(new Decimal(1).div(years)).minus(1).toNumber()
    : -1;
  const dividendContribution = finalValue.gt(0) && exitPrice.gt(0)
    ? annualizedReturn.toNumber() - priceOnlyCagr
    : 0;

  return {
    ...input,
    years,
    projectedMetrics,
    finalMetric: n(finalMetric),
    finalCompanyShares: finalCompanyShares ? n(finalCompanyShares) : null,
    finalMetricPerShare: n(finalMetricPerShare),
    exitPrice: n(exitPrice),
    netDividends: n(netDividends),
    finalValuePerShare: n(finalValue),
    totalReturn: n(totalReturn),
    annualizedReturn: n(annualizedReturn),
    positionValue: n(finalValue.times(input.sharesOwned)),
    maximumPurchasePriceAt10: n(maximumPurchasePriceAt10),
    maximumPurchasePrice: n(maxPriceTarget),
    attribution: {
      fundamentalCagr: Number(effectiveFundamentalCagr.toFixed(6)),
      shareCountCagr: Number(shareCountCagr.toFixed(6)),
      multipleCagr: Number(multipleCagr.toFixed(6)),
      dividendContribution: Number(dividendContribution.toFixed(6)),
    },
  };
}

export function impliedGrowthForTargetReturn(
  input: Omit<ReturnScenarioInput, "growthRate" | "annualGrowthRates" | "name">,
  targetAnnualReturn: number,
): number | null {
  if (input.currentPrice <= 0 || input.baseMetric <= 0 || input.exitMultiple <= 0 || targetAnnualReturn <= -1) {
    return null;
  }
  if (input.totalMetricMode && (!input.currentCompanyShares || input.currentCompanyShares <= 0)) {
    return null;
  }

  let low = -0.5;
  let high = 2.0;

  const evaluate = (rate: number) =>
    calculateReturnScenario({
      ...input,
      name: "Implied",
      growthRate: rate,
    }).annualizedReturn;

  if (evaluate(low) > targetAnnualReturn || evaluate(high) < targetAnnualReturn) {
    return null;
  }

  for (let i = 0; i < 60; i += 1) {
    const mid = (low + high) / 2;
    const value = evaluate(mid);
    if (value < targetAnnualReturn) low = mid;
    else high = mid;
  }

  return Number(((low + high) / 2).toFixed(6));
}

export function impliedMultipleForTargetReturn(
  input: Omit<ReturnScenarioInput, "exitMultiple" | "name">,
  targetAnnualReturn: number,
): number | null {
  if (input.currentPrice <= 0 || input.baseMetric <= 0 || targetAnnualReturn <= -1) {
    return null;
  }
  const probe = calculateReturnScenario({
    ...input,
    name: "Probe",
    exitMultiple: 1,
  });
  if (probe.finalMetricPerShare <= 0) return null;
  const years = probe.years;
  const targetFinalValue = new Decimal(input.currentPrice)
    .times(new Decimal(1).plus(targetAnnualReturn).pow(years));
  const neededExitPrice = targetFinalValue.minus(probe.netDividends);
  if (neededExitPrice.lte(0)) return 0;
  return neededExitPrice.div(probe.finalMetricPerShare).toDecimalPlaces(4).toNumber();
}

export function probabilityWeightedResult(results: ReturnScenarioResult[]) {
  const probabilities = results.map((result) => result.probability ?? 0);
  const sum = probabilities.reduce((total, value) => total + value, 0);
  if (Math.abs(sum - 1) > 0.0001) return null;
  const expected = results.reduce(
    (total, result, index) => total.plus(new Decimal(result.finalValuePerShare).times(probabilities[index])),
    new Decimal(0),
  );
  const price = results[0]?.currentPrice;
  const years = results[0]?.years;
  if (!price || price <= 0 || !years) return null;
  return {
    finalValuePerShare: n(expected),
    totalReturn: n(expected.div(price).minus(1)),
    annualizedReturn: expected.gt(0)
      ? n(expected.div(price).pow(new Decimal(1).div(years)).minus(1))
      : -1,
  };
}

export function createSensitivity(
  base: Omit<ReturnScenarioInput, "growthRate" | "annualGrowthRates" | "exitMultiple" | "name">,
  growthRates: number[],
  multiples: number[],
) {
  return growthRates.map((growthRate) => ({
    growthRate,
    values: multiples.map((exitMultiple) =>
      calculateReturnScenario({ ...base, name: "Sensitivity", growthRate, exitMultiple }),
    ),
  }));
}
