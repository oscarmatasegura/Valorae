import { describe, expect, it } from "vitest";
import { computePeriodYoY } from "@/lib/financial/growth";
import type { FinancialPeriod } from "@/types/financial";

function makePeriod(overrides: Partial<FinancialPeriod>): FinancialPeriod {
  return {
    id: overrides.id ?? `p-${overrides.fiscalYear}-${overrides.fiscalQuarter ?? "fy"}`,
    label: overrides.label ?? `FY ${overrides.fiscalYear ?? 2025}`,
    fiscalYear: overrides.fiscalYear ?? 2025,
    fiscalQuarter: overrides.fiscalQuarter,
    periodEnd: overrides.periodEnd ?? "2025-12-31",
    kind: overrides.kind ?? "historical",
    source: "test",
    currency: "USD",
    revenue: 1000,
    grossProfit: 600,
    operatingIncome: 300,
    netIncome: 200,
    eps: 2,
    operatingCashFlow: 350,
    capitalExpenditures: -100,
    freeCashFlow: 250,
    dilutedShares: 100,
    cash: 500,
    totalDebt: 200,
    totalEquity: 800,
    ...overrides,
  };
}

describe("computePeriodYoY", () => {
  it("computes annual YoY using the full annual history", () => {
    const fy2023 = makePeriod({ fiscalYear: 2023, revenue: 1000 });
    const fy2024 = makePeriod({ fiscalYear: 2024, revenue: 1200 });
    const res = computePeriodYoY(fy2024, { annual: [fy2023, fy2024], quarterly: [] }, (p) => p.revenue);
    expect(res.notMeaningful).toBe(false);
    expect(res.yoy).toBeCloseTo(0.2, 6);
  });

  it("compares quarterly periods seasonally (Q_t vs Q_{t-4}), not sequentially", () => {
    const q2_25 = makePeriod({ id: "q2-25", fiscalYear: 2025, fiscalQuarter: 2, revenue: 500 });
    const q3_25 = makePeriod({ id: "q3-25", fiscalYear: 2025, fiscalQuarter: 3, revenue: 200 });
    const q2_26 = makePeriod({ id: "q2-26", fiscalYear: 2026, fiscalQuarter: 2, revenue: 600 });
    const q3_26 = makePeriod({ id: "q3-26", fiscalYear: 2026, fiscalQuarter: 3, revenue: 250 });
    const res = computePeriodYoY(
      q3_26,
      { annual: [], quarterly: [q2_25, q3_25, q2_26, q3_26] },
      (p) => p.revenue,
    );
    expect(res.yoy).toBeCloseTo(0.25, 6);
  });

  it("computes TTM YoY using rolling 4Q sums for flows and averages for dilutedShares", () => {
    const prior4 = [1, 2, 3, 4].map((q) =>
      makePeriod({ id: `25q${q}`, fiscalYear: 2025, fiscalQuarter: q, revenue: 100, dilutedShares: 200 }),
    );
    const recent4 = [1, 2, 3, 4].map((q) =>
      makePeriod({ id: `26q${q}`, fiscalYear: 2026, fiscalQuarter: q, revenue: 120, dilutedShares: 190 }),
    );
    const ttm = makePeriod({
      id: "ttm",
      kind: "ttm",
      label: "TTM",
      fiscalYear: 2026,
      periodEnd: "2026-12-31",
      revenue: 480,
      dilutedShares: 190,
    });
    const ctx = { annual: [], quarterly: [...prior4, ...recent4] };

    expect(computePeriodYoY(ttm, ctx, (p) => p.revenue).yoy).toBeCloseTo(0.2, 6);
    expect(computePeriodYoY(ttm, ctx, (p) => p.dilutedShares).yoy).toBeCloseTo(-0.05, 6);
  });

  it("marks YoY as notMeaningful when prior base is zero or negative", () => {
    const fy2023 = makePeriod({ fiscalYear: 2023, freeCashFlow: -100 });
    const fy2024 = makePeriod({ fiscalYear: 2024, freeCashFlow: 50 });
    const res = computePeriodYoY(fy2024, { annual: [fy2023, fy2024], quarterly: [] }, (p) => p.freeCashFlow);
    expect(res).toEqual({ yoy: null, notMeaningful: true });
  });
});
