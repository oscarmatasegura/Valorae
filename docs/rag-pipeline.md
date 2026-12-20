# RAG Pipeline — SEC EDGAR Filings

Valorae indexes official SEC EDGAR filings (`10-K`, `10-Q`, `20-F`) on demand without bulk downloading the entire S&P 500 at startup.

## Stages
1. **Discovery & Controlled Fetch (`src/lib/rag/sec-filings.ts`)**: resolves ticker → CIK via official SEC endpoints, restricts downloads to `sec.gov`, respects `SEC_USER_AGENT`, and retries with backoff.
2. **Structural Chunking (`src/lib/rag/chunker.ts`)**: parses HTML into SEC sections (`Risk Factors`, `MD&A`, `Financial Statements`, `Liquidity`, `Debt`, etc.) and preserves financial tables as pipe-delimited Markdown so headers and units remain attached.
3. **Pluggable Embeddings (`src/lib/rag/embeddings.ts`)**: `LocalHashEmbeddingProvider` (`local-ngram-v1`) runs offline at zero cost; `GeminiEmbeddingProvider` is opt-in via `RAG_EMBEDDING_PROVIDER=gemini`.
4. **Hybrid Retrieval + RRF (`src/lib/rag/retrieval.ts`)**: combines lexical **BM25** and **cosine similarity** via **Reciprocal Rank Fusion** (`k = 60`), adds deterministic financial section/table reranking, deduplicates excerpts, and enforces strict `filingDate < asOfDate` filtering.
5. **Citation Verification (`verifyDocumentCitations`)**: strips any chunk ID hallucinated by the LLM that was not in the retrieved context.
6. **Repository Abstraction (`src/server/repositories/`)**: defaults to `LocalDocumentStore` (memory + `.valorae-cache/rag/`); switches to lazy `PrismaDocumentStore` when `DATABASE_URL` and `USE_POSTGRES_DOCUMENT_STORE=true` are set.
