<div align="center">

# Valorae

**¿Cuánto tendría que crecer una empresa para justificar el precio de su acción?**

[English](README.md) · [Recorrido visual](#tour) · [Probar en local](#demo) · [Arquitectura](#engineering)

</div>

Valorae reúne las cuentas de una empresa, una calculadora de valoración y un asistente de investigación. Elige una acción, comprueba qué expectativas refleja su precio y anota qué te haría cambiar de opinión.

Las capturas muestran la interfaz en inglés. Elige **ES** o **EN** en la barra superior. Valorae recuerda tu elección en este navegador.

![Panel de nueve cotizadas ordenadas por calidad](docs/screenshots/dashboard.png)

<a id="tour"></a>
## Una acción, tres preguntas

Seguimos a **NVIDIA (NVDA)** desde un panel de nueve cotizadas hasta la valoración inversa. Las cifras reflejan el momento de la captura y pueden cambiar al actualizarse los datos.

| Precio por acción | Tasa de descuento | Horizonte | Crecimiento anual implícito del flujo de caja |
| :---: | :---: | :---: | :---: |
| **141,22 USD** | **10 %** | **5 años** | **13,8 %** |

### 01 · ¿Qué rentabilidad obtiene el negocio?

Abre **NVDA** y pulsa **Ver origen** para consultar las fuentes. El margen operativo del 66,1 % de la captura equivale a 66,10 dólares de beneficio operativo por cada 100 de ventas.

![Ficha de NVIDIA con márgenes y desglose de la calidad del negocio](docs/screenshots/company.png)

### 02 · ¿Qué crecimiento exige el precio?

El descuento de flujos de caja (DCF) estima cuánto vale hoy el dinero que generará la empresa. El **Reverse DCF** parte del precio y calcula el crecimiento necesario para justificarlo. Con una tasa de descuento del 10 % y un crecimiento del 3 % a partir del sexto año, NVDA necesitaría aumentar su flujo de caja libre un **13,8 % anual** durante cinco años según el modelo.

![Calculadora DCF con supuestos ajustables y crecimiento implícito](docs/screenshots/dcf.png)

**Pruébalo.** Cambia solo la tasa de descuento y observa cómo varía el crecimiento exigido. El resultado depende de tus supuestos.

### 03 · ¿Puedo reproducir el resultado?

En **Investigación IA**, escribe `NVDA` en el campo del símbolo bursátil y haz esta pregunta.

> ¿Qué crecimiento descuenta el precio de NVIDIA según el Reverse DCF?

El registro muestra dos pasos. El asistente consulta las métricas y ejecuta la valoración inversa. En esta captura funciona con reglas y Gemini está desactivado. El **13,8 %** coincide con el de la calculadora.

![Asistente de investigación con las dos herramientas utilizadas y el resultado del cálculo](docs/screenshots/research.png)

**Para continuar**, usa **Comparador** para contrastar empresas, vigila tus líneas rojas en **Mis Tesis → Salud de la tesis** y **Alertas** (`/alerts`), registra posiciones y dividendos en **Mi Cartera**, o activa **Configuración → Modo desarrollador** para abrir el **Laboratorio de IA** (`/lab`). Antes de cambiar de navegador, exporta una copia JSON desde **Configuración**.

<a id="demo"></a>
## Probar en local

Con Node.js 22.12 o posterior y pnpm instalados, ejecuta estos comandos en PowerShell desde una copia nueva del repositorio. Configura SEC_USER_AGENT en .env con el nombre de la aplicación y un contacto válido. Los datos reales requieren conexión a internet. El recorrido funciona sin base de datos ni claves. Deja Gemini sin configurar para reproducir la respuesta basada en reglas.

```powershell
pnpm install --frozen-lockfile
$env:FINANCIAL_DATA_PROVIDER = "free"
pnpm dev
```

Abre [Dashboard](http://localhost:3000/dashboard) → **Cotizadas reales** → [NVDA](http://localhost:3000/company/NVDA) → [DCF](http://localhost:3000/calculators/dcf?ticker=NVDA) → [Investigación IA](http://localhost:3000/research).

<details>
<summary><strong>Configuración opcional · datos reales, informes y Gemini</strong></summary>

Usa [.env.example](.env.example) como plantilla para un archivo privado `.env`. Abre una terminal nueva para evitar la variable temporal y reinicia el servidor.

| Función | Configuración |
| --- | --- |
| SEC EDGAR + Yahoo Finance | `FINANCIAL_DATA_PROVIDER=free` · Indica en `SEC_USER_AGENT` la aplicación y un contacto válido. |
| Búsqueda en informes de la SEC | En **Investigación IA**, selecciona una empresa real como MSFT y pulsa **Indexar filings SEC** antes de buscar. |
| Auditorías de tesis y cartera | Configura `GEMINI_API_KEY` y un `GEMINI_MODEL` disponible. Las solicitudes pueden consumir cuota y enviar contenido a Google. |
| Vectores de documentos | Por defecto se calculan localmente mediante hash de palabras. Para usar vectores remotos, configura `RAG_EMBEDDING_PROVIDER=gemini` y la clave. |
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
  C --> G[Gemini Function Calling nativo]
  C --> H[Planificador offline por reglas]
  G --> I[Verificador semántico · PII e inyección]
  H --> I
  I --> J[Next.js UI · /research · /alerts]
  I --> K[Laboratorio de IA · /lab]
```

| Explora el código | Qué encontrarás |
| --- | --- |
| [Valoración](src/lib/financial/dcf.ts) · [Origen de datos](src/lib/trust/) | Las funciones financieras calculan las cifras. Los datos ausentes se muestran como **—** o **N/M**. |
| [Agente con herramientas](src/lib/agent/orchestrator.ts) · [Tools](src/lib/agent/tools.ts) | **Function Calling nativo de Gemini** sobre 14 herramientas Zod de solo lectura, con respaldo en un [planificador](src/lib/agent/planner.ts) determinista. |
| [Búsqueda documental](src/lib/rag/retrieval.ts) | Combina BM25 + vectores con RRF (`k = 60`), reranking por sección/tabla y filtro temporal `filingDate < asOfDate`. |
| [Salud de la tesis](src/lib/thesis/rules-engine.ts) · [Alertas](src/app/alerts/page.tsx) | Motor determinista de líneas rojas cuantitativas con aprobación explícita para reglas sugeridas. |
| [Verificación](src/lib/ai/verification.ts) · [Seguridad](src/lib/ai/security.ts) | Comprueba `evidenceIds`, contradicciones numéricas/signo, redacción de PII e intentos de prompt injection. |
| [Laboratorio de IA](src/lib/eval/) · [Observabilidad](src/lib/server/observability.ts) | 100 casos estructurados (`28 dev / 72 eval`), métricas IR/clasificación, interfaz `/lab` y registro de latencia p50/p95 y tokens. |

### Laboratorio de IA (`/lab`)

![Laboratorio de IA de Valorae comparando las estrategias A hasta G y una ejecución real con Gemini](docs/screenshots/lab.png)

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

#### Muestra controlada en vivo con Gemini (`pnpm eval:ai --limit 10`)

| Modelo | Split / Muestra | Superados | F1 | Latencia (p50 / p95) | Tokens (in / out) | Coste est. |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| `gemini-3.5-flash-lite` | `eval` (`n = 10` estratificada) | 10/10 (100 %) | 1,00 | 463 ms / 606 ms | 1.348 / 481 | `$0.000327` |

**Persistencia.** Las carteras y tesis se guardan en el navegador. El [índice documental](src/server/repositories/local-document-store.ts) usa memoria y archivos locales por defecto, con un [PrismaDocumentStore](src/server/repositories/prisma-repository.ts) perezoso y [pgvector](docker-compose.yml) listos para PostgreSQL. Diagnóstico en `GET /api/health`.

### Documentación técnica
[Arquitectura IA](docs/ai-architecture.md) · [Pipeline RAG](docs/rag-pipeline.md) · [Evaluación IA](docs/ai-evaluation.md) · [Verificación de evidencias](docs/evidence-verification.md) · [Datos point-in-time](docs/point-in-time-data.md) · [Seguridad y privacidad](docs/security-and-privacy.md) · [Despliegue](docs/deployment.md) · [Limitaciones](docs/limitations.md)

### Reproducir las comprobaciones

```powershell
pnpm typecheck
pnpm lint
pnpm test
pnpm eval:compare
pnpm build
```

Las pruebas cubren cálculos financieros, valoración point-in-time, búsqueda documental, esquemas de herramientas, reglas de tesis, observabilidad e integración API. La evaluación en vivo con Gemini corresponde a una muestra estratificada pequeña (`n = 10`); consulta [docs/ai-evaluation.md](docs/ai-evaluation.md) y [docs/limitations.md](docs/limitations.md).

---

Herramienta educativa y de análisis. Revisa los informes originales y los supuestos del modelo antes de sacar conclusiones.
