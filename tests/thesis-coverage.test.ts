import { describe, expect, it } from "vitest";
import { filingEvidence } from "@/lib/ai/filing-evidence";
import { resolveFilingQuote, verifyThesisAuditClaims } from "@/lib/ai/verification";
import { analyzeCompany } from "@/lib/financial/insights";
import { mockCompanies } from "@/lib/providers/mock/data";
import { buildCompanyEvidenceRegistry } from "@/lib/trust/evidence";
import type { StoredDocumentChunk } from "@/server/repositories/types";

const company = mockCompanies[0];
const registry = buildCompanyEvidenceRegistry(company, analyzeCompany(company));
const ticker = registry.ticker;
const roic = registry.byMetric.roicMedian5y;
const statement = "Daily active users reached 10 million in March.";
const passage: StoredDocumentChunk = {
  ticker, id: "fixture", documentId: "doc1", accessionNumber: "test", formType: "10-Q",
  filingDate: "2025-04-15", fiscalYear: 2025, section: "Overview", subsection: null,
  chunkIndex: 2, content: statement, isTable: false, sourceUrl: "https://www.sec.gov/Archives/test",
  parserVersion: "test", embeddingModel: "test", embedding: [],
};

describe("Thesis evidence coverage", () => {
  it("counts only linked claims and rejects ROIC as evidence of operating leverage", () => {
    const { report, sanitizedClaims } = verifyThesisAuditClaims([
      { claim: "ROIC", evidence: "Mediana", status: "respaldado", evidenceIds: [roic.id] },
      { claim: "Moat", evidence: "Falta información", status: "no_verificable", evidenceIds: [roic.id] },
      { claim: "Apalancamiento operativo gracias a IA", evidence: "+8.0 pp", status: "respaldado", evidenceIds: [roic.id] },
    ], registry);
    expect(report.verifiedClaims).toBe(1);
    expect(report.downgradedClaims).toBe(1);
    expect(sanitizedClaims.slice(1).every(c => c.status === "no_verificable" && !c.resolvedEvidence.length)).toBe(true);
  });

  it("prefers measured KPIs and only accepts a literal quote from the correct filing", () => {
    const [ev] = filingEvidence(ticker, "usuarios diarios", [
      { ...passage, ticker: "OTHER" },
      { ...passage, id: "def", content: "Daily active people definition. Daily active people." },
      passage,
    ]);
    expect(ev.value).toBe(statement);
    const claim = { claim: "Usuarios diarios", evidence: '"' + statement + '"', status: "respaldado" as const, evidenceIds: [ev.id] };
    const { sanitizedClaims } = verifyThesisAuditClaims([claim, { ...claim, evidence: '"Invented quarterly result"' }],
      { ...registry, byId: { ...registry.byId, [ev.id]: ev } });
    expect(sanitizedClaims[0].resolvedEvidence[0].sourceUrl).toBe(passage.sourceUrl);
    expect(sanitizedClaims[1].status).toBe("no_verificable");
  });

  it("does not infer ongoing share repurchases from diluted shares alone", () => {
    const { sanitizedClaims, report } = verifyThesisAuditClaims([{
      claim: "La empresa ejecuta recompras constantes de acciones.",
      status: "respaldado",
      evidence: "Las acciones diluidas se redujeron.",
      evidenceIds: [registry.byMetric.dilutedShares.id],
    }], registry);
    expect(report.verifiedClaims).toBe(0);
    expect(sanitizedClaims[0].status).toBe("no_verificable");
    expect(report.issues[0].code).toBe("irrelevant_evidence");
  });

  it("retrieves the original sentence for a verbatim anchor and rejects paraphrases", () => {
    expect(resolveFilingQuote(statement, "users reached 10 million in March", "usuarios diarios")).toBe(statement);
    expect(resolveFilingQuote(statement, "users reached 12 million in March", "usuarios diarios")).toBeNull();
    expect(resolveFilingQuote(statement, "users reached 10 million in March", "WhatsApp")).toBeNull();
  });

  it("keeps an honest abstention separate from a verification error", () => {
    const { report } = verifyThesisAuditClaims([{ claim: "Moat", status: "no_verificable", evidence: "Sin datos" }], registry);
    expect(report.passed).toBe(true);
    expect(report.verifiedClaims).toBe(0);
    expect(filingEvidence("OTHER", "usuarios diarios", [passage])).toEqual([]);
  });

  it("flags compound SEC claims with irrelevant_evidence instead of unmatched_quote and passes once split", () => {
    const [ev] = filingEvidence(ticker, "usuarios diarios", [passage]);
    const extendedRegistry = { ...registry, byId: { ...registry.byId, [ev.id]: ev } };

    const compound = verifyThesisAuditClaims([
      {
        claim: "Efectos de red difíciles de replicar con más de 10 millones de usuarios diarios",
        status: "respaldado",
        evidence: `"${statement}"`,
        evidenceIds: [ev.id],
      },
    ], extendedRegistry);

    expect(compound.report.passed).toBe(false);
    expect(compound.report.issues.some((i) => i.code === "unmatched_quote")).toBe(false);
    expect(compound.report.issues.some((i) => i.code === "irrelevant_evidence" && i.detail.includes("Sepáralo"))).toBe(true);

    const split = verifyThesisAuditClaims([
      {
        claim: "Más de 10 millones de usuarios diarios",
        status: "respaldado",
        evidence: `"${statement}"`,
        evidenceIds: [ev.id],
      },
      {
        claim: "Efectos de red difíciles de replicar",
        status: "no_verificable",
        evidence: "Afirmación cualitativa sin cita literal en el extracto.",
        evidenceIds: [],
      },
    ], extendedRegistry);

    expect(split.report.passed).toBe(true);
    expect(split.report.verifiedClaims).toBe(1);
    expect(split.sanitizedClaims[0].status).toBe("respaldado");
    expect(split.sanitizedClaims[1].status).toBe("no_verificable");
  });
});
