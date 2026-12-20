<div align="center">

# VeriCap

**How fast would a company have to grow to justify today’s share price?**

[Español](README.es.md) · [Visual tour](#tour) · [Run locally](#demo) · [Engineering](#engineering)

</div>

VeriCap brings company financials, valuation scenarios and a research assistant into one workspace. Choose **EN** or **ES** in the top bar. VeriCap remembers your choice in this browser. Start with a stock, check what the price implies and record what would change your mind.

![Watchlist of nine public companies ranked by quality](docs/screenshots/dashboard.png)

<a id="tour"></a>
## One stock, three questions

Follow **NVIDIA (NVDA)** from a watchlist of nine public companies to a reverse valuation. Figures reflect the app at capture time and change with market data.

| Share price | Discount rate | Time horizon | Implied annual cash flow growth |
| :---: | :---: | :---: | :---: |
| **$141.22** | **10%** | **5 years** | **13.8%** |

### 01 · How profitable is the business?

Open **NVDA** and select **View sources** to inspect the data. The 66.1% operating margin shown here means NVIDIA earned $66.10 in operating profit per $100 of sales.

![NVIDIA overview, margins and quality breakdown](docs/screenshots/company.png)

### 02 · How much growth does the price imply?

A discounted cash flow model (DCF) estimates what future cash is worth today. **Reverse DCF** starts from the share price and solves for growth. With 10% as the discount rate and 3% growth after year five, NVDA needs **13.8% annual free cash flow growth** for five years under this model.

![DCF calculator with adjustable assumptions and the implied growth rate](docs/screenshots/dcf.png)

**Try it.** change the discount rate while keeping the other inputs fixed. Watch how the growth requirement changes. The result depends on your assumptions.

### 03 · Can I reproduce the answer?

Open **AI Research**, enter `NVDA` in the ticker field and ask this question.

> What growth does NVIDIA’s share price imply using reverse DCF?

The execution log shows two steps. The assistant retrieves financial metrics and runs the reverse valuation. This capture uses the rule-based planner with Gemini disabled. The same **13.8%** appears in both views.

![Research assistant showing both tool calls and the calculated result](docs/screenshots/research.png)

**Next,** use **Compare** to check peers, track red lines in **My theses → Thesis health** and **Alerts** (`/alerts`), record positions and dividends in **My portfolio**, or open the **AI Evaluation Lab** (`/lab`) from **Settings → Developer mode**. Export a JSON backup from **Settings** before switching browsers.

<a id="demo"></a>
## Run locally

With Node.js 22.12+ and pnpm installed, run the following in PowerShell from a fresh checkout. Set SEC_USER_AGENT in .env to your app name and a valid contact. Live data requires internet access. The walkthrough needs no database or API key. Keep Gemini unconfigured to reproduce the rule-based response.

```powershell
pnpm install --frozen-lockfile
$env:FINANCIAL_DATA_PROVIDER = "free"
pnpm dev
```

Open [Dashboard](http://localhost:3000/dashboard) → **EN** → **Live stocks** → [NVDA](http://localhost:3000/company/NVDA) → [DCF](http://localhost:3000/calculators/dcf?ticker=NVDA) → [AI Research](http://localhost:3000/research).

<details>
<summary><strong>Optional setup · live data, filings and Gemini</strong></summary>

Use [.env.example](.env.example) as a template for a private `.env`. Remove the shell override above or open a fresh terminal, then restart the server.

| Feature | Setup |
| --- | --- |
| SEC EDGAR + Yahoo Finance | `FINANCIAL_DATA_PROVIDER=free` · Set `SEC_USER_AGENT` to your app name and a valid contact. |
| SEC document search | In **AI Research**, select a real ticker such as MSFT and click **Index SEC filings** before searching. |
| Thesis and portfolio reviews | Set `GEMINI_API_KEY` and choose an available `GEMINI_MODEL`. Requests can consume quota and send content to Google. |
| Document vectors | Local word hashing by default. Set `RAG_EMBEDDING_PROVIDER=gemini` with a key for remote embeddings. |
| Massive | `FINANCIAL_DATA_PROVIDER=massive` + `FINANCIAL_DATA_API_KEY` |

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
  C --> G[Gemini native Function Calling]
  C --> H[Offline rule-based planner]
  G --> I[Semantic verifier · PII & injection checks]
  H --> I
  I --> J[Next.js UI · /research · /alerts]
  I --> K[AI Evaluation Lab · /lab]
```

| Inspect the code | What to look for |
| --- | --- |
| [Valuation](src/lib/financial/dcf.ts) · [Data lineage](src/lib/trust/) | Financial functions calculate values. Missing data appears as **—** or **N/M**. |
| [Native tool agent](src/lib/agent/orchestrator.ts) · [Tools](src/lib/agent/tools.ts) | Gemini native **Function Calling** across 14 read-only Zod tools, with a pure rule-based [planner](src/lib/agent/planner.ts) fallback. |
| [Document retrieval](src/lib/rag/retrieval.ts) | Combines BM25 + vectors via RRF (`k = 60`), section/table reranking, and strict `filingDate < asOfDate` filtering. |
| [Thesis health](src/lib/thesis/rules-engine.ts) · [Alerts](src/app/alerts/page.tsx) | Deterministic condition evaluator tracking red lines with explicit user approval for suggested rules. |
| [Verification](src/lib/ai/verification.ts) · [Security](src/lib/ai/security.ts) | Checks `evidenceIds`, numeric/sign mismatches, PII redaction, and prompt-injection signals. |
| [AI Evaluation Lab](src/lib/eval/) · [Observability](src/lib/server/observability.ts) | 100 structured cases (`28 dev / 72 eval`), IR & classification metrics, `/lab` UI, and p50/p95 latency & token tracking. |

### AI Evaluation Lab (`/lab`)

![VeriCap AI Evaluation Lab comparing strategies A through G and a live Gemini run](docs/screenshots/lab.png)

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

#### Controlled live Gemini sample (`pnpm eval:ai --limit 10`)

| Model | Split / Sample | Passed | F1 | Latency (p50 / p95) | Tokens (in / out) | Est. cost |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| `gemini-3.5-flash-lite` | `eval` (`n = 10` stratified) | 10/10 (100%) | 1.00 | 463 ms / 606 ms | 1,348 / 481 | `$0.000327` |

**Storage.** Portfolios and theses live in browser storage. The [filing index](src/server/repositories/local-document-store.ts) uses server memory and local files by default, with a lazy [PrismaDocumentStore](src/server/repositories/prisma-repository.ts) and [pgvector setup](docker-compose.yml) ready for PostgreSQL. Check runtime flags at `GET /api/health`.

### Documentation
[AI Architecture](docs/ai-architecture.md) · [RAG Pipeline](docs/rag-pipeline.md) · [AI Evaluation](docs/ai-evaluation.md) · [Evidence Verification](docs/evidence-verification.md) · [Point-in-Time Data](docs/point-in-time-data.md) · [Security & Privacy](docs/security-and-privacy.md) · [Deployment](docs/deployment.md) · [Limitations](docs/limitations.md)

### Reproduce the checks

```powershell
pnpm typecheck
pnpm lint
pnpm test
pnpm eval:compare
pnpm build
```

The test suite covers financial calculations, point-in-time valuation, retrieval, native tool schemas, thesis rules, observability, and API integration. Live Gemini evaluation used a small stratified sample (`n = 10`); see [docs/ai-evaluation.md](docs/ai-evaluation.md) and [docs/limitations.md](docs/limitations.md).

---

For research and education only. Check original filings and model assumptions before drawing conclusions.
