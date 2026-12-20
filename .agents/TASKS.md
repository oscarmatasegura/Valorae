# TASKS.md — Tablero Compartido de Tareas

Estados: `TODO` | `IN_PROGRESS (<agente>)` | `REVIEW` | `DONE` | `BLOCKED (<motivo>)`.
Antes de editar, cambia el estado de tu tarea para evitar colisiones con otro agente.

## Fase 1 — Base Valorae (Completada)
- [x] `T-101` `DONE` (`antigravity`) Tipos, formateo y motores puros (`metrics`, `ttm`, `returns`, `dcf`, `insights`, `valuation-history`).
- [x] `T-102` `DONE` (`antigravity`) Proveedores (`SEC XBRL` ampliado, `Massive` EV/52s, `Mock` 10A) y APIs con manejo `429`/`502`.
- [x] `T-103` `DONE` (`antigravity`) Rediseño visual Valorae: Dark default + Light toggle, `Plus Jakarta Sans` + `JetBrains Mono`, UI español.
- [x] `T-104` `DONE` (`antigravity`) Dashboard Watchlist Inteligente + Ficha empresa (Resumen, Scorecard, ProTips, Chart Wall, Bandas P/E-P/FCF, Tabla CSV).
- [x] `T-105` `DONE` (`antigravity`) Calculadoras EPS/FCF (año a año, atribución, inverso, estrés, demo/live/manual) + DCF/Reverse DCF + Comparador.
- [x] `T-106` `DONE` (`antigravity`) Tests (26/26), docs (`README.md`, `PRODUCT_ROADMAP.md`, `FINANCIAL_FORMULAS.md`) y build verde.

## Fase 2 — Persistencia, Tesis y Seguimiento
| ID | Estado | Rol / Área | Tarea | Archivos principales |
| :--- | :--- | :--- | :--- | :--- |
| `T-201` | `TODO` | Data & Backend | Capa `src/server/repositories/` con Prisma/PostgreSQL + fallback automático a `localStorage` en modo sin DB | `src/server/repositories/*`, `src/lib/storage/*` |
| `T-202` | `TODO` | UI + Backend | Pestaña "Tesis, Moat y Diario versionado" en `/company/[ticker]` con snapshots históricos comparables | `src/components/thesis/*`, `src/components/financials/company-explorer.tsx` |
| `T-203` | `TODO` | UI + Backend | Módulo pre/post Earnings (fecha, consenso manual, líneas rojas, beat/miss, cambios en tesis) | `src/components/earnings/*`, `src/app/api/earnings/*` |
| `T-204` | `TODO` | UI + Backend | KPIs personalizados por empresa/sector (SaaS/ARR, Cloud/RPO, Semis/Backlog, Banca/ROE) con gráfica | `src/components/kpis/*`, `src/types/kpis.ts` |
| `T-205` | `TODO` | UI + Backend | Watchlist persistente editable (añadir/quitar tickers, precio objetivo, alertas MoS, guardar escenarios) | `src/components/dashboard/watchlist-board.tsx`, `src/app/api/watchlist/*` |

## Fase 3 — Datos Externos, CSV e IA Crítica
| ID | Estado | Rol / Área | Tarea | Archivos principales |
| :--- | :--- | :--- | :--- | :--- |
| `T-301` | `TODO` | Data | Importador guiado CSV (`templates/*.csv`) para consenso, guidance y empresas internacionales | `src/components/import/*`, `src/lib/import/*` |
| `T-302` | `TODO` | Data | Adaptador opcional (FMP / EODHD) detrás de `FinancialDataProvider` para estimaciones y globales | `src/lib/providers/external/*` |
| `T-303` | `TODO` | AI + Backend | Analista IA crítico BYOK con citas obligatorias y llamadas deterministas a `src/lib/financial/` | `src/app/api/assistant/*`, `src/components/assistant/*` |

## Pendientes operativos
- [x] `OPS-01` `DONE` (`antigravity`) Commit inicial limpio y `git push` a `https://github.com/oscarmatasegura/Valorae`.
