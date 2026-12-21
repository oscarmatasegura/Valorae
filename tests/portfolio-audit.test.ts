import { describe, expect, it } from "vitest";
import {
  buildPortfolioDossier,
  verifyPortfolioAudit,
  type PortfolioAuditPayload,
} from "@/lib/ai/portfolio-audit";
import { analyzeCompany } from "@/lib/financial/insights";
import { mockCompanies } from "@/lib/providers/mock/data";

describe("portfolio audit hardening", () => {
  it("uses TTM over annual.at(-1) when computing dossier fcfMargin and netDebtM", () => {
    const base = mockCompanies[0];
    const withTtm = {
      ...base,
      ttm: {
        ...base.annual.at(-1)!,
        fiscalYear: 2026,
        revenue: 10_000,
        freeCashFlow: 4_000, // 40.0% FCF margin
        cash: 5_000,
        totalDebt: 1_000, // netDebt = -4000
      },
    };
    const dossier = buildPortfolioDossier(
      {
        tone: "critical",
        profile: {
          targetAnnualReturn: 0.15,
          defaultMarginOfSafety: 0.2,
          baseCurrency: "USD",
          qualityWeights: { profitability: 25, growth: 25, capital: 25, solvency: 25 },
        },
        positions: [
          {
            ticker: base.profile.ticker,
            weight: 1,
            hasThesis: true,
            thesisSummary: "Líder estructural en software empresarial.",
          },
        ],
      },
      { [base.profile.ticker]: { dataset: withTtm, analysis: analyzeCompany(withTtm) } },
    );

    expect(dossier.positions[0].fcfMargin).toBe("40.0%");
    expect(dossier.positions[0].netDebtM).toBe(-4000);
  });

  it("strips hallucinated tickers and avoids contradicting hasThesis=true in positionActions", () => {
    const base = mockCompanies[0];
    const dossier = buildPortfolioDossier(
      {
        tone: "balanced",
        profile: {
          targetAnnualReturn: 0.15,
          defaultMarginOfSafety: 0.2,
          baseCurrency: "USD",
          qualityWeights: { profitability: 25, growth: 25, capital: 25, solvency: 25 },
        },
        positions: [
          {
            ticker: base.profile.ticker,
            weight: 1,
            hasThesis: true,
            thesisSummary: "Tesis completa con catalizadores y riesgos.",
          },
        ],
      },
      { [base.profile.ticker]: { dataset: base, analysis: analyzeCompany(base) } },
    );

    const rawAudit: PortfolioAuditPayload = {
      verdict: "con_matices",
      portfolioScore: 68,
      headline: "Cartera concentrada en una sola posición.",
      strengths: ["Alta calidad operativa"],
      findings: [
        {
          title: "Concentración",
          category: "concentracion",
          severity: "alta",
          evidence: "Una única empresa representa el 100.0%.",
        },
        {
          title: "Calidad",
          category: "calidad",
          severity: "positiva",
          evidence: "ROIC sólido en el dossier.",
        },
      ],
      positionActions: [
        {
          ticker: "FAKE",
          action: "vigilar",
          reason: "Ticker inventado fuera de cartera.",
        },
        {
          ticker: base.profile.ticker,
          action: "completar_tesis",
          reason: "Revisar evolución trimestral.",
        },
      ],
      stressScenarios: [
        { scenario: "Compresión de múltiplo", impact: "Caída potencial significativa." },
        { scenario: "Menor crecimiento", impact: "Menor rentabilidad esperada." },
      ],
      toughQuestions: ["¿Por qué mantener 100% en un activo?", "¿Qué invalida la tesis?"],
    };

    const { sanitizedAudit, report } = verifyPortfolioAudit(rawAudit, dossier, {
      piiRedactedCount: 1,
    });

    expect(report.passed).toBe(false);
    expect(report.removedUnknownTickers).toEqual(["FAKE"]);
    expect(report.adjustedActions).toBe(1);
    expect(report.piiRedactedCount).toBe(1);
    expect(sanitizedAudit.positionActions).toHaveLength(1);
    expect(sanitizedAudit.positionActions[0].ticker).toBe(base.profile.ticker);
    expect(sanitizedAudit.positionActions[0].action).toBe("vigilar");
  });
});
