import { describe, expect, it } from "vitest";
import {
  detectEpsFxDivisor,
  normalizeYahooConsensus,
  type YahooQuoteSummaryResult,
} from "@/lib/providers/live/yahoo-estimates";

describe("Yahoo Finance analyst estimates normalizer", () => {
  it("detects EPS FX divisor reliably for USD-reported ADR vs local-currency ADR", () => {
    // TSM style: financialCurrency=TWD, earningsEstimate already in USD (ratio ~1)
    expect(
      detectEpsFxDivisor({
        finCurrency: "TWD",
        quoteCurrency: "USD",
        fxToUsd: 33.1,
        forwardEps: 23.42,
        fy2EpsRaw: 23.42,
      }),
    ).toBe(1);

    // BABA style: financialCurrency=CNY, earningsEstimate in CNY while forwardEps is USD (ratio ~6.7)
    expect(
      detectEpsFxDivisor({
        finCurrency: "CNY",
        quoteCurrency: "USD",
        fxToUsd: 6.7,
        forwardEps: 9.07,
        fy2EpsRaw: 60.62,
      }),
    ).toBe(6.7);
  });

  it("computes Forward P/E FY1, FY2, NTM interpolation, revisions, and FinancialPeriod estimates", () => {
    const raw: YahooQuoteSummaryResult = {
      financialData: {
        financialCurrency: "TWD",
        targetMeanPrice: { raw: 590 },
        targetHighPrice: { raw: 650 },
        targetLowPrice: { raw: 480 },
        recommendationKey: "strong_buy",
        numberOfAnalystOpinions: { raw: 20 },
      },
      defaultKeyStatistics: {
        forwardEps: { raw: 23.4 },
      },
      summaryDetail: {
        currency: "USD",
      },
      calendarEvents: {
        earnings: { earningsDate: [{ fmt: "2027-01-14" }] },
      },
      earningsTrend: {
        trend: [
          {
            period: "0y",
            endDate: "2026-12-31",
            earningsEstimate: { avg: { raw: 17.5 }, low: { raw: 17.1 }, high: { raw: 18.0 }, numberOfAnalysts: { raw: 11 }, growth: { raw: 0.77 } },
            revenueEstimate: { avg: { raw: 5_590_000_000_000 }, numberOfAnalysts: { raw: 11 }, growth: { raw: 0.46 } },
            epsTrend: { "30daysAgo": { raw: 17.0 }, "90daysAgo": { raw: 16.0 } },
          },
          {
            period: "+1y",
            endDate: "2027-12-31",
            earningsEstimate: { avg: { raw: 23.4 }, low: { raw: 21.5 }, high: { raw: 25.8 }, numberOfAnalysts: { raw: 13 }, growth: { raw: 0.34 } },
            revenueEstimate: { avg: { raw: 7_720_000_000_000 }, numberOfAnalysts: { raw: 13 }, growth: { raw: 0.38 } },
            epsTrend: { "30daysAgo": { raw: 23.0 }, "90daysAgo": { raw: 22.0 } },
          },
        ],
      },
    };

    const { consensus, estimates } = normalizeYahooConsensus(raw, {
      price: 350,
      fxToUsd: 33.1,
      latestDilutedSharesM: 5_186,
      now: new Date("2026-07-01T00:00:00Z"),
    });

    expect(consensus).not.toBeNull();
    expect(consensus!.forwardPeFy1).toBeCloseTo(20, 1);
    expect(consensus!.forwardPeFy2).toBeCloseTo(350 / 23.4, 1);
    expect(consensus!.ntmPe).not.toBeNull();
    expect(consensus!.targetUpsidePct).toBeCloseTo(590 / 350 - 1, 3);
    expect(consensus!.nextEarningsDate).toBe("2027-01-14");

    const fy1 = consensus!.periods.find((p) => p.period === "0y")!;
    expect(fy1.epsRevision90dPct).toBeCloseTo((17.5 - 16) / 16, 3);
    expect(fy1.revenueAvgM).toBeCloseTo(5_590_000 / 33.1, 0);

    expect(estimates).toHaveLength(2);
    expect(estimates[0].kind).toBe("estimate");
    expect(estimates[0].label).toBe("FY 2026E");
    expect(estimates[1].label).toBe("FY 2027E");
  });
});
