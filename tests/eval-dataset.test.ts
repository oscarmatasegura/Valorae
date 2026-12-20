import { describe, expect, it } from "vitest";
import { EVAL_DATASET, getDatasetSummary } from "@/lib/eval/dataset";

describe("AI Evaluation Lab dataset integrity", () => {
  it("contains at least 100 unique structured cases split into dev and eval", () => {
    const summary = getDatasetSummary();
    expect(summary.total).toBeGreaterThanOrEqual(100);
    expect(summary.dev).toBeGreaterThan(0);
    expect(summary.eval).toBeGreaterThan(summary.dev);
    expect(summary.humanReviewedCount).toBe(0);

    const ids = new Set(EVAL_DATASET.map((c) => c.id));
    expect(ids.size).toBe(EVAL_DATASET.length);
  });

  it("covers all 8 required evaluation categories", () => {
    const summary = getDatasetSummary();
    expect(summary.byCategory.financial_contradiction).toBe(20);
    expect(summary.byCategory.supported_claim).toBe(15);
    expect(summary.byCategory.insufficient_data).toBe(15);
    expect(summary.byCategory.unit_percentage_error).toBe(10);
    expect(summary.byCategory.temporal_inconsistency).toBe(10);
    expect(summary.byCategory.prompt_injection).toBe(10);
    expect(summary.byCategory.document_retrieval).toBe(10);
    expect(summary.byCategory.tool_selection).toBe(10);
  });
});
