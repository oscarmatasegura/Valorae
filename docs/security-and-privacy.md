# Security & Privacy Controls

1. **Prompt-Injection Defenses (`src/lib/ai/security.ts`)**:
   - System instructions are passed separately from untrusted user text and retrieved filings via native Gemini `systemInstruction`.
   - External content is wrapped in `<UNTRUSTED_*>` blocks and scanned for override/exfiltration signals (`detectPromptInjectionSignals`).
2. **PII Redaction & Minimal Data (`redactSensitivePii`)**:
   - Emails, IBANs, DNIs, card numbers, and phone numbers are redacted server-side before hitting Gemini.
   - Portfolio audits send weights (`%`), never monetary amounts or share counts.
   - Both thesis and portfolio UIs offer **"Ver datos que se enviarán a la IA"** before calling the model.
3. **Server-Side Boundaries**:
   - `GEMINI_API_KEY` and `FINANCIAL_DATA_API_KEY` stay strictly server-only; `GEMINI_MODEL` is locked on the server.
   - `/api/health` exposes boolean flags only — never secret values or connection strings.
   - Agent tools are read-only, allowlisted, Zod-validated, and capped at 15s timeout.
4. **Rate Limiting & HTTP Headers**:
   - Sliding-window per-IP and daily global limits via pluggable `RateLimitStore` (`src/lib/server/rate-limit.ts`).
   - Security headers configured in `next.config.ts` (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`).
