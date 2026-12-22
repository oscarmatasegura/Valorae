# HANDOFF.md — Registro de Relevos (Máx. 5 entradas)

Añadir nuevas entradas **arriba** (máx. 6 líneas por entrada). Eliminar la 6ª para mantener el contexto pequeño.

---

## 2026-12-22 · antigravity · README bilingüe renovado + capturas actualizadas
- Hecho: `README.md` y `README.es.md` actualizados con badges (CI, 103 tests, stack), *Engineering highlights*, Quick Start multiplataforma (macOS/Linux + PowerShell), ruta directa `/lab`, y paso `04` con **contraste SEC (`theses.png`)** y **Mi Cartera (`portfolio.png`)**; regeneradas `company.png`, `dcf.png` y `research.png` sin indicador dev de Next.js.
- Verificado: `ALL_LINKS_OK` · `tsc 0` · `eslint 0` · `vitest 27/27 (103 tests)`.

## 2026-12-21 · antigravity · Valoración justa para Growth CapEx + aceleración 12M vs 3A
- Hecho: `src/lib/financial/insights.ts` incorpora `Owner Earnings / EV` (`OCF − D&A`) o `FCF normalizado / EV` en la nota de Valoración solo cuando `ROIC med. 5A ≥ 15%`, OCF sano y CapEx alto (sin tocar el FCF reportado), añade `Forward P/E (NTM/FY1)` del consenso y suma el subindicador **Aceleración ingresos (12M vs 3A)** proporcional a la desviación (+ highlight si `≥ +3 pp` y aviso de fase de reinversión intensa).
- Verificado: `tsc 0` · `eslint 0` · `vitest 27/27 (103 tests)` · scores en vivo revisados en `META` (72/82), `GOOGL` (53/95), `ORCL` (46/63), `NVDA` (86/80).

## 2026-12-21 · antigravity · SEC generalista, calibración SBC y cartera IA endurecida
- Hecho: `filing-evidence.ts` bilingüe agnóstico de empresa (cláusulas, glosario ES→EN, entidades priorizadas, anti-boilerplate, *round-robin* 12 extractos); `verification.ts` con equivalencias de acrónimos (`CapEx`/`RPO`/`OCI`/`FCF`/`DAP`/`GPU`/`ASIC`), explicaciones deterministas al degradar y *split* atómico; `insights.ts`+`thesis-audit.ts` calibran SBC (sin falsa alarma si recompras compensan y `SBC/OCF < 20%`); `portfolio-audit.ts`+`portfolio-review` con `TTM`, seguridad PII/inyección, timeout/retry 503 y `verifyPortfolioAudit`; `rate-limit.ts` `100/h` en dev (`20/h` en prod).
- Verificado: `tsc 0` · `eslint 0` · `vitest 27/27 (100 tests)` · live `META`/`GOOGL`/`ORCL`/`NVDA`/`MSFT` y `portfolio-review` (`passed: true`, PII redactada, 0 falsas alertas SBC).

## 2026-12-21 · antigravity · Limpieza de UI, Markdown y verificación SEC
- Hecho: `verification.ts` con matching normalizado (tablas `|`, mayúsculas, comillas tipográficas, ventana deslizante, estricto en cifras); `filing-evidence.ts` prioriza narrativa vs tablas; nuevo `MarkdownContent` seguro (sin `dangerouslySetInnerHTML`) aplicado en `/research`; cabecera limpia y secciones **Comparar 10-K** en español; eliminado **Modo desarrollador** de `/settings`, sidebar y `Ctrl+K` (`/lab` accesible solo por URL directa); eliminadas menciones visibles a `Gemini`/`Auditor IA` en UI y mensajes HTTP.
- Verificado: `tsc 0` · `eslint 0` · `vitest 27/27 (96 tests)` · `next build --webpack 34/34` · live `GOOGL` (`passed: true`, `downgradedClaims: 0`, `issues: []`) · `/lab` HTTP `200`.

## 2026-12-21 · antigravity · Fix claims compuestos + default ejemplo real (`c87844d`)
- Hecho: `resolveFilingQuote` separado de `relevantQuote` para devolver `irrelevant_evidence` con guía de separación; `INITIAL_WORKSPACE` con `REAL_SAMPLE_WORKSPACE` por defecto.
- Verificado: `tsc 0` · `eslint 0` · `vitest 26/26 (94 tests)` · push `c87844d` a `VeriCap`.
