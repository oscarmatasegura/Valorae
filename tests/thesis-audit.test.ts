import { describe, expect, it } from "vitest";
import {
  buildFinancialDossier,
  buildThesisAuditPrompt,
  thesisAuditResponseSchema,
} from "@/lib/ai/thesis-audit";
import { analyzeCompany } from "@/lib/financial/insights";
import { mockCompanies } from "@/lib/providers/mock/data";

describe("grounded Gemini thesis auditor", () => {
  const nova = mockCompanies.find((c) => c.profile.ticker === "NOVA")!;
  const analysis = analyzeCompany(nova);

  it("builds a compact verified financial dossier with 5Y annual history", () => {
    const dossier = buildFinancialDossier(nova, analysis, { fairValue: 122, targetBuyPrice: 98 });
    expect(dossier.ticker).toBe("NOVA");
    expect(dossier.recentAnnual).toHaveLength(5);
    expect(dossier.userFairValue).toEqual({ fairValue: 122, targetBuyPrice: 98 });
    expect(dossier.metrics.roicMedian5y).toMatch(/%$/);
  });

  it("builds a strict anti-hallucination prompt in Spanish", () => {
    const dossier = buildFinancialDossier(nova, analysis, null);
    const prompt = buildThesisAuditPrompt(
      dossier,
      {
        status: "holding",
        conviction: "high",
        moatTrend: "widening",
        summary: "Empresa SaaS con alto ROIC y recompras constantes.",
        catalysts: "Expansión cloud",
        risks: "Competencia IA",
        redLines: "Margen FCF < 20%",
      },
      "critical",
    );
    expect(prompt).toContain("NO inventes ninguna cifra");
    expect(prompt).toContain("no_verificable");
    expect(prompt).toContain("abogado del diablo");
    expect(prompt).toContain('"ticker":"NOVA"');
  });

  it("validates structured audit output strictly with Zod", () => {
    const valid = thesisAuditResponseSchema.safeParse({
      verdict: "con_matices",
      alignmentScore: 76,
      headline: "Buen negocio, pero el precio descuenta bastante crecimiento.",
      claims: [
        { claim: "Alto ROIC", status: "respaldado", evidence: "Mediana 5A superior al 15%." },
        { claim: "Liderazgo de cuota", status: "no_verificable", evidence: "No figura en estados financieros." },
      ],
      blindSpots: [
        { title: "Exigencia de valoración", detail: "Reverse DCF exige crecimiento elevado.", severity: "alta" },
      ],
      toughQuestions: ["¿Qué pasa si el crecimiento baja al 10%?", "¿Es sostenible el margen operativo?"],
      fairValueCheck: "Tu Fair Value está alineado con el escenario base.",
    });
    expect(valid.success).toBe(true);

    const invalid = thesisAuditResponseSchema.safeParse({
      verdict: "excelente",
      alignmentScore: 150,
    });
    expect(invalid.success).toBe(false);
  });
});
