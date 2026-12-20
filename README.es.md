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

**Para continuar**, usa **Comparador** para contrastar empresas, guarda tus supuestos en **Mis Tesis** o registra posiciones y dividendos en **Mi Cartera**. Antes de cambiar de navegador, exporta una copia JSON desde **Configuración**.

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
  B --> C[14 herramientas · Zod]
  D[Informes SEC] --> E[Secciones · BM25 y vectores]
  E --> F[Fusión de resultados · RRF]
  F --> C
  C --> G[Resumen por reglas]
  C --> H[Resumen opcional con Gemini]
  G --> I[Next.js · React]
  H --> I
```

| Explora el código | Qué encontrarás |
| --- | --- |
| [Valoración](src/lib/financial/dcf.ts) · [Origen de datos](src/lib/trust/) | Las funciones financieras calculan las cifras. Los datos ausentes se muestran como **—** o **N/M**. |
| [Planificador](src/lib/agent/orchestrator.ts) · [Herramientas](src/lib/agent/tools.ts) | Un conjunto de reglas elige las herramientas según la pregunta. Gemini puede resumir los resultados. |
| [Búsqueda documental](src/lib/rag/retrieval.ts) | Combina los resultados por palabras clave y por vectores para localizar fragmentos en los informes indexados. |
| [Verificación de tesis](src/lib/ai/verification.ts) · [Pruebas](tests/) | Comprueba referencias a evidencias en las auditorías de tesis. Las interpretaciones aún requieren revisión humana. |

**Persistencia.** Las carteras y tesis se guardan en el navegador. El [índice documental](src/server/repositories/local-document-store.ts) usa memoria y archivos locales del servidor. El [esquema Prisma](prisma/schema.prisma) y la [configuración de pgvector](docker-compose.yml) preparan la integración con una base de datos. El recorrido utiliza almacenamiento local.

### Reproducir las comprobaciones

```powershell
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

Las pruebas cubren cálculos financieros, búsqueda documental y herramientas. Queda pendiente medir la precisión de Gemini con preguntas reales de analistas.

---

Herramienta educativa y de análisis. Revisa los informes originales y los supuestos del modelo antes de sacar conclusiones.
