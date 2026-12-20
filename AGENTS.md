# AGENTS.md — Valorae Multi-Agent Entry Point

Universal instructions for **Antigravity**, **Claude Code**, **Codex**, and **Cursor**.

## 1. Boot Protocol (Token Saver)
Before editing any file, read **only**:
1. `.agents/STATE.md` (live snapshot & pitfalls)
2. `.agents/TASKS.md` (shared task board & ownership)
3. Top entry of `.agents/HANDOFF.md` (latest handoff)

Do **not** scan `node_modules/`, `.next/`, or read all of `docs/` unless your assigned task explicitly needs them.

## 2. Stack & Verification Commands (Windows PowerShell 5.1)
Next.js 16 (App Router) · React 19 · TypeScript 5.9 · Tailwind v4 · Recharts v3 · Decimal.js · Prisma 7 · Vitest 4.
Note: `pnpm` may not be on `PATH`. Do **not** use `&&` in PowerShell 5.1; use `;` and check `$LASTEXITCODE`.

```powershell
.\node_modules\.bin\tsc.cmd --noEmit
.\node_modules\.bin\eslint.cmd .
.\node_modules\.bin\vitest.cmd run
.\node_modules\.bin\next.cmd build
```

## 3. Hard Project Invariants
- **Brand & Language**: **Valorae**, UI 100% in **Spanish** (keep standard acronyms: `P/E`, `P/FCF`, `EV/EBIT`, `EV/EBITDA`, `ROIC`, `ROE`, `ROA`, `FCF`, `EPS`, `CAGR`, `TTM`, `NTM`, `SBC`, `WACC`, `DCF`).
- **Default Theme**: **Dark Mode** default with instant, persistent Light toggle (`valorae-theme`).
- **Data Rigor**: `null` = missing (`—` / `N/M`). **Never** substitute `0` and **never** invent financial data with an LLM.
- **Math Purity**: Financial/valuation formulas live in pure `src/lib/financial/` functions using `decimal.js` (zero React/DB imports).
- **Security Boundary**: UI components never import Prisma or read server secrets (`FINANCIAL_DATA_API_KEY` stays server-only).

## 4. Multi-Agent Coordination Rules
1. **Claim before editing**: Set your task to `IN_PROGRESS (<agent>)` in `.agents/TASKS.md` and respect directory ownership in `.agents/ROLES.md` so parallel agents never touch the same file.
2. **Respect settled ADRs**: Never reverse decisions in `.agents/DECISIONS.md` without explicit user approval.
3. **Close cleanly**: Run `tsc`, `eslint`, and `vitest` (plus `next build` if routes/SSR changed). Then update `.agents/TASKS.md`, refresh `.agents/STATE.md` (keep `< 80` lines), and prepend a **max 6-line** entry to `.agents/HANDOFF.md` (retain only the 5 most recent entries).
