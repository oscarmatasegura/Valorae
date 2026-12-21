import { hybridRetrieveChunks } from "@/lib/rag/retrieval";
import type { FinancialEvidence } from "@/lib/trust/evidence";
import type { StoredDocumentChunk } from "@/server/repositories/types";

// Search locally. Never send the investor's thesis to an embedding service.
const audienceFigure = /\b(?:dap|dau|daily active (?:people|users))\b.{0,65}?\d[\d.,]*\s+(?:billion|million)\b/i;
const topics: [RegExp, string][] = [
  [/usuarios diarios|daily active|\bda[pu]\b/i, "daily active people users DAP DAU"],
  [/reality labs/i, "Reality Labs operating loss"],
  [/whatsapp/i, "WhatsApp Business messaging"],
  [/reels/i, "Reels monetization"],
  [/publici|advertis|roas/i, "advertising revenue impressions price ads"],
  [/privacidad|regulaci|privacy/i, "privacy regulation"],
  [/inteligencia artificial|\b(ia|ai)\b/i, "artificial intelligence AI"],
  [/capex|inversiones de capital/i, "capital expenditures infrastructure"],
  [/recompra|repurchas|buyback/i, "share repurchases repurchased stock"],
  [/google cloud/i, "Google Cloud operating income revenues"],
  [/cuda|gpu/i, "CUDA GPU accelerated computing"],
  [/comercio electrónico|e-commerce/i, "e-commerce commerce retail"],
  [/nube|cloud/i, "cloud services revenue"],
  [/suscrip|subscrib/i, "subscriptions subscribers"],
  [/competencia|competition/i, "competition competitors"],
];

export function filingEvidence(ticker: string, thesis: string, chunks: StoredDocumentChunk[]): FinancialEvidence[] {
  const available = chunks.filter(c => c.ticker === ticker && /^https:\/\/(?:www\.)?sec\.gov\/Archives\//i.test(c.sourceUrl));
  if (!available.length) return [];
  const queries = topics.filter(([pattern]) => pattern.test(thesis)).map(([, query]) => query);
  const names = thesis.match(/\b[A-Z][a-zA-Z0-9]{3,}\b/g) ?? [];
  if (names.length) queries.push(names.slice(0, 15).join(" "));
  const selected = new Map<string, FinancialEvidence>();
  for (const query of queries) {
    // A definition can outrank the reported KPI by repeating the search terms.
    const audience = query.includes("DAP");
    const measured = audience ? available.filter(c => audienceFigure.test(c.content)) : [];
    const candidates = measured.length ? measured.sort((a, b) => b.filingDate.localeCompare(a.filingDate)) : available;
    const matches = hybridRetrieveChunks(candidates, query, [], { mode: "lexical", topK: 8, maxTotalChars: 20000 });
    if (measured.length) matches.sort((a, b) => b.filingDate.localeCompare(a.filingDate));
    const hit = matches.find(c => c.bm25Score > 0 && !selected.has(c.id));
    if (!hit) continue;
    const content = hit.content.replace(/\s+/g, " ");
    const terms = query.toLowerCase().split(" ");
    const index = Math.max(0, (audience ? content.match(audienceFigure)?.index : undefined) ?? terms.map(t => content.toLowerCase().indexOf(t)).find(i => i >= 0) ?? 0);
    const start = Math.max(0, index - 220);
    selected.set(hit.id, {
      id: 'sec:' + hit.accessionNumber + ':' + hit.chunkIndex,
      ticker, metric: "secPassage", label: hit.formType + " · " + hit.filingDate + " · " + hit.section,
      value: content.slice(start, start + 880), rawValue: null, unit: "text", currency: null,
      fiscalPeriod: hit.fiscalYear?.toString() ?? null, periodEnd: null, filingDate: hit.filingDate,
      source: "SEC EDGAR", sourceUrl: hit.sourceUrl, accessionNumber: hit.accessionNumber,
      retrievedAt: new Date().toISOString(), kind: "reported", calculationMethod: null,
      dependencies: [], staleDays: null,
    });
    if (selected.size === 8) break;
  }
  return [...selected.values()];
}
