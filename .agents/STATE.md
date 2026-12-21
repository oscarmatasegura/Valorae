# STATE.md — Snapshot Vivo de VeriCap

> Mantener estrictamente **< 80 líneas**. Sobrescribir al cerrar sesión (no apilar historial aquí).

- **Actualizado** 2026-12-20 (`antigravity`). **VeriCap 2.0 completado** (`V2-00`..`V2-13` `DONE`; `V2-03` `IMPLEMENTED_PENDING_EXTERNAL_VALIDATION` porque PostgreSQL `5432` no está levantado localmente). Sin `git push`.
- **Preservado**: selector ES/EN (`vericap-lang`, `src/lib/i18n/`), recorrido visual de `NVDA` y 4 capturas de Codex en `README.md` / `README.es.md`.

- 2026-12-21 (Codex) VC-AUD. Inicio con 6 cotizadas sin sobrescribir datos locales. Auditoría incluye citas de informes indexados y separa abstenciones. META 4 informes locales. Gemini simulado en tests.

- VC-LIVE bloqueado por cuota diaria. Repetir seis auditorías tras cambios en citas antes del push autorizado condicionalmente. Endpoint gemini-3.5-flash, versión efectiva 3.6 aceptada por usuario.

## Mapa compacto del código
- `src/types/` — `financial.ts` (incl. `AnalystConsensus`), `calculator.ts`.
- `src/lib/data/` — `sp500.json` (503 empresas sin BOM) y `sp500.ts`.
- `src/lib/formatting/numbers.ts` — sin `K`: millones enteros (`$7,000 M`) y `T` para trillions.
- `src/lib/financial/` — `metrics.ts`, `ttm.ts`, `returns.ts`, `dcf.ts`, `insights.ts`, `valuation-history.ts`, `portfolio.ts`.
- `src/lib/trust/evidence.ts` — `FinancialEvidence` y drawer **Ver origen del dato**.
- `src/lib/ai/` — `thesis-audit.ts`, `portfolio-audit.ts`, `security.ts` (inyección/PII), `verification.ts`.
- `src/lib/rag/` — `chunker.ts`, `embeddings.ts`, `retrieval.ts` (BM25 + coseno + RRF + rerank + `asOfDate`), `sec-filings.ts`, `index-service.ts`.
- `src/lib/agent/` — `planner.ts` (puro), `tools.ts` (14 herramientas Zod + `getGeminiFunctionDeclarations`), `orchestrator.ts` (**Function Calling nativo Gemini** + fallback).
- `src/lib/thesis/rules-engine.ts` — Motor determinista de salud de tesis (`decimal.js`, sin LLM).
- `src/lib/eval/` — `types.ts`, `corpus.ts`, `dataset.ts` (100 casos dev/eval), `metrics.ts`, `runner.ts` (A–G + Gemini live).
- `src/lib/server/` — `env.ts` (Zod seguro), `observability.ts`, `rate-limit.ts` (`RateLimitStore`).
- `src/server/repositories/` — `types.ts`, `local-document-store.ts`, `prisma-repository.ts` (lazy), `index.ts`.
- `src/app/` — `/dashboard`, `/estimates`, `/company/[ticker]`, `/compare`, `/research`, `/portfolio`, `/theses`, `/alerts`, `/lab`, `/settings`, `/calculators/*`, `/api/health`, `/api/*` (34 rutas).
- `docs/` — `ARCHITECTURE.md`, `DATA_PROVIDERS.md`, `FINANCIAL_FORMULAS.md`, `PRODUCT_ROADMAP.md` + `point-in-time-data.md`, `ai-architecture.md`, `rag-pipeline.md`, `ai-evaluation.md`, `evidence-verification.md`, `security-and-privacy.md`, `deployment.md`, `limitations.md`.
- `.github/workflows/ci.yml` — CI offline (`typecheck`, `lint`, `test`, `eval:offline`, `eval:rag`, `build`).
- `tests/` — 26 suites (**93 tests**).

## Última verificación (2026-12-20)
- `tsc --noEmit`: exit `0` · `eslint .`: exit `0` (0 errores, 0 warnings)
- `vitest run`: exit `0` (**26 suites / 93 tests**)
- `next build --webpack`: exit `0` (**34 rutas**)
- Smoke test HTTP en vivo: **13/13 rutas `200`** (incl. `/api/health`, `/alerts`, `/lab`, `/research`).
- Live SEC RAG `NVDA`: 10-Q `2026-12-09`, 80 chunks, `grounded_rag`, `0` citas alucinadas.
- Live Agent Function Calling: `mode: gemini_agent`, `functionCallingNative: true`, 3 tool calls.
- `eval:offline`: C `74/80 (92.5%, F1 0.9516, unsupportedClaimRate 0)`. `eval:rag`: D `MRR 0.95 / nDCG@5 0.9631`, E/F `MRR 1.0 / nDCG@5 1.0`.
- `eval:ai --limit 10` (`gemini-3.5-flash-lite`): `10/10 (100%, F1 1.0)`, p50 `463.11 ms`, p95 `605.68 ms`, coste est. `\$0.000327`.

## Trampas conocidas del entorno
1. **PowerShell 5.1**: usar `;` (no `&&`) y `.\node_modules\.bin\<tool>.cmd`.
2. **Next.js 16**: `next build --webpack` (evita bug Turbopack `next/font/google`).
3. **PostgreSQL**: puerto `5432` no activo localmente; tests corren offline sin DB.
4. **Vitest / CLI `tsx`**: mantener `src/lib/agent/planner.ts` libre de `server-only`.
