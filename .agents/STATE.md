# STATE.md — Snapshot Vivo de VeriCap

> Mantener estrictamente **< 80 líneas**. Sobrescribir al cerrar sesión (no apilar historial aquí).

- **Actualizado** 2026-12-21 (`antigravity`). Mejora integral de verificación SEC generalista, calibración de SBC y endurecimiento de auditoría de cartera: `filing-evidence.ts` bilingüe agnóstico de empresa con descomposición por cláusulas, glosario financiero ES→EN, priorización de entidades nombradas, re-ranking anti-boilerplate/cuantitativo y *round-robin* (hasta 12 extractos de 1,200 chars); `verification.ts` con equivalencias universales de acrónimos (`CapEx`, `RPO`, `OCI`, `FCF`, `SBC`, `DAP`, `GPU`, `ASIC`), *split* de barras (`Reality Labs/IA`) y explicaciones claras en español al degradar; `insights.ts` y `thesis-audit.ts` calibran alerta `"SBC elevada"` (evita falsos positivos con recompras netas y CapEx alto); `portfolio-audit.ts`/`portfolio-review` alineados a `TTM`, con `systemInstruction`, `<UNTRUSTED_PORTFOLIO_NOTES>`, PII/inyección, timeout/reintento 503 y `verifyPortfolioAudit`; `rate-limit.ts` `100/h` en dev (`20/h` en prod).
- **Repo público**: https://github.com/oscarmatasegura/VeriCap (`main`). Cambios de esta pasada locales pendientes de push.
- **Preservado**: selector ES/EN (`vericap-lang`, `src/lib/i18n/`), default `REAL_SAMPLE_WORKSPACE` (`GOOGL`, `META`, `NVDA`, `TSM`, `ORCL`, `BABA`), caché SEC `.vericap-cache/rag/`.

## Mapa compacto del código
- `src/types/` — `financial.ts` (incl. `AnalystConsensus`), `calculator.ts`.
- `src/lib/data/` — `sp500.json` (503 empresas sin BOM) y `sp500.ts`.
- `src/lib/formatting/numbers.ts` — sin `K`: millones enteros (`$7,000 M`) y `T` para trillions.
- `src/lib/financial/` — `metrics.ts`, `ttm.ts`, `returns.ts`, `dcf.ts`, `insights.ts`, `valuation-history.ts`, `portfolio.ts`.
- `src/lib/trust/evidence.ts` — `FinancialEvidence` y drawer **Ver origen del dato**.
- `src/lib/ai/` — `thesis-audit.ts`, `portfolio-audit.ts` (+`verifyPortfolioAudit`), `filing-evidence.ts` (bilingüe generalista + entidades + anti-boilerplate), `security.ts`, `verification.ts` (normalizado + equivalencias de acrónimos + cifras estrictas).
- `src/lib/rag/` — `chunker.ts`, `embeddings.ts`, `retrieval.ts` (BM25 + coseno + RRF + rerank + `asOfDate`), `sec-filings.ts`, `index-service.ts`.
- `src/lib/agent/` — `planner.ts` (puro), `tools.ts` (14 herramientas Zod), `orchestrator.ts` (Function Calling nativo + fallback).
- `src/lib/thesis/rules-engine.ts` — Motor determinista de salud de tesis (`decimal.js`, sin LLM).
- `src/lib/eval/` — `types.ts`, `corpus.ts`, `dataset.ts` (100 casos: `28 dev / 72 eval`), `metrics.ts`, `runner.ts`.
- `src/components/ui/markdown-content.tsx` — Renderizador Markdown seguro (sin `dangerouslySetInnerHTML`, soporta tablas/listas/encabezados).
- `src/server/repositories/` — `types.ts`, `local-document-store.ts`, `prisma-repository.ts` (lazy), `index.ts`.
- `tests/` — 27 suites (**103 tests**).

## Última verificación (2026-12-21)
- `tsc --noEmit`: exit `0` · `eslint .`: exit `0` (0 errores, 0 warnings)
- `vitest run`: exit `0` (**27 suites / 103 tests**, incl. `insights.test.ts` 11/11 con Owner Earnings, Forward P/E y aceleración 12M vs 3A)
- `next build --webpack`: exit `0` (**34/34 rutas**, previo al último ajuste puro en `insights.ts`)
- **Live scores**: `META` (Valoración **72** con `Owner Earnings / EV`, Crecimiento **82** `+7.6 pp`), `GOOGL` (**53** con `FCF normalizado / EV`, Crecimiento **95** `+9.7 pp`), `ORCL` (**46**, Crecimiento **63** `+17.0 pp`), `NVDA` (**86**, Crecimiento **80** `-6.7 pp`).

## Trampas conocidas del entorno
1. **PowerShell 5.1**: usar `;` (no `&&`) y `.\node_modules\.bin\<tool>.cmd`.
2. **Next.js 16**: `next build --webpack` (evita bug Turbopack `next/font/google`).
3. **PostgreSQL**: puerto `5432` no activo localmente; tests corren offline sin DB.
