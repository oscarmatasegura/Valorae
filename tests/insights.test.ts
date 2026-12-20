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
});
