# Valorae — Roadmap y Decisiones de Producto

Documento fuente de verdad para la evolución de **Valorae**, una plataforma de análisis fundamental visual orientada a inversores **Quality / Growth / GARP** (inspirada en Qualtrim, Fiscal.ai, InvestingPro y Chartrink).

## 1. Filosofía de diseño e inversión

- **Objetivo principal**: responder con datos verificables a *"¿A qué precio merece la pena comprar este negocio, teniendo en cuenta su calidad, crecimiento futuro, riesgos y alternativas disponibles?"*
- **Rentabilidad objetivo por defecto**: `15%` anual (editable).
- **Rigor de datos**: `null` significa dato ausente (`—`), nunca `0`. Sin estimaciones ni narrativas inventadas por modelos de lenguaje.

## 2. Qué se ha priorizado en Fase 1 (Completada)

1. **Corrección de bugs y solidez matemática**:
   - Calculadoras funcionales en modo **Demo**, **Live** y **Manual**.
   - Doble eje Y en gráficos que combinan escalas incompatibles (EPS vs Acciones diluidas).
   - ROIC corregido para devolver `null` si el capital invertido ≤ 0.
   - `uniqueAnchors` en SEC XBRL prioriza el *filing* más reciente (restatements).
   - `dailyChange`, `high52w`, `low52w` y `enterpriseValue` reales en el proveedor Massive.
   - Manejo de errores (`429`/`502`) en `/api/companies` y `/api/company-dataset`.
2. **Identidad visual Valorae (Dark por defecto + Light)**:
   - Tipografías `Plus Jakarta Sans` y `JetBrains Mono` (`tabular-nums`).
   - Resumen ejecutivo + **Quality Scorecard (0–100 en 5 pilares)** + **Lo más impactante (ProTips deterministas)** a coste $0.
   - **Chart Wall** estilo Qualtrim con 6 gráficos interactivos (Precio, Ingresos/FCF, Márgenes, EPS vs Acciones, OCF/CapEx/FCF/SBC, ROIC/ROE/ROA).
   - **Bandas de valoración histórica *point-in-time*** (P/E, P/FCF, EV/EBIT con media, mediana y P25–P75).
   - **Tabla financiera estilo Fiscal.ai** con pestañas, sparklines por fila, fórmulas y descarga CSV.
3. **Herramientas centrales de decisión**:
   - **Calculadoras EPS y FCF** con crecimiento año por año, descomposición del retorno (sin doble conteo), modo inverso, estrés anti-sesgo y CSV.
   - **DCF y Reverse DCF** con método dual (crecimiento perpetuo / múltiplo de salida), sensibilidad 5×5 y CSV.
   - **Comparador multi-empresa** (hasta 4 compañías) con radar de 5 pilares, gráfico indexado base 100 y matriz resaltando el líder.

## 3. Mapa de proveedores de datos y costes

| Capacidad | Gratis / Local ($0/mes) | Personal ($15–$50/mes) | Pro ($80–$300+/mes) |
| :--- | :--- | :--- | :--- |
| Fundamentales EE. UU. (10–15A, GAAP, SBC, D&A) | **SEC EDGAR Company Facts** (integrado) | FMP / EODHD (global + ADRs) | S&P / FactSet |
| Precios históricos y perfiles | **Massive** free tier (integrado) | EODHD / Polygon Starter | Polygon Pro / Tiingo |
| Resumen + ProTips | **Motor determinista local** (integrado) | FMP Profile + parser 10-K | LLM BYOK sobre 10-K |
| Múltiplos históricos point-in-time | **Calculados localmente** (integrado) | Igual con cobertura global | Igual con NTM histórico |
| Consenso NTM/FY1–FY3 y Earnings | Entrada manual / CSV (Fase 2–3) | FMP / Finnhub | TIKR / Koyfin / FactSet |

## 4. Qué se ha pospuesto deliberadamente (y por qué)

- **Consenso institucional NTM y revisiones 7/30/90/180 días**: requieren APIs de pago caras. En Fase 2/3 se habilitará importación CSV rápida y un adaptador opcional (FMP/EODHD).
- **Transcripciones automáticas y extracción universal de segmentos XBRL**: los segmentos en XBRL no están estandarizados; se cubrirán mediante **KPIs personalizados por empresa/sector** (SaaS/ARR, Cloud/RPO, Semis/Backlog, Banca/ROE).
- **Asistente IA crítico (chat sobre 10-K)**: solo aportará valor real cuando las tesis versionadas y documentos estén persistidos en base de datos; se implementará en Fase 3 bajo modelo BYOK con citas obligatorias y llamadas a funciones deterministas.

## 5. Próximas fases

- **Fase 2**: capa `src/server/repositories` conectada a Prisma/PostgreSQL (con fallback `localStorage`), **Diario de Tesis versionado**, checklist pre/post **Earnings**, **KPIs personalizados por sector** y Watchlist editable con alertas.
- **Fase 3**: importador guiado de CSV (`templates/*.csv`), adaptador opcional de consenso/internacionales y **Analista IA crítico BYOK**.
