import { describe, expect, it } from "vitest";
import {
  buildPortfolioAuditPrompt,
  buildPortfolioDossier,
  portfolioAuditResponseSchema,
} from "@/lib/ai/portfolio-audit";
import { analyzeCompany } from "@/lib/financial/insights";
import { mockCompanies } from "@/lib/providers/mock/data";

describe("grounded Gemini portfolio auditor", () => {
  const nova = mockCompanies.find((c) => c.profile.ticker === "NOVA")!;
  const harv = mockCompanies.find((c) => c.profile.ticker === "HARV")!;
  const vrtx = mockCompanies.find((c) => c.profile.ticker === "VRTX")!;

  const resolved = {
    NOVA: { dataset: nova, analysis: analyzeCompany(nova) },
    HARV: { dataset: harv, analysis: analyzeCompany(harv) },
    VRTX: { dataset: vrtx, analysis: analyzeCompany(vrtx) },
  };

  const sampleRequest = {
    tone: "critical" as const,
    profile: {
      targetAnnualReturn: 0.15,
      defaultMarginOfSafety: 0.2,
      baseCurrency: "EUR" as const,
      qualityWeights: { profitability: 35, growth: 25, capital: 20, solvency: 20 },
    },
    positions: [
      {
        ticker: "NOVA",
        weight: 0.5,
        unrealizedPnlPct: 0.28,
        fairValue: 122,
        targetBuyPrice: 98,
        hasThesis: true,
        thesisStatus: "holding",
        conviction: "high",
        moatTrend: "widening",
        thesisSummary: "SaaS B2B con caja neta.",
      },
      {
        ticker: "HARV",
        weight: 0.3,
        unrealizedPnlPct: 0.1,
        fairValue: 64,
        targetBuyPrice: 52,
        hasThesis: false,
      },
      {
        ticker: "VRTX",
        weight: 0.2,
        unrealizedPnlPct: -0.05,
        fairValue: null,
        targetBuyPrice: null,
        hasThesis: false,
      },
    ],
  };

  it("computes deterministic weighted metrics, buy zones, and omits absolute currency amounts", () => {
    const dossier = buildPortfolioDossier(sampleRequest, resolved);
    expect(dossier.summary.positionCount).toBe(3);
    expect(dossier.summary.top1WeightPct).toBe("50.0%");
    expect(dossier.summary.top3ConcentrationPct).toBe("100.0%");
    expect(dossier.summary.positionsWithoutThesis).toEqual(["HARV", "VRTX"]);
    expect(dossier.summary.positionsWithoutFairValue).toEqual(["VRTX"]);
    expect(dossier.summary.positionsInBuyZone).toContain("NOVA");
    expect(dossier.positions[0].priceVsTargetBuyStatus).toBe("en_zona_de_compra");
    expect(dossier.positions[0].upsideToFairValuePct).toMatch(/%$/);

    const serialized = JSON.stringify(dossier);
    expect(serialized).not.toContain("marketValue");
    expect(serialized).not.toContain("costBasis");
    expect(serialized).not.toContain("shares");
  });

  it("builds a strict Spanish CIO prompt without asking Gemini to recalculate ratios", () => {
    const dossier = buildPortfolioDossier(sampleRequest, resolved);
    const prompt = buildPortfolioAuditPrompt(dossier, "critical");
    expect(prompt).toContain("director de inversiones (CIO)");
    expect(prompt).toContain("NO inventes cifras ni recalcules comparaciones");
    expect(prompt).toContain("positionsInBuyZone");
    expect(prompt).toContain("SIN IMPORTES ABSOLUTOS");
  });

  it("validates structured portfolio audit response with Zod", () => {
    const valid = portfolioAuditResponseSchema.safeParse({
      verdict: "con_matices",
      portfolioScore: 72,
      headline: "Alta calidad fundamental pero concentración elevada en top 1 y tesis incompletas.",
      strengths: ["ROIC ponderado alto con caja neta en la principal posición."],
      findings: [
        {
          title: "Concentración en NOVA",
          category: "concentracion",
          severity: "alta",
          evidence: "NOVA representa el 50.0% del peso total.",
        },
        {
          title: "Falta de tesis documentadas",
          category: "asignacion",
          severity: "media",
          evidence: "HARV y VRTX suman el 50.0% sin tesis escrita.",
        },
      ],
      positionActions: [
        {
          ticker: "HARV",
          action: "completar_tesis",
          reason: "Pesa 30.0% y no tiene tesis escrita.",
        },
      ],
      stressScenarios: [
        {
          scenario: "Compresión de múltiplos en tecnología",
          impact: "Un ajuste de valoración afectaría directamente a la mitad de la cartera.",
        },
        {
          scenario: "Desaceleración de crecimiento",
          impact: "Si el FCF crece por debajo del Reverse DCF implícito, se reduce el retorno esperado.",
        },
      ],
      toughQuestions: [
        "¿Qué te haría reducir NOVA por debajo del 35%?",
        "¿Por qué mantienes un 50% en dos empresas sin tesis escrita?",
      ],
    });
    expect(valid.success).toBe(true);

    const invalid = portfolioAuditResponseSchema.safeParse({
      verdict: "perfecta",
      portfolioScore: 120,
    });
    expect(invalid.success).toBe(false);
  });
});
