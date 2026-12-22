<div align="center">

# VeriCap

**Verifiable equity research, deterministic valuation, and SEC-grounded AI.**

*How fast would a company have to grow to justify today’s share price?*

[![CI](https://github.com/oscarmatasegura/VeriCap/actions/workflows/ci.yml/badge.svg)](https://github.com/oscarmatasegura/VeriCap/actions/workflows/ci.yml)
![Tests](https://img.shields.io/badge/tests-116%20passing%20(29%20suites)-10b981)
![Next.js](https://img.shields.io/badge/Next.js-16-0f172a)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6)
![Prisma](https://img.shields.io/badge/Prisma-7%20%2B%20pgvector-2d3748)
![Vitest](https://img.shields.io/badge/Vitest-4-6e9f18)

[Español](README.es.md) · [Highlights](#highlights) · [Visual tour](#tour) · [Run locally](#demo) · [Engineering](#engineering)

</div>

VeriCap brings company financials, valuation scenarios, thesis tracking, portfolio review, and a grounded research assistant into one workspace. Choose **EN** or **ES** in the top bar (stored in your browser). Start with a stock, inspect what the price implies, verify claims against official SEC filings, and record what would change your mind.

![Watchlist of nine public companies ranked by quality](docs/screenshots/dashboard.png)

<a id="highlights"></a>
## Engineering highlights

- **Deterministic financial engine (`decimal.js`):** Pure TypeScript modules compute split-adjusted EPS/shares, ROIC, TTM, DCF, Reverse DCF, `Owner Earnings / EV` (normalizing high-ROIC Growth CapEx without hiding reported FCF), smart SBC calibration, and `12M vs 3Y` growth acceleration. Missing values stay `null` (`—` / `N/M`). The LLM never performs financial math.
- **Bilingual hybrid SEC RAG:** On-demand ingestion of `10-K`, `10-Q`, and `20-F` filings from SEC EDGAR with structural section/table parsing, BM25 + vector retrieval fused via Reciprocal Rank Fusion (`k = 60`), anti-boilerplate quantitative reranking, round-robin clause coverage, and strict `filingDate < asOfDate` point-in-time filtering.
- **14-tool native Function Calling agent:** Zod-validated read-only tools spanning fundamentals, DCF/Reverse DCF, peer comparison, SEC document search, portfolio exposure, and thesis review — with a deterministic rule-based planner fallback when no AI key is configured.
- **Post-LLM semantic verification & privacy:** Structured JSON outputs validated by Zod *plus* deterministic post-verification requiring real `ev:*` / `sec:*` evidence IDs, digit-strict literal quotes linked directly to `sec.gov`, 1 controlled retry, `<UNTRUSTED_*>` prompt-injection boundaries, automatic PII redaction, and weights-only portfolio audits.
- **AI Evaluation Lab (`/lab`):** 100 structured cases (`28 dev / 72 eval`) benchmarking strategies `A`–`G` plus controlled live runs with classification/IR metrics and p50/p95 latency & token tracking.

<a id="tour"></a>
## Visual tour — one stock, four workflows

Follow **NVIDIA (NVDA)** from a watchlist to a reverse valuation and reproducible agent trace, then see **Alphabet (GOOGL)** verified against its real `10-K` and the built-in 6-stock sample portfolio. Figures reflect the app at capture time and update with live market data.

| Share price | Operating margin | Quality / Valuation | Reverse DCF (5Y · 10% WACC) |
| :---: | :---: | :---: | :---: |
| **$141.44** | **66.1%** | **88 (A) / 86 (Attractive)** | **13.8% FCF CAGR** |

### 01 · How profitable is the business?

Open **NVDA** and select **View sources** to inspect data lineage. The **66.1%** operating margin means NVIDIA earned $66.10 in operating profit per $100 of sales, while the **Quality Scorecard** keeps business quality (`88`, Grade A) strictly independent of price (`86`, Attractive).

![NVIDIA overview, margins and quality breakdown](docs/screenshots/company.png)

Scroll down to explore the interactive **financial charts wall**: Revenue, Diluted EPS, Free Cash Flow, Diluted Shares (color-coded for buybacks vs. dilution), Operating Income (EBIT), and Net Income default to a clean **5Y** view expandable to **3Y / 10Y / Quarterly**, alongside a custom **Studio** chart builder and one-click PNG export.

![Multi-year financial charts for NVIDIA including Revenue, Diluted EPS, Free Cash Flow, Diluted Shares, EBIT and Net Income](docs/screenshots/charts.png)

### 02 · How much growth does the price imply?

A discounted cash flow model (DCF) estimates what future cash is worth today. **Reverse DCF** starts from the share price and solves for required growth. At **$141.44** with a **10.0%** discount rate and **3.0%** terminal growth, NVDA needs **13.8% annual free cash flow growth** over **5 years** under this model.

![DCF calculator with adjustable assumptions and the implied growth rate](docs/screenshots/dcf.png)

**Try it.** Change the discount rate while keeping the other inputs fixed and watch the implied growth rate update instantly.

### 03 · Can I reproduce the answer with tool calling?

Open **AI Research**, enter `NVDA` in the ticker field, and ask:

> What growth does NVIDIA's share price imply using reverse DCF?

The execution log displays each read-only tool call (`Checking profile`, `Calculating reverse DCF`, `Calculating metrics and ROIC`) with millisecond timings and clean Markdown output. In this capture, the agent used a **10-year** horizon (**9.05%** implied FCF CAGR) compared with the calculator’s **5-year** default (**13.8%**).

![Research assistant showing tool calls and formatted Markdown output](docs/screenshots/research.png)

### 04 · Verify theses against SEC filings & review your portfolio

In **My theses**, VeriCap decomposes your thesis into atomic claims and checks them against real financial statements and indexed `10-K`/`10-Q` filings. On **GOOGL**, it confirms share repurchases and Google Cloud operating income growth (`+$7.8 billion`) with literal quotes linking straight to `sec.gov`, flags `"caja neta"` (net cash) as **contradicted** (`Net debt: $69,784 M`), and marks unverified moat statements honestly as insufficient evidence.

![GOOGL thesis editor with verified SEC 10-K quotes and sec.gov links](docs/screenshots/theses.png)

In **My portfolio**, track positions, weights, cost basis, P&L, Fair Values, and Margins of Safety. The built-in 6-position sample (`GOOGL`, `META`, `NVDA`, `TSM`, `ORCL`, `BABA`) computes portfolio-level Quality (`76`), ROIC (`32.8%`), FCF Yield / EV, upside to Fair Value (`+19.4%`), and concentration (`Top 3: 65%`), with privacy-preserving AI reviews that share **only relative weights (`%`)** and redact PII automatically.

![Portfolio workspace with KPIs, weights, P&L, and Fair Value targets](docs/screenshots/portfolio.png)

**More workflows:** use **Compare** for peer analysis, track quantitative red lines in **Alerts** (`/alerts`), check S&P 500 forward estimates in **S&P estimates**, or visit `/lab` directly in the browser to inspect the **AI Evaluation Lab**. Export a JSON backup from **Settings** before switching browsers.

<a id="demo"></a>
## Run locally

Requires **Node.js 22.12+** and **pnpm**. No database or API key is required for the core walkthrough (leave AI keys unset to use the deterministic rule-based planner).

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

Open [Dashboard](http://localhost:3000/dashboard) → **EN** → **Live stocks** → [NVDA](http://localhost:3000/company/NVDA) → [DCF](http://localhost:3000/calculators/dcf?ticker=NVDA) → [AI Research](http://localhost:3000/research) → [My theses](http://localhost:3000/theses) → [My portfolio](http://localhost:3000/portfolio).

<details>
<summary><strong>Optional setup · live data, SEC filings, AI reviews & PostgreSQL</strong></summary>

Copy [.env.example](.env.example) to a private `.env`, remove any temporary shell override, and restart the server.

| Feature | Setup |
| --- | --- |
| SEC EDGAR + Yahoo Finance | `FINANCIAL_DATA_PROVIDER=free` · Set `SEC_USER_AGENT` to your app name and a valid contact email. |
| SEC document search (RAG) | In **AI Research**, select a ticker (e.g. `MSFT`, `GOOGL`, `ORCL`) and click **Index SEC filings**. |
| AI reviews & tool agent | Set `GEMINI_API_KEY` and `GEMINI_MODEL` in `.env` (server-only). Requests may consume quota and send minimized context to Google. |
| Document vectors | Local hashing by default. Set `RAG_EMBEDDING_PROVIDER=gemini` with a key for remote embeddings. |
| PostgreSQL + pgvector | Optional via [docker-compose.yml](docker-compose.yml) and `DATABASE_URL`; falls back to local file storage when unset. |
| Massive provider | `FINANCIAL_DATA_PROVIDER=massive` + `FINANCIAL_DATA_API_KEY` |

</details>

<a id="engineering"></a>
## How the answer is built

```mermaid
flowchart TD
  A[SEC XBRL · Yahoo · Demo] --> B[TypeScript · Decimal.js]
  B --> C[14 read-only tools · Zod]
  D[SEC filings 10-K/10-Q/20-F] --> E[Sections · BM25 + vectors]
  E --> F[Rank fusion RRF + asOfDate]
  F --> C
  C --> G[Native Function Calling Agent]
  C --> H[Offline rule-based planner]
  G --> I[Semantic verifier · PII & injection checks]
  H --> I
  I --> J[Next.js UI · /research · /theses · /alerts]
  I --> K[AI Evaluation Lab · /lab]
```

| Inspect the code | What to look for |
| --- | --- |
| [Financial engine](src/lib/financial/insights.ts) · [DCF](src/lib/financial/dcf.ts) | `Owner Earnings / EV` for high-ROIC Growth CapEx, SBC dilution calibration, `12M vs 3Y` growth acceleration, `Forward P/E`, and strict `null` handling. |
| [Data lineage](src/lib/trust/) | Stable `FinancialEvidence` IDs (`ev:*`, `sec:*`), units, fiscal periods, filing dates, and provenance drawer. |
| [Native tool agent](src/lib/agent/orchestrator.ts) · [Tools](src/lib/agent/tools.ts) | Native **Function Calling** across 14 read-only Zod tools, with a pure rule-based [planner](src/lib/agent/planner.ts) fallback. |
| [SEC evidence & RAG](src/lib/ai/filing-evidence.ts) · [Retrieval](src/lib/rag/retrieval.ts) | Bilingual clause/entity retrieval, anti-boilerplate quantitative reranking, BM25 + cosine via RRF (`k = 60`), and `filingDate < asOfDate` filtering. |
| [Verification & security](src/lib/ai/verification.ts) · [Portfolio audit](src/lib/ai/portfolio-audit.ts) | Digit-strict literal SEC quote checks, acronym equivalence (`CapEx`, `RPO`, `OCI`, `FCF`, `DAP`), ticker validation, PII redaction, and `<UNTRUSTED_*>` isolation. |
| [Thesis health](src/lib/thesis/rules-engine.ts) · [Alerts](src/app/alerts/page.tsx) | Deterministic condition evaluator tracking red lines with explicit user approval for suggested rules. |
| [AI Evaluation Lab](src/lib/eval/) · [Observability](src/lib/server/observability.ts) | 100 structured cases (`28 dev / 72 eval`), IR & classification metrics, `/lab` UI, and p50/p95 latency & token tracking. |

### AI Evaluation Lab (`/lab`)

![VeriCap AI Evaluation Lab comparing strategies A through G and a live run](docs/screenshots/lab.png)

#### Offline deterministic & RAG retrieval (`pnpm eval:compare`)
Measures real TypeScript modules (semantic verifier, security detectors, BM25/cosine/RRF retrieval over `src/lib/eval/corpus.ts`, and tool planner). **Does not represent live LLM scores.**

| Suite | Mode | Passed | Pass Rate | F1 | Recall@3 / MRR / nDCG@5 |
| --- | --- | :---: | :---: | :---: | :---: |
| `A_basic_prompt` | `offline_deterministic` | 15/80 | 18.8% | — | — |
| `B_structured_dossier` | `offline_deterministic` | 40/80 | 50.0% | 0.5555 | — |
| `C_dossier_semantic_verifier` | `offline_deterministic` | 74/80 | 92.5% | 0.9516 | — |
| `D_rag_semantic` | `offline_deterministic` | 10/10 | 100.0% | — | 1.00 / 0.95 / 0.9631 |
| `E_rag_hybrid_rrf` | `offline_deterministic` | 10/10 | 100.0% | — | 1.00 / 1.00 / 1.00 |
| `F_rag_hybrid_rerank` | `offline_deterministic` | 10/10 | 100.0% | — | 1.00 / 1.00 / 1.00 |
| `G_deterministic_agent` | `offline_deterministic` | 10/10 | 100.0% | — | — |

#### Controlled live sample (`pnpm eval:ai --limit 10`)

| Model | Split / Sample | Passed | F1 | Latency (p50 / p95) | Tokens (in / out) | Est. cost |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| `gemini-3.5-flash-lite` | `eval` (`n = 10` stratified) | 10/10 (100%) | 1.00 | 463 ms / 606 ms | 1,348 / 481 | `$0.000327` |

**Storage.** Portfolios and theses live in browser storage. The [filing index](src/server/repositories/local-document-store.ts) uses server memory and local files by default, with a lazy [PrismaDocumentStore](src/server/repositories/prisma-repository.ts) and [pgvector setup](docker-compose.yml) ready for PostgreSQL. Check runtime flags at `GET /api/health`.

### Documentation
[AI Architecture](docs/ai-architecture.md) · [RAG Pipeline](docs/rag-pipeline.md) · [AI Evaluation](docs/ai-evaluation.md) · [Evidence Verification](docs/evidence-verification.md) · [Point-in-Time Data](docs/point-in-time-data.md) · [Security & Privacy](docs/security-and-privacy.md) · [Deployment](docs/deployment.md) · [Limitations](docs/limitations.md)

### Reproduce the checks

Run locally (also automated via [GitHub Actions CI](.github/workflows/ci.yml)):

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm eval:compare
pnpm build
```

The suite covers **29 test files (116 tests)** across financial calculations, stock-split normalization, Growth CapEx normalization, growth acceleration, point-in-time valuation, bilingual SEC retrieval, literal quote verification, portfolio audit hardening, safe Markdown rendering, native tool schemas, thesis rules, observability, and API integration. See [docs/ai-evaluation.md](docs/ai-evaluation.md) and [docs/limitations.md](docs/limitations.md).

---

For research and education only. Always verify original filings and model assumptions before making investment decisions.
