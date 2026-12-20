import { describe, expect, it } from "vitest";
import { calculatePortfolio, calculatePortfolioQuality } from "@/lib/financial/portfolio";

describe("portfolio engine", () => {
  it("computes weighted average cost, unrealized P&L, dividends and weights", () => {
    const res = calculatePortfolio(
      [
        { id: "1", ticker: "NOVA", type: "BUY", date: "2024-01-10", shares: 10, price: 80, fee: 0 },
        { id: "2", ticker: "NOVA", type: "BUY", date: "2024-06-10", shares: 10, price: 100, fee: 0 },
        { id: "3", ticker: "NOVA", type: "DIVIDEND", date: "2025-01-01", shares: 20, price: 2, fee: 0 },
        { id: "4", ticker: "HARV", type: "BUY", date: "2024-02-01", shares: 40, price: 50, fee: 0 },
      ],
      { NOVA: 110, HARV: 55 },
      { NOVA: { ticker: "NOVA", fairValue: 132, targetBuyPrice: 115, updatedAt: "2026-12-20" } },
    );

    expect(res.positions).toHaveLength(2);
    const nova = res.positions.find((p) => p.ticker === "NOVA")!;
    expect(nova.shares).toBe(20);
    expect(nova.avgCost).toBe(90);
    expect(nova.unrealizedPnl).toBe(400);
    expect(nova.dividends).toBe(40);
    expect(nova.belowTargetBuy).toBe(true);
    expect(nova.upsideToFairValue).toBeCloseTo(0.2, 3);
    expect(res.positions.reduce((s, p) => s + (p.weight ?? 0), 0)).toBeCloseTo(1, 3);
    expect(res.totals.marketValue).toBe(4400);
  });

  it("handles partial sells and full exits with realized P&L", () => {
    const res = calculatePortfolio(
      [
        { id: "1", ticker: "CYCX", type: "BUY", date: "2024-01-01", shares: 100, price: 30, fee: 0 },
        { id: "2", ticker: "CYCX", type: "SELL", date: "2024-08-01", shares: 40, price: 40, fee: 0 },
        { id: "3", ticker: "CYCX", type: "SELL", date: "2025-01-01", shares: 60, price: 45, fee: 0 },
      ],
      { CYCX: 42 },
      {},
    );

    expect(res.positions).toHaveLength(0);
    expect(res.closedPositions).toHaveLength(1);
    expect(res.closedPositions[0].realizedPnl).toBe(1300);
    expect(res.totals.realizedPnl).toBe(1300);
    expect(res.totals.totalReturnPct).toBeCloseTo(1300 / 3000, 3);
  });

  it("handles empty portfolio safely", () => {
    const res = calculatePortfolio([], {}, {});
    expect(res.positions).toHaveLength(0);
    expect(res.closedPositions).toHaveLength(0);
    expect(res.totals.marketValue).toBe(0);
    expect(res.totals.totalReturnPct).toBeNull();
  });

  it("computes weighted portfolio quality, ROIC, concentration and groupings", () => {
    const calc = calculatePortfolio(
      [
        { id: "1", ticker: "NOVA", type: "BUY", date: "2024-01-01", shares: 10, price: 80, fee: 0 },
        { id: "2", ticker: "HARV", type: "BUY", date: "2024-01-01", shares: 20, price: 50, fee: 0 },
      ],
      { NOVA: 100, HARV: 50 },
      {
        NOVA: { ticker: "NOVA", fairValue: 120, targetBuyPrice: 96, updatedAt: "2026-12-20" },
        HARV: { ticker: "HARV", fairValue: 60, targetBuyPrice: 48, updatedAt: "2026-12-20" },
      },
    );
    const summary = calculatePortfolioQuality(calc.positions, {
      NOVA: {
        name: "NovaCloud",
        currency: "USD",
        sector: "Tecnología",
        archetype: "Compounder",
        accent: "#3b82f6",
        qualityScore: 90,
        valuationScore: 60,
        roic: 0.24,
        fcfYield: 0.04,
        reverseDcfImpliedGrowth: 0.12,
      },
      HARV: {
        name: "Harbor",
        currency: "USD",
        sector: "Consumo",
        archetype: "Madura",
        accent: "#10b981",
        qualityScore: 70,
        valuationScore: 75,
        roic: 0.16,
        fcfYield: 0.06,
        reverseDcfImpliedGrowth: 0.05,
      },
    });
    expect(summary.weightedQualityScore).toBe(80);
    expect(summary.weightedRoic).toBeCloseTo(0.2, 4);
    expect(summary.weightedFcfYield).toBeCloseTo(0.05, 4);
    expect(summary.top3Concentration).toBe(1);
    expect(summary.bySector).toHaveLength(2);
    expect(summary.byArchetype).toHaveLength(2);
  });
});
