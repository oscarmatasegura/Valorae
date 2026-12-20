<div align="center">

# Valorae

**How fast would a company have to grow to justify today’s share price?**

[Español](README.es.md) · [Visual tour](#tour) · [Run locally](#demo) · [Engineering](#engineering)

</div>

Valorae brings company financials, valuation scenarios and a research assistant into one workspace. Choose **EN** or **ES** in the top bar. Valorae remembers your choice in this browser. Start with a stock, check what the price implies and record what would change your mind.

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

**Next,** use **Compare** to check peers, save your assumptions in **My theses**, or track positions and dividends in **My portfolio**. Export a JSON backup from **Settings** before switching browsers.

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
  B --> C[14 tools · Zod]
  D[SEC filings] --> E[Sections · BM25 + vectors]
  E --> F[Rank fusion · RRF]
  F --> C
  C --> G[Rule-based summary]
  C --> H[Optional Gemini summary]
  G --> I[Next.js · React]
  H --> I
```

| Inspect the code | What to look for |
| --- | --- |
| [Valuation](src/lib/financial/dcf.ts) · [Data lineage](src/lib/trust/) | Financial functions calculate values. Missing data appears as **—** or **N/M**. |
| [Planner](src/lib/agent/orchestrator.ts) · [Tools](src/lib/agent/tools.ts) | Rules select tools from the question. Gemini can summarize their outputs. |
| [Document retrieval](src/lib/rag/retrieval.ts) | Combines keyword and vector rankings to retrieve passages from indexed filings. |
| [Thesis checks](src/lib/ai/verification.ts) · [Tests](tests/) | Checks evidence references in thesis reviews. Interpretations still require human review. |

**Storage.** Portfolios and theses live in browser storage. The [filing index](src/server/repositories/local-document-store.ts) uses server memory and local files. The [Prisma schema](prisma/schema.prisma) and [pgvector configuration](docker-compose.yml) are groundwork for database persistence. The walkthrough uses local storage throughout.

### Reproduce the checks

```powershell
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

The test suite covers financial calculations, retrieval and tool behavior. Measuring Gemini’s accuracy on real analyst questions remains open work.

---

For research and education only. Check original filings and model assumptions before drawing conclusions.
