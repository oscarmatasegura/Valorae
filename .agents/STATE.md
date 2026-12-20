# STATE.md — Snapshot Vivo de Valorae

> Mantener estrictamente **< 80 líneas**. Sobrescribir al cerrar sesión (no apilar historial aquí).

- **Actualizado**: 2026-12-20 (`antigravity`)
- **Fase actual**: **Auditor IA de Tesis con Gemini 3.5 Flash-Lite validado en vivo**
- **Siguiente hito**: Persistencia PostgreSQL (`T-201`), KPIs sectoriales (`T-204`) o importador CSV (`T-301`).
- **Git**: Rama `main` sincronizada con `https://github.com/oscarmatasegura/Valorae`.

## Mapa compacto del código
- `src/types/` — `financial.ts`, `calculator.ts`.
- `src/lib/formatting/numbers.ts` — sin `K`: millones enteros (`$7,000 M`) y `T` para trillions (`$3.42T`).
- `src/lib/financial/` — `metrics.ts` (incl. `returnOnAverageInvestedCapital`, `fcfExSbcConversion`, `fcfYieldOnEv`), `ttm.ts`, `returns.ts`, `dcf.ts`, `insights.ts` (Quality Scorecard v2 separado de Valoración), `valuation-history.ts`, `portfolio.ts`.
- `src/lib/ai/thesis-audit.ts` — Dossier financiero compacto, prompt grounded anti-alucinación, `extractGeminiJsonText` (filtra `thought: true` y code fences) y esquemas Zod/JSON para Gemini 3.x.
- `src/lib/storage/user-workspace.ts` — Store reactivo `localStorage` (`valorae-workspace-v1`) con `settings` (objetivo anual, WACC, MoS, horizonte, pesos Scorecard, modelo IA migrado a `gemini-3.5-flash-lite`), backup JSON y auditorías.
- `src/lib/export/chart-png.ts` — Exportador nativo SVG → Canvas PNG 2x y Snapshot Card 16:9.
- `src/lib/providers/` — `mock/` (5 empresas, 10A), `massive/`, `sec/sec-companyfacts.ts`.
- `src/server/services/` — `company-service.ts`, `calculator-preset-service.ts`.
- `src/app/` — `/dashboard`, `/company/[ticker]`, `/compare`, `/portfolio`, `/theses`, `/settings`, `/calculators/{eps-return,fcf-return,dcf}`, `/api/{companies,calculator-preset,company-dataset,assistant/status,assistant/thesis-review}`.
- `src/components/` — `layout/`, `charts/`, `calculators/`, `portfolio/`, `thesis/`, `settings/`, `financials/`, `compare/`, `dashboard/`.
- `tests/` — 9 suites (**43 tests**).

## Última verificación (2026-12-20)
- `tsc --noEmit`: exit `0`
- `eslint .`: exit `0` (0 errores, 0 warnings)
- `vitest run`: exit `0` (**9 suites / 43 tests**)
- `next build`: exit `0` (**16/16 rutas**)
- Prueba en vivo: `/api/assistant/status` (`configured: true`, `gemini-3.5-flash-lite`) y `POST /api/assistant/thesis-review` (HTTP `200`).

## Trampas conocidas del entorno
1. **PowerShell 5.1**: usar `;` (no `&&`) y `.\node_modules\.bin\<tool>.cmd`.
2. **Next.js 16**: `params`/`searchParams` son `Promise`; envolver `useSearchParams()` en `<Suspense>`.
3. **React 19 ESLint**: evitar `setState` síncrono dentro de `useEffect` (usar `useSyncExternalStore` o `setTimeout(..., 0)`).
4. **Compatibilidad**: `tests/returns.test.ts` espera que `baseMetric: -1` no lance excepción.
