import { it, expect, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/assistant/thesis-review/route";
import { mockCompanies } from "@/lib/providers/mock/data";
import { CompanyService } from "@/server/services/company-service";
import { getDocumentStore } from "@/server/repositories";

vi.mock("server-only", () => ({}));

it("sends the company filing to the reviewer and returns a linked quote without counting abstentions", async () => {
  const company = mockCompanies[0];
  const ticker = company.profile.ticker;
  const quote = "Daily active people increased in the last quarter.";
  const url = "https://www.sec.gov/Archives/test";
  vi.stubEnv("GEMINI_API_KEY", "fixture");
  vi.stubEnv("GEMINI_MODEL", "gemini-3.5-flash");
  vi.spyOn(CompanyService, "get").mockResolvedValue({ ...company, profile: { ...company.profile, demo: false } });
  vi.spyOn(getDocumentStore(), "getChunks").mockResolvedValue([{
    id: "fixture", documentId: "doc1", ticker, accessionNumber: "test", formType: "10-Q",
    filingDate: "2025-04-15", fiscalYear: 2025, section: "Overview", subsection: null,
    chunkIndex: 2, content: quote, isTable: false, sourceUrl: url,
    parserVersion: "test", embeddingModel: "test", embedding: [],
  }]);
  const result = {
    verdict: "con_matices", headline: "Datos parciales", alignmentScore: 60,
    claims: [
      { claim: "Crecen los usuarios diarios", status: "respaldado", evidence: '"' + quote + '"', evidenceIds: ["sec:test:2"] },
      { claim: "Efecto de red", status: "no_verificable", evidence: "Falta información", evidenceIds: [] },
    ],
    blindSpots: [{ title: "Riesgo", detail: "Competencia", severity: "media" }],
    toughQuestions: ["¿Qué cambió?", "¿Qué falta?"], fairValueCheck: "Sin datos",
  };
  const remote = vi.fn(async (_url: string, init: RequestInit) => {
    expect(String(init.body)).toContain(quote);
    return Response.json({ modelVersion: "provider-version", candidates: [{ content: { parts: [{ text: JSON.stringify(result) }] } }] });
  });
  vi.stubGlobal("fetch", remote);
  try {
    const response = await POST(new NextRequest("http://localhost/api/assistant/thesis-review", {
      method: "POST", body: JSON.stringify({ ticker, thesis: {
        summary: "Crecen los usuarios diarios", status: "holding", conviction: "high", moatTrend: "stable",
      } }),
    }));
    expect(response.status).toBe(200);
    const audit = await response.json();
    expect(audit.requestedModel).toBe("gemini-3.5-flash");
    expect(audit.modelUsed).toBe("provider-version");
    expect(audit.verification).toMatchObject({ verifiedClaims: 1, secCoverage: "included", retryPerformed: false });
    expect(audit.claims[0].resolvedEvidence[0].sourceUrl).toBe(url);
    expect(remote).toHaveBeenCalledTimes(1);
  } finally {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  }
});
