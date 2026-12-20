# STATE.md — Snapshot Vivo de Valorae

> Mantener estrictamente **< 80 líneas**. Sobrescribir al cerrar sesión (no apilar historial aquí).

- **Actualizado**: 2026-12-20 (`antigravity`)
- **Fase actual**: **Auditoría P0 + P1 + P2 completada (Q4 no-calendario fix, UX real, CSV S&P 500, cabeceras seguridad)**
- **Siguiente hito**: Despliegue en Vercel y/o capturas visuales para `README.md`.
- **Git**: Rama `main` sincronizada con `https://github.com/oscarmatasegura/Valorae`.

## Mapa compacto del código
- `src/types/` — `financial.ts` (incl. `AnalystConsensus`, `AnalystEstimatePeriod`), `calculator.ts`.
- `src/lib/data/` — `sp500.json` (503 empresas sin BOM) y `sp500.ts`.
- `src/lib/formatting/numbers.ts` — sin `K`: millones enteros (`$7,000 M`) y `T` para trillions (`$3.42T`).
- `src/lib/financial/` — `metrics.ts`, `ttm.ts`, `returns.ts`, `dcf.ts`, `insights.ts` (fallback granular FCF anual), `valuation-history.ts`, `portfolio.ts`.
- `src/lib/ai/` — `thesis-audit.ts`, `portfolio-audit.ts` (dossiers precalculados incl. `consensus` + esquemas Zod/JSON).
- `src/lib/server/rate-limit.ts` — Rate limiter deslizante por IP y presupuesto diario global para Gemini.
- `src/lib/storage/user-workspace.ts` — Store `localStorage` (`valorae-workspace-v1`) con `settings`, `lastPortfolioAudit` y preset `REAL_SAMPLE_WORKSPACE`.
- `src/lib/export/chart-png.ts` — Exportador nativo SVG → Canvas PNG 2x y Snapshot Card 16:9.
- `src/lib/providers/` — `live/{sec-yahoo-provider,yahoo-fundamentals,yahoo-estimates}.ts`, `sec/sec-companyfacts.ts` (ventana fecha Q4 no-calendario), `massive/`, `mock/`.
- `src/server/services/` — `company-service.ts` (*in-flight* coalescing), `calculator-preset-service.ts`.
- `src/app/` — `/dashboard`, `/estimates`, `/company/[ticker]`, `/compare`, `/portfolio`, `/theses`, `/settings`, `/calculators/*`, `/api/*`.
- `next.config.ts` — Cabeceras de seguridad HTTP (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`).
- `tests/` — 13 suites (**55 tests**).

## Última verificación (2026-12-20)
- `tsc --noEmit`: exit `0`
- `eslint .`: exit `0` (0 errores, 0 warnings)
- `vitest run`: exit `0` (**13 suites / 55 tests**)
- `next build --webpack`: exit `0` (**21/21 rutas**)
- Pruebas en vivo: `NVDA Q4 2026` (`rev $68,127 M`, `FCF Yield/EV 4.35%`, `Rev. DCF 13.8%`, `QS 88`), `ORCL Q2 2027` (`FCF -$24,418 M`, `FCF Yield/EV -11.6%`), cabeceras HTTP de seguridad activas.

## Trampas conocidas del entorno
1. **PowerShell 5.1**: usar `;` (no `&&`) y `.\node_modules\.bin\<tool>.cmd`.
2. **Next.js 16**: `params`/`searchParams` son `Promise`; envolver `useSearchParams()` en `<Suspense>`.
3. **React 19 ESLint**: evitar `setState` síncrono dentro de `useEffect` (usar `useSyncExternalStore` o `setTimeout(..., 0)`).
4. **Compatibilidad**: `tests/returns.test.ts` espera que `baseMetric: -1` no lance excepción.
5. **Turbopack fonts**: si `next build` falla con `next/font/google queries have exactly one entry`, usar `next build --webpack`.
