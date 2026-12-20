import { describe, expect, it } from "vitest";
import { normalizeSecCompanyFacts, type SecCompanyFacts } from "@/lib/providers/sec/sec-companyfacts";

const annual = { start: "2024-01-01", end: "2024-12-31", fy: 2024, fp: "FY", form: "10-K", filed: "2025-02-15", accn: "annual" };
const quarters = [
  { start: "2024-01-01", end: "2024-03-31", fy: 2024, fp: "Q1", form: "10-Q", filed: "2024-05-01", accn: "q1" },
  { start: "2024-04-01", end: "2024-06-30", fy: 2024, fp: "Q2", form: "10-Q", filed: "2024-08-01", accn: "q2" },
  { start: "2024-07-01", end: "2024-09-30", fy: 2024, fp: "Q3", form: "10-Q", filed: "2024-11-01", accn: "q3" },
];

function entries(values: number[]) {
  return [
    { ...annual, val: values[0] },
    ...quarters.map((quarter, index) => ({ ...quarter, val: values[index + 1] })),
  ];
}

const fixture: SecCompanyFacts = {
  cik: 1234,
  entityName: "Fixture Corp",
  facts: {
    "us-gaap": {
      RevenueFromContractWithCustomerExcludingAssessedTax: { units: { USD: entries([100_000_000, 20_000_000, 25_000_000, 25_000_000]) } },
      GrossProfit: { units: { USD: entries([60_000_000, 12_000_000, 15_000_000, 15_000_000]) } },
      OperatingIncomeLoss: { units: { USD: entries([30_000_000, 5_000_000, 7_000_000, 8_000_000]) } },
      NetIncomeLoss: { units: { USD: entries([20_000_000, 3_000_000, 5_000_000, 5_000_000]) } },
      NetCashProvidedByUsedInOperatingActivities: { units: { USD: entries([20_000_000, 4_000_000, 5_000_000, 5_000_000]) } },
      PaymentsToAcquirePropertyPlantAndEquipment: { units: { USD: entries([5_000_000, 1_000_000, 1_000_000, 1_000_000]) } },
      WeightedAverageNumberOfDilutedSharesOutstanding: { units: { shares: entries([10_000_000, 10_000_000, 10_000_000, 10_000_000]) } },
      EarningsPerShareDiluted: { units: { "USD/shares": entries([2, 0.3, 0.5, 0.5]) } },
      ShareBasedCompensation: { units: { USD: entries([4_000_000, 1_000_000, 1_000_000, 1_000_000]) } },
      DepreciationAndAmortization: { units: { USD: entries([5_000_000, 1_000_000, 1_000_000, 1_000_000]) } },
      InterestExpense: { units: { USD: entries([2_000_000, 500_000, 500_000, 500_000]) } },
      CashAndCashEquivalentsAtCarryingValue: { units: { USD: [{ end: "2024-12-31", val: 8_000_000, form: "10-K", filed: "2025-02-15", fy: 2024, fp: "FY" }] } },
      StockholdersEquity: { units: { USD: [{ end: "2024-12-31", val: 40_000_000, form: "10-K", filed: "2025-02-15", fy: 2024, fp: "FY" }] } },
      Assets: { units: { USD: [{ end: "2024-12-31", val: 80_000_000, form: "10-K", filed: "2025-02-15", fy: 2024, fp: "FY" }] } },
    },
  },
};

