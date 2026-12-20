# DECISIONS.md — Decisiones de Arquitectura (ADRs compactos)

No revertir sin aprobación explícita del usuario.

- **ADR-001 (Marca e idioma)**: La app se llama **Valorae** y toda la UI está en **español**, conservando siglas financieras estándar (`P/E`, `FCF`, `ROIC`, `CAGR`, `TTM`, `NTM`, `SBC`, `WACC`, `DCF`).
- **ADR-002 (Tema por defecto)**: **Modo Oscuro** por defecto (`valorae-theme` en `localStorage`); toggle con `useSyncExternalStore`.
- **ADR-003 (Rigor de datos)**: `null` significa dato ausente (`—`/`N/M`), nunca `0`. Quality Scorecard y Señales Valorae son deterministas en `src/lib/financial/insights.ts`.
- **ADR-004 (Proveedores y calculadoras)**: Híbrido `Massive + SEC EDGAR XBRL` + fallback `Mock` (10A). Calculadoras soportan Demo, Live y Manual.
- **ADR-005 (Metodología GARP)**: Rentabilidad objetivo por defecto **`15%`** anual. En modo por acción sin ajuste extra, recompras van en crecimiento EPS/FCF; en modo Avanzado existe ajuste explícito opcional (`applyShareChangeInPerShareMode`).
- **ADR-006 (Coordinación multiagente)**: `AGENTS.md` + `CLAUDE.md` + `.agents/*` con topes estrictos de líneas para minimizar tokens.
- **ADR-007 (UX Viva, 5A y Perfil local)**: Gráficas individuales con horizonte **`5A` por defecto** + Chart Studio + exportación PNG 2x nativa; calculadoras con modo **`Simple` por defecto** vs **`Avanzado`** y resultados en pestañas; Cartera, Fair Values y Tesis persistidos en `localStorage` (`valorae-workspace-v1`) con modo privacidad y backup JSON. Copy UI limpio sin mensajes defensivos de "sin IA/API".
