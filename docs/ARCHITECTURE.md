# Arquitectura de FinScope

FinScope es un monolito modular construido con Next.js. La aplicación separa la
presentación, el dominio financiero, el acceso a datos y los adaptadores de
proveedores, pero se despliega como una sola unidad.

## Primera versión funcional

La primera versión incluye:

- dashboard compacto con empresas demo y alertas de calidad;
- búsqueda global sobre un proveedor mock;
- ficha de empresa con periodos anual, trimestral y TTM;
- gráficos de ingresos, EPS, FCF y acciones diluidas;
- tabla financiera con histórico, TTM y estimaciones diferenciados;
- calculadoras EPS y FCF con escenarios bear/base/bull;
- tabla de sensibilidad y cálculos de precio máximo de compra;
- funciones financieras puras cubiertas por tests;
- esquema Prisma, Docker Compose y documentación de arranque.

Quedan en el roadmap posterior la autenticación, watchlists persistentes, notas,
comparador, importador guiado, DCF y conexión efectiva a un proveedor comercial.

## Flujo de dependencias

```text
app / components
       |
       v
server/services ---------> lib/financial (funciones puras)
       |
       v
lib/providers (contratos + mock + adaptadores)
       |
       v
server/repositories ------> Prisma / PostgreSQL
```

Los componentes nunca importan Prisma. Los servicios consumen el contrato
`FinancialDataProvider`, por lo que cambiar de proveedor no modifica la UI ni el
motor de métricas. Los cálculos financieros no dependen de React, Next.js ni de
la base de datos.

## Árbol objetivo

```text
prisma/
  schema.prisma
  seed.ts
src/
  app/
    api/companies/
    calculators/eps-return/
    calculators/fcf-return/
    company/[ticker]/
    dashboard/
  components/
    calculators/
    charts/
    financials/
    layout/
    ui/
  lib/
    financial/{metrics,returns,ttm}/
    formatting/
    providers/{external,manual,mock}/
    validation/
  server/
    repositories/
    services/
  types/
tests/
```

## Decisiones clave

- Los importes del dominio son `number | null` en el borde de presentación; las
  operaciones monetarias de calculadoras se realizan con `decimal.js`.
- `null` significa dato ausente. Nunca se convierte silenciosamente en cero.
- Cada periodo declara fuente, moneda y estado (`historical`, `ttm`, `estimate`).
- TTM de flujos suma cuatro trimestres completos; balances toman el último
  trimestre. Si faltan trimestres, el resultado es `null` y lleva advertencia.
- El proveedor mock es el fallback explícito cuando no existe una API key.
- PostgreSQL es la base objetivo. El modo demo funciona sin base de datos para
  que la aplicación siempre sea explorable.

## Plan incremental

1. **Base ejecutable:** stack, diseño, proveedor mock, empresa y financials.
2. **Análisis:** estimates, TTM, métricas, gráficos y per-share.
3. **Rentabilidad:** EPS/FCF, escenarios, sensibilidad y persistencia.
4. **Flujo personal:** watchlists, notas, comparador, importación y calidad.
5. **Profundidad:** DCF, implied growth, proveedor externo, auth y optimización.

Cada fase termina con typecheck, lint, tests, build y actualización del README.
