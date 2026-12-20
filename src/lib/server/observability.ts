export type AiOperation =
  | "thesis_audit"
  | "portfolio_audit"
  | "rag_query"
  | "rag_index"
  | "agent_research"
  | "thesis_propose"
  | "eval_run";

export type AiExecutionLog = {
  requestId: string;
  timestamp: string;
  operation: AiOperation;
  model: string | null;
  mode: string;
  toolsUsed: string[];
  latencyMs: number;
  inputTokens: number | null;
  outputTokens: number | null;
  estimatedCostUsd: number | null;
  retrievedChunks: number | null;
  validationPassed: boolean | null;
  retries: number;
  cacheHit: boolean;
  errorCode: string | null;
};

export type ObservabilitySummary = {
  totalExecutions: number;
  errorCount: number;
  errorRate: number | null;
  latencyP50Ms: number | null;
  latencyP95Ms: number | null;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalEstimatedCostUsd: number | null;
  byOperation: Record<string, { count: number; errors: number; avgLatencyMs: number }>;
  recent: AiExecutionLog[];
};

const MAX_LOG_BUFFER = 100;
const executionBuffer: AiExecutionLog[] = [];

// Conservative approximate USD per 1M tokens for cost estimation when usageMetadata is present.
// Unknown models return null rather than inventing pricing.
const MODEL_PRICING_PER_1M: Record<string, { input: number; output: number }> = {
  "gemini-3.5-flash-lite": { input: 0.1, output: 0.4 },
  "gemini-2.5-flash-lite": { input: 0.1, output: 0.4 },
  "gemini-2.5-flash": { input: 0.3, output: 2.5 },
  "gemini-2.5-pro": { input: 1.25, output: 10.0 },
};

export function estimateGeminiCostUsd(
  model: string | null,
  inputTokens: number | null,
  outputTokens: number | null,
): number | null {
  if (!model || inputTokens === null || outputTokens === null) return null;
  if (!Number.isFinite(inputTokens) || !Number.isFinite(outputTokens)) return null;
  const pricing = MODEL_PRICING_PER_1M[model.trim().toLowerCase()];
  if (!pricing) return null;
  const cost = (Math.max(0, inputTokens) / 1_000_000) * pricing.input
    + (Math.max(0, outputTokens) / 1_000_000) * pricing.output;
  return Number(cost.toFixed(6));
}

export function createRequestId(prefix = "val"): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function recordAiExecution(input: {
  requestId?: string;
  operation: AiOperation;
  model?: string | null;
  mode: string;
  toolsUsed?: string[];
  latencyMs: number;
  inputTokens?: number | null;
  outputTokens?: number | null;
  retrievedChunks?: number | null;
  validationPassed?: boolean | null;
  retries?: number;
  cacheHit?: boolean;
  errorCode?: string | null;
}): AiExecutionLog {
  const model = input.model ?? null;
  const inputTokens = typeof input.inputTokens === "number" && Number.isFinite(input.inputTokens) ? input.inputTokens : null;
  const outputTokens = typeof input.outputTokens === "number" && Number.isFinite(input.outputTokens) ? input.outputTokens : null;

  const entry: AiExecutionLog = {
    requestId: input.requestId ?? createRequestId(input.operation.slice(0, 3)),
    timestamp: new Date().toISOString(),
    operation: input.operation,
    model,
    mode: input.mode,
    toolsUsed: (input.toolsUsed ?? []).slice(0, 20),
    latencyMs: Math.max(0, Math.round(input.latencyMs)),
    inputTokens,
    outputTokens,
    estimatedCostUsd: estimateGeminiCostUsd(model, inputTokens, outputTokens),
    retrievedChunks: typeof input.retrievedChunks === "number" ? input.retrievedChunks : null,
    validationPassed: typeof input.validationPassed === "boolean" ? input.validationPassed : null,
    retries: Math.max(0, input.retries ?? 0),
    cacheHit: Boolean(input.cacheHit),
    errorCode: input.errorCode ? input.errorCode.slice(0, 60) : null,
  };

  executionBuffer.push(entry);
  if (executionBuffer.length > MAX_LOG_BUFFER) {
    executionBuffer.shift();
  }

  // Structured JSON log without API keys, PII, portfolio amounts, or private prompts.
  if (process.env.NODE_ENV !== "test") {
    console.info(JSON.stringify({ event: "valorae_ai_execution", ...entry }));
  }

  return entry;
}

function percentile(sorted: number[], p: number): number | null {
  if (sorted.length === 0) return null;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

export function getObservabilitySummary(limitRecent = 25): ObservabilitySummary {
  const total = executionBuffer.length;
  const errorCount = executionBuffer.filter((e) => e.errorCode !== null).length;
  const latencies = executionBuffer.map((e) => e.latencyMs).sort((a, b) => a - b);

  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let costAcc = 0;
  let hasAnyCost = false;

  const byOpMap = new Map<string, { count: number; errors: number; latencySum: number }>();

  for (const e of executionBuffer) {
    if (e.inputTokens !== null) totalInputTokens += e.inputTokens;
    if (e.outputTokens !== null) totalOutputTokens += e.outputTokens;
    if (e.estimatedCostUsd !== null) {
      costAcc += e.estimatedCostUsd;
      hasAnyCost = true;
    }
    const prev = byOpMap.get(e.operation) ?? { count: 0, errors: 0, latencySum: 0 };
    prev.count += 1;
    if (e.errorCode !== null) prev.errors += 1;
    prev.latencySum += e.latencyMs;
    byOpMap.set(e.operation, prev);
  }

  const byOperation: ObservabilitySummary["byOperation"] = {};
  for (const [op, stats] of byOpMap.entries()) {
    byOperation[op] = {
      count: stats.count,
      errors: stats.errors,
      avgLatencyMs: Math.round(stats.latencySum / stats.count),
    };
  }

  return {
    totalExecutions: total,
    errorCount,
    errorRate: total > 0 ? Number((errorCount / total).toFixed(4)) : null,
    latencyP50Ms: percentile(latencies, 50),
    latencyP95Ms: percentile(latencies, 95),
    totalInputTokens,
    totalOutputTokens,
    totalEstimatedCostUsd: hasAnyCost ? Number(costAcc.toFixed(6)) : null,
    byOperation,
    recent: [...executionBuffer].reverse().slice(0, limitRecent),
  };
}

export function resetObservabilityForTests() {
  executionBuffer.length = 0;
}
