import { describe, expect, it } from "vitest";
import {
  aggregateIrMetrics,
  computeClassificationMetrics,
  computeIrMetricsForQuery,
  safeRate,
} from "@/lib/eval/metrics";

describe("AI Evaluation Lab metrics", () => {
  it("returns null instead of NaN or 0 when denominator is zero", () => {
    expect(safeRate(0, 0)).toBeNull();
    const cls = computeClassificationMetrics({
      matrix: { tp: 0, fp: 0, tn: 0, fn: 0 },
      totalCases: 0,
      correctCount: 0,
      unsupportedClaims: 0,
      totalClaims: 0,
      numericCorrect: 0,
      numericTotal: 0,
      correctAbstentions: 0,
      expectedAbstentions: 0,
      incorrectAbstentions: 0,
      nonAbstentionTotal: 0,
      schemaValidCount: 0,
      schemaTotal: 0,
      validCitations: 0,
      totalCitations: 0,
      claimsWithCitations: 0,
      claimsRequiringCitations: 0,
    });
    expect(cls.accuracy).toBeNull();
    expect(cls.f1).toBeNull();
    expect(cls.precision).toBeNull();
  });

  it("computes IR metrics (Recall@K, Precision@K, MRR, nDCG@K) accurately", () => {
    const perfect = computeIrMetricsForQuery(["a", "b", "c"], ["a"], 3);
    expect(perfect.recallAtK).toBe(1);
    expect(perfect.rr).toBe(1);
    expect(perfect.ndcgAtK).toBe(1);

    const second = computeIrMetricsForQuery(["x", "a", "y"], ["a"], 3);
    expect(second.recallAtK).toBe(1);
    expect(second.rr).toBe(0.5);

    const agg = aggregateIrMetrics([
      { retrievedIds: ["a", "b", "c"], relevantIds: ["a"] },
      { retrievedIds: ["x", "a", "y"], relevantIds: ["a"] },
    ]);
    expect(agg.mrr).toBe(0.75);
    expect(agg.recallAt3).toBe(1);
  });
});
