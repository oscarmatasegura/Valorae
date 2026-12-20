import { describe, expect, it } from "vitest";
import {
  detectYahooCurrency,
  mergeSecAndYahooPeriods,
  normalizeYahooTimeseries,
  type YahooTimeseriesItem,
} from "@/lib/providers/live/yahoo-fundamentals";
import type { FinancialPeriod } from "@/types/financial";

function makeBasePeriod(overrides: Partial<FinancialPeriod>): FinancialPeriod {
  return {
    id: "p-1",
    label: "Q3 2026",
    fiscalYear: 2026,
    periodEnd: "2026-07-26",
    kind: "historical",
    source: "SEC EDGAR",
    currency: "USD",
    revenue: 100,
    grossProfit: 70,
    operatingIncome: 50,
    netIncome: 40,
    eps: 2,
    operatingCashFlow: null,
    capitalExpenditures: null,
    freeCashFlow: null,
    dilutedShares: 20,
    cash: 10,
    totalDebt: 5,
    totalEquity: 80,
    ...overrides,
  };
}

describe("Yahoo Finance fundamentals normalizer & merger", () => {
  it("converts TWD fundamentals to USD millions with ADR ratio scaling (TSM style)", () => {
    const items: YahooTimeseriesItem[] = [
      {
        meta: { type: ["annualOperatingRevenue"] },
        annualOperatingRevenue: [
          { asOfDate: "2025-12-31", currencyCode: "TWD", reportedValue: { raw: 3_310_000_000_000 } },
        ],
      },
      {
        meta: { type: ["annualNetIncome"] },
        annualNetIncome: [
          { asOfDate: "2025-12-31", currencyCode: "TWD", reportedValue: { raw: 1_655_000_000_000 } },
        ],
      },
      {
        meta: { type: ["annualOperatingCashFlow"] },
        annualOperatingCashFlow: [
          { asOfDate: "2025-12-31", currencyCode: "TWD", reportedValue: { raw: 1_986_000_000_000 } },
        ],
      },
      {
        meta: { type: ["annualCapitalExpenditure"] },
        annualCapitalExpenditure: [
          { asOfDate: "2025-12-31", currencyCode: "TWD", reportedValue: { raw: -993_000_000_000 } },
        ],
      },
      {
        meta: { type: ["annualOrdinarySharesNumber"] },
        annualOrdinarySharesNumber: [
          { asOfDate: "2025-12-31", currencyCode: "TWD", reportedValue: { raw: 25_000_000_000 } },
        ],
      },
    ];

    expect(detectYahooCurrency(items)).toBe("TWD");

    const normalized = normalizeYahooTimeseries(items, {
      fxToUsd: 33.1,
      adrRatio: 5,
      reportedCurrency: "TWD",
    });

    expect(normalized.annual).toHaveLength(1);
    const fy25 = normalized.annual[0];
    expect(fy25.revenue).toBeCloseTo(100_000, 1);
    expect(fy25.netIncome).toBeCloseTo(50_000, 1);
    expect(fy25.capitalExpenditures).toBeCloseTo(30_000, 1);
    expect(fy25.freeCashFlow).toBeCloseTo(30_000, 1);
    expect(fy25.dilutedShares).toBeCloseTo(5_000, 1);
    expect(fy25.eps).toBeCloseTo(10, 2);
    expect(fy25.source).toContain("TWD → USD");
  });

  it("merges 52-week calendar dates without creating duplicate quarters and appends newer periods", () => {
    const secPeriods = [
      makeBasePeriod({ id: "sec-q2", fiscalQuarter: 2, periodEnd: "2026-07-26", operatingCashFlow: null, capitalExpenditures: null, freeCashFlow: null }),
    ];
    const yahooPeriods = [
      makeBasePeriod({
        id: "yahoo-q2",
        source: "Yahoo Finance",
        fiscalQuarter: 3,
        periodEnd: "2026-07-31",
        operatingCashFlow: 45,
        capitalExpenditures: 5,
        freeCashFlow: 40,
      }),
      makeBasePeriod({
        id: "yahoo-q3",
        source: "Yahoo Finance",
        fiscalQuarter: 4,
        periodEnd: "2026-10-31",
        revenue: 120,
        netIncome: 50,
        operatingCashFlow: 55,
        capitalExpenditures: 5,
        freeCashFlow: 50,
      }),
    ];

    const merged = mergeSecAndYahooPeriods(secPeriods, yahooPeriods, "quarterly");
    expect(merged).toHaveLength(2);
    expect(merged[0].id).toBe("sec-q2");
    expect(merged[0].operatingCashFlow).toBe(45);
    expect(merged[0].freeCashFlow).toBe(40);
    expect(merged[1].id).toBe("yahoo-q3");
  });

  it("derives CapitalExpenditures from OCF minus FCF when Yahoo omits CapEx", () => {
    const items: YahooTimeseriesItem[] = [
      {
        meta: { type: ["quarterlyOperatingRevenue"] },
        quarterlyOperatingRevenue: [
          { asOfDate: "2026-09-30", currencyCode: "CNY", reportedValue: { raw: 270_000_000_000 } },
        ],
      },
      {
        meta: { type: ["quarterlyOperatingCashFlow"] },
        quarterlyOperatingCashFlow: [
          { asOfDate: "2026-09-30", currencyCode: "CNY", reportedValue: { raw: 20_000_000_000 } },
        ],
      },
      {
        meta: { type: ["quarterlyFreeCashFlow"] },
        quarterlyFreeCashFlow: [
          { asOfDate: "2026-09-30", currencyCode: "CNY", reportedValue: { raw: 12_000_000_000 } },
        ],
      },
    ];

    const normalized = normalizeYahooTimeseries(items, {
      fxToUsd: 8,
      reportedCurrency: "CNY",
    });
    expect(normalized.quarterly).toHaveLength(1);
    expect(normalized.quarterly[0].operatingCashFlow).toBeCloseTo(2_500, 1);
    expect(normalized.quarterly[0].freeCashFlow).toBeCloseTo(1_500, 1);
    expect(normalized.quarterly[0].capitalExpenditures).toBeCloseTo(1_000, 1);
  });
});
