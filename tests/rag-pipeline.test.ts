import { describe, expect, it } from "vitest";
import { expandFinancialQueryBilingual } from "@/lib/ai/filing-evidence";
import { chunkSecDocument, detectSecSection, htmlToStructuredText } from "@/lib/rag/chunker";
import { LocalHashEmbeddingProvider } from "@/lib/rag/embeddings";
import { hybridRetrieveChunks, verifyDocumentCitations } from "@/lib/rag/retrieval";
import type { StoredDocumentChunk } from "@/server/repositories/types";

describe("SEC EDGAR RAG pipeline", () => {
  it("converts HTML tables into Markdown rows preserving headers and values", () => {
    const html = `
      <div><script>alert(1)</script><h2>Item 1A. Risk Factors</h2>
      <p>Supply chain disruptions could impact gross margins.</p>
      <table><tr><th>Year</th><th>CapEx</th></tr><tr><td>2025</td><td>$29B</td></tr></table></div>
    `;
    const text = htmlToStructuredText(html);
    expect(text).not.toContain("alert(1)");
    expect(text).toContain("| Year | CapEx |");
    expect(text).toContain("| 2025 | $29B |");
    expect(detectSecSection("Item 1A. Risk Factors")).toBe("Risk Factors");
    expect(detectSecSection("Item 7. Management's Discussion and Analysis")).toBe("MD&A");
  });

  it("chunks SEC documents structurally while keeping tables intact", () => {
    const html = `
      <h1>Item 1A. Risk Factors</h1>
      <p>${"Semiconductor export restrictions may affect revenue growth in China. ".repeat(10)}</p>
      <h2>Liquidity and Capital Resources</h2>
      <table><tr><th>Metric</th><th>2024</th><th>2025</th></tr><tr><td>CapEx</td><td>$20B</td><td>$30B</td></tr></table>
    `;
    const pieces = chunkSecDocument(
      {
        ticker: "NVDA",
        documentId: "doc:NVDA:0001",
        accessionNumber: "0001045810-26-000001",
        formType: "10-K",
        filingDate: "2026-02-25",
        fiscalYear: 2026,
        sourceUrl: "https://www.sec.gov/Archives/edgar/data/1045810/000104581026000001/nvda.htm",
      },
      html,
    );
    expect(pieces.length).toBeGreaterThanOrEqual(2);
    expect(pieces.some((p) => p.section === "Risk Factors")).toBe(true);
    expect(pieces.some((p) => p.isTable && p.content.includes("| CapEx | $20B | $30B |"))).toBe(true);
  });

  it("performs deterministic hybrid RRF retrieval with strict point-in-time filtering and citation verification", async () => {
    const embedder = new LocalHashEmbeddingProvider();
    const docs: [string, string, string, string][] = [
      ["c1", "2025-02-20", "Risk Factors", "Export restrictions and geopolitical risk in Taiwan could disrupt semiconductor supply."],
      ["c2", "2026-02-20", "MD&A", "Data center CapEx expanded significantly to support artificial intelligence training clusters."],
    ];
    const vecs = await embedder.embedDocuments(docs.map((d) => d[3]));
    const chunks: StoredDocumentChunk[] = docs.map((d, i) => ({
      id: d[0],
      ticker: "NVDA",
      documentId: `doc-${i}`,
      accessionNumber: `0000-${i}`,
      formType: "10-K",
      filingDate: d[1],
      fiscalYear: i === 0 ? 2025 : 2026,
      section: d[2],
      subsection: null,
      chunkIndex: i,
      content: d[3],
      isTable: false,
      sourceUrl: "https://www.sec.gov/example",
      parserVersion: "v2.0",
      embeddingModel: embedder.modelId,
      embedding: vecs[i],
    }));

    const qVec = await embedder.embedQuery("CapEx artificial intelligence");
    const full = hybridRetrieveChunks(chunks, "CapEx artificial intelligence", qVec, {
      filter: { ticker: "NVDA", embeddingModel: embedder.modelId },
      topK: 2,
    });
    expect(full[0].id).toBe("c2");

    // Point-in-time filter before 2026 filing must exclude c2!
    const pit = hybridRetrieveChunks(chunks, "CapEx artificial intelligence", qVec, {
      filter: { ticker: "NVDA", asOfDate: "2025-06-01", embeddingModel: embedder.modelId },
      topK: 2,
    });
    expect(pit.map((p) => p.id)).toEqual(["c1"]);

    // Verify citations reject fabricated chunk IDs
    const cite = verifyDocumentCitations(["c1", "chunk:FAKE:999"], pit);
    expect(cite.validIds).toEqual(["c1"]);
    expect(cite.removedIds).toEqual(["chunk:FAKE:999"]);
  });

  it("expands Spanish financial queries with English SEC filing terms", () => {
    const expanded = expandFinancialQueryBilingual("Cuanto piensa gastar meta en capex este año?");
    expect(expanded.toLowerCase()).toContain("capital expenditures");
    expect(expanded.toLowerCase()).toContain("outlook");
  });
});
