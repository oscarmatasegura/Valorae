import { describe, expect, it } from "vitest";
import { analyzeCompany } from "@/lib/financial/insights";
import { mockCompanies } from "@/lib/providers/mock/data";

describe("company insights engine", () => {
  it("classifies NOVA as a high-quality compounder with positive score", () => {
    const nova = mockCompanies.find((c) => c.profile.ticker === "NOVA")!;
    const analysis = analyzeCompany(nova);
    expect(analysis.healthScore.total).not.toBeNull();
    expect(analysis.healthScore.total!).toBeGreaterThanOrEqual(70);
    expect(analysis.archetype.label).toBe("Compounder de Calidad");
    expect(analysis.highlights.some((h) => h.kind === "strength")).toBe(true);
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
    expect(analysis.reverseDcfImpliedGrowth).toBeNull();
  });
});
