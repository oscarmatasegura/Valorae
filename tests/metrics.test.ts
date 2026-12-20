import { describe, expect, it } from "vitest";
import {
  dilutionRate,
  ebitda,
  enterpriseValue,
  evToEbit,
  fcfConversion,
  fcfExSbcConversion,
  fcfMargin,
  fcfYield,
  fcfYieldOnEv,
  interestCoverage,
  netDebtToOperatingIncome,
  operatingMargin,
  returnOnAssets,
  returnOnAverageInvestedCapital,
  returnOnEquity,
  returnOnInvestedCapital,
  sbcToFcf,
} from "@/lib/financial/metrics";
import { mockCompanies } from "@/lib/providers/mock/data";

describe("financial metrics", () => {
  const period = mockCompanies[0].annual.at(-1)!;

  it("calculates operating and FCF margins", () => {
    expect(operatingMargin(period)).toBeCloseTo((period.operatingIncome ?? 0) / (period.revenue ?? 1));
    expect(fcfMargin(period)).toBeCloseTo((period.freeCashFlow ?? 0) / (period.revenue ?? 1));
  });

  it("calculates ROIC, leverage and FCF yield", () => {
    expect(returnOnInvestedCapital(period)).toBeGreaterThan(0);
    expect(netDebtToOperatingIncome(period)).toBeLessThan(0);
    expect(fcfYield(period, mockCompanies[0].profile.marketCap)).toBeGreaterThan(0);
  });

  it("returns null for ROIC when invested capital is zero or negative", () => {
    expect(
      returnOnInvestedCapital({ ...period, cash: 5000, totalDebt: 0, totalEquity: 1000 }),
    ).toBeNull();
    expect(
      returnOnInvestedCapital({ ...period, cash: 1000, totalDebt: 0, totalEquity: 1000 }),
    ).toBeNull();
  });

  it("calculates EBITDA, ROE, ROA, EV, EV/EBIT, SBC/FCF, interest coverage and FCF conversion", () => {
    expect(ebitda(period)).toBeGreaterThan(period.operatingIncome ?? 0);
    expect(returnOnEquity(period)).toBeGreaterThan(0);
    expect(returnOnAssets(period)).toBeGreaterThan(0);
    expect(fcfConversion(period)).toBeGreaterThan(0);
    expect(sbcToFcf(period)).toBeGreaterThan(0);
    expect(interestCoverage(period)).toBeGreaterThan(10);
    const ev = enterpriseValue(mockCompanies[0].profile.marketCap, period);
    expect(ev).toBeLessThan(mockCompanies[0].profile.marketCap);
    expect(evToEbit(ev, period)).toBeGreaterThan(0);
    expect(fcfYieldOnEv(period, ev)).toBeGreaterThan(fcfYield(period, mockCompanies[0].profile.marketCap)!);
    const prev = mockCompanies[0].annual.at(-2)!;
    expect(returnOnAverageInvestedCapital(period, prev)).toBeGreaterThan(0);
    expect(fcfExSbcConversion(period)).toBeLessThan(fcfConversion(period)!);
  });

  it("calculates dilution rate", () => {
    expect(dilutionRate(102, 100)).toBeCloseTo(0.02);
  });
});
