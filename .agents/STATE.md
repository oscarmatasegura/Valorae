# STATE.md — Snapshot Vivo de Valorae

> Mantener estrictamente **< 80 líneas**. Sobrescribir al cerrar sesión (no apilar historial aquí).

- **Actualizado**: 2026-12-20 (`antigravity`)
- **Fase actual**: **Revival Visual + Chart Studio + Simple/Avanzado + Cartera/Tesis completados**
- **Siguiente hito**: Persistencia PostgreSQL (`T-201`), importador CSV (`T-301`) o revisión IA BYOK (`T-303`).
- **Git**: Rama `main` sincronizada con `https://github.com/oscarmatasegura/Valorae`.

## Mapa compacto del código
- `src/types/` — `financial.ts`, `calculator.ts`.
- `src/lib/formatting/numbers.ts` — formateo compacto, divisa, porcentaje con signo y múltiplos.
- `src/lib/financial/` — `metrics.ts`, `ttm.ts`, `returns.ts` (incl. recompras opcionales en modo EPS), `dcf.ts` (incl. Reverse DCF), `insights.ts`, `valuation-history.ts`, `portfolio.ts` (posiciones, P&L realizado/no realizado, dividendos, Fair Value).
- `src/lib/storage/user-workspace.ts` — Store reactivo `localStorage` (`valorae-workspace-v1`) con `useSyncExternalStore`, backup JSON y modo privacidad.
- `src/lib/export/chart-png.ts` — Exportador nativo SVG → Canvas PNG 2x y Snapshot Card 16:9.
- `src/lib/providers/` — `mock/` (5 empresas, 10A), `massive/`, `sec/sec-companyfacts.ts`.
- `src/server/services/` — `company-service.ts`, `calculator-preset-service.ts`.
- `src/app/` — `/dashboard`, `/company/[ticker]`, `/compare`, `/portfolio`, `/theses`, `/calculators/{eps-return,fcf-return,dcf}`, `/api/{companies,calculator-preset,company-dataset}`.
- `src/components/` — `layout/` (incl. `command-palette.tsx` `Ctrl+K`), `charts/` (`metric-bar-card.tsx`, `chart-studio.tsx`, `chart-export-modal.tsx`, `chart-wall.tsx` 5A default), `calculators/` (modos `Simple`/`Avanzado` + pestañas), `portfolio/`, `thesis/`, `financials/`, `compare/`, `dashboard/`.
- `tests/` — 7 suites (**30 tests**).

## Última verificación (2026-12-20)
- `tsc --noEmit`: exit `0`
- `eslint .`: exit `0` (0 errores, 0 warnings)
- `vitest run`: exit `0` (**7 suites / 30 tests**)
- `next build`: exit `0`

## Trampas conocidas del entorno
1. **PowerShell 5.1**: usar `;` (no `&&`) y `.\node_modules\.bin\<tool>.cmd`.
2. **Next.js 16**: `params`/`searchParams` son `Promise`; envolver `useSearchParams()` en `<Suspense>`.
3. **React 19 ESLint**: evitar `setState` síncrono dentro de `useEffect` (usar `useSyncExternalStore` o `setTimeout(..., 0)`).
4. **Compatibilidad**: `tests/returns.test.ts` espera que `baseMetric: -1` no lance excepción.
