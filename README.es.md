<div align="center">

# VeriCap

**Análisis fundamental verificable, valoración determinista e IA respaldada por la SEC.**

*¿Cuánto tendría que crecer una empresa para justificar el precio de su acción?*

[![CI](https://github.com/oscarmatasegura/VeriCap/actions/workflows/ci.yml/badge.svg)](https://github.com/oscarmatasegura/VeriCap/actions/workflows/ci.yml)
![Tests](https://img.shields.io/badge/tests-116%20passing%20(29%20suites)-10b981)
![Next.js](https://img.shields.io/badge/Next.js-16-0f172a)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6)
![Prisma](https://img.shields.io/badge/Prisma-7%20%2B%20pgvector-2d3748)
![Vitest](https://img.shields.io/badge/Vitest-4-6e9f18)

[English](README.md) · [Puntos clave](#highlights) · [Recorrido visual](#tour) · [Probar en local](#demo) · [Arquitectura](#engineering)

</div>

VeriCap reúne los estados financieros de una empresa, calculadoras de valoración, diario de tesis, cartera y un asistente de investigación verificable en un solo espacio. Elige **ES** o **EN** en la barra superior (se guarda en tu navegador). Las capturas están tomadas con la interfaz en inglés para coincidir con el recorrido principal.

![Panel de nueve cotizadas ordenadas por calidad](docs/screenshots/dashboard.png)

<a id="highlights"></a>
## Puntos clave de ingeniería

- **Motor financiero determinista (`decimal.js`):** funciones puras de TypeScript para EPS/acciones ajustadas a splits, ROIC, TTM, DCF, Reverse DCF, `Owner Earnings / EV` (normaliza *Growth CapEx* en empresas con alto ROIC sin alterar el FCF reportado), calibración inteligente de SBC y aceleración de ingresos (`12M vs 3A`). Los datos ausentes permanecen `null` (`—` / `N/M`). El LLM nunca hace cálculos financieros.
- **RAG híbrido bilingüe sobre la SEC:** indexación bajo demanda de `10-K`, `10-Q` y `20-F` desde SEC EDGAR con parseo estructural de secciones y tablas, búsqueda BM25 + embeddings con *Reciprocal Rank Fusion* (`k = 60`), re-ranking cuantitativo anti-boilerplate, cobertura *round-robin* por cláusulas y filtro temporal estricto `filingDate < asOfDate`.
- **Agente con 14 herramientas (Function Calling nativo):** herramientas de solo lectura validadas con Zod para fundamentales, DCF/Reverse DCF, comparador, búsqueda documental SEC, exposición de cartera y revisión de tesis, con planificador determinista por reglas como respaldo offline.
- **Verificación semántica post-LLM y privacidad:** salidas JSON estructuradas validadas con Zod *más* comprobación determinista de IDs (`ev:*` / `sec:*`), citas literales verificadas dígito a dígito con enlace directo a `sec.gov`, 1 reintento controlado, aislamiento `<UNTRUSTED_*>` frente a *prompt injection*, redacción automática de PII y auditorías de cartera solo con pesos relativos (`%`).
- **Laboratorio de Evaluación de IA (`/lab`):** 100 casos estructurados (`28 dev / 72 eval`) que comparan las estrategias `A`–`G` junto con muestras controladas en vivo, métricas de clasificación/IR y latencia p50/p95.

<a id="tour"></a>
## Recorrido visual — una acción, cuatro flujos

Seguimos a **NVIDIA (NVDA)** desde la watchlist hasta la valoración inversa y el registro de herramientas del agente; después mostramos **Alphabet (GOOGL)** contrastada contra su `10-K` real y la cartera de ejemplo de 6 posiciones. Las cifras reflejan el momento de la captura y se actualizan con el mercado.

| Precio por acción | Margen operativo | Calidad / Valoración | Reverse DCF (5A · 10 % WACC) |
| :---: | :---: | :---: | :---: |
| **141,44 USD** | **66,1 %** | **88 (A) / 86 (Atractiva)** | **13,8 % CAGR FCF** |

### 01 · ¿Qué rentabilidad obtiene el negocio?

Abre **NVDA** y pulsa **Ver origen** para inspeccionar la trazabilidad de cada cifra. El margen operativo del **66,1 %** equivale a 66,10 dólares de beneficio operativo por cada 100 de ventas, y la **Quality Scorecard** mantiene la calidad del negocio (`88`, grado A) estrictamente independiente del precio (`86`, Atractiva).

![Ficha de NVIDIA con márgenes y desglose de la calidad del negocio](docs/screenshots/company.png)

Más abajo encontrarás el **panel interactivo de gráficas financieras**: Ingresos, EPS diluido, Free Cash Flow, Acciones diluidas (con color automático para recompras vs. dilución), EBIT y Beneficio neto arrancan en una vista limpia de **5 años** ampliable a **3A / 10A / Trimestral**, junto con el combinador **Studio** y exportación directa en PNG.

![Gráficas financieras plurianuales de NVIDIA con Ingresos, EPS diluido, Free Cash Flow, Acciones diluidas, EBIT y Beneficio neto](docs/screenshots/charts.png)

### 02 · ¿Qué crecimiento exige el precio?

El descuento de flujos de caja (DCF) estima cuánto vale hoy el dinero que generará la empresa. El **Reverse DCF** parte del precio actual y despeja el crecimiento exigido. A **141,44 USD**, con un **10,0 %** de tasa de descuento y **3,0 %** de crecimiento terminal, NVDA necesita crecer su FCF un **13,8 % anual** durante **5 años** según el modelo.

![Calculadora DCF con supuestos ajustables y crecimiento implícito](docs/screenshots/dcf.png)

**Pruébalo.** Cambia solo la tasa de descuento y observa cómo varía al instante el crecimiento exigido.

### 03 · ¿Puedo reproducir la respuesta con herramientas?

En **Investigación IA**, escribe `NVDA` en el campo del ticker y pregunta:

> What growth does NVIDIA's share price imply using reverse DCF?

El registro muestra las herramientas ejecutadas (`Checking profile`, `Calculating reverse DCF`, `Calculating metrics and ROIC`) con tiempos en milisegundos y salida en Markdown limpio. En esta captura, el agente utilizó un horizonte de **10 años** (**9,05 %** CAGR implícito) frente al horizonte de **5 años** por defecto de la calculadora (**13,8 %**).

![Asistente de investigación con llamadas a herramientas y resultado formateado en Markdown](docs/screenshots/research.png)

### 04 · Contrasta tesis con la SEC y audita tu cartera

En **Mis Tesis**, VeriCap descompone tu tesis en afirmaciones atómicas y las contrasta contra los estados financieros y los `10-K`/`10-Q` indexados. En **GOOGL**, confirma recompras constantes y crecimiento del beneficio operativo de Google Cloud (`+$7.8 billion`) con citas literales enlazadas a `sec.gov`, marca `"caja neta"` como **contradicha** (`Deuda neta: $69,784 M`) y señala honestamente las frases cualitativas sin respaldo directo.

![Editor de tesis de GOOGL con citas literales del 10-K y enlaces a sec.gov](docs/screenshots/theses.png)

En **Mi Cartera**, sigue posiciones, pesos, precio medio, rentabilidad, *Fair Values* y margen de seguridad. La cartera de ejemplo (`GOOGL`, `META`, `NVDA`, `TSM`, `ORCL`, `BABA`) calcula calidad ponderada (`76`), ROIC medio (`32,8 %`), potencial frente a *Fair Value* (`+19,4 %`) y concentración (`Top 3: 65 %`), con auditorías IA que envían **únicamente pesos relativos (`%`)** y redactan datos personales automáticamente.

![Vista de cartera con KPIs, pesos, rentabilidad y objetivos de Fair Value](docs/screenshots/portfolio.png)

**Más flujos:** usa **Comparador** para contrastar rivales, vigila tus líneas rojas en **Alertas** (`/alerts`), revisa estimaciones del S&P 500 en **Estimaciones S&P**, o abre directamente `/lab` en el navegador para consultar el **Laboratorio de IA**. Exporta una copia JSON desde **Configuración** antes de cambiar de navegador.

<a id="demo"></a>
## Probar en local

Requiere **Node.js 22.12+** y **pnpm**. No hace falta base de datos ni clave de IA para el recorrido base (sin clave funciona el planificador determinista por reglas).

**macOS / Linux (`bash` / `zsh`)**

```bash
pnpm install --frozen-lockfile
FINANCIAL_DATA_PROVIDER=free pnpm dev
```

**Windows (`PowerShell`)**

```powershell
pnpm install --frozen-lockfile
$env:FINANCIAL_DATA_PROVIDER = "free"
pnpm dev
```

Abre [Dashboard](http://localhost:3000/dashboard) → **Cotizadas reales** → [NVDA](http://localhost:3000/company/NVDA) → [DCF](http://localhost:3000/calculators/dcf?ticker=NVDA) → [Investigación IA](http://localhost:3000/research) → [Mis Tesis](http://localhost:3000/theses) → [Mi Cartera](http://localhost:3000/portfolio).

<details>
<summary><strong>Configuración opcional · datos reales, informes SEC, IA y PostgreSQL</strong></summary>

Copia [.env.example](.env.example) a un archivo privado `.env`, elimina cualquier variable temporal de la terminal y reinicia el servidor.

| Función | Configuración |
| --- | --- |
| SEC EDGAR + Yahoo Finance | `FINANCIAL_DATA_PROVIDER=free` · Indica en `SEC_USER_AGENT` el nombre de la app y un correo de contacto válido. |
| Búsqueda en informes SEC (RAG) | En **Investigación IA**, selecciona un ticker (p. ej. `MSFT`, `GOOGL`, `ORCL`) y pulsa **Indexar filings SEC**. |
| Revisiones IA y agente | Configura `GEMINI_API_KEY` y `GEMINI_MODEL` en `.env` (solo servidor). Puede consumir cuota y enviar contexto minimizado a Google. |
| Vectores documentales | Hash local por defecto. Configura `RAG_EMBEDDING_PROVIDER=gemini` con clave para embeddings remotos. |
| PostgreSQL + pgvector | Opcional con [docker-compose.yml](docker-compose.yml) y `DATABASE_URL`; si no está activo usa archivos locales. |
| Massive | `FINANCIAL_DATA_PROVIDER=massive` + `FINANCIAL_DATA_API_KEY` |

</details>

<a id="engineering"></a>
## Cómo se construye la respuesta

```mermaid
flowchart TD
  A[SEC XBRL · Yahoo · Demo] --> B[TypeScript · Decimal.js]
  B --> C[14 herramientas solo lectura · Zod]
  D[Informes SEC 10-K/10-Q/20-F] --> E[Secciones · BM25 y vectores]
  E --> F[Fusión RRF + asOfDate]
  F --> C
  C --> G[Agente Function Calling nativo]
  C --> H[Planificador offline por reglas]
  G --> I[Verificador semántico · PII e inyección]
  H --> I
  I --> J[Next.js UI · /research · /theses · /alerts]
  I --> K[Laboratorio de IA · /lab]
```

| Explora el código | Qué encontrarás |
| --- | --- |
| [Motor financiero](src/lib/financial/insights.ts) · [DCF](src/lib/financial/dcf.ts) | `Owner Earnings / EV` para *Growth CapEx* con alto ROIC, calibración de SBC, aceleración `12M vs 3A`, `Forward P/E` y `null` estricto. |
| [Origen de datos](src/lib/trust/) | IDs estables `FinancialEvidence` (`ev:*`, `sec:*`), unidades, periodos fiscales, fechas de presentación y panel de trazabilidad. |
| [Agente con herramientas](src/lib/agent/orchestrator.ts) · [Tools](src/lib/agent/tools.ts) | **Function Calling nativo** sobre 14 herramientas Zod de solo lectura, con respaldo en un [planificador](src/lib/agent/planner.ts) determinista. |
| [Evidencia SEC y RAG](src/lib/ai/filing-evidence.ts) · [Retrieval](src/lib/rag/retrieval.ts) | Recuperación bilingüe por cláusulas y entidades, re-ranking cuantitativo anti-boilerplate, BM25 + coseno con RRF (`k = 60`) y `filingDate < asOfDate`. |
| [Verificación y seguridad](src/lib/ai/verification.ts) · [Cartera IA](src/lib/ai/portfolio-audit.ts) | Citas SEC literales estrictas con dígitos, equivalencias de siglas (`CapEx`, `RPO`, `OCI`, `FCF`, `DAP`), validación de tickers, PII y `<UNTRUSTED_*>`. |
| [Salud de la tesis](src/lib/thesis/rules-engine.ts) · [Alertas](src/app/alerts/page.tsx) | Motor determinista de líneas rojas cuantitativas con aprobación explícita para reglas sugeridas. |
| [Laboratorio de IA](src/lib/eval/) · [Observabilidad](src/lib/server/observability.ts) | 100 casos estructurados (`28 dev / 72 eval`), métricas IR/clasificación, interfaz `/lab` y registro de latencia p50/p95 y tokens. |

### Laboratorio de IA (`/lab`)

![Laboratorio de IA de VeriCap comparando las estrategias A hasta G y una ejecución real](docs/screenshots/lab.png)

#### Suite offline determinista y RAG (`pnpm eval:compare`)
Mide código TypeScript real (verificador semántico, detectores de seguridad, recuperación BM25/coseno/RRF sobre `src/lib/eval/corpus.ts` y planificador de herramientas). **No representa puntuaciones de un LLM en vivo.**

| Estrategia | Modo | Superados | Pass Rate | F1 | Recall@3 / MRR / nDCG@5 |
| --- | --- | :---: | :---: | :---: | :---: |
| `A_basic_prompt` | `offline_deterministic` | 15/80 | 18,8 % | — | — |
| `B_structured_dossier` | `offline_deterministic` | 40/80 | 50,0 % | 0,5555 | — |
| `C_dossier_semantic_verifier` | `offline_deterministic` | 74/80 | 92,5 % | 0,9516 | — |
| `D_rag_semantic` | `offline_deterministic` | 10/10 | 100,0 % | — | 1,00 / 0,95 / 0,9631 |
| `E_rag_hybrid_rrf` | `offline_deterministic` | 10/10 | 100,0 % | — | 1,00 / 1,00 / 1,00 |
| `F_rag_hybrid_rerank` | `offline_deterministic` | 10/10 | 100,0 % | — | 1,00 / 1,00 / 1,00 |
| `G_deterministic_agent` | `offline_deterministic` | 10/10 | 100,0 % | — | — |

#### Muestra controlada en vivo (`pnpm eval:ai --limit 10`)

| Modelo | Split / Muestra | Superados | F1 | Latencia (p50 / p95) | Tokens (in / out) | Coste est. |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| `gemini-3.5-flash-lite` | `eval` (`n = 10` estratificada) | 10/10 (100 %) | 1,00 | 463 ms / 606 ms | 1.348 / 481 | `$0.000327` |

**Persistencia.** Las carteras y tesis se guardan en el navegador. El [índice documental](src/server/repositories/local-document-store.ts) usa memoria y archivos locales por defecto, con un [PrismaDocumentStore](src/server/repositories/prisma-repository.ts) perezoso y [pgvector](docker-compose.yml) listos para PostgreSQL. Diagnóstico en `GET /api/health`.

### Documentación técnica
[Arquitectura IA](docs/ai-architecture.md) · [Pipeline RAG](docs/rag-pipeline.md) · [Evaluación IA](docs/ai-evaluation.md) · [Verificación de evidencias](docs/evidence-verification.md) · [Datos point-in-time](docs/point-in-time-data.md) · [Seguridad y privacidad](docs/security-and-privacy.md) · [Despliegue](docs/deployment.md) · [Limitaciones](docs/limitations.md)

### Reproducir las comprobaciones

Ejecútalas en local (también automatizadas en [GitHub Actions CI](.github/workflows/ci.yml)):

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm eval:compare
pnpm build
```

La suite cubre **29 archivos de prueba (116 tests)** sobre cálculos financieros, normalización de splits, normalización de *Growth CapEx*, aceleración de crecimiento, valoración *point-in-time*, recuperación SEC bilingüe, verificación literal de citas, endurecimiento de auditoría de cartera, renderizado Markdown seguro, esquemas de herramientas, reglas de tesis, observabilidad e integración API. Consulta [docs/ai-evaluation.md](docs/ai-evaluation.md) y [docs/limitations.md](docs/limitations.md).

---

Herramienta educativa y de análisis. Revisa siempre los informes originales y los supuestos del modelo antes de tomar decisiones de inversión.
