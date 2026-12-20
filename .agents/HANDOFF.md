# HANDOFF.md — Registro de Relevos (Máx. 5 entradas)

Añadir nuevas entradas **arriba** (máx. 6 líneas por entrada). Eliminar la 6ª para mantener el contexto pequeño.

---

## 2026-12-20 · antigravity · Consenso Yahoo + S&P 500 + Dashboard real + Rate Limit + README
- Hecho: Añadido `yahoo-estimates.ts` (sesión/crumb + `detectEpsFxDivisor` para ADRs USD/CNY), pestaña **Estimaciones** en ficha de empresa y `consensus` en dossiers Gemini. Creado explorador `/estimates` para las 503 empresas del S&P 500 (`/api/estimates/batch`). `/dashboard` ahora arranca con toggle **Cotizadas reales (9) / Demo (5)**. Añadido rate limiter por IP/día en rutas IA, `package.json` (`valorae`, `next build --webpack`) y `README.md` de portfolio con diagrama Mermaid y guía Vercel.
- Verificado: `tsc 0` · `eslint 0` · `vitest 13/13 (53 tests)` · `next build --webpack 21/21` · live `TSM`/`BABA`/S&P 500/dashboard (`HTTP 200`).
- Bloqueos / Notas: Eliminado BOM UTF-8 en `src/lib/data/sp500.json`. `.env` excluido de git.
- Siguiente paso: Auditoría completa del repositorio y/o despliegue en Vercel.

## 2026-12-20 · antigravity · Yahoo fundamentals-timeseries + FX vivo (Fix TSM 2024)
- Hecho: Creado `src/lib/providers/live/yahoo-fundamentals.ts` (`normalizeYahooTimeseries`, `mergeSecAndYahooPeriods` con ventana ±10d para calendarios de 52 semanas) e integrado en `SecYahooFinancialDataProvider` con FX en vivo (`TWD=X`, `CNY=X`). Resuelve el desfase de SEC `companyfacts` IFRS 2025/2026 (`TSM`) y la falta de XBRL (`BABA`).
- Verificado: `tsc 0` · `eslint 0` · `vitest 11/11 (49 tests)` · `next build --webpack 18/18` · live `TSM` (`P/E 24.1x`, `TTM 2026-09-30`, `ROIC 33.1%`, `QS 88`), `BABA` (`P/E 11.9x`), `NVDA` (`P/E 28.4x`), `ORCL` (`P/E 21.8x`).
- Bloqueos / Notas: Ninguno. `.env` excluido de git.
- Siguiente paso: Conectar sync opcional PostgreSQL (`T-201`), KPIs sectoriales (`T-204`) o importador CSV (`T-301`).

## 2026-12-20 · antigravity · Proveedor vivo SEC+Yahoo + Cartera real 6 cotizadas
- Hecho: Creado `SecYahooFinancialDataProvider` (`$0` SEC EDGAR XBRL + Yahoo Finance chart 5A) con soporte IFRS `ifrs-full`/`20-F` y `adrRatio` (`TSM 5:1`, `BABA 8:1`). Añadido `POST /api/portfolio/quotes` para hidratar `/portfolio` en vivo y preset **Ejemplo real (6)** (`GOOGL, META, NVDA, TSM, ORCL, BABA`).
- Verificado: `tsc 0` · `eslint 0` · `vitest 10/10 (47 tests)` · `next build --webpack 18/18` · live `quotes` + `portfolio-review` sobre las 6 cotizadas reales (`riesgo_elevado`, `58/100`).
- Bloqueos / Notas: `BABA` no publica `companyfacts` XBRL en SEC (se muestra precio real sin inventar estados). `.env` excluido de git.
- Siguiente paso: Conectar sync opcional PostgreSQL (`T-201`), KPIs sectoriales (`T-204`) o importador CSV (`T-301`).

## 2026-12-20 · antigravity · Auditor IA de Cartera + Fair Value precalculado
- Hecho: Creado Auditor IA de Cartera grounded con Gemini (`src/lib/ai/portfolio-audit.ts`, `POST /api/assistant/portfolio-review`, `PortfolioAiAuditor` en `/portfolio` con botón superior y pestaña **Auditoría IA**, persistido en `localStorage` sin enviar importes absolutos). Precalculados `upsideToFairValuePct`, `marginOfSafetyPct` y `priceVsTargetBuyStatus` en `thesis-audit.ts` y `portfolio-audit.ts`.
- Verificado: `tsc 0` · `eslint 0` · `vitest 10/10 (46 tests)` · `next build --webpack 17/17` · live `portfolio-review` y `thesis-review` (HTTP `200`, detectó zona de compra y riesgo de concentración/`VRTX`).
- Bloqueos / Notas: Turbopack tuvo fallo transitorio con `next/font/google`; `next build --webpack` compiló limpio.
- Siguiente paso: Conectar sync opcional PostgreSQL (`T-201`), KPIs sectoriales (`T-204`) o importador CSV (`T-301`).

## 2026-12-20 · antigravity · Upgrade Gemini 3.5 Flash-Lite + Prueba en vivo
- Hecho: Actualizados defaults y presets de `/settings` y API routes a `gemini-3.5-flash-lite` (migración automática desde `2.x` en `user-workspace.ts`). Añadido `extractGeminiJsonText` en `thesis-audit.ts` para filtrar partes `thought: true` y *code fences*, relajados límites Zod y mejorado el diagnóstico de errores HTTP sin exponer la API key.
- Verificado: `tsc 0` · `eslint 0` · `vitest 9/9 (43 tests)` · `next build 16/16` · live `/api/assistant/status` + `POST /api/assistant/thesis-review` (HTTP `200`, detectó contradicción de deuda neta en `NOVA`).
- Bloqueos / Notas: `.env` ignorado por `.gitignore`. Dev server reiniciado con `.env` cargado.
- Siguiente paso: Conectar sync opcional PostgreSQL (`T-201`), KPIs sectoriales (`T-204`) o importador CSV (`T-301`).
