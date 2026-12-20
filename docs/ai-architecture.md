# AI Architecture — VeriCap 2.0

VeriCap separates **deterministic financial math** from **LLM reasoning**:

1. **Deterministic core (`src/lib/financial/`, `src/lib/thesis/rules-engine.ts`)**: all multiples, ROIC, DCF, Reverse DCF, portfolio P&L, and thesis condition evaluations run in pure TypeScript with `decimal.js` (zero LLM math).
2. **Native Gemini Function Calling (`src/lib/agent/orchestrator.ts`)**: when `GEMINI_API_KEY` is configured, the Research Agent uses Gemini `tools: [{ functionDeclarations }]` with **14 read-only Zod-validated tools** (`src/lib/agent/tools.ts`), bounded loop (`maxSteps <= 5`), duplicate-call prevention, and `role: "user"` `functionResponse` turns.
3. **Offline deterministic fallback (`src/lib/agent/planner.ts`)**: without an API key (or on transient error), a pure rule-based planner executes the same verified tools and formats a reproducible summary.
4. **Structured observability (`src/lib/server/observability.ts`)**: records `requestId`, operation, model, mode, tools used, latency (`p50`/`p95`), token counts, estimated cost (`null` for unknown models), retries, and error codes without logging API keys, PII, portfolio amounts, or private prompts.

## Key Modules
- `src/lib/agent/tools.ts` — 14 allowlisted read-only tools + `getGeminiFunctionDeclarations()`.
- `src/lib/agent/planner.ts` — pure planner isolated from `server-only`.
- `src/lib/agent/orchestrator.ts` — bounded Gemini tool-use loop + fallback.
- `src/lib/server/observability.ts` — ring buffer + `/api/observability/summary`.