describe("SEC Company Facts normalization", () => {
  it("normalizes annual and quarterly values into millions including SBC, D&A and assets", () => {
    const result = normalizeSecCompanyFacts(fixture);
    expect(result.annual).toHaveLength(1);
    expect(result.annual[0].revenue).toBe(100);
    expect(result.annual[0].freeCashFlow).toBe(15);
    expect(result.annual[0].cash).toBe(8);
    expect(result.annual[0].stockBasedCompensation).toBe(4);
    expect(result.annual[0].depreciationAndAmortization).toBe(5);
    expect(result.annual[0].ebitda).toBe(35);
    expect(result.annual[0].interestExpense).toBe(2);
    expect(result.annual[0].totalAssets).toBe(80);
    expect(result.annual[0].filingDate).toBe("2025-02-15");
  });

  it("derives Q4 flows from the fiscal year minus Q1 through Q3", () => {
    const result = normalizeSecCompanyFacts(fixture);
    const q4 = result.quarterly.find((period) => period.fiscalQuarter === 4);
    expect(q4?.revenue).toBe(30);
    expect(q4?.netIncome).toBe(7);
    expect(q4?.freeCashFlow).toBe(4);
    expect(q4?.stockBasedCompensation).toBe(1);
    expect(q4?.eps).toBeCloseTo(0.7);
    expect(q4?.source).toMatch(/Calculated from SEC/);
  });

  it("uses latest restated values while preserving initial point-in-time filingDate", () => {
    const restated = structuredClone(fixture);
    restated.facts["us-gaap"]!.RevenueFromContractWithCustomerExcludingAssessedTax.units.USD.push({
      ...annual,
      val: 105_000_000,
      filed: "2026-02-15",
      accn: "restated",
    });
    const result = normalizeSecCompanyFacts(restated);
    expect(result.annual[0].revenue).toBe(105);
    expect(result.annual[0].filingDate).toBe("2025-02-15");
  });

  it("assigns unique IDs and correct fiscal years when one 10-K reports comparative years", () => {
    const comparative: SecCompanyFacts = {
      cik: 9999,
      entityName: "Comparative Corp",
      facts: {
        "us-gaap": {
          RevenueFromContractWithCustomerExcludingAssessedTax: {
            units: {
              USD: [
                { start: "2023-01-01", end: "2023-12-31", fy: 2025, fp: "FY", form: "10-K", filed: "2026-02-20", accn: "0001193125-26-277521", val: 80_000_000 },
                { start: "2024-01-01", end: "2024-12-31", fy: 2025, fp: "FY", form: "10-K", filed: "2026-02-20", accn: "0001193125-26-277521", val: 95_000_000 },
                { start: "2025-01-01", end: "2025-12-31", fy: 2025, fp: "FY", form: "10-K", filed: "2026-02-20", accn: "0001193125-26-277521", val: 110_000_000 },
              ],
            },
          },
        },
      },
    };
    const result = normalizeSecCompanyFacts(comparative);
    expect(result.annual).toHaveLength(3);
    expect(new Set(result.annual.map((p) => p.id)).size).toBe(3);
    expect(result.annual.map((p) => p.label)).toEqual(["FY 2023", "FY 2024", "FY 2025"]);
  });

  it("converts SEC year-to-date cash flows into standalone quarters", () => {
    const cumulativeFixture = structuredClone(fixture);
    const cumulativeQuarters = quarters.map((quarter) => ({ ...quarter, start: "2024-01-01" }));
    cumulativeFixture.facts["us-gaap"]!.NetCashProvidedByUsedInOperatingActivities = {
      units: { USD: [{ ...annual, val: 20_000_000 }, ...cumulativeQuarters.map((quarter, index) => ({ ...quarter, val: [4_000_000, 9_000_000, 14_000_000][index] }))] },
    };
    cumulativeFixture.facts["us-gaap"]!.PaymentsToAcquirePropertyPlantAndEquipment = {
      units: { USD: [{ ...annual, val: 5_000_000 }, ...cumulativeQuarters.map((quarter, index) => ({ ...quarter, val: [1_000_000, 2_000_000, 3_000_000][index] }))] },
    };

    const result = normalizeSecCompanyFacts(cumulativeFixture);
    const reported = result.quarterly.filter((period) => period.fiscalQuarter !== 4);
    expect(reported.map((period) => period.operatingCashFlow)).toEqual([4, 5, 5]);
    expect(reported.map((period) => period.capitalExpenditures)).toEqual([1, 1, 1]);
    expect(result.quarterly.find((period) => period.fiscalQuarter === 4)?.freeCashFlow).toBe(4);
  });

  it("normalizes IFRS 20-F filings with ADR ratio scaling", () => {
    const ifrsFixture: SecCompanyFacts = {
      cik: 1046179,
      entityName: "TAIWAN SEMICONDUCTOR MANUFACTURING CO LTD",
      facts: {
        "ifrs-full": {
          Revenue: {
            units: {
              USD: [{ start: "2024-01-01", end: "2024-12-31", val: 88_000_000_000, form: "20-F", fy: 2024, filed: "2025-04-17" }],
            },
          },
          ProfitLossFromOperatingActivities: {
            units: {
              USD: [{ start: "2024-01-01", end: "2024-12-31", val: 40_000_000_000, form: "20-F", fy: 2024, filed: "2025-04-17" }],
            },
          },
          ProfitLoss: {
            units: {
              USD: [{ start: "2024-01-01", end: "2024-12-31", val: 35_000_000_000, form: "20-F", fy: 2024, filed: "2025-04-17" }],
            },
          },
          DilutedEarningsLossPerShare: {
            units: {
              "USD/shares": [{ start: "2024-01-01", end: "2024-12-31", val: 1.36, form: "20-F", fy: 2024, filed: "2025-04-17" }],
            },
          },
          AdjustedWeightedAverageShares: {
            units: {
              shares: [{ start: "2024-01-01", end: "2024-12-31", val: 25_930_000_000, form: "20-F", fy: 2024, filed: "2025-04-17" }],
            },
          },
        },
      },
    };

    const result = normalizeSecCompanyFacts(ifrsFixture, { adrRatio: 5 });
    expect(result.annual).toHaveLength(1);
    expect(result.annual[0].revenue).toBe(88_000);
    expect(result.annual[0].operatingIncome).toBe(40_000);
    expect(result.annual[0].eps).toBeCloseTo(6.8, 2);
    expect(result.annual[0].dilutedShares).toBeCloseTo(5_186, 0);
  });

  it("derives positive Q4 accurately for non-calendar fiscal years (NVDA-style January year-end)", () => {
    const nvdaLike: SecCompanyFacts = {
      cik: 1045810,
      entityName: "NVIDIA CORP",
      facts: {
        "us-gaap": {
          Revenues: {
            units: {
              USD: [
                // FY 2026 annual ending 2026-01-25
                { start: "2025-01-27", end: "2026-01-25", val: 216_000_000_000, form: "10-K", fy: 2026, filed: "2026-02-25" },
                // FY 2026 Q1-Q3 (ended in 2025)
                { start: "2025-01-27", end: "2025-04-27", val: 44_000_000_000, form: "10-Q", fy: 2026, fp: "Q1", filed: "2025-05-28" },
                { start: "2025-04-28", end: "2025-07-27", val: 47_000_000_000, form: "10-Q", fy: 2026, fp: "Q2", filed: "2025-08-27" },
                { start: "2025-07-28", end: "2025-10-26", val: 57_000_000_000, form: "10-Q", fy: 2026, fp: "Q3", filed: "2025-11-19" },
                // FY 2027 Q1-Q3 (ended in 2026 — must NOT be subtracted from FY 2026!)
                { start: "2026-01-26", end: "2026-04-26", val: 82_000_000_000, form: "10-Q", fy: 2027, fp: "Q1", filed: "2026-05-27" },
                { start: "2026-04-27", end: "2026-07-26", val: 96_000_000_000, form: "10-Q", fy: 2027, fp: "Q2", filed: "2026-08-26" },
                { start: "2026-07-27", end: "2026-10-25", val: 116_000_000_000, form: "10-Q", fy: 2027, fp: "Q3", filed: "2026-11-18" },
              ],
            },
          },
          NetIncomeLoss: { units: { USD: [] } },
          OperatingIncomeLoss: { units: { USD: [] } },
          GrossProfit: { units: { USD: [] } },
          NetCashProvidedByUsedInOperatingActivities: { units: { USD: [] } },
          PaymentsToAcquirePropertyPlantAndEquipment: { units: { USD: [] } },
        },
      },
    };

    const result = normalizeSecCompanyFacts(nvdaLike);
    const q4 = result.quarterly.find((q) => q.fiscalQuarter === 4);
    expect(q4).toBeDefined();
    expect(q4!.revenue).toBe(68_000); // 216 - (44 + 47 + 57) = 68B, NOT negative!
    expect(result.quarterly.find((q) => q.periodEnd === "2026-10-25")?.fiscalYear).toBe(2027);
  });
});
