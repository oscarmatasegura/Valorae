# Evidence Verification & Financial Data Trust Layer

## Trust Layer (`src/lib/trust/evidence.ts`)
Every key metric carries a deterministic `FinancialEvidence` record with:
- Stable ID (`ev:{ticker}:{metric}:{period}`).
- `kind`: `"reported"`, `"calculated"`, or `"estimated"`.
- Period metadata (`fiscalPeriod`, `periodEnd`, `filingDate`), SEC accession/URL when available, formula description, and lineage `dependencies`.
- Zero arbitrary confidence percentages.

The UI exposes this directly through the accessible **"Ver origen del dato"** slide-over drawer (`src/components/trust/evidence-drawer.tsx`).

## Semantic Post-Verification (`src/lib/ai/verification.ts`)
JSON Schema + Zod validity alone does not prove factual grounding. After Gemini returns a thesis audit:
1. Every `evidenceId` is checked against the canonical `CompanyEvidenceRegistry`.
2. Hallucinated or non-existent IDs are stripped and counted (`removedHallucinatedIds`).
3. Numeric/sign mismatches are flagged and downgraded to `"no_verificable"`.
4. If verification fails, the API performs **at most 1 controlled retry** with explicit error feedback before downgrading unverified claims and surfacing warnings to the user.
