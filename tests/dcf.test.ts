import { describe, expect, it } from "vitest";
import { calculateCashFlowBases } from "@/lib/financial/cashflow";
import { calculateDcf, calculateReverseDcf } from "@/lib/financial/dcf";
import { mockCompanies } from "@/lib/providers/mock/data";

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

  it("recommends Owner Earnings for high-ROIC Growth CapEx and keeps reported FCF for low-ROIC", () => {
    const nova = mockCompanies.find((c) => c.profile.ticker === "NOVA")!;
    const highRoic = {
      ...nova,
      quarterly: [],
      annual: nova.annual.map((p, idx, arr) => (idx === arr.length - 1
        ? {
            ...p,
            operatingCashFlow: 40_000,
            depreciationAndAmortization: 8_000,
            capitalExpenditures: -35_000,
            freeCashFlow: 5_000,
          }
        : p)),
    };
    const lowRoic = {
      ...highRoic,
      annual: highRoic.annual.map((p) => ({
        ...p,
        operatingIncome: 1_200,
        netIncome: 800,
        totalEquity: 60_000,
        totalDebt: 20_000,
        cash: 1_000,
      })),
    };

    const highBases = calculateCashFlowBases(highRoic);
    expect(highBases.isHighRoicReinvestment).toBe(true);
    expect(highBases.recommendedBasis).toBe("owner_earnings");
    expect(highBases.ownerEarningsM).toBe(32_000);
    expect(highBases.recommendedCashFlowM).toBe(32_000);

    const lowBases = calculateCashFlowBases(lowRoic);
    expect(lowBases.isHighRoicReinvestment).toBe(false);
    expect(lowBases.recommendedBasis).toBe("reported");
  });
});
