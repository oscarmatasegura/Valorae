import { describe, expect, it } from "vitest";
import { analyzeCompany } from "@/lib/financial/insights";
import { mockCompanies } from "@/lib/providers/mock/data";
import {
  buildCompanyEvidenceRegistry,
  buildSecFilingUrl,
  extractSecAccession,
} from "@/lib/trust/evidence";

describe("Financial Data Trust Layer", () => {
  const nova = mockCompanies.find((c) => c.profile.ticker === "NOVA")!;
  const analysis = analyzeCompany(nova);

  it("extracts SEC accession numbers and constructs official EDGAR browse URLs", () => {
    expect(extractSecAccession("SEC EDGAR XBRL · 0001652044-26-000084")).toBe("0001652044-26-000084");
    expect(extractSecAccession("Yahoo Finance")).toBeNull();
    expect(buildSecFilingUrl("SEC EDGAR XBRL · 0001652044-26-000084", "GOOGL")).toContain("sec.gov/cgi-bin/browse-edgar");
    expect(buildSecFilingUrl("Dataset demo", "NOVA")).toBeNull();
  });

  it("builds deterministic evidence IDs, lineage dependencies, and completeness diagnostics", () => {
    const reg = buildCompanyEvidenceRegistry(nova, analysis, new Date("2026-12-20T12:00:00Z"));
    expect(reg.ticker).toBe("NOVA");
    expect(reg.byMetric.revenue?.kind).toBe("reported");
    expect(reg.byMetric.operatingMargin?.kind).toBe("calculated");
    expect(reg.byMetric.operatingMargin?.calculationMethod).toBe("operatingIncome / revenue");
    expect(reg.byMetric.operatingMargin?.dependencies.length).toBe(2);
    for (const depId of reg.byMetric.operatingMargin!.dependencies) {
      expect(reg.byId[depId]).toBeDefined();
    }
    expect(reg.diagnostic.completenessRatio).toBe(1);
    expect(reg.diagnostic.missingMetrics).toEqual([]);
  });
});
