# Known Limitations

1. **PostgreSQL live validation pending**: `prisma/schema.prisma`, `docker-compose.yml`, `prisma/init-pgvector.sql`, and `PrismaDocumentStore` are implemented and unit-tested with a mocked `PrismaClient`, but PostgreSQL (`localhost:5432`) was not running in the build environment.
2. **Evaluation dataset review**: the 100 structured evaluation cases in `src/lib/eval/dataset.ts` are labeled `humanReviewed: false` (`synthetic_fixture` / `public_sec_excerpt`). Live Gemini testing used a controlled stratified subset (`--limit 10`).
3. **Default local embeddings**: `local-ngram-v1` hashing embeddings are fast and zero-cost offline, but semantic recall on paraphrased financial prose improves with remote embeddings (`RAG_EMBEDDING_PROVIDER=gemini`).
4. **Live data providers**: Yahoo Finance endpoints are best-effort for quotes and analyst estimates; SEC EDGAR XBRL facts remain authoritative for historical statements. Missing values always appear as `—` / `N/M`.
5. **Multi-instance rate limiting**: default `InMemoryRateLimitStore` resets per process; swap in a Redis/Postgres adapter via `setRateLimitStore()` for serverless horizontal scaling.
6. **Semantic verifier gaps**: strategy `C_dossier_semantic_verifier` scores `74/80` (`92.5%`) offline; the remaining 6 edge cases reflect subtle wording/temporal checks documented in the `/lab` failed-cases inspector.
