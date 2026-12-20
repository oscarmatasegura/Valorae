import { beforeEach, describe, expect, it } from "vitest";
import {
  estimateGeminiCostUsd,
  getObservabilitySummary,
  recordAiExecution,
  resetObservabilityForTests,
} from "@/lib/server/observability";

describe("structured AI observability", () => {
  beforeEach(() => {
    resetObservabilityForTests();
  });

  it("estimates cost only for known models with valid token counts", () => {
    expect(estimateGeminiCostUsd("gemini-3.5-flash-lite", 1_000_000, 1_000_000)).toBeCloseTo(0.5, 4);
    expect(estimateGeminiCostUsd("unknown-model", 1000, 1000)).toBeNull();
    expect(estimateGeminiCostUsd("gemini-3.5-flash-lite", null, 500)).toBeNull();
  });

  it("aggregates latency percentiles, error rate, and token totals", () => {
    recordAiExecution({
      operation: "agent_research",
      model: "gemini-3.5-flash-lite",
      mode: "gemini_native_tool_use",
      toolsUsed: ["calculateReverseDCF"],
      latencyMs: 120,
      inputTokens: 400,
      outputTokens: 200,
      validationPassed: true,
    });
    recordAiExecution({
      operation: "rag_query",
      model: "gemini-3.5-flash-lite",
      mode: "grounded_rag",
      latencyMs: 300,
      errorCode: "HTTP_502",
    });

    const summary = getObservabilitySummary();
    expect(summary.totalExecutions).toBe(2);
    expect(summary.errorCount).toBe(1);
    expect(summary.errorRate).toBe(0.5);
    expect(summary.totalInputTokens).toBe(400);
    expect(summary.totalOutputTokens).toBe(200);
    expect(summary.latencyP50Ms).toBe(120);
    expect(summary.latencyP95Ms).toBe(300);
    expect(summary.byOperation.agent_research.count).toBe(1);
  });
});
