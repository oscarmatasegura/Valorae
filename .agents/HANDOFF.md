# HANDOFF.md — Registro de Relevos (Máx. 5 entradas)

Añadir nuevas entradas **arriba** (máx. 6 líneas por entrada). Eliminar la 6ª para mantener el contexto pequeño.

---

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

## 2026-12-20 · antigravity · T-151..T-155
- Hecho: Revival visual (colores firma, sliders, `Ctrl+K`, copy limpio), gráficas individuales **5A por defecto** + Chart Studio + exportador PNG 2x + Snapshot 16:9, calculadoras EPS/FCF/DCF **Simple / Avanzado** en pestañas con "Guardar Fair Value", **Mi Cartera** (`/portfolio` con movimientos, P&L y modo privacidad) y **Mis Tesis** (`/theses` + pestaña en empresa).
- Verificado: `tsc 0` · `eslint 0` · `vitest 7/7 (30 tests)` · `next build`.
- Bloqueos / Notas: Ninguno. Repo en `main` (`https://github.com/oscarmatasegura/Valorae`).
- Siguiente paso: Conectar sync opcional PostgreSQL (`T-201`), KPIs sectoriales (`T-204`) o importador CSV (`T-301`).

## 2026-12-20 · antigravity · T-101..T-106 + OPS-01
- Hecho: Fase 1 completa (FinScope → Valorae, UI español Dark/Light, motores `metrics/ttm/returns/dcf/insights/valuation-history`, SEC XBRL ampliado, Massive EV/52s, Demo 10A, Chart Wall, Bandas históricas, Calculadoras, Comparador) y push inicial a GitHub.
- Verificado: `tsc 0` · `eslint 0` · `vitest 6/6 (26 tests)` · `next build 11/11 rutas`.
- Bloqueos / Notas: Ninguno.
- Siguiente paso: Mejora visual y perfil inversor (`T-151`..`T-155`).
