# HANDOFF.md — Registro de Relevos (Máx. 5 entradas)

Añadir nuevas entradas **arriba** (máx. 6 líneas por entrada). Eliminar la 6ª para mantener el contexto pequeño.

---

## 2026-12-21 · Codex · VC-LIVE bloqueado por cuota diaria
- Gemini real 3.5 Flash (Google devolvió 3.6, aceptado). Fallaron citas y hubo 503/429. Sin push. Reintento estimado 09:00 CET.
- Validación de recompras y extracción de citas corregidas localmente. tsc, ESLint, 93 pruebas y build OK.
- Repetir META GOOGL ORCL NVDA TSM BABA con servidor en 3492 y GEMINI_MODEL=gemini-3.5-flash. Revisar script temporal vericap-flash.cjs antes de usarlo. Push solo si todo pasa.

## 2026-12-21 · Codex · VC-AUD
- Ejemplo real por defecto. Auditor con fuentes SEC indexadas, control de citas, puntos porcentuales y cobertura. META indexada localmente.
- tsc, ESLint, 91 pruebas y build webpack OK. Playwright comprobó inicio y persistencia. Respuesta de Gemini simulada, sin gastar cuota.

## 2026-12-20 · antigravity · Wave 4 completada (Fases 9–13) · VeriCap 2.0
- Hecho: **V2-12** `src/lib/server/env.ts`, `GET /api/health` (sin secretos) y `.env.example`. **V2-09** enlaces contextuales (`Investigación IA` en ficha y `Ctrl+K`, `/alerts`, `/lab`). **V2-10** `tests/api-integration.test.ts` (incl. `PrismaDocumentStore` mock), `test:coverage` y `.github/workflows/ci.yml`. **V2-11** 8 guías en `docs/*.md`, `README.md`/`README.es.md` ampliados con métricas reales y guía privada de entrevista/CV fuera del repo.
- Verificado: **13/13 rutas HTTP `200`** · `tsc 0` · `eslint 0` · `vitest 24/24 (87 tests)` · `eval:offline` (C `74/80`, F1 `0.9516`) · `eval:rag` (E/F `MRR 1.0`, `nDCG@5 1.0`) · `next build --webpack`.
- Nota: `V2-03` sigue `IMPLEMENTED_PENDING_EXTERNAL_VALIDATION` (Postgres `5432` no activo). Sin `git push`.

## 2026-12-20 · antigravity · Cierre Wave 2 + Wave 3 (Fases 6, 7 y 8)
- Hecho: **V2-05** Function Calling nativo Gemini (`role: "user"`, 14 tools Zod, `planner.ts` puro). **V2-03** `PrismaDocumentStore` lazy. **V2-08** observabilidad + `RateLimitStore`. **V2-06** `rules-engine.ts`, `/api/thesis/*`, `ThesisHealthPanel` y `/alerts`. **V2-07** AI Eval Lab (100 casos, A–G, CLI `eval:*`, `/lab`).
- Verificado: `tsc 0` · `eslint 0` · `vitest 23/23 (82 tests)` · `next build --webpack 33/33` · live SEC RAG `NVDA` · live Gemini native tool-use · `eval:ai --limit 10` (`10/10`, p50 `463ms`, `$0.000327`).

## 2026-12-20 · Codex · ES/EN
- Selector persistente, interfaz y agente bilingües en local. README y cuatro capturas EN publicados 38c34b4.
- tsc, ESLint, 71 pruebas y build webpack OK. Playwright ES/EN y móvil 375 px.
