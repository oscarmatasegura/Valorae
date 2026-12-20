# Fórmulas financieras de Valorae

Todos los datos ausentes se propagan como `null`; la interfaz muestra `—` o `N/M`. Nunca se sustituyen por cero.

## Crecimiento y márgenes

- `YoY = actual / anterior - 1` (solo si `anterior > 0`).
- `CAGR = (final / inicial)^(1 / años) - 1`.
- `Margen bruto = beneficio bruto / ingresos`.
- `Margen operativo = EBIT / ingresos`.
- `Margen neto = beneficio neto / ingresos`.
- `EBITDA = EBITDA reportado` o `EBIT + |D&A|` si ambos existen.
- `Margen FCF = FCF / ingresos`.
- `Conversión FCF = FCF / beneficio neto` (si `beneficio neto > 0`).
- `SBC / FCF = SBC / FCF` (si `FCF > 0`).

## Rentabilidad y solvencia

- `Deuda neta = deuda total - caja`.
- `EV = capitalización bursátil + deuda neta × 1.000.000`.
- `ROIC = (EBIT × 0,75) / (deuda + patrimonio - caja)` (devuelve `null` si el capital invertido ≤ 0).
- `ROE = beneficio neto / patrimonio neto` (si `patrimonio > 0`).
- `ROA = beneficio neto / activos totales` (si `activos > 0`).
- `Cobertura de intereses = EBIT / |gasto financiero|`.
- `FCF Yield = (FCF × 1.000.000) / capitalización bursátil`.

## Valoración y múltiplos

- `P/E = precio / EPS diluido` (solo si `EPS > 0`, en caso contrario `N/M`).
- `EV/EBIT = EV / (EBIT × 1.000.000)`.
- `PEG = (P/E) / (crecimiento esperado × 100)`.
- Las **bandas históricas** se calculan de forma *point-in-time*, emparejando cada precio con el último estado cuya `filingDate` (o `periodEnd` si no existe) sea menor o igual a la fecha del precio.

## Calculadora de retorno (EPS / FCF)

- Permite tasa fija (`growthRate`) o proyección **año por año** (`annualGrowthRates`).
- `Valor final = (métrica final por acción × múltiplo salida) + dividendos netos acumulados`.
- `Precio máximo = valor final / (1 + rentabilidad objetivo)^años` (objetivo por defecto: `15%`).
- **Atribución del retorno**: en modo por acción, el efecto de las recompras ya está incluido en el crecimiento de EPS/FCF por acción (no se cuenta dos veces). En modo FCF total se separa explícitamente crecimiento operativo y variación anual de acciones.
- **Modo inverso**: calcula por bisección determinista el crecimiento necesario para alcanzar la rentabilidad objetivo y de forma algebraica el múltiplo necesario.

## DCF y Reverse DCF

- Método terminal dual:
  - Perpetuidad: `TV = FCF final × (1 + g) / (WACC - g)`.
  - Múltiplo de salida: `TV = FCF final × múltiplo EV/FCF`.
- `Valor por acción = (VP(FCF) + VP(TV) + caja - deuda) / acciones diluidas`.
- **Reverse DCF**: búsqueda binaria (60 iteraciones con `decimal.js`) para encontrar el CAGR constante del FCF en `[-40%, +150%]` tal que `DCF(CAGR) = precio actual`.
