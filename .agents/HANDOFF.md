# HANDOFF.md — Registro de Relevos (Máx. 5 entradas)

Añadir nuevas entradas **arriba** (máx. 6 líneas por entrada). Eliminar la 6ª para mantener el contexto pequeño.

---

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
