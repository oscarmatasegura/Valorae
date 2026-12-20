# DECISIONS.md — Decisiones de Arquitectura (ADRs compactos)

No revertir sin aprobación explícita del usuario.

- **ADR-001 (Marca e idioma)**: La app se llama **Valorae** y toda la UI está en **español**, conservando siglas financieras estándar (`P/E`, `FCF`, `ROIC`, `CAGR`, `TTM`, `NTM`, `SBC`, `WACC`, `DCF`).
- **ADR-002 (Tema por defecto)**: **Modo Oscuro** por defecto con clase `.dark` en `<html>` y clave `valorae-theme` en `localStorage`; toggle con `useSyncExternalStore` para evitar errores de hidratación y ESLint en React 19.
- **ADR-003 (Rigor de datos y ProTips)**: `null` significa dato ausente (`—`/`N/M`), nunca `0`. El Quality Scorecard y las alertas "Lo más impactante" son **100% deterministas** en `src/lib/financial/insights.ts` (coste $0, sin IA).
- **ADR-004 (Proveedores y calculadoras)**: Híbrido `Massive + SEC EDGAR XBRL` para datos reales EE. UU. y fallback `Mock` (10 años). Las calculadoras soportan empresas **Demo**, **Live** y **Manual** para funcionar sin API key.
- **ADR-005 (Metodología GARP)**: Rentabilidad objetivo por defecto **`15%`** anual. En modo por acción, el efecto de recompras va incluido en el crecimiento de EPS/FCF por acción (sin doble conteo).
- **ADR-006 (Coordinación multiagente)**: `AGENTS.md` (raíz universal) + `CLAUDE.md` (puntero) + `.agents/{STATE,TASKS,DECISIONS,ROLES,HANDOFF}.md` con topes de líneas para minimizar el consumo de tokens entre Antigravity, Claude Code y otros agentes.
