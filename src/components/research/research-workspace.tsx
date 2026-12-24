"use client";

import { useTranslate } from "@/lib/i18n/language";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Bot,
  CheckCircle2,
  Database,
  ExternalLink,
  FileSearch,
  FileText,
  GitCompareArrows,
  LoaderCircle,
  Send,
  Sparkles,
  Wrench,
} from "lucide-react";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { cn } from "@/lib/utils";

type Mode = "agent" | "rag" | "diff";

type IndexedDoc = {
  id: string;
  ticker: string;
  formType: string;
  accessionNumber: string;
  filingDate: string;
  fiscalYear: number | null;
  sourceUrl: string;
  chunkCount: number;
  embeddingModel: string;
};

type AgentResponse = {
  requestId: string;
  question: string;
  mode: "gemini_agent" | "deterministic_planner";
  fallbackNotice?: string | null;
  answer: string;
  steps: { step: number; tool: string; label: string; ok: boolean; latencyMs: number; source: string }[];
  toolResults: { tool: string; ok: boolean; latencyMs: number; source: string; summary: string; result: unknown }[];
};

type RagResponse = {
  ticker: string;
  question: string;
  embeddingModel: string;
  mode: string;
  answer: {
    summary: string;
    keyFindings: { statement: string; citationIds: string[] }[];
    limitations: string;
    notFound: string;
  };
  sources: {
    id: string;
    formType: string;
    filingDate: string;
    section: string;
    isTable: boolean;
    sourceUrl: string;
    excerpt: string;
    bm25Score: number;
    semanticScore: number;
  }[];
  removedHallucinatedCitations: number;
};

type DiffResponse = {
  ready: boolean;
  message: string;
  latestDoc: IndexedDoc | null;
  previousDoc: IndexedDoc | null;
  addedHighlights: string[];
  removedHighlights: string[];
};

const QUICK_PROMPTS = [
  "Compara Microsoft, Google y Meta usando ROIC, FCF, valoración y Reverse DCF.",
  "¿Qué crecimiento necesita NVIDIA para justificar su precio con WACC del 10%?",
  "¿Qué factores de riesgo y CapEx aparecen en el último 10-K?",
  "Resume las métricas de calidad y el consenso Forward P/E de TSM.",
];

const QUICK_TICKERS = ["GOOGL", "META", "NVDA", "TSM", "ORCL", "MSFT"];

