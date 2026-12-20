# DECISIONS.md — Decisiones de Arquitectura (ADRs compactos)

No revertir sin aprobación explícita del usuario.

- **ADR-001 (Marca e idioma)**: La app se llama **VeriCap** y toda la UI permite **ES (predeterminado) e inglés** a petición expresa del usuario, conservando siglas financieras estándar (`P/E`, `FCF`, `ROIC`, `CAGR`, `TTM`, `NTM`, `SBC`, `WACC`, `DCF`).
- **ADR-002 (Tema por defecto)**: **Modo Oscuro** por defecto (`vericap-theme` en `localStorage`); toggle con `useSyncExternalStore`.
- **ADR-003 (Rigor de datos)**: `null` significa dato ausente (`—`/`N/M`), nunca `0`. Quality Scorecard y Señales VeriCap son deterministas en `src/lib/financial/insights.ts`.
- **ADR-004 (Proveedores y calculadoras)**: Híbrido `Massive + SEC EDGAR XBRL` + fallback `Mock` (10A). Calculadoras soportan Demo, Live y Manual.
- **ADR-005 (Metodología GARP)**: Rentabilidad objetivo por defecto **`15%`** anual. En modo por acción sin ajuste extra, recompras van en crecimiento EPS/FCF; en modo Avanzado existe ajuste explícito opcional (`applyShareChangeInPerShareMode`).
- **ADR-006 (Coordinación multiagente)**: `AGENTS.md` + `CLAUDE.md` + `.agents/*` con topes estrictos de líneas para minimizar tokens.
- **ADR-007 (UX Viva, 5A y Perfil local)**: Gráficas individuales con horizonte **`5A` por defecto** + Chart Studio + exportación PNG 2x nativa; calculadoras con modo **`Simple` por defecto** vs **`Avanzado`** y resultados en pestañas; Cartera, Fair Values y Tesis persistidos en `localStorage` (`vericap-workspace-v1`) con modo privacidad y backup JSON. Copy UI limpio sin mensajes defensivos de "sin IA/API".
- **ADR-008 (Quality Scorecard v2 y formato numérico)**: **Calidad del negocio** (Rentabilidad/Moat 35%, Crecimiento/Consistencia 25%, Asignación Capital 20%, Salud Financiera 20%; medianas 5A, IC medio, FCF ex-SBC, penalización `0` explícita a pérdidas con deuda/SBC con FCF ≤ 0) queda **estrictamente separada** del **Score de Valoración** (FCF/EV, EV/EBIT, PEG real con EPS, Reverse DCF). Formateo sin `K`: millones enteros (`$7,000 M`) y `T` para trillions (`$3.42T`).
- **ADR-009 (Perfil, Settings y Auditor Gemini Grounded)**: `/portfolio` muestra KPIs ponderados + Donut a la izquierda y posiciones con peso/retorno a la derecha; `/settings` personaliza pesos del Scorecard, hurdle rate, WACC, MoS, horizonte y modelo IA en `localStorage`. El auditor de tesis (`POST /api/assistant/thesis-review`) usa Gemini REST server-side con `x-goog-api-key`, salida JSON estructurada validada con Zod y dossier numérico estricto anti-alucinación.
