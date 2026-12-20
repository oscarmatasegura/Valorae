import { describe, expect, it } from "vitest";
import { analyzeCompany } from "@/lib/financial/insights";
import { mockCompanies } from "@/lib/providers/mock/data";
import {
  evaluateThesisConditions,
  proposeConditionsDeterministic,
  runIdempotentThesisBatchEvaluation,
} from "@/lib/thesis/rules-engine";

describe("thesis rules engine (deterministic)", () => {
  const nova = mockCompanies.find((c) => c.profile.ticker === "NOVA")!;
  const novaAnalysis = analyzeCompany(nova);

  it("evaluates active conditions deterministically with evidence links", () => {
    const report = evaluateThesisConditions(nova, novaAnalysis, [
      {
        id: "c1",
        metric: "roicMedian5y",
        label: "ROIC mediana 5A",
        operator: "gte",
        threshold: 0.05,
        unit: "pct",
        severity: "alta",
        active: true,
      },
      {
        id: "c2",
        metric: "fcfMargin",
        label: "Margen FCF imposible",
        operator: "gte",
        threshold: 0.99,
        unit: "pct",
        severity: "alta",
        active: true,
      },
    ]);

    expect(report.counts.cumplida).toBe(1);
    expect(report.counts.incumplida).toBe(1);
    expect(report.overallStatus).toBe("deteriorada");
    expect(report.alerts).toHaveLength(1);
    expect(report.alerts[0].status).toBe("incumplida");
    expect(report.evaluations[0].evidenceId).toContain("ev:NOVA:");
  });

  it("marks missing metrics as informacion_insuficiente without substituting zero", () => {
    const report = evaluateThesisConditions(nova, novaAnalysis, [
      {
        id: "c-fwd",
        metric: "forwardPeFy1",
        label: "Forward P/E FY1",
        operator: "lte",
        threshold: 25,
        unit: "multiple",
        severity: "media",
        active: true,
      },
    ]);
    expect(report.evaluations[0].status).toBe("informacion_insuficiente");
    expect(report.evaluations[0].actualValue).toBeNull();
    expect(report.overallStatus).toBe("informacion_insuficiente");
  });

  it("extracts proposed conditions deterministically and keeps active=false until approved", () => {
    const proposals = proposeConditionsDeterministic("Margen FCF < 22% o margen operativo < 18%");
    expect(proposals.length).toBeGreaterThanOrEqual(2);
    expect(proposals.every((p) => p.active === false)).toBe(true);
  });

  it("deduplicates batch evaluation idempotently by ticker", async () => {
    const reports = await runIdempotentThesisBatchEvaluation(
      [
        { ticker: "NOVA", conditions: [] },
        { ticker: "nova", conditions: [] },
      ],
      async () => ({ dataset: nova, analysis: novaAnalysis }),
    );
    expect(reports).toHaveLength(1);
  });
});