function ResearchWorkspaceInner() {
  const tr = useTranslate();
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";
  const initialTicker = searchParams.get("ticker")?.toUpperCase() ?? "GOOGL";

  const [mode, setMode] = useState<Mode>("agent");
  const [ticker, setTicker] = useState(initialTicker);
  const [question, setQuestion] = useState(initialQuery);
  const [section, setSection] = useState("Risk Factors");
  const [docs, setDocs] = useState<IndexedDoc[]>([]);
  const [indexing, setIndexing] = useState(false);
  const [indexNotice, setIndexNotice] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [agentResult, setAgentResult] = useState<AgentResponse | null>(null);
  const [ragResult, setRagResult] = useState<RagResponse | null>(null);
  const [diffResult, setDiffResult] = useState<DiffResponse | null>(null);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/rag/index?ticker=${encodeURIComponent(ticker)}`);
        if (!res.ok || !active) return;
        const data = await res.json() as { documents?: IndexedDoc[] };
        if (active) setDocs(data.documents ?? []);
      } catch {}
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [ticker]);

  async function indexFilings() {
    setIndexing(true);
    setIndexNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/rag/index", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticker, maxFilings: 2, formTypes: ["10-K", "20-F", "10-Q"] }),
      });
      const data = await res.json() as { newlyIndexed?: number; skipped?: number; documents?: IndexedDoc[]; errors?: string[]; error?: string };
      if (!res.ok) throw new Error(data.error || "Error indexando filings SEC");
      setDocs(data.documents ?? []);
      setIndexNotice(
        `Indexados: ${data.newlyIndexed ?? 0} nuevos · ${data.skipped ?? 0} ya en caché${data.errors?.length ? ` · ${data.errors.length} avisos` : ""}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron indexar los filings");
    } finally {
      setIndexing(false);
    }
  }

  async function runQuery(customQuestion?: string) {
    const q = (customQuestion ?? question).trim();
    if (mode !== "diff" && q.length < 5) {
      setError("Escribe una pregunta de al menos 5 caracteres.");
      return;
    }
    setRunning(true);
    setError(null);
    try {
      if (mode === "agent") {
        const res = await fetch("/api/agent/research", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question: q, ticker }),
        });
        const data = await res.json() as AgentResponse | { error?: string };
        if (!res.ok || !("steps" in data)) throw new Error("error" in data ? data.error : "Error ejecutando agente");
        setAgentResult(data);
      } else if (mode === "rag") {
        const res = await fetch("/api/rag/query", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ticker, question: q, topK: 6 }),
        });
        const data = await res.json() as RagResponse | { error?: string };
        if (!res.ok || !("sources" in data)) throw new Error("error" in data ? data.error : "Error en consulta RAG");
        setRagResult(data);
      } else {
        const res = await fetch(`/api/rag/index?ticker=${encodeURIComponent(ticker)}&compareSection=${encodeURIComponent(section)}`);
        const data = await res.json() as DiffResponse;
        if (!res.ok) throw new Error("No se pudo comparar informes");
        setDiffResult(data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="page">
      <div className="mb-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="eyebrow flex items-center gap-1.5 text-[var(--accent)]">
            <Sparkles size={12} />
            {tr("Análisis asistido")}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            {tr("Investigación IA")}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--muted)]">
            {tr("Pregunta sobre valoración, compara empresas o consulta informes oficiales (10-K y 10-Q) con cifras y fuentes verificables.")}
          </p>
        </div>

        <div className="flex w-fit max-w-full flex-wrap gap-1 rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] p-0.5 text-xs font-bold">
          {([
            ["agent", "Agente Financiero", Bot],
            ["rag", "Documentos SEC (RAG)", FileSearch],
            ["diff", "Comparar 10-K", GitCompareArrows],
          ] as [Mode, string, typeof Bot][]).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setMode(key)}
              className={cn(
                "inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 transition-colors",
                mode === key ? "bg-[var(--brand)] text-white" : "text-[var(--muted)] hover:text-[var(--foreground)]",
              )}
            >
              <Icon size={13} />
              {tr(label)}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* MAIN PANE */}
        <div className="space-y-4">
          {/* Ticker + Filing Indexer Bar */}
          <section className="panel p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={ticker}
                  onChange={(e) => setTicker(e.target.value.toUpperCase())}
                  className="focus-ring num h-9 w-24 rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-3 text-xs font-extrabold"
                  placeholder={tr("GOOGL")}
                />
                <div className="flex flex-wrap gap-1">
                  {QUICK_TICKERS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTicker(t)}
                      className={cn(
                        "num rounded-md border px-2 py-1 text-[10.5px] font-bold transition-colors",
                        ticker === t
                          ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]"
                          : "border-[var(--line)] text-[var(--muted)] hover:text-[var(--foreground)]",
                      )}
                    >
                      {tr(t)}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={indexing}
                onClick={() => void indexFilings()}
                className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--line-strong)] bg-[var(--surface-muted)] px-3 text-xs font-bold hover:border-[var(--brand)] disabled:opacity-60"
              >
                {indexing ? <LoaderCircle size={13} className="animate-spin" /> : <Database size={13} />}
                {tr(indexing ? "Indexando SEC…" : `Indexar filings SEC (${docs.length})`)}
              </button>
            </div>
            {indexNotice && (
              <p className="mt-2.5 text-[11px] font-semibold text-[var(--positive)]">{tr(indexNotice)}</p>
            )}
          </section>

          {/* Query Box */}
          <section className="panel p-5">
            {mode === "diff" ? (
              <div className="flex flex-wrap items-end gap-3">
                <label className="flex-1">
                  <span className="mb-1 block text-xs font-bold text-[var(--muted)]">{tr("Sección anual a comparar (")}{ticker})</span>
                  <select
                    value={section}
                    onChange={(e) => setSection(e.target.value)}
                    className="focus-ring h-10 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-3 text-xs font-bold"
                  >
                    <option value="Risk Factors">{tr("Factores de riesgo")}</option>
                    <option value="MD&A">{tr("Análisis de la dirección (MD&A)")}</option>
                    <option value="Liquidity and Capital Resources">{tr("Liquidez y recursos de capital")}</option>
                    <option value="Business">{tr("Descripción del negocio")}</option>
                    <option value="Debt">{tr("Deuda y financiación")}</option>
                  </select>
                </label>
                <button
                  type="button"
                  disabled={running}
                  onClick={() => void runQuery()}
                  className="focus-ring inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--brand)] px-4 text-xs font-bold text-white hover:opacity-90 disabled:opacity-60"
                >
                  {running ? <LoaderCircle size={14} className="animate-spin" /> : <GitCompareArrows size={14} />}
                  {tr("Comparar últimos 10-K")}
                </button>
              </div>
            ) : (
              <>
                <div className="flex gap-2">
                  <input
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void runQuery();
                    }}
                    placeholder={
                      tr(mode === "agent"
                        ? "Pregunta sobre valoración, Reverse DCF, comparativas o riesgos…"
                        : `Pregunta sobre los documentos SEC de ${ticker} (riesgos, CapEx, márgenes…)`)
                    }
                    className="focus-ring h-11 flex-1 rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] px-4 text-sm"
                  />
                  <button
                    type="button"
                    disabled={running}
                    onClick={() => void runQuery()}
                    className="focus-ring inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-[#3b82f6] to-[#06b6d4] px-5 text-xs font-bold text-white shadow-sm hover:opacity-90 disabled:opacity-60"
                  >
                    {running ? <LoaderCircle size={15} className="animate-spin" /> : <Send size={14} />}
                    {tr("Investigar")}
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((qp) => (
                    <button
                      key={qp}
                      type="button"
                      onClick={() => {
                        setQuestion(tr(qp));
                        void runQuery(tr(qp));
                      }}
                      className="rounded-full border border-[var(--line)] bg-[var(--surface-muted)]/60 px-2.5 py-1 text-[10.5px] font-medium text-[var(--muted)] transition-colors hover:border-[var(--brand)] hover:text-[var(--foreground)]"
                    >
                      {tr(qp)}
                    </button>
                  ))}
                </div>
              </>
            )}

            {error && (
              <p className="mt-3 rounded-lg bg-rose-500/10 p-2.5 text-xs text-[var(--negative)]">{tr(error)}</p>
            )}
          </section>

          {/* AGENT RESULT */}
          {mode === "agent" && agentResult && (
            <section className="panel space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="eyebrow flex items-center gap-1.5 text-[var(--positive)]">
                  <CheckCircle2 size={13} />
                  {tr(agentResult.mode === "gemini_agent" ? "Análisis completado" : "Cálculo determinista")}
                </span>
              </div>

              {agentResult.fallbackNotice && (
                <p className="rounded-lg border border-amber-500/25 bg-amber-500/[0.08] px-3 py-2 text-xs text-[var(--warning)]">
                  {tr(agentResult.fallbackNotice)}
                </p>
              )}

              {/* Transparent Tool Execution Log */}
              <div className="flex flex-wrap gap-2">
                {agentResult.steps.map((s) => (
                  <span
                    key={`${s.step}-${s.tool}`}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10.5px] font-bold",
                      s.ok
                        ? "border-emerald-500/25 bg-emerald-500/10 text-[var(--positive)]"
                        : "border-rose-500/25 bg-rose-500/10 text-[var(--negative)]",
                    )}
                  >
                    <Wrench size={11} />
                    {tr(s.label)}
                    <span className="num opacity-70">{tr(s.latencyMs)}{tr("ms")}</span>
                  </span>
                ))}
              </div>

              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/35 p-5">
                <MarkdownContent content={agentResult.answer} />
              </div>
            </section>
          )}

          {/* RAG RESULT */}
          {mode === "rag" && ragResult && (
            <section className="panel space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="eyebrow text-[var(--brand)]">
                  {tr("Respuesta fundamentada ·")} {tr(ragResult.mode)}
                </span>
                <span className="num text-[10px] text-[var(--muted)]">
                  {tr("Embeddings:")} {tr(ragResult.embeddingModel)}
                  {tr(ragResult.removedHallucinatedCitations > 0 && ` · ${ragResult.removedHallucinatedCitations} cita(s) filtrada(s)`)}
                </span>
              </div>
              <MarkdownContent content={ragResult.answer.summary} />
              {ragResult.answer.keyFindings.length > 0 && (
                <ul className="space-y-2">
                  {ragResult.answer.keyFindings.map((f, idx) => (
                    <li key={idx} className="rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/40 p-3 text-xs leading-5">
                      <MarkdownContent content={tr(f.statement)} className="text-xs leading-5 space-y-1.5" />
                      {f.citationIds.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {f.citationIds.map((cid) => (
                            <span key={cid} className="num rounded bg-[var(--brand-soft)] px-1.5 py-0.5 text-[9.5px] font-bold text-[var(--brand)]">
                              {tr(cid)}
                            </span>
                          ))}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {(ragResult.answer.limitations || ragResult.answer.notFound) && (
                <div className="rounded-lg bg-amber-500/[0.06] p-3 text-[11.5px] leading-5 text-[var(--warning)]">
                  {ragResult.answer.notFound && <p><strong>{tr("No encontrado:")}</strong> {tr(ragResult.answer.notFound)}</p>}
                  {ragResult.answer.limitations && <p><strong>{tr("Limitaciones:")}</strong> {tr(ragResult.answer.limitations)}</p>}
                </div>
              )}
            </section>
          )}

          {/* ANNUAL DIFF RESULT */}
          {mode === "diff" && diffResult && (
            <section className="panel space-y-4 p-5">
              <p className="text-xs font-bold text-[var(--muted)]">{tr(diffResult.message)}</p>
              {diffResult.ready && (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.04] p-4">
                    <p className="mb-2 text-[10px] font-bold uppercase text-[var(--positive)]">{tr("Nuevo / Añadido")}</p>
                    <ul className="space-y-2 text-xs leading-5">
                      {diffResult.addedHighlights.length === 0 ? <li className="text-[var(--muted)]">{tr("Sin diferencias detectadas.")}</li> : diffResult.addedHighlights.map((s, i) => <li key={i}>• {tr(s)}</li>)}
                    </ul>
                  </div>
                  <div className="rounded-xl border border-rose-500/25 bg-rose-500/[0.04] p-4">
                    <p className="mb-2 text-[10px] font-bold uppercase text-[var(--negative)]">{tr("Retirado / Cambiado")}</p>
                    <ul className="space-y-2 text-xs leading-5">
                      {diffResult.removedHighlights.length === 0 ? <li className="text-[var(--muted)]">{tr("Sin eliminaciones detectadas.")}</li> : diffResult.removedHighlights.map((s, i) => <li key={i}>• {tr(s)}</li>)}
                    </ul>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>

        {/* RIGHT RAIL: Sources & Indexed Filings */}
        <aside className="space-y-4">
          <section className="panel p-4">
            <p className="eyebrow mb-2 flex items-center gap-1.5">
              <FileText size={12} className="text-[var(--brand)]" />
              {tr("Filings SEC indexados (")}{docs.length})
            </p>
            {docs.length === 0 ? (
              <p className="text-xs leading-5 text-[var(--muted)]">
                {tr("Aún no hay filings locales para")} {ticker}{tr(". Pulsa")} <strong>{tr("Indexar filings SEC")}</strong> {tr("para descargarlos bajo demanda desde")} <code className="num">{tr("sec.gov")}</code>.
              </p>
            ) : (
              <ul className="space-y-2">
                {docs.map((d) => (
                  <li key={d.id} className="rounded-lg border border-[var(--line)] bg-[var(--surface-muted)]/50 p-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="font-extrabold">{tr(d.formType)} · {tr(d.fiscalYear ?? "—")}</strong>
                      <span className="num text-[10px] text-[var(--muted)]">{d.filingDate}</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10.5px] text-[var(--muted)]">
                      <span className="num">{tr(d.chunkCount)} {tr("fragmentos")}</span>
                      <a href={d.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold text-[var(--brand)] hover:underline">
                        {tr("SEC")} <ExternalLink size={10} />
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {(() => {
            const agentHits = mode === "agent" && agentResult
              ? agentResult.toolResults
                  .filter((trItem) => trItem.tool === "searchFinancialDocuments" && trItem.ok && trItem.result && typeof trItem.result === "object")
                  .flatMap((trItem) => {
                    const hits = (trItem.result as { hits?: unknown[] }).hits;
                    return Array.isArray(hits) ? hits : [];
                  })
                  .filter((h): h is { id: string; formType: string; filingDate: string; section: string; sourceUrl: string; excerpt: string } =>
                    Boolean(h && typeof h === "object" && "id" in h && "sourceUrl" in h),
                  )
              : [];
            const shownSources = mode === "rag" && ragResult ? ragResult.sources : agentHits;
            if (shownSources.length === 0) return null;
            return (
              <section className="panel p-4">
                <p className="eyebrow mb-2">{tr("Fragmentos recuperados (")}{shownSources.length})</p>
                <div className="space-y-2.5">
                  {shownSources.map((src) => (
                    <div key={src.id} className="rounded-lg border border-[var(--line)] bg-[var(--surface-muted)]/40 p-2.5 text-[11px]">
                      <div className="flex items-center justify-between gap-1 font-bold">
                        <span>{tr(src.formType)} · {tr(src.section)}</span>
                        <span className="num text-[10px] text-[var(--muted)]">{src.filingDate}</span>
                      </div>
                      <p className="mt-1 line-clamp-4 leading-4 text-[var(--muted)]">{src.excerpt}…</p>
                      <a href={src.sourceUrl} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-[var(--brand)] hover:underline">
                        {tr("Abrir documento original")} <ExternalLink size={10} />
                      </a>
                    </div>
                  ))}
                </div>
              </section>
            );
          })()}
        </aside>
      </div>
    </div>
  );
}

export function ResearchWorkspace() {
  const tr = useTranslate();
  return (
    <Suspense fallback={<div className="page text-sm text-[var(--muted)]">{tr("Cargando Investigación IA…")}</div>}>
      <ResearchWorkspaceInner />
    </Suspense>
  );
}
