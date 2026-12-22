import { describe, expect, it } from "vitest";
import { analyzeCompany, recalculateQualityScore } from "@/lib/financial/insights";
import { mockCompanies } from "@/lib/providers/mock/data";

describe("company insights engine (Quality Scorecard v2)", () => {
  it("classifies NOVA as a high-quality compounder with positive score", () => {
    const nova = mockCompanies.find((c) => c.profile.ticker === "NOVA")!;
    const analysis = analyzeCompany(nova);
    expect(analysis.healthScore.total).not.toBeNull();
    expect(analysis.healthScore.total!).toBeGreaterThanOrEqual(70);
    expect(analysis.valuationScore.total).not.toBeNull();
    expect(analysis.archetype.label).toBe("Compounder de Calidad");
    expect(analysis.highlights.some((h) => h.kind === "strength")).toBe(true);
  });

  it("keeps business Quality Score strictly independent of stock price", () => {
    const nova = mockCompanies.find((c) => c.profile.ticker === "NOVA")!;
    const expensiveNova = {
      ...nova,
      profile: {
        ...nova.profile,
        price: nova.profile.price * 3,
        marketCap: nova.profile.marketCap * 3,
      },
    };
    const base = analyzeCompany(nova);
    const expensive = analyzeCompany(expensiveNova);

    expect(expensive.healthScore.total).toBe(base.healthScore.total);
    expect(expensive.valuationScore.total!).toBeLessThan(base.valuationScore.total!);
  });

  it("penalizes indebted loss-making companies and SBC with negative FCF with 0 instead of null", () => {
    const orbt = mockCompanies.find((c) => c.profile.ticker === "ORBT")!;
    const distressed = {
      ...orbt,
      quarterly: [],
      annual: orbt.annual.map((p, idx, arr) => (idx === arr.length - 1
        ? {
          ...p,
          operatingIncome: -500,
          ebitda: -200,
          freeCashFlow: -300,
          stockBasedCompensation: 120,
          interestExpense: 400,
          totalDebt: 8000,
          cash: 100,
        }
        : p)),
    };
    const analysis = analyzeCompany(distressed);
    const solvency = analysis.healthScore.pillars.find((p) => p.key === "solvency")!;
    const capital = analysis.healthScore.pillars.find((p) => p.key === "capital")!;
    expect(solvency.metrics[0].score).toBe(0);
    expect(solvency.metrics[1].score).toBe(0);
    expect(capital.metrics.find((m) => /SBC/.test(m.label))?.score).toBe(0);
  });

  it("flags leverage risks for ORBT", () => {
    const orbt = mockCompanies.find((c) => c.profile.ticker === "ORBT")!;
    const analysis = analyzeCompany(orbt);
    expect(analysis.highlights.some((h) => h.kind === "risk" && /Apalancamiento/i.test(h.title))).toBe(true);
  });

  it("handles missing statements gracefully without inventing scores", () => {
    const empty = {
      profile: mockCompanies[0].profile,
      annual: [],
      quarterly: [],
      estimates: [],
      priceHistory: [],
    };
    const analysis = analyzeCompany(empty);
    expect(analysis.healthScore.total).toBeNull();
    expect(analysis.healthScore.grade).toBe("—");
    expect(analysis.valuationScore.total).toBeNull();
    expect(analysis.reverseDcfImpliedGrowth).toBeNull();
  });

  it("recalculates quality score cleanly with custom user weights", () => {
    const nova = mockCompanies.find((c) => c.profile.ticker === "NOVA")!;
    const base = analyzeCompany(nova);
    const growthHeavy = recalculateQualityScore(base.healthScore.pillars, {
      profitability: 10,
      growth: 70,
      capital: 10,
      solvency: 10,
    });
    expect(growthHeavy.total).not.toBeNull();
    const growthPillar = growthHeavy.pillars.find((p) => p.key === "growth")!;
    expect(growthPillar.weight).toBe(70);
  });

  it("does not trigger SBC risk alert when buybacks offset dilution during a high-CapEx cycle", () => {
    const nova = mockCompanies.find((c) => c.profile.ticker === "NOVA")!;
    const lastIdx = nova.annual.length - 1;
    const highCapexBuyback = {
      ...nova,
      quarterly: [],
      annual: nova.annual.map((p, idx) => {
        const shares = 1000 - idx * 25; // steady net buybacks (CAGR < -2%)
        if (idx !== lastIdx) return { ...p, dilutedShares: shares };
        return {
          ...p,
          dilutedShares: shares,
          revenue: 100_000,
          operatingCashFlow: 45_000,
          capitalExpenditures: -30_000,
          freeCashFlow: 15_000,
          stockBasedCompensation: 5_000, // 33% of FCF, but only 11% of OCF and 5% of Revenue
        };
      }),
    };
    const analysis = analyzeCompany(highCapexBuyback);
    expect(analysis.highlights.some((h) => h.title === "SBC elevada frente al FCF")).toBe(false);
  });

  it("triggers SBC risk alert when SBC is high relative to FCF with net share dilution", () => {
    const nova = mockCompanies.find((c) => c.profile.ticker === "NOVA")!;
    const lastIdx = nova.annual.length - 1;
    const dilutive = {
      ...nova,
      quarterly: [],
      annual: nova.annual.map((p, idx) => {
        const shares = 1000 + idx * 30; // net dilution (CAGR > +2%)
        if (idx !== lastIdx) return { ...p, dilutedShares: shares };
        return {
          ...p,
          dilutedShares: shares,
          revenue: 100_000,
          operatingCashFlow: 30_000,
          capitalExpenditures: -10_000,
          freeCashFlow: 20_000,
          stockBasedCompensation: 6_500, // 32.5% of FCF with dilution
        };
      }),
    };
    const analysis = analyzeCompany(dilutive);
    expect(analysis.highlights.some((h) => h.kind === "risk" && h.title === "SBC elevada frente al FCF")).toBe(true);
  });

  it("rewards revenue growth acceleration (12M vs 3Y CAGR) proportionally to deviation", () => {
    const nova = mockCompanies.find((c) => c.profile.ticker === "NOVA")!;
    const baseAnnual = nova.annual.slice(-4).map((p, i) => ({
      ...p,
      revenue: 1000 * Math.pow(1.12, i), // exact 12% 3Y CAGR
    }));
    const accelerating = {
      ...nova,
      annual: baseAnnual,
      quarterly: [
        ...Array.from({ length: 4 }, (_, i) => ({ ...nova.quarterly[0], id: `ap${i}`, revenue: 250 })), // prior 4Q = 1000
        ...Array.from({ length: 4 }, (_, i) => ({ ...nova.quarterly[0], id: `ar${i}`, revenue: 305 })), // recent 4Q = 1220 (+22%)
      ],
    };
    const decelerating = {
      ...nova,
      annual: baseAnnual,
      quarterly: [
        ...Array.from({ length: 4 }, (_, i) => ({ ...nova.quarterly[0], id: `dp${i}`, revenue: 250 })), // prior 4Q = 1000
        ...Array.from({ length: 4 }, (_, i) => ({ ...nova.quarterly[0], id: `dr${i}`, revenue: 262.5 })), // recent 4Q = 1050 (+5%)
      ],
    };
    const accRes = analyzeCompany(accelerating);
    const decRes = analyzeCompany(decelerating);
    const accGrowth = accRes.healthScore.pillars.find((p) => p.key === "growth")!;
    const decGrowth = decRes.healthScore.pillars.find((p) => p.key === "growth")!;
    const accMetric = accGrowth.metrics.find((m) => /Aceleración/.test(m.label))!;
    const decMetric = decGrowth.metrics.find((m) => /Aceleración/.test(m.label))!;

    expect(accMetric.score!).toBeGreaterThan(decMetric.score!);
    expect(accGrowth.score!).toBeGreaterThan(decGrowth.score!);
    expect(accRes.highlights.some((h) => h.kind === "strength" && h.title === "Aceleración del crecimiento")).toBe(true);
    expect(decRes.highlights.some((h) => h.title === "Aceleración del crecimiento")).toBe(false);
  });

  it("uses Owner Earnings for high-ROIC growth CapEx instead of double-penalizing depressed FCF", () => {
    const nova = mockCompanies.find((c) => c.profile.ticker === "NOVA")!;
    const highRoicCapex = {
      ...nova,
      quarterly: [],
      annual: nova.annual.map((p, idx, arr) => (idx === arr.length - 1
        ? {
          ...p,
          operatingCashFlow: 40_000,
          depreciationAndAmortization: 8_000,
          capitalExpenditures: -42_000,
          freeCashFlow: -2_000, // negative reported FCF due to heavy growth CapEx
        }
        : p)),
    };
    const lowRoicCapex = {
      ...highRoicCapex,
      annual: highRoicCapex.annual.map((p) => ({
        ...p,
        operatingIncome: 1_500,
        netIncome: 1_000,
        totalEquity: 60_000,
        totalDebt: 20_000,
        cash: 1_000,
      })),
    };

    const highRes = analyzeCompany(highRoicCapex);
    const lowRes = analyzeCompany(lowRoicCapex);
    const highYield = highRes.valuationScore.pillar.metrics[0];
    const lowYield = lowRes.valuationScore.pillar.metrics[0];

    expect(highYield.label).toBe("Owner Earnings / EV");
    expect(highYield.score!).toBeGreaterThan(0);
    expect(lowYield.label).toBe("FCF Yield sobre EV");
    expect(lowYield.score).toBe(0);
    expect(highRes.valuationScore.total!).toBeGreaterThan(lowRes.valuationScore.total!);
  });

  it("includes Forward P/E (NTM) in valuation score when consensus exists", () => {
    const nova = mockCompanies.find((c) => c.profile.ticker === "NOVA")!;
    const withConsensus = {
      ...nova,
      consensus: {
        updatedAt: "2026-12-21",
        source: "Yahoo Finance",
        currency: "USD",
        targetMeanPrice: null,
        targetHighPrice: null,
        targetLowPrice: null,
        targetUpsidePct: null,
        recommendationKey: null,
        numberOfAnalysts: 20,
        nextEarningsDate: null,
        forwardPeFy1: 20,
        forwardPeFy2: 17,
        ntmEps: null,
        ntmPe: 18,
        periods: [],
      },
    };
    const res = analyzeCompany(withConsensus);
    const fwd = res.valuationScore.pillar.metrics.find((m) => m.label === "Forward P/E (NTM)");
    expect(fwd).toBeDefined();
    expect(fwd!.value).toBe("18.0x");
    expect(fwd!.score!).toBeGreaterThan(70);
  });

  it("evaluates Capital Allocation fairly using SBC/OCF and 5Y conversion during high-ROIC Growth CapEx", () => {
    const nova = mockCompanies.find((c) => c.profile.ticker === "NOVA")!;
    const capexCycle = {
      ...nova,
      quarterly: [],
      annual: nova.annual.map((p, idx, arr) => (idx === arr.length - 1
        ? {
          ...p,
          operatingCashFlow: 50_000,
          capitalExpenditures: -42_500, // 85% of OCF
          freeCashFlow: 7_500,
          stockBasedCompensation: 8_000, // FCF - SBC = -500 (negative), but SBC/OCF = 16%
        }
        : p)),
    };
    const res = analyzeCompany(capexCycle);
    const capital = res.healthScore.pillars.find((p) => p.key === "capital")!;
    const sbcMetric = capital.metrics[1];
    expect(sbcMetric.label).toBe("SBC / OCF (fase CapEx)");
    expect(sbcMetric.score!).toBeGreaterThan(25);
    expect(capital.score!).toBeGreaterThan(45);
  });
});
