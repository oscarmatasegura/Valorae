# HANDOFF.md — Registro de Relevos (Máx. 5 entradas)

Añadir nuevas entradas **arriba** (máx. 6 líneas por entrada). Eliminar la 6ª para mantener el contexto pequeño.

---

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

## 2026-12-20 · antigravity · Perfil + Settings + Auditor Gemini
- Hecho: Rediseñado `/portfolio` (KPIs ponderados + Donut Empresa/Sector/Tipo a la izq., Posiciones con peso/retorno a la dcha., pestañas Fair Values y MoS / Movimientos / Tesis). Creado `/settings` (objetivo anual, WACC, MoS, horizonte, etiquetas, privacidad, pesos Scorecard con 4 presets, modelo IA y backup JSON) conectado en tiempo real. Implementado **Auditor IA de Tesis con Gemini** (`src/lib/ai/thesis-audit.ts`, `/api/assistant/{status,thesis-review}`, UI en `ThesisEditor`).
- Verificado: `tsc 0` · `eslint 0` · `vitest 9/9 (42 tests)` · `next build 16/16 rutas`.
- Bloqueos / Notas: Añadir `GEMINI_API_KEY` (y opcionalmente `GEMINI_MODEL`) en `.env` local para probar el auditor en vivo.
- Siguiente paso: Conectar sync opcional PostgreSQL (`T-201`), KPIs sectoriales (`T-204`) o importador CSV (`T-301`).

## 2026-12-20 · antigravity · Fix duplicate SEC keys
- Hecho: Corregido `sec-companyfacts.ts`: `id` ahora usa `sec-${anchor.end}-${mode}` (y `sec-derived-${year.periodEnd}-q4`) evitando colisiones React cuando un mismo 10-K (`accn`) reporta varios años comparativos; `uniqueAnchors` conserva el primer `filed` (*point-in-time*) y `fiscalYear` evita copiar el `fy` del filing posterior.
- Verificado: `tsc 0` · `eslint 0` · `vitest 8/8 (37 tests)` · `next build`.
- Bloqueos / Notas: Ninguno. Pusheado en `main`.
- Siguiente paso: Conectar sync opcional PostgreSQL (`T-201`), KPIs sectoriales (`T-204`) o importador CSV (`T-301`).

## 2026-12-20 · antigravity · Scorecard v2 + Formato M/T
- Hecho: Quality Scorecard v2 separado en **Calidad del Negocio** (4 pilares ponderados 35/25/20/20, medianas 5A, ROIC sobre IC medio, FCF ex-SBC, penalización `0` real en estados negativos) vs **Score Valoración** independiente (FCF/EV, EV/EBIT, PEG con EPS, Reverse DCF 5A). Formateo sin `K`: millones enteros (`$7,000 M`) y `T` para trillions (`$3.42T`).
- Verificado: `tsc 0` · `eslint 0` · `vitest 8/8 (36 tests)` · `next build`.
- Bloqueos / Notas: Ninguno. Fix de `undefined !== null` en `insights.ts` detectado por test.
- Siguiente paso: Conectar sync opcional PostgreSQL (`T-201`), KPIs sectoriales (`T-204`) o importador CSV (`T-301`).
