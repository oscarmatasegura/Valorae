# Point-in-Time Financial Data Policy

Valorae prevents **look-ahead bias** in historical valuation bands (`src/lib/financial/valuation-history.ts`) and RAG document retrieval (`src/lib/rag/retrieval.ts`).

## Valuation History Rules
1. **No fallback to future periods**: removed `?? sortedAnnual[0]` when no period was published before a historical price point. Missing points stay `null` or are omitted.
2. **Strict filing date lag (`filingDate + 1d`)**: when a filing publication date is available, a statement becomes visible on the day *after* filing to avoid assuming pre-close availability.
3. **Conservative approximation flag**: when a provider does not expose exact `filingDate`, Valorae applies a `+60d` reporting lag after `periodEnd` and explicitly tags `ValuationHistoryMetadata.mode = "approximate"`.
4. **Non-calendar Q4 derivation (`src/lib/providers/sec/sec-companyfacts.ts`)**: standalone Q4 flows are derived using date-window matching (`[45..335]` days) so companies like `NVDA` or `ORCL` do not produce negative or collided fiscal-year quarters.

## RAG Temporal Filtering
`applyRetrievalFilters` enforces `filingDate < asOfDate` when `asOfDate` is supplied, preventing future 10-K/10-Q filings from leaking into historical research queries.
