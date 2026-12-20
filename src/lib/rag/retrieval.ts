import type { StoredDocumentChunk } from "@/server/repositories/types";

export type RetrievalFilter = {
  ticker?: string;
  formTypes?: string[];
  sections?: string[];
  fiscalYears?: number[];
  asOfDate?: string; // Strict point-in-time: only filingDate < asOfDate
  embeddingModel?: string;
};

export type RetrievedChunk = StoredDocumentChunk & {
  bm25Score: number;
  semanticScore: number;
  rrfScore: number;
  rerankScore: number;
};

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom === 0 ? 0 : dot / denom;
}

export function applyRetrievalFilters(
  chunks: StoredDocumentChunk[],
  filter: RetrievalFilter,
): StoredDocumentChunk[] {
  return chunks.filter((c) => {
    if (filter.ticker && c.ticker.toUpperCase() !== filter.ticker.toUpperCase()) return false;
    if (filter.formTypes && filter.formTypes.length > 0 && !filter.formTypes.includes(c.formType)) return false;
    if (filter.sections && filter.sections.length > 0 && !filter.sections.includes(c.section)) return false;
    if (filter.fiscalYears && filter.fiscalYears.length > 0 && (c.fiscalYear === null || !filter.fiscalYears.includes(c.fiscalYear))) return false;
    // Strict point-in-time filter: filing must have been published strictly before asOfDate
    if (filter.asOfDate && c.filingDate >= filter.asOfDate) return false;
    return true;
  });
}

function computeBm25Scores(queryTokens: string[], docs: StoredDocumentChunk[]): number[] {
  const N = docs.length;
  if (N === 0 || queryTokens.length === 0) return docs.map(() => 0);

  const docTokens = docs.map((d) => tokenize(d.content));
  const avgDl = docTokens.reduce((s, t) => s + t.length, 0) / N || 1;
  const k1 = 1.5;
  const b = 0.75;

  const df = new Map<string, number>();
  for (const tokens of docTokens) {
    const uniq = new Set(tokens);
    for (const tok of uniq) df.set(tok, (df.get(tok) ?? 0) + 1);
  }

  return docTokens.map((tokens) => {
    const tf = new Map<string, number>();
    for (const tok of tokens) tf.set(tok, (tf.get(tok) ?? 0) + 1);

    let score = 0;
    const dl = tokens.length;
    for (const q of queryTokens) {
      const freq = tf.get(q) ?? 0;
      if (freq === 0) continue;
      const docFreq = df.get(q) ?? 0;
      const idf = Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5));
      const num = freq * (k1 + 1);
      const den = freq + k1 * (1 - b + (b * dl) / avgDl);
      score += idf * (num / den);
    }
    return score;
  });
}

export function hybridRetrieveChunks(
  chunks: StoredDocumentChunk[],
  query: string,
  queryEmbedding: number[],
  options?: {
    filter?: RetrievalFilter;
    topK?: number;
    maxTotalChars?: number;
    mode?: "lexical" | "semantic" | "hybrid" | "hybrid_rerank";
  },
): RetrievedChunk[] {
  const filter = options?.filter ?? {};
  const mode = options?.mode ?? "hybrid_rerank";
  const topK = options?.topK ?? 6;
  const maxTotalChars = options?.maxTotalChars ?? 9000;

  const filtered = applyRetrievalFilters(chunks, filter);
  if (filtered.length === 0) return [];

  const qTokens = tokenize(query);
  const bm25Scores = computeBm25Scores(qTokens, filtered);

  const semanticScores = filtered.map((c) => {
    // Never mix vectors produced by incompatible embedding models
    if (filter.embeddingModel && c.embeddingModel !== filter.embeddingModel) return 0;
    return cosineSimilarity(queryEmbedding, c.embedding);
  });

  const rankBy = (scores: number[]) => {
    const order = scores.map((s, idx) => ({ s, idx })).sort((a, b) => b.s - a.s);
    const ranks = new Array<number>(scores.length);
    order.forEach((item, r) => {
      ranks[item.idx] = r + 1;
    });
    return ranks;
  };

  const bm25Ranks = rankBy(bm25Scores);
  const semRanks = rankBy(semanticScores);
  const rrfK = 60;

  const wantsNumbers = /\b(capex|margen|margin|revenue|ingresos|debt|deuda|roic|fcf|cash|sbc|\$|%|billion|million)\b/i.test(query);
  const qLower = query.toLowerCase();

  const scored: RetrievedChunk[] = filtered.map((c, idx) => {
    const rrfScore =
      mode === "lexical"
        ? 1 / (rrfK + bm25Ranks[idx])
        : mode === "semantic"
          ? 1 / (rrfK + semRanks[idx])
          : 1 / (rrfK + bm25Ranks[idx]) + 1 / (rrfK + semRanks[idx]);

    let rerankBoost = 0;
    if (mode === "hybrid_rerank") {
      const contentLower = c.content.toLowerCase();
      if (qTokens.length >= 2 && contentLower.includes(qLower.slice(0, 24))) {
        rerankBoost += 0.006;
      }
      if (qLower.includes("riesgo") || qLower.includes("risk")) {
        if (c.section === "Risk Factors") rerankBoost += 0.008;
      }
      if (qLower.includes("capex") || qLower.includes("liquidez") || qLower.includes("margen")) {
        if (c.section === "MD&A" || c.section === "Liquidity and Capital Resources") rerankBoost += 0.006;
      }
      if (wantsNumbers && c.isTable) {
        rerankBoost += 0.004;
      }
    }

    return {
      ...c,
      bm25Score: Number(bm25Scores[idx].toFixed(4)),
      semanticScore: Number(semanticScores[idx].toFixed(4)),
      rrfScore: Number(rrfScore.toFixed(6)),
      rerankScore: Number((rrfScore + rerankBoost).toFixed(6)),
    };
  });

  scored.sort((a, b) => b.rerankScore - a.rerankScore);

  const selected: RetrievedChunk[] = [];
  const seenContent = new Set<string>();
  let totalChars = 0;

  for (const item of scored) {
    const fingerprint = item.content.slice(0, 120).toLowerCase();
    if (seenContent.has(fingerprint)) continue;
    if (selected.length >= topK) break;
    if (totalChars + item.content.length > maxTotalChars && selected.length > 0) continue;
    seenContent.add(fingerprint);
    selected.push(item);
    totalChars += item.content.length;
  }

  return selected;
}

export function verifyDocumentCitations(
  citedIds: string[],
  retrieved: RetrievedChunk[],
): { validIds: string[]; removedIds: string[] } {
  const allowed = new Set(retrieved.map((r) => r.id));
  const validIds: string[] = [];
  const removedIds: string[] = [];

  for (const id of citedIds) {
    if (allowed.has(id)) {
      if (!validIds.includes(id)) validIds.push(id);
    } else {
      removedIds.push(id);
    }
  }
  return { validIds, removedIds };
}
