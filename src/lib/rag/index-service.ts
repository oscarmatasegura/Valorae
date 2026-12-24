import { expandFinancialQueryBilingual } from "@/lib/ai/filing-evidence";
import { chunkSecDocument, PARSER_VERSION } from "@/lib/rag/chunker";
import { getEmbeddingProvider } from "@/lib/rag/embeddings";
import { hybridRetrieveChunks, type RetrievalFilter } from "@/lib/rag/retrieval";
import { discoverSecFilings, downloadSecFilingHtml } from "@/lib/rag/sec-filings";
import { getDocumentStore } from "@/server/repositories";
import type { DocumentStore, IndexedDocumentMeta, StoredDocumentChunk } from "@/server/repositories/types";

export async function indexCompanyFilings(
  ticker: string,
  options?: { maxFilings?: number; formTypes?: string[]; store?: DocumentStore },
): Promise<{
  ticker: string;
  newlyIndexed: number;
  skipped: number;
  documents: IndexedDocumentMeta[];
  embeddingModel: string;
  errors: string[];
}> {
  const clean = ticker.trim().toUpperCase();
  const store = options?.store ?? getDocumentStore();
  const maxFilings = Math.min(4, Math.max(1, options?.maxFilings ?? 2));
  const formTypes = options?.formTypes ?? ["10-K", "20-F", "10-Q"];
  const embedder = getEmbeddingProvider();

  const discovered = await discoverSecFilings(clean, formTypes, maxFilings);
  let newlyIndexed = 0;
  let skipped = 0;
  const errors: string[] = [];

  const indexed = await store.listDocuments(clean);
  for (const filing of discovered) {
    if (indexed.some(doc => doc.accessionNumber === filing.accessionNumber && doc.parserVersion === PARSER_VERSION && doc.embeddingModel === embedder.modelId)) {
      skipped += 1;
      continue;
    }

    try {
      const html = await downloadSecFilingHtml(filing.sourceUrl);
      const docId = `doc:${clean}:${filing.accessionNumber}`;
      const pieces = chunkSecDocument(
        {
          ticker: clean,
          documentId: docId,
          accessionNumber: filing.accessionNumber,
          formType: filing.formType,
          filingDate: filing.filingDate,
          fiscalYear: filing.fiscalYear,
          sourceUrl: filing.sourceUrl,
        },
        html,
        // Keep the remote embedding budget bounded. Local vectors can cover longer reports.
        { maxChunks: embedder.modelId.startsWith("local-") ? 650 : 80 },
      );

      if (pieces.length === 0) {
        errors.push(`${filing.formType} ${filing.filingDate}: sin texto indexable.`);
        continue;
      }

      const vectors = await embedder.embedDocuments(pieces.map((p) => p.content));
      const storedChunks: StoredDocumentChunk[] = pieces.map((p, idx) => ({
        ...p,
        embeddingModel: embedder.modelId,
        embedding: vectors[idx] ?? [],
      }));

      await store.saveDocumentWithChunks(
        {
          id: docId,
          ticker: clean,
          cik: filing.cik,
          formType: filing.formType,
          accessionNumber: filing.accessionNumber,
          filingDate: filing.filingDate,
          fiscalYear: filing.fiscalYear,
          sourceUrl: filing.sourceUrl,
          parserVersion: PARSER_VERSION,
          chunkCount: storedChunks.length,
          embeddingModel: embedder.modelId,
          indexedAt: new Date().toISOString(),
        },
        storedChunks,
      );
      newlyIndexed += 1;
    } catch (err) {
      errors.push(`${filing.formType} ${filing.filingDate}: ${err instanceof Error ? err.message : "error"}`);
    }
  }

  return {
    ticker: clean,
    newlyIndexed,
    skipped,
    documents: await store.listDocuments(clean),
    embeddingModel: embedder.modelId,
    errors,
  };
}

export async function searchCompanyDocuments(
  query: string,
  options?: { filter?: RetrievalFilter; topK?: number; store?: DocumentStore; mode?: "lexical" | "semantic" | "hybrid" | "hybrid_rerank" },
) {
  const store = options?.store ?? getDocumentStore();
  const embedder = getEmbeddingProvider();
  const chunks = await store.getChunks(options?.filter?.ticker);
  if (chunks.length === 0) return { chunks: [], embeddingModel: embedder.modelId };

  const expandedQuery = expandFinancialQueryBilingual(query);
  const qVec = await embedder.embedQuery(expandedQuery);
  const retrieved = hybridRetrieveChunks(chunks, expandedQuery, qVec, {
    filter: { ...options?.filter, embeddingModel: embedder.modelId },
    topK: options?.topK ?? 6,
    mode: options?.mode ?? "hybrid_rerank",
  });
  return { chunks: retrieved, embeddingModel: embedder.modelId };
}

export async function compareAnnualSection(
  ticker: string,
  section: string,
  store: DocumentStore = getDocumentStore(),
) {
  const docs = (await store.listDocuments(ticker))
    .filter((d) => d.formType === "10-K" || d.formType === "20-F")
    .sort((a, b) => b.filingDate.localeCompare(a.filingDate));

  if (docs.length < 2) {
    return {
      ready: false,
      message: "Necesitas al menos 2 informes anuales (10-K/20-F) indexados para comparar cambios entre años.",
      latestDoc: docs[0] ?? null,
      previousDoc: null,
      addedHighlights: [] as string[],
      removedHighlights: [] as string[],
    };
  }

  const [latestDoc, previousDoc] = docs;
  const allChunks = await store.getChunks(ticker);
  const pickText = (docId: string) =>
    allChunks
      .filter((c) => c.documentId === docId && c.section.toLowerCase() === section.toLowerCase())
      .map((c) => c.content)
      .join("\n");

  const splitSentences = (t: string) =>
    t
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 45 && s.length <= 280);

  const latestSentences = splitSentences(pickText(latestDoc.id));
  const prevSentences = splitSentences(pickText(previousDoc.id));
  const prevSet = new Set(prevSentences.map((s) => s.toLowerCase().slice(0, 70)));
  const latestSet = new Set(latestSentences.map((s) => s.toLowerCase().slice(0, 70)));

  return {
    ready: true,
    message: `Comparando «${section}» entre ${previousDoc.formType} ${previousDoc.filingDate} y ${latestDoc.formType} ${latestDoc.filingDate}.`,
    latestDoc,
    previousDoc,
    addedHighlights: latestSentences.filter((s) => !prevSet.has(s.toLowerCase().slice(0, 70))).slice(0, 6),
    removedHighlights: prevSentences.filter((s) => !latestSet.has(s.toLowerCase().slice(0, 70))).slice(0, 6),
  };
}
