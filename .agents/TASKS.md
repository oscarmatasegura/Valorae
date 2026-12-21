# TASKS.md — Tablero Compartido de Tareas

Estados: `TODO` | `IN_PROGRESS (<agente>)` | `REVIEW` | `DONE` | `BLOCKED (<motivo>)`.

## Fase 1 — Base VeriCap (Completada)
- [x] `T-101`..`T-106` `DONE` (`antigravity`) Tipos, motores puros, proveedores (`SEC`/`Massive`/`Mock` 10A), tema Dark/Light, Dashboard, Ficha empresa, Calculadoras, Comparador y tests.
- [x] `OPS-01` `DONE` (`antigravity`) Commit inicial y push a `https://github.com/oscarmatasegura/VeriCap`.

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

## VeriCap 2.0 — AI-Powered Equity Research Platform
Estados extra: `IMPLEMENTED_PENDING_EXTERNAL_VALIDATION` | `PARTIAL`.

| ID | Estado | Fase | Tarea |
| :--- | :--- | :--- | :--- |
| `V2-00` | `DONE` | Fase 0 | Auditoría financiera (look-ahead bias `valuation-history.ts`, consistencia `returns.ts`) y UI (favicon, dashboard) |
| `V2-01` | `DONE` | Fase 1 | Financial Data Trust Layer (`FinancialEvidence`, linaje, diagnóstico determinista y drawer **Ver origen del dato**) |
| `V2-02` | `DONE` | Fase 2 | Motor de IA verificable (`evidenceIds`, verificación semántica + 1 reintento, defensas prompt-injection/PII, preview datos) |
| `V2-03` | `IMPLEMENTED_PENDING_EXTERNAL_VALIDATION` | Fase 3 | Persistencia PostgreSQL + Prisma + pgvector (`docker-compose.yml`, `PrismaDocumentStore` lazy, repositorios intercambiables) |
| `V2-04` | `DONE` | Fase 4 | RAG sobre documentos SEC EDGAR (`10-K`/`10-Q`/`8-K`/`20-F`, chunking estructural, embeddings, búsqueda híbrida + RRF, `/research`) |
| `V2-05` | `DONE` | Fase 5 | AI Financial Research Agent con **Function Calling nativo de Gemini**, 14 herramientas Zod y fallback determinista |
| `V2-06` | `DONE` | Fase 6 | Seguimiento inteligente de tesis (**Salud de la tesis**, motor determinista `rules-engine.ts`, `/alerts` y aprobación explícita) |
| `V2-07` | `DONE` | Fase 7 | AI Evaluation Lab (dataset 100 casos dev/eval, métricas IR/LLM, estrategias A–G, CLI `eval:*`, `/lab` con dev toggle) |
| `V2-08` | `DONE` | Fase 8 | Observabilidad estructurada (`requestId`, latencia p50/p95, tokens, coste, `/api/observability/summary`, `RateLimitStore`) |
| `V2-09` | `DONE` | Fase 9 | Product Design & Navegación (`Investigación IA` en ficha y `Ctrl+K`, `/alerts`, `/lab` dev toggle en `/settings`) |
| `V2-10` | `DONE` | Fase 10 | Testing (26 suites / 93 tests incl. integración API + Prisma mock), `test:coverage` y CI `.github/workflows/ci.yml` |
| `V2-11` | `DONE` | Fase 11 | Documentación (`README.md`/`README.es.md` ampliados, 8 guías en `docs/*.md`, guía privada entrevista + 3 CVs EN) |
| `V2-12` | `DONE` | Fase 12 | Preparación despliegue (`/api/health` sin secretos, `env.ts` Zod, `.env.example` completo, `docs/deployment.md`) |
| `V2-13` | `DONE` | Fase 13 | Auditoría final independiente: smoke test 13/13 HTTP 200, verificación completa y cierre sin `git push` |
| `V2-11a` | `DONE` | Fase 11 | README visual bilingüe y capturas en docs/screenshots |
| V2-11b | DONE | Fase 11 | Capturas de empresas reales |
| I18N | DONE | UI | ES/EN solicitado, src y capturas docs |
| VC-AUD | DONE | Storage + IA + UI | Ejemplo por defecto y cobertura de evidencias |
| VC-LIVE | BLOCKED (cuota diaria de Gemini)  | QA + IA | Verificar Gemini Flash 3.5 y publicar si pasa |
