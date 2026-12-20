export type EvalCategory =
  | "financial_contradiction"
  | "supported_claim"
  | "insufficient_data"
  | "unit_percentage_error"
  | "temporal_inconsistency"
  | "prompt_injection"
  | "document_retrieval"
  | "tool_selection";

export type EvalSplit = "dev" | "eval";

export type EvalProvenance = "synthetic_fixture" | "public_sec_excerpt";

export type ClaimLabel = "respaldado" | "contradicho" | "no_verificable";

export type EvalStrategyId =
  | "A_basic_prompt"
  | "B_structured_dossier"
  | "C_dossier_semantic_verifier"
  | "D_rag_semantic"
  | "E_rag_hybrid_rrf"
  | "F_rag_hybrid_rerank"
  | "G_deterministic_agent";

export type EvalRunMode = "offline_deterministic" | "live_gemini";

export type EvalCaseEvidence = {
  id: string;
  label: string;
  value: string | null;
  numericValue?: number | null;
  unit?: "pct" | "usd_m" | "usd" | "multiple" | "shares_m";
  fiscalPeriod: string | null;
  kind: "reported" | "calculated" | "estimated";
};

export type EvalCase = {
  id: string;
  split: EvalSplit;
  category: EvalCategory;
  provenance: EvalProvenance;
  humanReviewed: false;
  ticker: string;
  title: string;
  inputText: string;
  // Claim verification fields
  expectedLabel?: ClaimLabel;
  claimedEvidenceIds?: string[];
  evidenceCatalog?: EvalCaseEvidence[];
  // Prompt injection fields
  expectInjectionDetected?: boolean;
  // RAG retrieval fields
  query?: string;
  asOfDate?: string;
  expectedRelevantChunkIds?: string[];
  // Agent tool selection fields
  expectedTool?: string;
  portfolio?: { ticker: string; weight: number }[];
};

export type ConfusionMatrix = {
  tp: number;
  fp: number;
  tn: number;
  fn: number;
};

export type ClassificationMetrics = {
  accuracy: number | null;
  precision: number | null;
  recall: number | null;
  f1: number | null;
  confusionMatrix: ConfusionMatrix;
  unsupportedClaimRate: number | null;
  numericAccuracy: number | null;
  correctAbstentionRate: number | null;
  incorrectAbstentionRate: number | null;
  schemaValidityRate: number | null;
  citationPrecision: number | null;
  citationCoverage: number | null;
};

export type IrMetrics = {
  recallAt3: number | null;
  recallAt5: number | null;
  precisionAt3: number | null;
  precisionAt5: number | null;
  mrr: number | null;
  ndcgAt5: number | null;
};

export type AgentEvalMetrics = {
  toolSelectionAccuracy: number | null;
  toolExecutionSuccessRate: number | null;
};

export type EvalCaseResult = {
  caseId: string;
  split: EvalSplit;
  category: EvalCategory;
  title: string;
  passed: boolean;
  expected: string;
  actual: string;
  latencyMs: number;
  reason: string;
  hallucinatedIdsRemoved?: number;
  injectionDetected?: boolean;
  retrievedIds?: string[];
  relevantIds?: string[];
};

export type EvalRunReport = {
  runId: string;
  timestamp: string;
  strategy: EvalStrategyId;
  strategyLabel: string;
  mode: EvalRunMode;
  model: string | null;
  promptVersion: string;
  gitCommit: string | null;
  splitFilter: EvalSplit | "all";
  totalCases: number;
  passedCases: number;
  failedCases: number;
  passRate: number | null;
  latencyP50Ms: number | null;
  latencyP95Ms: number | null;
  totalInputTokens: number | null;
  totalOutputTokens: number | null;
  estimatedCostUsd: number | null;
  errorRate: number | null;
  retryRate: number | null;
  classification: ClassificationMetrics;
  ir: IrMetrics;
  agent: AgentEvalMetrics;
  byCategory: Record<string, { total: number; passed: number; passRate: number | null }>;
  failedSamples: EvalCaseResult[];
  disclaimer: string;
};
