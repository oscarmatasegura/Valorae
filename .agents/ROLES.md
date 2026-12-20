# ROLES.md — Roles y Propiedad de Archivos (Trabajo en Paralelo)

Asigna un rol distinto a cada agente para evitar conflictos de edición simultánea.

| Rol | Propiedad exclusiva de rutas | Responsabilidad |
| :--- | :--- | :--- |
| **Planner / Coordinator** | `AGENTS.md`, `CLAUDE.md`, `.agents/*`, `docs/*` | Priorizar tareas, validar ADRs y revisar handoffs |
| **Financial Engine** | `src/lib/financial/*`, `src/lib/formatting/*`, `tests/*.test.ts` | Fórmulas puras con `decimal.js`, sin React ni DB |
| **Data & Backend** | `src/lib/providers/*`, `src/server/*`, `src/app/api/*`, `prisma/*` | Adaptadores externos, repositorios, validación Zod |
| **UI & Visuals** | `src/app/**` (excepto `api/`), `src/components/*`, `src/types/*` | Experiencia visual, gráficos Recharts, modo dark/light |
| **QA / Reviewer** | Solo lectura + `tests/*` | Revisar regresiones, ejecutar `tsc`/`eslint`/`vitest`/`next build` |

> Si una tarea cruza dos carpetas (p. ej. `UI + Backend`), un solo agente la reclama y avisa en `.agents/TASKS.md` antes de editar.

## Plantilla rápida para invocar otro agente (p. ej. Claude Code)
Copia y pega este prompt para sincronizar tokens al mínimo:

```text
Lee AGENTS.md, .agents/STATE.md, .agents/TASKS.md y la primera entrada de .agents/HANDOFF.md.
Toma la tarea T-20X (márcala IN_PROGRESS (claude) en .agents/TASKS.md) respetando .agents/ROLES.md.
Al terminar ejecuta tsc, eslint y vitest, actualiza STATE.md/TASKS.md y añade tu handoff (máx. 6 líneas).
```
