# STATE.md — Snapshot Vivo de Valorae

> Mantener estrictamente **< 80 líneas**. Sobrescribir al cerrar sesión (no apilar historial aquí).

- **Actualizado**: 2026-12-20 (`antigravity`)
- **Fase actual**: **Proveedor híbrido SEC EDGAR + Yahoo fundamentals-timeseries + FX vivo**
- **Siguiente hito**: Persistencia PostgreSQL (`T-201`), KPIs sectoriales (`T-204`) o importador CSV (`T-301`).
- **Git**: Rama `main` sincronizada con `https://github.com/oscarmatasegura/Valorae`.

## Mapa compacto del código
- `src/types/` — `financial.ts`, `calculator.ts`.
- `src/lib/formatting/numbers.ts` — sin `K`: millones enteros (`$7,000 M`) y `T` para trillions (`$3.42T`).
- `src/lib/financial/` — `metrics.ts`, `ttm.ts`, `returns.ts`, `dcf.ts`, `insights.ts` (Quality Scorecard v2 separado de Valoración), `valuation-history.ts`, `portfolio.ts`.
- `src/lib/ai/thesis-audit.ts` — Dossier financiero compacto (con Fair Value/MoS/zona compra precalculados), `extractGeminiJsonText` y esquemas Zod/JSON.
- `src/lib/ai/portfolio-audit.ts` — Dossier de cartera sin importes absolutos, prompt CIO y esquemas Zod/JSON para Gemini.
- `src/lib/storage/user-workspace.ts` — Store `localStorage` (`valorae-workspace-v1`) con `settings`, `lastPortfolioAudit` y preset `REAL_SAMPLE_WORKSPACE` (`GOOGL, META, NVDA, TSM, ORCL, BABA`).
- `src/lib/export/chart-png.ts` — Exportador nativo SVG → Canvas PNG 2x y Snapshot Card 16:9.
- `src/lib/providers/` — `live/sec-yahoo-provider.ts` + `live/yahoo-fundamentals.ts` (`$0` SEC EDGAR + Yahoo chart + `fundamentals-timeseries` con FX vivo y merge ±10d), `sec/sec-companyfacts.ts`, `massive/`, `mock/`.
- `src/server/services/` — `company-service.ts`, `calculator-preset-service.ts`.
- `src/app/` — `/dashboard`, `/company/[ticker]`, `/compare`, `/portfolio`, `/theses`, `/settings`, `/calculators/{eps-return,fcf-return,dcf}`, `/api/{companies,calculator-preset,company-dataset,portfolio/quotes,assistant/status,assistant/thesis-review,assistant/portfolio-review}`.
- `src/components/` — `layout/`, `charts/`, `calculators/`, `portfolio/`, `thesis/`, `settings/`, `financials/`, `compare/`, `dashboard/`.
- `tests/` — 11 suites (**49 tests**).

## Última verificación (2026-12-20)
- `tsc --noEmit`: exit `0`
- `eslint .`: exit `0` (0 errores, 0 warnings)
- `vitest run`: exit `0` (**11 suites / 49 tests**)
- `next build --webpack`: exit `0` (**18/18 rutas**)
- Pruebas en vivo: `TSM` FY 2025 + Q3 2026 TTM (`P/E 24.1x`, `ROIC 33.1%`, `QS 88`), `BABA` (`P/E 11.9x`), `NVDA` (`P/E 28.4x`), `ORCL` (`P/E 21.8x`).

## Trampas conocidas del entorno
1. **PowerShell 5.1**: usar `;` (no `&&`) y `.\node_modules\.bin\<tool>.cmd`.
2. **Next.js 16**: `params`/`searchParams` son `Promise`; envolver `useSearchParams()` en `<Suspense>`.
3. **React 19 ESLint**: evitar `setState` síncrono dentro de `useEffect` (usar `useSyncExternalStore` o `setTimeout(..., 0)`).
4. **Compatibilidad**: `tests/returns.test.ts` espera que `baseMetric: -1` no lance excepción.
5. **Turbopack fonts**: si `next build` falla con `next/font/google queries have exactly one entry`, usar `next build --webpack`.
