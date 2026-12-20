import { describe, expect, it } from "vitest";
import { calculateDcf, calculateReverseDcf } from "@/lib/financial/dcf";

const input = {
  baseFcf: 100,
  annualGrowthRates: [0.1, 0.1, 0.08, 0.07, 0.06],
  wacc: 0.1,
  terminalGrowth: 0.025,
  debt: 200,
  cash: 50,
  dilutedShares: 50,
  marginOfSafety: 0.2,
};

describe("DCF and Reverse DCF", () => {
  it("calculates terminal value and value per share", () => {
    const result = calculateDcf(input);
    expect(result.terminalValue).toBeGreaterThan(1000);
    expect(result.fairValuePerShare).toBeGreaterThan(0);
    expect(result.buyPrice).toBeCloseTo(result.fairValuePerShare * 0.8);
    expect(result.projectedFcfs).toHaveLength(5);
  });

  it("supports exit-multiple terminal valuation", () => {
    const result = calculateDcf({
      ...input,
      terminalMethod: "multiple",
      exitMultiple: 18,
    });
    expect(result.terminalValue).toBeGreaterThan(2000);
    expect(result.fairValuePerShare).toBeGreaterThan(0);
  });

  it("round-trips Reverse DCF implied growth back to current price", () => {
    const targetPrice = 45;
    const rev = calculateReverseDcf({
      currentPrice: targetPrice,
      baseFcf: 100,
      years: 5,
      wacc: 0.1,
      terminalGrowth: 0.025,
      debt: 200,
      cash: 50,
      dilutedShares: 50,
    });
    expect(rev.reachable).toBe(true);
    expect(rev.impliedFcfCagr).not.toBeNull();

    const check = calculateDcf({
      ...input,
      annualGrowthRates: Array.from({ length: 5 }, () => rev.impliedFcfCagr!),
    });
    expect(check.fairValuePerShare).toBeCloseTo(targetPrice, 2);
  });

  it("rejects WACC below terminal growth", () => {
    expect(() => calculateDcf({ ...input, wacc: 0.02 })).toThrow(/WACC/);
  });
});
