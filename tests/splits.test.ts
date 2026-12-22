import { describe, expect, it } from "vitest";
import { normalizeSplitAdjustedPeriods, type StockSplitEvent } from "@/lib/financial/splits";
import type { FinancialPeriod } from "@/types/financial";

function makePeriod(overrides: Partial<FinancialPeriod>): FinancialPeriod {
  return {
    id: overrides.id ?? "p",
    label: overrides.label ?? "FY",
    fiscalYear: overrides.fiscalYear ?? 2024,
    periodEnd: overrides.periodEnd ?? "2024-01-28",
    kind: overrides.kind ?? "historical",
    source: "SEC EDGAR",
    currency: "USD",
    revenue: 1000,
    grossProfit: 500,
    operatingIncome: 300,
    netIncome: 200,
    eps: 1,
    operatingCashFlow: 250,
    capitalExpenditures: 50,
    freeCashFlow: 200,
    dilutedShares: 200,
    cash: 100,
    totalDebt: 0,
    totalEquity: 500,
    ...overrides,
  };
}

describe("normalizeSplitAdjustedPeriods", () => {
  it("adjusts NVDA multi-split annual and quarterly rows without altering already-restated rows", () => {
    const nvdaSplits: StockSplitEvent[] = [
      { date: "2021-07-20", ratio: 4 },
      { date: "2024-06-10", ratio: 10 },
    ];

    const annual: FinancialPeriod[] = [
      makePeriod({ id: "fy19", label: "FY 2019", fiscalYear: 2019, periodEnd: "2019-01-27", netIncome: 4141, eps: 6.63, dilutedShares: 625 }),
      makePeriod({ id: "fy20", label: "FY 2020", fiscalYear: 2020, periodEnd: "2020-01-26", netIncome: 2796, eps: 1.13, dilutedShares: 2472 }),
      makePeriod({ id: "fy21", label: "FY 2021", fiscalYear: 2021, periodEnd: "2021-01-31", netIncome: 4332, eps: 1.73, dilutedShares: 2510 }),
      makePeriod({ id: "fy22", label: "FY 2022", fiscalYear: 2022, periodEnd: "2022-01-30", netIncome: 9752, eps: 3.85, dilutedShares: 2535 }),
      makePeriod({ id: "fy23", label: "FY 2023", fiscalYear: 2023, periodEnd: "2023-01-29", netIncome: 4368, eps: 0.17, dilutedShares: 25070 }),
      makePeriod({ id: "fy24", label: "FY 2024", fiscalYear: 2024, periodEnd: "2024-01-28", netIncome: 29760, eps: 1.19, dilutedShares: 24940 }),
      makePeriod({ id: "fy25", label: "FY 2025", fiscalYear: 2025, periodEnd: "2025-01-26", netIncome: 72880, eps: 2.94, dilutedShares: 24804 }),
      makePeriod({ id: "fy26", label: "FY 2026", fiscalYear: 2026, periodEnd: "2026-01-25", netIncome: 120000, eps: 4.9, dilutedShares: 24514 }),
    ];

    const normalizedAnnual = normalizeSplitAdjustedPeriods(annual, nvdaSplits, 24514);
    expect(normalizedAnnual[0].dilutedShares).toBe(25000);
    expect(normalizedAnnual[0].eps).toBeCloseTo(0.1658, 4);
    expect(normalizedAnnual[1].dilutedShares).toBe(24720);
    expect(normalizedAnnual[1].eps).toBeCloseTo(0.113, 4);
    expect(normalizedAnnual[2].dilutedShares).toBe(25100);
    expect(normalizedAnnual[2].eps).toBeCloseTo(0.173, 4);
    expect(normalizedAnnual[3].dilutedShares).toBe(25350);
    expect(normalizedAnnual[3].eps).toBeCloseTo(0.385, 4);

    // Already-restated post-split years remain untouched
    expect(normalizedAnnual[4].dilutedShares).toBe(25070);
    expect(normalizedAnnual[4].eps).toBe(0.17);
    expect(normalizedAnnual[5].dilutedShares).toBe(24940);
    expect(normalizedAnnual[5].eps).toBe(1.19);
    expect(normalizedAnnual[6].dilutedShares).toBe(24804);
    expect(normalizedAnnual[6].eps).toBe(2.94);
    expect(normalizedAnnual[7].dilutedShares).toBe(24514);
    expect(normalizedAnnual[7].eps).toBe(4.9);

    const quarterly: FinancialPeriod[] = [
      makePeriod({ id: "q4-23", label: "Q4 2023", fiscalYear: 2023, fiscalQuarter: 4, periodEnd: "2023-01-29", netIncome: 1414, eps: 0.056, dilutedShares: 25070 }),
      makePeriod({ id: "q1-24", label: "Q1 2024", fiscalYear: 2024, fiscalQuarter: 1, periodEnd: "2023-04-30", netIncome: 2043, eps: 0.82, dilutedShares: 2490 }),
      makePeriod({ id: "q2-27", label: "Q2 2027", fiscalYear: 2027, fiscalQuarter: 2, periodEnd: "2026-07-26", netIncome: 30000, eps: 1.24, dilutedShares: 24285 }),
    ];

    const normalizedQ = normalizeSplitAdjustedPeriods(quarterly, nvdaSplits, 24285);
    expect(normalizedQ[0].dilutedShares).toBe(25070);
    expect(normalizedQ[0].eps).toBe(0.056);
    expect(normalizedQ[1].dilutedShares).toBe(24900);
    expect(normalizedQ[1].eps).toBeCloseTo(0.082, 4);
    expect(normalizedQ[2].dilutedShares).toBe(24285);
    expect(normalizedQ[2].eps).toBe(1.24);
  });

  it("adjusts GOOGL 20:1 EPS via implied shares when dilutedShares is null without fabricating shares", () => {
    const googlSplits: StockSplitEvent[] = [{ date: "2022-07-18", ratio: 20 }];
    const annual: FinancialPeriod[] = [
      makePeriod({ id: "fy18", fiscalYear: 2018, periodEnd: "2018-12-31", netIncome: 30736, eps: 43.7, dilutedShares: null }),
      makePeriod({ id: "fy19", fiscalYear: 2019, periodEnd: "2019-12-31", netIncome: 34343, eps: 49.16, dilutedShares: null }),
      makePeriod({ id: "fy20", fiscalYear: 2020, periodEnd: "2020-12-31", netIncome: 40269, eps: 2.93, dilutedShares: null }),
      makePeriod({ id: "fy25", fiscalYear: 2025, periodEnd: "2025-12-31", netIncome: 132000, eps: 10.81, dilutedShares: 12230 }),
    ];

    const result = normalizeSplitAdjustedPeriods(annual, googlSplits, 12230);
    expect(result[0].eps).toBeCloseTo(2.185, 4);
    expect(result[0].dilutedShares).toBeNull();
    expect(result[1].eps).toBeCloseTo(2.458, 4);
    expect(result[1].dilutedShares).toBeNull();
    expect(result[2].eps).toBe(2.93);
    expect(result[2].dilutedShares).toBeNull();
    expect(result[3].eps).toBe(10.81);
    expect(result[3].dilutedShares).toBe(12230);
  });

  it("adjusts AMZN 20:1 pre-split years and keeps post-split years intact", () => {
    const amznSplits: StockSplitEvent[] = [{ date: "2022-06-06", ratio: 20 }];
    const annual: FinancialPeriod[] = [
      makePeriod({ id: "fy18", fiscalYear: 2018, periodEnd: "2018-12-31", netIncome: 10073, eps: 20.14, dilutedShares: 500 }),
      makePeriod({ id: "fy19", fiscalYear: 2019, periodEnd: "2019-12-31", netIncome: 11588, eps: 23.01, dilutedShares: 504 }),
      makePeriod({ id: "fy20", fiscalYear: 2020, periodEnd: "2020-12-31", netIncome: 21331, eps: 2.09, dilutedShares: 10198 }),
      makePeriod({ id: "fy25", fiscalYear: 2025, periodEnd: "2025-12-31", netIncome: 77000, eps: 7.17, dilutedShares: 10827 }),
    ];

    const result = normalizeSplitAdjustedPeriods(annual, amznSplits, 10827);
    expect(result[0].dilutedShares).toBe(10000);
    expect(result[0].eps).toBeCloseTo(1.007, 4);
    expect(result[1].dilutedShares).toBe(10080);
    expect(result[1].eps).toBeCloseTo(1.1505, 4);
    expect(result[2].dilutedShares).toBe(10198);
    expect(result[2].eps).toBe(2.09);
    expect(result[3].dilutedShares).toBe(10827);
    expect(result[3].eps).toBe(7.17);
  });

  it("handles reverse splits (1:10)", () => {
    const reverseSplits: StockSplitEvent[] = [{ date: "2024-03-01", ratio: 0.1 }];
    const annual: FinancialPeriod[] = [
      makePeriod({ id: "fy23", fiscalYear: 2023, periodEnd: "2023-12-31", netIncome: 100, eps: 0.1, dilutedShares: 1000 }),
      makePeriod({ id: "fy24", fiscalYear: 2024, periodEnd: "2024-12-31", netIncome: 100, eps: 1.0, dilutedShares: 100 }),
    ];

    const result = normalizeSplitAdjustedPeriods(annual, reverseSplits, 100);
    expect(result[0].dilutedShares).toBe(100);
    expect(result[0].eps).toBe(1);
    expect(result[1].dilutedShares).toBe(100);
    expect(result[1].eps).toBe(1);
  });

  it("does not alter genuine organic dilution without matching split events", () => {
    const annual: FinancialPeriod[] = [
      makePeriod({ id: "fy21", fiscalYear: 2021, periodEnd: "2021-12-31", netIncome: 100, eps: 1.0, dilutedShares: 100 }),
      makePeriod({ id: "fy24", fiscalYear: 2024, periodEnd: "2024-12-31", netIncome: 120, eps: 1.0, dilutedShares: 120 }),
    ];

    expect(normalizeSplitAdjustedPeriods(annual, [], 120)).toEqual(annual);

    // Even with a 10:1 split event, 100 -> 120 (20% dilution) is closer to 1 than 10
    const result = normalizeSplitAdjustedPeriods(annual, [{ date: "2023-05-01", ratio: 10 }], 120);
    expect(result[0].dilutedShares).toBe(100);
    expect(result[0].eps).toBe(1.0);
  });

  it("fixes mixed XBRL restatement when dilutedShares is post-split but eps is pre-split", () => {
    const splits: StockSplitEvent[] = [{ date: "2024-06-10", ratio: 10 }];
    const annual: FinancialPeriod[] = [
      makePeriod({ id: "fy22", fiscalYear: 2022, periodEnd: "2022-01-30", netIncome: 9752, eps: 3.85, dilutedShares: 25350 }),
      makePeriod({ id: "fy26", fiscalYear: 2026, periodEnd: "2026-01-25", netIncome: 120000, eps: 4.9, dilutedShares: 24514 }),
    ];

    const result = normalizeSplitAdjustedPeriods(annual, splits, 24514);
    expect(result[0].dilutedShares).toBe(25350);
    expect(result[0].eps).toBeCloseTo(0.385, 4);
    expect(result[1].dilutedShares).toBe(24514);
    expect(result[1].eps).toBe(4.9);
  });
});
