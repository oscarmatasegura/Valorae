# TASKS.md — Tablero Compartido de Tareas

Estados: `TODO` | `IN_PROGRESS (<agente>)` | `REVIEW` | `DONE` | `BLOCKED (<motivo>)`.

## Fase 1 — Base Valorae (Completada)
- [x] `T-101`..`T-106` `DONE` (`antigravity`) Tipos, motores puros, proveedores (`SEC`/`Massive`/`Mock` 10A), tema Dark/Light, Dashboard, Ficha empresa, Calculadoras, Comparador y tests.
- [x] `OPS-01` `DONE` (`antigravity`) Commit inicial y push a `https://github.com/oscarmatasegura/Valorae`.

## Fase 1.5 — Visual Alive, Chart Studio, Simple/Avanzado y Perfil (Completada)
- [x] `T-151` `DONE` (`antigravity`) Paleta viva con colores firma por métrica, sliders táctiles, limpieza de copy defensivo y paleta `Ctrl+K`.
- [x] `T-152` `DONE` (`antigravity`) Gráficas individuales **5A por defecto** con etiquetas de valor, **Chart Studio** combinador libre y exportador **PNG 2x** + Snapshot Card 16:9.
- [x] `T-153` `DONE` (`antigravity`) Calculadoras EPS/FCF/DCF rediseñadas con toggle **Simple / Avanzado**, pestañas de resultado y botón **Guardar como mi Fair Value**.
- [x] `T-154` `DONE` (`antigravity`) **Mi Cartera** (`/portfolio`) con movimientos, P&L realizado/no realizado, dividendos, Fair Values, **Modo Privacidad** y backup JSON.
- [x] `T-155` `DONE` (`antigravity`) **Mis Tesis** (`/theses` + pestaña en empresa) con versiones históricas, pre/post earnings, post-mortem y tests (`portfolio.test.ts`).

## Fase 2 — Persistencia PostgreSQL y Datos Sectoriales
| ID | Estado | Rol / Área | Tarea | Archivos principales |
| :--- | :--- | :--- | :--- | :--- |
| `T-201` | `TODO` | Data & Backend | Conectar `src/server/repositories/` con Prisma/PostgreSQL como sync opcional del store `user-workspace` | `src/server/repositories/*` |
| `T-204` | `TODO` | UI + Backend | KPIs personalizados por empresa/sector (SaaS/ARR, Cloud/RPO, Semis/Backlog, Banca/ROE) | `src/components/kpis/*`, `src/types/kpis.ts` |

## Fase 3 — Datos Externos, CSV e IA Crítica
| ID | Estado | Rol / Área | Tarea | Archivos principales |
| :--- | :--- | :--- | :--- | :--- |
| `T-301` | `TODO` | Data | Importador guiado CSV (`templates/*.csv`) para consenso y globales | `src/components/import/*`, `src/lib/import/*` |
| `T-302` | `TODO` | Data | Adaptador opcional (FMP / EODHD) detrás de `FinancialDataProvider` | `src/lib/providers/external/*` |
- [x] `T-303` `DONE` (`antigravity`) **Auditor IA de Tesis (Gemini)** server-side (`POST /api/assistant/thesis-review` + `GET /api/assistant/status`), dossier verificado, Zod/JSON Schema y UI en `ThesisEditor`.
- [x] `T-205` `DONE` (`antigravity`) **Perfil rediseñado (`/portfolio`)** (KPIs izq. + Posiciones dcha. + Fair Values/MoS + Movimientos + Tesis) y **`/settings`** (pesos Scorecard, objetivo, WACC, MoS, horizonte, modelo Gemini).
