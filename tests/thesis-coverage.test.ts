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

  it("matches normalized SEC table pipes, casing, and Spanish intros while still rejecting altered numbers", () => {
    const tableChunk = "| Google Cloud | $ | 15,157 | $ | 11,955 | Operating income grew strongly to $ 3,594 million. |";
    // Case + pipe tolerance (returns clean sentence from filing)
    expect(
      resolveFilingQuote(tableChunk, "google cloud 15,157 11,955 operating income grew strongly to $ 3,594 million", "Google Cloud"),
    ).toContain("Operating income grew strongly to $ 3,594 million.");
    // Spanish prefix with verbatim English window
    expect(
      resolveFilingQuote(tableChunk, "El informe confirma: operating income grew strongly to $ 3,594 million", "Google Cloud"),
    ).toContain("Operating income grew strongly to $ 3,594 million.");
    // Altered number MUST still be rejected
    expect(
      resolveFilingQuote(tableChunk, "operating income grew strongly to $ 4,999 million", "Google Cloud"),
    ).toBeNull();
  });

  it("retrieves quantitative MD&A passages over boilerplate segment definitions for any company", () => {
    const orclBoilerplate: StoredDocumentChunk = {
      ...passage,
      ticker: "ORCL",
      id: "orcl-def",
      section: "Note 13. Segment Information",
      content: "We report our financial results for our two reportable segments: Cloud and License. Significant accounting policies apply.",
    };
    const orclQuant: StoredDocumentChunk = {
      ...passage,
      ticker: "ORCL",
      id: "orcl-mda",
      section: "MD&A - Results of Operations",
      content: "Oracle Cloud Infrastructure (OCI) revenue increased 52% to $3.0 billion, and remaining performance obligations (RPO) reached $138 billion. Capital expenditures were $21.2 billion.",
    };
    const results = filingEvidence("ORCL", "Crecimiento fuerte de OCI y cartera RPO con aumento de CapEx.", [
      orclBoilerplate,
      orclQuant,
    ]);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].value).toContain("$138 billion");
  });

  it("returns a helpful non-empty Spanish explanation when downgrading unverifiable claims", () => {
    const { sanitizedClaims } = verifyThesisAuditClaims([
      {
        claim: "Crecimiento sostenido en Reality Labs",
        status: "respaldado",
        evidence: "Frase inventada sin coincidencia literal en SEC",
        evidenceIds: ["sec:nonexistent:1"],
      },
    ], registry);
    expect(sanitizedClaims[0].status).toBe("no_verificable");
    expect(sanitizedClaims[0].evidence.length).toBeGreaterThan(15);
    expect(sanitizedClaims[0].resolvedEvidence).toEqual([]);
  });

  it("accepts universal acronym equivalents (CapEx, RPO) and prioritizes late named entities", () => {
    expect(
      resolveFilingQuote(
        "Cash used for capital expenditures increased to $28.5 billion in the quarter.",
        "Cash used for capital expenditures increased to $28.5 billion",
        "Fuerte aumento de CapEx",
      ),
    ).toContain("capital expenditures");
    expect(
      resolveFilingQuote(
        "Remaining performance obligations were $638 billion as of period end.",
        "Remaining performance obligations were $638 billion",
        "Expansión de cartera RPO",
      ),
    ).toContain("$638 billion");

    const fillerChunks: StoredDocumentChunk[] = Array.from({ length: 12 }, (_, idx) => ({
      ...passage,
      ticker: "META",
      id: `filler-${idx}`,
      chunkIndex: idx + 1,
      section: "Financial Statements",
      content: `Advertising revenue increased $${10 + idx} billion driven by price and impressions delivered across core feeds.`,
    }));
    const realityChunk: StoredDocumentChunk = {
      ...passage,
      ticker: "META",
      id: "rl-loss",
      chunkIndex: 99,
      section: "MD&A",
      content: "Reality Labs operating loss was $4.4 billion in the third quarter due to elevated research and development expenses.",
    };
    const longThesis =
      "Gran crecimiento de ingresos publicitarios y expansión de márgenes operativos. " +
      "Mejora de precios e impresiones y fuerte generación de caja libre. " +
      "Inversiones continuas en centros de datos e infraestructura de inteligencia artificial. " +
      "Riesgo: Gasto elevado en Reality Labs.";
    const retrieved = filingEvidence("META", longThesis, [...fillerChunks, realityChunk]);
    expect(retrieved.some((e) => (e.value ?? "").includes("Reality Labs operating loss"))).toBe(true);
  });
});
