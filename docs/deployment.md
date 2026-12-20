# Deployment Guide

## Local Development (Zero DB / Zero Keys)
```powershell
pnpm install --frozen-lockfile
$env:FINANCIAL_DATA_PROVIDER = "free"
pnpm dev
```
Open `/dashboard`, `/company/NVDA`, `/calculators/dcf`, `/research`, `/alerts`, and `/lab`.

## Optional PostgreSQL + pgvector
```powershell
docker compose up -d
pnpm db:generate
```
Set in `.env`:
```env
DATABASE_URL="postgresql://vericap:vericap@localhost:5432/vericap?schema=public"
USE_POSTGRES_DOCUMENT_STORE="true"
```

## Vercel / Production
- Build command: `pnpm build` (`next build --webpack`).
- Configure `FINANCIAL_DATA_PROVIDER`, `SEC_USER_AGENT`, and optionally `GEMINI_API_KEY` + `GEMINI_MODEL`.
- Keep `ENABLE_EVAL_LAB="false"` in public production unless you want developer evaluation tools visible.
- Check health at `GET /api/health` (returns `status`, `provider`, `documentStoreMode`, safe env booleans, and sanitized observability stats).
