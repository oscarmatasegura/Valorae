# AI Evaluation Lab Methodology & Verified Results

The Evaluation Lab (`src/lib/eval/`, `/lab`, `scripts/eval.ts`) measures Valorae's verification, security, retrieval, and tool-planning components reproducibly.

## Dataset (`src/lib/eval/dataset.ts`)
- **100 structured cases** split into `dev` (28) and `eval` (72).
- **8 categories**: 20 `financial_contradiction`, 15 `supported_claim`, 15 `insufficient_data`, 10 `unit_percentage_error`, 10 `temporal_inconsistency`, 10 `prompt_injection`, 10 `document_retrieval`, 10 `tool_selection`.
- **Honest labeling**: every case is tagged with `provenance` (`synthetic_fixture` or `public_sec_excerpt`) and `humanReviewed: false`.
- **Null-safe metrics (`src/lib/eval/metrics.ts`)**: any ratio with zero denominator returns `null` (never `0` or `NaN`).

## Verified Results (2026-12-20)

### Offline Deterministic & IR Comparison (`pnpm eval:compare`)
These numbers measure real Valorae TypeScript modules (verifiers, security detectors, BM25/cosine/RRF retrieval over `src/lib/eval/corpus.ts`, and deterministic planner). **They do not represent live LLM scores.**

| Strategy | Mode | Passed | Pass Rate | F1 | Recall@3 | MRR | p50 (ms) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `A_basic_prompt` | `offline_deterministic` | 15/80 | 18.8% | — | — | — | 0 |
| `B_structured_dossier` | `offline_deterministic` | 40/80 | 50.0% | 0.5555 | — | — | 0 |
| `C_dossier_semantic_verifier` | `offline_deterministic` | 74/80 | 92.5% | 0.9516 | — | — | 0 |
| `D_rag_semantic` | `offline_deterministic` | 10/10 | 100.0% | — | 1.00 | 0.95 | 0.09 |
| `E_rag_hybrid_rrf` | `offline_deterministic` | 10/10 | 100.0% | — | 1.00 | 1.00 | 0.09 |
| `F_rag_hybrid_rerank` | `offline_deterministic` | 10/10 | 100.0% | — | 1.00 | 1.00 | 0.09 |
| `G_deterministic_agent` | `offline_deterministic` | 10/10 | 100.0% | — | — | — | 0.01 |

### Controlled Live Gemini Sample (`pnpm eval:ai --limit 10`)
- **Model**: `gemini-3.5-flash-lite` (stratified sample from `eval` split)
- **Passed**: `10/10` (`100.0%`, `F1 = 1.0`)
- **Latency**: `p50 = 463.11 ms`, `p95 = 605.68 ms`
- **Tokens / Est. Cost**: `1,348` input / `481` output (`$0.000327` USD)

> Small sample size (`n = 10`). Run larger evaluations before drawing broad statistical claims.
