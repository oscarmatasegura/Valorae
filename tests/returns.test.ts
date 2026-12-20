import { describe, expect, it } from "vitest";
import {
  calculateReturnScenario,
  impliedGrowthForTargetReturn,
  impliedMultipleForTargetReturn,
  maximumPurchasePrice,
  probabilityWeightedResult,
} from "@/lib/financial/returns";

const base = {
  name: "Base",
  currentPrice: 100,
  baseMetric: 5,
  currentMultiple: 20,
  growthRate: 0.1,
  years: 5,
  exitMultiple: 20,
  annualDividend: 1,
  dividendGrowth: 0,
  withholdingTax: 0,
  sharesOwned: 10,
};

describe("EPS return calculator", () => {
  it("compounds EPS for five years and applies exit multiple", () => {
    const result = calculateReturnScenario(base);
    expect(result.finalMetric).toBeCloseTo(8.05255, 4);
    expect(result.exitPrice).toBeCloseTo(161.051, 3);
    expect(result.netDividends).toBe(5);
    expect(result.annualizedReturn).toBeCloseTo(0.1068, 3);
  });

  it("supports one-year horizons and negative metrics without inventing a multiple", () => {
    expect(calculateReturnScenario({ ...base, years: 1 }).finalMetric).toBe(5.5);
    expect(calculateReturnScenario({ ...base, baseMetric: -1 }).exitPrice).toBe(-32.2102);
    expect(calculateReturnScenario({ ...base, baseMetric: -1 }).annualizedReturn).toBe(-1);
  });

  it("supports year-by-year growth rates (30%, 30%, 25%)", () => {
    const result = calculateReturnScenario({
      ...base,
      currentPrice: 250,
      baseMetric: 10,
      currentMultiple: 25,
      exitMultiple: 25,
      annualDividend: 0,
      annualGrowthRates: [0.3, 0.3, 0.25],
      requiredReturn: 0.15,
    });
    expect(result.years).toBe(3);
    expect(result.projectedMetrics).toEqual([13, 16.9, 21.125]);
    expect(result.exitPrice).toBeCloseTo(528.125, 3);
    expect(result.attribution.shareCountCagr).toBe(0);
    expect(result.maximumPurchasePrice).toBeCloseTo(maximumPurchasePrice(528.125, 0.15, 3)!, 4);
  });

  it("solves implied growth and implied multiple for a 15% target return", () => {
    const impliedG = impliedGrowthForTargetReturn(base, 0.15);
    expect(impliedG).not.toBeNull();
    const checkG = calculateReturnScenario({ ...base, growthRate: impliedG! });
    expect(checkG.annualizedReturn).toBeCloseTo(0.15, 3);

    const impliedM = impliedMultipleForTargetReturn(base, 0.15);
    expect(impliedM).not.toBeNull();
    const checkM = calculateReturnScenario({ ...base, exitMultiple: impliedM! });
    expect(checkM.annualizedReturn).toBeCloseTo(0.15, 3);
  });

  it("calculates probability-weighted bear/base/bull outcomes", () => {
    const results = [
      calculateReturnScenario({ ...base, name: "Bear", growthRate: 0.03, probability: 0.25 }),
      calculateReturnScenario({ ...base, name: "Base", probability: 0.5 }),
      calculateReturnScenario({ ...base, name: "Bull", growthRate: 0.16, probability: 0.25 }),
    ];
    const weighted = probabilityWeightedResult(results);
    expect(weighted).not.toBeNull();
    expect(weighted!.finalValuePerShare).toBeGreaterThan(150);
  });
});

describe("FCF return calculator", () => {
  it("models total FCF with buybacks", () => {
    const result = calculateReturnScenario({
      ...base,
      baseMetric: 1000,
      totalMetricMode: true,
      currentCompanyShares: 100,
      annualShareChange: -0.03,
    });
    expect(result.finalCompanyShares).toBeCloseTo(85.8734, 3);
    expect(result.finalMetricPerShare).toBeGreaterThan(18);
    expect(result.attribution.shareCountCagr).toBeGreaterThan(0);
  });

  it("models dilution and reduces per-share value", () => {
    const buyback = calculateReturnScenario({
      ...base,
      baseMetric: 1000,
      totalMetricMode: true,
      currentCompanyShares: 100,
      annualShareChange: -0.03,
    });
    const dilution = calculateReturnScenario({
      ...base,
      baseMetric: 1000,
      totalMetricMode: true,
      currentCompanyShares: 100,
      annualShareChange: 0.03,
    });
    expect(dilution.finalMetricPerShare).toBeLessThan(buyback.finalMetricPerShare);
    expect(dilution.attribution.shareCountCagr).toBeLessThan(0);
  });

  it("supports optional share-count adjustment in EPS advanced mode", () => {
    const withoutBuybacks = calculateReturnScenario({ ...base, annualShareChange: 0 });
    const withBuybacks = calculateReturnScenario({
      ...base,
      annualShareChange: -0.03,
      applyShareChangeInPerShareMode: true,
    });
    expect(withBuybacks.finalMetricPerShare).toBeGreaterThan(withoutBuybacks.finalMetricPerShare);
    expect(withBuybacks.attribution.shareCountCagr).toBeGreaterThan(0);
  });
});
