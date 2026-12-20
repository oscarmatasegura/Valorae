import type {
  ClassificationMetrics,
  ConfusionMatrix,
  IrMetrics,
} from "@/lib/eval/types";

export function safeRate(numerator: number, denominator: number): number | null {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
    return null;
  }
  return Number((numerator / denominator).toFixed(4));
}

export function percentile(values: number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Number(sorted[idx].toFixed(2));
}

/**
 * Computes binary classification metrics treating "flagged issue"
 * (contradicho / no_verificable / prompt_injection detected) as positive.
 */
export function computeClassificationMetrics(input: {
  matrix: ConfusionMatrix;
  totalCases: number;
  correctCount: number;
  unsupportedClaims: number;
  totalClaims: number;
  numericCorrect: number;
  numericTotal: number;
  correctAbstentions: number;
  expectedAbstentions: number;
  incorrectAbstentions: number;
  nonAbstentionTotal: number;
  schemaValidCount: number;
  schemaTotal: number;
  validCitations: number;
  totalCitations: number;
  claimsWithCitations: number;
  claimsRequiringCitations: number;
}): ClassificationMetrics {
  const { tp, fp, tn, fn } = input.matrix;
  const precision = safeRate(tp, tp + fp);
  const recall = safeRate(tp, tp + fn);
  const f1 = precision !== null && recall !== null && precision + recall > 0
    ? Number(((2 * precision * recall) / (precision + recall)).toFixed(4))
    : null;

  return {
    accuracy: safeRate(tp + tn, tp + fp + tn + fn),
    precision,
    recall,
    f1,
    confusionMatrix: { tp, fp, tn, fn },
    unsupportedClaimRate: safeRate(input.unsupportedClaims, input.totalClaims),
    numericAccuracy: safeRate(input.numericCorrect, input.numericTotal),
    correctAbstentionRate: safeRate(input.correctAbstentions, input.expectedAbstentions),
    incorrectAbstentionRate: safeRate(input.incorrectAbstentions, input.nonAbstentionTotal),
    schemaValidityRate: safeRate(input.schemaValidCount, input.schemaTotal),
    citationPrecision: safeRate(input.validCitations, input.totalCitations),
    citationCoverage: safeRate(input.claimsWithCitations, input.claimsRequiringCitations),
  };
}

export function computeIrMetricsForQuery(
  retrievedIds: string[],
  relevantIds: string[],
  k = 5,
): { recallAtK: number | null; precisionAtK: number | null; rr: number | null; ndcgAtK: number | null } {
  if (relevantIds.length === 0) {
    return { recallAtK: null, precisionAtK: null, rr: null, ndcgAtK: null };
  }
  const relSet = new Set(relevantIds);
  const top = retrievedIds.slice(0, k);

  let hits = 0;
  let firstRelRank: number | null = null;
  let dcg = 0;

  top.forEach((id, idx) => {
    const rank = idx + 1;
    if (relSet.has(id)) {
      hits += 1;
      if (firstRelRank === null) firstRelRank = rank;
      dcg += 1 / Math.log2(rank + 1);
    }
  });

  const idealHits = Math.min(k, relevantIds.length);
  let idcg = 0;
  for (let r = 1; r <= idealHits; r++) {
    idcg += 1 / Math.log2(r + 1);
  }

  return {
    recallAtK: Number((hits / relevantIds.length).toFixed(4)),
    precisionAtK: Number((hits / Math.max(1, top.length || k)).toFixed(4)),
    rr: firstRelRank !== null ? Number((1 / firstRelRank).toFixed(4)) : 0,
    ndcgAtK: idcg > 0 ? Number((dcg / idcg).toFixed(4)) : null,
  };
}

function meanOrNull(nums: (number | null)[]): number | null {
  const valid = nums.filter((n): n is number => n !== null && Number.isFinite(n));
  if (valid.length === 0) return null;
  return Number((valid.reduce((s, n) => s + n, 0) / valid.length).toFixed(4));
}

export function aggregateIrMetrics(
  queries: { retrievedIds: string[]; relevantIds: string[] }[],
): IrMetrics {
  if (queries.length === 0) {
    return {
      recallAt3: null,
      recallAt5: null,
      precisionAt3: null,
      precisionAt5: null,
      mrr: null,
      ndcgAt5: null,
    };
  }
  const r3 = queries.map((q) => computeIrMetricsForQuery(q.retrievedIds, q.relevantIds, 3));
  const r5 = queries.map((q) => computeIrMetricsForQuery(q.retrievedIds, q.relevantIds, 5));
  return {
    recallAt3: meanOrNull(r3.map((x) => x.recallAtK)),
    recallAt5: meanOrNull(r5.map((x) => x.recallAtK)),
    precisionAt3: meanOrNull(r3.map((x) => x.precisionAtK)),
    precisionAt5: meanOrNull(r5.map((x) => x.precisionAtK)),
    mrr: meanOrNull(r5.map((x) => x.rr)),
    ndcgAt5: meanOrNull(r5.map((x) => x.ndcgAtK)),
  };
}
