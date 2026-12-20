# STATE.md — Snapshot Vivo de Valorae

> Mantener estrictamente **< 80 líneas**. Sobrescribir al cerrar sesión (no apilar historial aquí).

- **Actualizado**: 2026-12-20 (`antigravity`)
- **Fase actual**: **Fase 1 completada y verificada** (FinScope → Valorae)
- **Siguiente hito**: **Fase 2** (`T-201`..`T-205`).
- **Git**: Rama `main` sincronizada con `https://github.com/oscarmatasegura/Valorae`.

## Mapa compacto del código
- `src/types/` — `financial.ts` (periodos, perfiles, EV, SBC, D&A, `filingDate`), `calculator.ts`.
- `src/lib/formatting/numbers.ts` — `formatCompact`, `formatCurrency`, `formatMillions`, `formatPercent`, `formatSignedPercent`, `formatMultiple`.
- `src/lib/financial/` — Motores puros (`decimal.js`): `metrics.ts`, `ttm.ts`, `returns.ts`, `dcf.ts` (incl. `calculateReverseDcf`), `insights.ts` (Scorecard 5 pilares + ProTips), `valuation-history.ts` (point-in-time).
- `src/lib/providers/` — Contrato `FinancialDataProvider`, `mock/` (5 empresas, 10A 2016–2025), `massive/` (`dailyChange`, rango 52s, EV real), `sec/sec-companyfacts.ts` (SBC, D&A, recompras, dividendos, intereses, activos, *restatements*).
- `src/server/services/` — `company-service.ts` (fallback mock), `calculator-preset-service.ts` (soporta Demo + Live).
- `src/app/api/` — `companies/route.ts`, `calculator-preset/route.ts`, `company-dataset/route.ts` (Zod + manejo `429`/`502`).
- `src/app/` — `/dashboard`, `/company/[ticker]`, `/compare`, `/calculators/eps-return`, `/calculators/fcf-return`, `/calculators/dcf`.
- `src/components/` — `layout/` (Sidebar, Topbar, Search, ThemeToggle), `dashboard/watchlist-board.tsx`, `financials/` (Hero/Insights/Explorer/Table), `charts/` (Price, Financial doble eje Y, ChartWall, ValuationBands, Sparkline), `calculators/` (Return, DCF), `compare/`.
- `prisma/` — `schema.prisma` (listo, aún sin `src/server/repositories/` en runtime) y `seed.ts`.
- `tests/` — 6 suites (`metrics`, `returns`, `dcf`, `ttm`, `insights`, `sec-companyfacts`).
- `docs/` — `PRODUCT_ROADMAP.md`, `FINANCIAL_FORMULAS.md`, `ARCHITECTURE.md`, `DATA_PROVIDERS.md`.

## Última verificación (2026-12-20)
- `tsc --noEmit`: exit `0`
- `eslint .`: exit `0` (0 errores, 0 warnings)
- `vitest run`: exit `0` (**6 suites / 26 tests**)
- `next build`: exit `0` (**11/11 rutas**)

## Trampas conocidas del entorno
1. **PowerShell 5.1**: no soporta `&&` ni `||`; usar `;` y comprobar `$LASTEXITCODE`.
2. **`pnpm` fuera de PATH**: invocar `.\node_modules\.bin\<tool>.cmd`.
3. **Next.js 16**: `params` y `searchParams` son `Promise`; envolver en `<Suspense>` todo componente cliente que use `useSearchParams()`.
4. **React 19 ESLint**: regla `react-hooks/set-state-in-effect` prohíbe `setState` síncrono dentro de `useEffect` (usar `setTimeout(..., 0)` para carga async o `useSyncExternalStore` para estado DOM).
5. **Compatibilidad de test**: `tests/returns.test.ts` verifica que `calculateReturnScenario({ ...base, baseMetric: -1 }).exitPrice === -32.2102` (no lanzar error por `baseMetric < 0`).
6. **Env local**: `.env` existe (ignorado por Git); nunca exponer claves con prefijo `NEXT_PUBLIC_`.
