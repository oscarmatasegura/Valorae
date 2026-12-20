# Valorae

**Valorae** es una plataforma visual y *local-first* de **análisis fundamental, valoración cuantitativa, seguimiento de cartera y auditoría de tesis con IA**, diseñada para inversores **Quality / Growth / GARP** (inspirada en Qualtrim, Fiscal.ai y InvestingPro).

Funciona **a coste \$0** con datos reales en vivo (**SEC EDGAR XBRL + Yahoo Finance**) o en **modo demo offline** (5 empresas con 10 años de histórico).

---

## Características principales

- **Dashboard híbrido (`Cotizadas reales` / `Demo offline`)**: Watchlist inteligente con `GOOGL, META, NVDA, TSM, ORCL, BABA, MSFT, AAPL, AMZN`, sparklines, Quality Score, ROIC, FCF Yield/EV, Forward P/E y **Reverse DCF** implícito en precio.
- **Estimaciones S&P 500 (`/estimates`)**: Explorador de las **503 empresas del S&P 500** con búsqueda instantánea, filtros por sector GICS en español, carga paginada en lotes (caché servidor 6 h), ordenación por Forward P/E (`FY1`/`FY2`), crecimiento EPS, **revisiones a 90 días** y upside al precio objetivo de consenso.
- **Ficha de empresa completa (`/company/[ticker]`)**:
  - Cabecera con rango de 52 semanas, Market Cap/EV reales y formato numérico sin `K` (millones enteros `$7,000 M` y `T` para trillions).
  - **Pestaña Estimaciones**: Forward P/E (`FY1`, `FY2`, `NTM` interpolado), barra visual de precio objetivo (mín/media/máx), revisiones de EPS a 30d/90d y fecha de próximos resultados.
  - **Chart Wall (5A por defecto)** + **Chart Studio** + exportador nativo **PNG 2x** y **Snapshot Card 16:9**.
  - **Quality Scorecard v2** (4 pilares ponderables 0–100) estrictamente separado del **Score de Valoración**.
  - **Valoración Histórica *point-in-time*** y tabla financiera con fórmulas en tooltips y exportación **CSV**.
- **Calculadoras Simple / Avanzado**: **Retorno EPS**, **Retorno FCF** (sin doble conteo de recompras) y **DCF / Reverse DCF** con matriz de sensibilidad 5×5 y *"Guardar como mi Fair Value"*.
- **Mi Cartera y Perfil (`/portfolio`)**: KPIs ponderados por peso, Donut por Empresa/Sector/Arquetipo, posiciones con hidratación de precios en vivo, **Modo Privacidad**, botón **Ejemplo real (6)** (`GOOGL, META, NVDA, TSM, ORCL, BABA`), **Fair Values y MoS**, historial de movimientos y **Diario de Tesis** con versiones.
- **Auditor IA de Tesis y Cartera (*Grounded Gemini*)**:
  - Contrasta tu tesis o tu cartera completa frente a un **dossier financiero JSON precalculado y verificado en servidor** (`gemini-3.5-flash-lite`), validado estrictamente con `responseSchema` + **Zod**.
  - **Privacidad por diseño**: en la auditoría de cartera **nunca** se envían importes absolutos ni número de acciones, solo pesos relativos (`%`), métricas y resúmenes de tesis.
  - Protegido con **rate limiting por IP y presupuesto diario global**.
- **Configuración personalizable (`/settings`)**: objetivo anual (*hurdle rate*), WACC, MoS, horizonte por defecto, etiquetas en barras, pesos del Quality Scorecard con presets, modelo Gemini y backup JSON.

---

## Arquitectura

```mermaid
flowchart LR
  UI["Next.js 16 + React 19 UI\n(Recharts · Tailwind v4 · Dark/Light)"]
  Store["localStorage Workspace\n(Cartera · Fair Values · Tesis · Ajustes)"]
  API["Next.js Route Handlers\n(/api/company-dataset · /api/estimates/batch\n/api/portfolio/quotes · /api/dashboard/watchlist)"]
  AI["Auditor IA Server-Only\n(Rate Limiter · Dossier Precalculado · Zod)"]
  Providers["FinancialDataProvider\n(SEC EDGAR · Yahoo Finance · Massive · Mock)"]
  Gemini["Google Gemini API\n(gemini-3.5-flash-lite · JSON Schema)"]

  UI <--> Store
  UI --> API
  UI --> AI
  API --> Providers
  AI --> Providers
  AI --> Gemini
```

