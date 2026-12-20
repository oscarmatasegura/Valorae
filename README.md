# Valorae

**Valorae** es una plataforma visual y *local-first* de análisis fundamental, valoración y modelización de rentabilidad orientada a inversores **Quality / Growth / GARP** (inspirada en Qualtrim, Fiscal.ai, InvestingPro y Chartrink).

Funciona sin claves API en **modo demo** (5 empresas contrastadas con **10 años de histórico**), o conectada a **Massive + SEC EDGAR XBRL** para datos reales de compañías cotizadas en EE. UU.

## Qué incluye ahora (Fase 1)

- **Interfaz visual renovada** con **Modo Oscuro por defecto** (y toggle instantáneo a Modo Claro), tipografía `Plus Jakarta Sans` + `JetBrains Mono` (`tabular-nums`) y UI unificada en español.
- **Dashboard / Watchlist Inteligente**: ranking interactivo con sparklines, Quality Score, ROIC, FCF Yield, crecimiento esperado y **Reverse DCF** (crecimiento implícito en precio).
- **Ficha de empresa completa**:
  - Cabecera con rango de 52 semanas, EV real y accesos directos a calculadoras y comparador.
  - **Resumen del negocio ("¿De qué trata?")** y clasificación automática por arquetipo.
  - **Quality Scorecard (0–100 en 5 pilares)** desplegable con fórmulas exactas.
  - **Panel "Lo más impactante" (estilo ProTips)** 100% determinista a coste $0.
  - **Chart Wall (estilo Qualtrim)**: 6 gráficos interactivos con toggle `5A / 10A / Trimestral`, `Absoluto / % YoY`, **doble eje Y** (EPS vs Acciones diluidas), evolución de márgenes, OCF/CapEx/FCF/SBC y ROIC/ROE/ROA.
  - **Valoración Histórica *point-in-time***: bandas de P/E, P/FCF y EV/EBIT con media, mediana y percentiles P25–P75.
  - **Tabla financiera estilo Fiscal.ai** con pestañas, sparklines por fila, fórmulas en tooltips y exportación **CSV**.
- **Calculadoras de retorno EPS y FCF**: funcionan en modo **Demo**, **Live** y **Manual**, con crecimiento año por año editable, descomposición del retorno (sin doble conteo), modo inverso para tu objetivo (15% por defecto), stress tests rápidos y exportación **CSV**.
- **DCF y Reverse DCF**: proyecciones editables año a año, salida por perpetuidad o múltiplo EV/FCF, tabla de sensibilidad 5×5 con CSV y cálculo automático de qué crecimiento exige el precio actual.
- **Comparador multi-empresa (`/compare`)**: hasta 4 compañías con gráfico radar de 5 pilares, evolución indexada Base 100 y matriz resaltando el líder de cada fila.
- **Mi Perfil y Cartera (`/portfolio`)**: KPIs ponderados por peso (Quality Score, ROIC, FCF Yield/EV, Upside a Fair Value, Concentración Top-3) + Donut por Empresa/Sector/Arquetipo a la izquierda; posiciones con peso visual y rentabilidad respecto a compra a la derecha; pestañas de **Fair Values y Margen de Seguridad (MoS)**, **Movimientos/Cerradas** y **Mis Tesis**; con **Modo Privacidad** para ocultar importes.
- **Configuración personalizable (`/settings`)**: ajusta tu objetivo anual, WACC, MoS, horizonte por defecto de gráficas, etiquetas sobre barras, **pesos personalizados del Quality Scorecard** (con presets) y backup JSON.
- **Auditor IA de Tesis (*Grounded Gemini*)**: analiza tu tesis escrita frente a un **dossier financiero JSON verificado** en servidor (`POST /api/assistant/thesis-review` con `GEMINI_API_KEY` server-only), devolviendo salida JSON estructurada validada con Zod: veredicto, puntuación de alineación, *fact-check* de afirmaciones (`respaldado` / `contradicho` / `no_verificable`), puntos ciegos, preguntas incómodas y coherencia con tu Fair Value.

## Arranque local

Requisitos: Node.js 22+ y pnpm 10+.

```powershell
pnpm install
Copy-Item .env.example .env -ErrorAction SilentlyContinue
pnpm dev
```

Abre `http://localhost:3000`.

## Verificación

```powershell
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

## Documentación

- [Roadmap y decisiones de producto](docs/PRODUCT_ROADMAP.md)
- [Arquitectura](docs/ARCHITECTURE.md)
- [Proveedores de datos](docs/DATA_PROVIDERS.md)
- [Fórmulas financieras](docs/FINANCIAL_FORMULAS.md)

## Sistema multiagente (Antigravity / Claude Code / Codex)

Para ahorrar tokens y coordinar varios agentes sin conflictos de archivos:

- [AGENTS.md](AGENTS.md) — Punto de entrada universal y reglas del repositorio.
- [CLAUDE.md](CLAUDE.md) — Puntero compacto auto-cargado por Claude Code.
- `.agents/` — Estado vivo y coordinación:
  - [STATE.md](.agents/STATE.md) (snapshot compacto `< 80` líneas)
  - [TASKS.md](.agents/TASKS.md) (tablero compartido y bloqueo por tarea)
  - [DECISIONS.md](.agents/DECISIONS.md) (ADRs compactos)
  - [ROLES.md](.agents/ROLES.md) (propiedad de carpetas + plantilla de prompt)
  - [HANDOFF.md](.agents/HANDOFF.md) (últimos 5 relevos, máx. 6 líneas cada uno)

## Aviso legal

Los datos demo son ficticios. Las herramientas de Valorae tienen fines analíticos y educativos y no constituyen asesoramiento financiero.