---

## Decisiones técnicas destacadas

1. **Pureza matemática (`decimal.js`)**: todas las fórmulas de rentabilidad, ROIC medio, FCF ex-SBC, DCF y Reverse DCF viven en módulos puros en `src/lib/financial/` (cero imports de React o base de datos).
2. **Rigor estricto con los datos (`null ≠ 0`)**: si un dato no existe (p. ej. un filing extranjero incompleto), se muestra `—` / `N/M`. Nunca se sustituye por `0` ni se inventan cifras con un LLM.
3. **Normalización multi-fuente real**:
   - SEC EDGAR XBRL (`us-gaap` + `ifrs-full` en formularios `20-F`) con escalado de ratios **ADR** (`TSM 5:1`, `BABA 8:1`).
   - Fusión inteligente con Yahoo Finance `fundamentals-timeseries` + FX en vivo (`TWD=X`, `CNY=X`) usando ventana **`±10 días`** para calendarios fiscales de 52 semanas (sin duplicar trimestres en `NVDA`/`ORCL`).
   - Detección automática de divisa del EPS de consenso (`TSM` USD/ADR vs `BABA` CNY/ADR) para evitar errores de escala en el Forward P/E.
4. **IA anti-alucinación**: las comparaciones numéricas críticas (`upsideToFairValuePct`, `marginOfSafetyPct`, `priceVsTargetBuyStatus`) se precalculan en TypeScript antes de pasar el dossier a Gemini, y toda respuesta pasa por validación Zod.

---

## Arranque local

Requisitos: Node.js 22+ (y pnpm o npm).

```powershell
pnpm install
Copy-Item .env.example .env -ErrorAction SilentlyContinue
pnpm dev
```

Abre `http://localhost:3000`.

### Variables de entorno (`.env`)

| Variable | Por defecto | Descripción |
| :--- | :--- | :--- |
| `FINANCIAL_DATA_PROVIDER` | `"free"` | `"free"` (SEC EDGAR + Yahoo en vivo), `"massive"` (requiere API key) o `"mock"` (offline). |
| `FINANCIAL_DATA_API_KEY` | `""` | Opcional, solo si usas `FINANCIAL_DATA_PROVIDER="massive"`. |
| `SEC_USER_AGENT` | `"Valorae ..."` | Identificación recomendada por la SEC para `data.sec.gov`. |
| `GEMINI_API_KEY` | `""` | Clave server-only de Google AI Studio para los auditores de tesis y cartera. |
| `GEMINI_MODEL` | `"gemini-3.5-flash-lite"` | Modelo de Gemini por defecto (configurable también en `/settings`). |
| `AI_RATE_LIMIT_PER_HOUR` | `"20"` | Máximo de auditorías IA por IP y hora. |
| `AI_DAILY_GLOBAL_LIMIT` | `"150"` | Tope diario global de auditorías IA para proteger la cuota. |

---

## Despliegue en Vercel

1. Importa el repositorio `https://github.com/oscarmatasegura/Valorae` en [Vercel](https://vercel.com).
2. Añade las variables de entorno anteriores en **Project Settings → Environment Variables** (mantén `FINANCIAL_DATA_PROVIDER="free"`).
3. El script `build` ya usa `next build --webpack` para compilaciones deterministas.
4. Despliega y obtendrás tu URL pública lista para enlazar en tu currículum y GitHub.

*(Nota: los datos de cartera y tesis son local-first en `localStorage`, con exportación/importación Backup JSON en `/settings`.)*

---

## Verificación

```powershell
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

---

## Aviso legal

Los datos demo son ficticios y los datos reales provienen de fuentes públicas (SEC EDGAR y Yahoo Finance). Valorae tiene fines analíticos y educativos y no constituye asesoramiento financiero.
