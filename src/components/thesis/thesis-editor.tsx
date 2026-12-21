"use client";

import { useTranslate } from "@/lib/i18n/language";
import { useState, useSyncExternalStore } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Eye,
  HelpCircle,
  History,
  LoaderCircle,
  Save,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import type {
  Conviction,
  MoatTrend,
  ThesisAuditResult,
  ThesisStatus,
} from "@/lib/financial/portfolio";
import { useUserWorkspace, workspaceActions } from "@/lib/storage/user-workspace";
import { ThesisHealthPanel } from "@/components/thesis/thesis-health-panel";
import { cn } from "@/lib/utils";

const STATUS_OPTIONS: { key: ThesisStatus; label: string }[] = [
  { key: "watching", label: "Observando" },
  { key: "buying", label: "Comprando" },
  { key: "holding", label: "Manteniendo" },
  { key: "trimming", label: "Reduciendo" },
  { key: "sold", label: "Vendida" },
];

const MOAT_OPTIONS: { key: MoatTrend; label: string }[] = [
  { key: "widening", label: "Fortaleciéndose" },
  { key: "stable", label: "Estable" },
  { key: "narrowing", label: "Deteriorándose" },
];

const CONVICTION_OPTIONS: { key: Conviction; label: string }[] = [
  { key: "high", label: "Alta" },
  { key: "medium", label: "Media" },
  { key: "low", label: "Baja" },
];

const VERDICT_META = {
  solida: { label: "Tesis sólida", className: "bg-emerald-500/15 text-[var(--positive)] ring-1 ring-emerald-500/30" },
  con_matices: { label: "Con matices", className: "bg-amber-500/15 text-[var(--warning)] ring-1 ring-amber-500/30" },
  vulnerable: { label: "Vulnerable", className: "bg-rose-500/15 text-[var(--negative)] ring-1 ring-rose-500/30" },
};

const subscribeHydration = () => () => {};

export function ThesisEditor({ ticker }: { ticker: string }) {
  // Seed the form from the saved browser workspace, not the server's sample.
  const ready = useSyncExternalStore(subscribeHydration, () => true, () => false);
  return ready ? <ThesisForm key={ticker} ticker={ticker} /> : null;
}

function ThesisForm({ ticker }: { ticker: string }) {
  const tr = useTranslate();
  const cleanTicker = ticker.trim().toUpperCase();
  const workspace = useUserWorkspace();
  const existing = workspace.theses[cleanTicker];
  const savedFv = workspace.fairValues[cleanTicker];

  const [status, setStatus] = useState<ThesisStatus>(existing?.status ?? "watching");
  const [conviction, setConviction] = useState<Conviction>(existing?.conviction ?? "medium");
  const [moatTrend, setMoatTrend] = useState<MoatTrend>(existing?.moatTrend ?? "stable");
  const [summary, setSummary] = useState(existing?.summary ?? "");
  const [catalysts, setCatalysts] = useState(existing?.catalysts ?? "");
  const [risks, setRisks] = useState(existing?.risks ?? "");
  const [redLines, setRedLines] = useState(existing?.redLines ?? "");
  const [preEarnings, setPreEarnings] = useState(existing?.preEarnings ?? "");
  const [postEarnings, setPostEarnings] = useState(existing?.postEarnings ?? "");
  const [postMortem, setPostMortem] = useState(existing?.postMortem ?? "");
  const [versionNote, setVersionNote] = useState("");
  const [saved, setSaved] = useState(false);

  const [auditing, setAuditing] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [localAudit, setLocalAudit] = useState<ThesisAuditResult | null>(null);
  const [showPayloadPreview, setShowPayloadPreview] = useState(false);

  const audit = localAudit ?? existing?.lastAudit ?? null;
  const [indexing, setIndexing] = useState(false);
  const [indexMessage, setIndexMessage] = useState("");
  const backed = audit?.claims.filter(c => c.status === "respaldado" && c.resolvedEvidence?.length).length ?? 0;
  const opposed = audit?.claims.filter(c => c.status === "contradicho" && c.resolvedEvidence?.length).length ?? 0;
  const missing = (audit?.claims.length ?? 0) - backed - opposed;

  async function indexReports() {
    setIndexing(true);
    setIndexMessage("");
    try {
      const response = await fetch("/api/rag/index", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticker: cleanTicker, maxFilings: 4 }),
      });
      if (!response.ok) throw new Error();
      const result = await response.json();
      const count = result.documents.filter((doc: { chunkCount: number }) => doc.chunkCount > 0).length;
      setIndexMessage(!count && result.errors.length ? "No se pudieron cargar los informes SEC."
        : !count ? "No hay informes disponibles para este símbolo."
        : result.errors.length ? "Carga parcial. Repite la auditoría con los informes disponibles."
        : "Informes preparados. Repite la auditoría para incluirlos.");
    } catch {
      setIndexMessage("No se pudieron cargar los informes SEC.");
    } finally {
      setIndexing(false);
    }
  }

  const previewPayload = {
    ticker: cleanTicker,
    tone: workspace.settings.aiTone,
    thesis: { status, conviction, moatTrend, summary, catalysts, risks, redLines },
    fairValue: savedFv ? { fairValue: savedFv.fairValue, targetBuyPrice: savedFv.targetBuyPrice } : null,
  };

  function persistThesis(note?: string) {
    workspaceActions.saveThesis(
      {
        ticker: cleanTicker,
        status,
        conviction,
        moatTrend,
        summary,
        catalysts,
        risks,
        redLines,
        preEarnings,
        postEarnings,
        postMortem,
      },
      note,
    );
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    persistThesis(versionNote);
    setVersionNote("");
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2200);
  }

  async function runAiAudit() {
    if (summary.trim().length < 10) {
      setAuditError("Escribe al menos un breve resumen de tu tesis antes de auditarla.");
      return;
    }
    setAuditing(true);
    setAuditError(null);
    persistThesis("Guardada antes de auditoría IA");
    try {
      const res = await fetch("/api/assistant/thesis-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticker: cleanTicker,
          tone: workspace.settings.aiTone,
          thesis: { status, conviction, moatTrend, summary, catalysts, risks, redLines },
          fairValue: savedFv ? { fairValue: savedFv.fairValue, targetBuyPrice: savedFv.targetBuyPrice } : null,
        }),
      });
      const payload = await res.json() as ThesisAuditResult | { error?: string };
      if (!res.ok || !("verdict" in payload)) {
        throw new Error("error" in payload ? payload.error : "No se pudo completar la auditoría");
      }
      setLocalAudit(payload);
      workspaceActions.saveThesisAudit(cleanTicker, payload);
    } catch (err) {
      setAuditError(err instanceof Error ? err.message : "Error al auditar tesis");
    } finally {
      setAuditing(false);
    }
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <form onSubmit={handleSave} className="panel space-y-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow">{tr("Diario de inversión ·")} {tr(cleanTicker)}</p>
            <h2 className="mt-0.5 text-base font-extrabold">{tr("Tesis, Moat y seguimiento")}</h2>
          </div>

          <button
            type="submit"
            className={cn(
              "focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-bold text-white transition-all",
              saved ? "bg-[var(--positive)]" : "bg-[var(--brand)] hover:opacity-90",
            )}
          >
            {saved ? <Check size={14} /> : <Save size={14} />}
            {tr(saved ? "Versión guardada" : "Guardar tesis")}
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">{tr("Estado")}</span>
            <select value={status} onChange={(e) => setStatus(e.target.value as ThesisStatus)} className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-2.5 text-xs font-bold">
              {STATUS_OPTIONS.map((o) => <option key={o.key} value={o.key}>{tr(o.label)}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">{tr("Convicción")}</span>
            <select value={conviction} onChange={(e) => setConviction(e.target.value as Conviction)} className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-2.5 text-xs font-bold">
              {CONVICTION_OPTIONS.map((o) => <option key={o.key} value={o.key}>{tr(o.label)}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">{tr("Dirección del Moat")}</span>
            <select value={moatTrend} onChange={(e) => setMoatTrend(e.target.value as MoatTrend)} className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-2.5 text-xs font-bold">
              {MOAT_OPTIONS.map((o) => <option key={o.key} value={o.key}>{tr(o.label)}</option>)}
            </select>
          </label>
        </div>

        <label className="block">
          <span className="mb-1 block text-xs font-bold">{tr("Por qué invierto (Tesis principal)")}</span>
          <textarea rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder={tr("Describe el modelo de negocio, ventaja competitiva y por qué el precio actual tiene sentido…")} className="focus-ring w-full rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-xs leading-5" />
        </label>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[var(--positive)]">{tr("Catalizadores")}</span>
            <textarea rows={3} value={catalysts} onChange={(e) => setCatalysts(e.target.value)} placeholder={tr("Qué puede desbloquear valor en los próximos 1–3 años…")} className="focus-ring w-full rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-xs leading-5" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[var(--negative)]">{tr("Riesgos clave")}</span>
            <textarea rows={3} value={risks} onChange={(e) => setRisks(e.target.value)} placeholder={tr("Disrupción, competencia, deuda, ciclo o sobreinversión…")} className="focus-ring w-full rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-xs leading-5" />
          </label>
        </div>

        <label className="block">
          <span className="mb-1 block text-xs font-bold text-[var(--warning)]">{tr("Líneas rojas (qué invalidaría mi tesis)")}</span>
          <textarea rows={2} value={redLines} onChange={(e) => setRedLines(e.target.value)} placeholder={tr("Ej. Margen FCF < 20% dos trimestres seguidos o dilución > 3% anual…")} className="focus-ring w-full rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-xs leading-5" />
        </label>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-bold">{tr("Checklist Pre-Earnings")}</span>
            <textarea rows={2} value={preEarnings} onChange={(e) => setPreEarnings(e.target.value)} placeholder={tr("KPIs y guidance clave a vigilar…")} className="focus-ring w-full rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-xs leading-5" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold">{tr("Notas Post-Earnings")}</span>
            <textarea rows={2} value={postEarnings} onChange={(e) => setPostEarnings(e.target.value)} placeholder={tr("¿Beat/miss en lo importante? ¿Cambió el discurso?")} className="focus-ring w-full rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-xs leading-5" />
          </label>
        </div>

        {status === "sold" && (
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[var(--accent)]">{tr("Post-Mortem / aprendizaje")}</span>
            <textarea rows={2} value={postMortem} onChange={(e) => setPostMortem(e.target.value)} placeholder={tr("Qué acertaste y qué cambiarías en tu próximo análisis…")} className="focus-ring w-full rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-xs leading-5" />
          </label>
        )}

        <label className="block">
          <span className="mb-1 block text-[10.5px] font-semibold text-[var(--muted)]">{tr("Nota para el historial de versiones")}</span>
          <input value={versionNote} onChange={(e) => setVersionNote(e.target.value)} placeholder={tr("Ej. Revisión tras resultados Q4 2026")} className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-3 text-xs" />
        </label>
      </form>

      {/* Right Rail: Grounded Gemini AI Thesis Auditor + Version History */}
      <div className="space-y-4">
        <section className="panel border-[var(--brand)]/35 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="eyebrow flex items-center gap-1.5 text-[var(--accent)]">
              <Sparkles size={12} />
              {tr("Auditor IA · Gemini")}
            </p>
          </div>
          <h3 className="mt-1 text-sm font-bold">{tr("Contrasta tu tesis con los datos")}</h3>

          <button
            type="button"
            disabled={auditing || indexing}
            onClick={() => void runAiAudit()}
            className="focus-ring mt-3 inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#3b82f6] to-[#06b6d4] text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {auditing ? <LoaderCircle size={14} className="animate-spin" /> : <Sparkles size={14} />}
            {tr(auditing ? "Auditando con datos reales…" : "Auditar tesis con Gemini")}
          </button>

          <div className="mt-2 text-[11px] leading-4 text-[var(--muted)]">
            <button type="button" disabled={indexing || auditing} onClick={indexReports}
              className="font-bold text-[var(--brand)] disabled:opacity-60">
              {tr(indexing ? "Cargando informes SEC…" : "Actualizar informes SEC")}
            </button>
            <p role="status">{tr(indexMessage || "La auditoría buscará también en los informes indexados de esta empresa.")}</p>
          </div>
          <button
            type="button"
            onClick={() => setShowPayloadPreview((v) => !v)}
            className="mt-2 inline-flex w-full items-center justify-center gap-1.5 text-[10.5px] font-semibold text-[var(--muted)] hover:text-[var(--foreground)]"
          >
            <Eye size={12} />
            {tr(showPayloadPreview ? "Ocultar datos que se enviarán" : "Ver datos que se enviarán a la IA")}
          </button>

          {showPayloadPreview && (
            <pre className="num mt-2 max-h-44 overflow-auto rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] p-2.5 text-[10px] leading-4 text-[var(--muted)] scrollbar-thin">
              {tr(JSON.stringify(previewPayload, null, 2))}
            </pre>
          )}

          {auditError && (
            <p className="mt-3 flex gap-2 rounded-lg bg-rose-500/10 p-2.5 text-[11px] leading-4 text-[var(--negative)]">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" />
              {tr(auditError)}
            </p>
          )}

          {audit && (
            <div className="mt-4 space-y-3.5 border-t border-[var(--line)] pt-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className={cn("rounded-full px-2.5 py-0.5 text-[10px] font-extrabold", VERDICT_META[audit.verdict].className)}>
                  {tr(VERDICT_META[audit.verdict].label)}
                </span>
                <span className="num text-xs font-extrabold">{tr("Alineación:")} {tr(audit.alignmentScore)}/100</span>
              </div>

              <div className="h-1.5 overflow-hidden rounded-full bg-[var(--line)]">
                <div
                  className={cn(
                    "h-full rounded-full",
                    audit.alignmentScore >= 70 ? "bg-[var(--positive)]" : audit.alignmentScore >= 45 ? "bg-[var(--warning)]" : "bg-[var(--negative)]",
                  )}
                  style={{ width: `${Math.min(100, Math.max(0, audit.alignmentScore))}%` }}
                />
              </div>

              <p className="text-[11.5px] leading-5 font-medium">{tr(audit.headline)}</p>

              {/* Semantic verification summary */}
              {audit.verification && (
                <div className={cn(
                  "flex flex-wrap items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[10px] font-bold",
                  !missing && !opposed && audit.verification.passed
                    ? "bg-emerald-500/10 text-[var(--positive)]"
                    : "bg-amber-500/10 text-[var(--warning)]",
                )}>
                  <ShieldCheck size={12} />
                  <span>{backed} {tr("respaldadas")} · {opposed} {tr("contradichas")} · {missing} {tr("sin evidencia suficiente")}</span>
                  <span className="w-full font-medium text-[var(--muted)]">
                    {tr(audit.verification.secCoverage === "included" ? "Extractos SEC consultados"
                      : audit.verification.secCoverage === "empty" ? "Sin informes indexados. Actualiza los informes SEC y repite la auditoría."
                      : audit.verification.secCoverage === "unavailable" ? "Error de acceso a los informes SEC. Solo se usaron métricas."
                      : audit.verification.secCoverage === "no_match" ? "Sin coincidencias en los informes indexados."
                      : audit.verification.secCoverage === "demo" ? "Datos de demostración." : "Auditoría anterior. Repite el análisis para contrastar las fuentes.")}
                    {audit.verification.secCoverage === "included" && " · " + audit.verification.secPassages}
                  </span>
                  {audit.verification.piiRedactedCount > 0 && (
                    <span className="ml-auto rounded bg-[var(--surface)] px-1.5 py-0.5 text-[9.5px] text-[var(--muted)]">
                      {tr(audit.verification.piiRedactedCount)} {tr("PII redactado(s)")}
                    </span>
                  )}
                </div>
              )}

              {/* Fact-check Claims */}
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">{tr("Contraste con estados (hechos verificables)")}</p>
                {audit.claims.map((c, idx) => (
                  <div key={idx} className="rounded-lg bg-[var(--surface-muted)]/70 p-2">
                    <div className="flex items-start gap-1.5">
                      {c.status === "respaldado" ? (
                        <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-[var(--positive)]" />
                      ) : c.status === "contradicho" ? (
                        <XCircle size={13} className="mt-0.5 shrink-0 text-[var(--negative)]" />
                      ) : (
                        <HelpCircle size={13} className="mt-0.5 shrink-0 text-[var(--warning)]" />
                      )}
                      <div className="min-w-0 flex-1">
                        <strong className="block text-[11px] leading-snug">{c.claim}</strong>
                        <span className="text-[10.5px] leading-4 text-[var(--muted)]">{c.evidence || tr("La referencia no coincide con la afirmación o la cifra. Revisa la fuente.")}</span>
                        {c.status !== "no_verificable" && c.resolvedEvidence && c.resolvedEvidence.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {c.resolvedEvidence.map((ev) => ev.sourceUrl && /^https:\/\/(www\.)?sec\.gov\/Archives\//i.test(ev.sourceUrl) ? (
                              <a key={ev.id} className="text-[10px] font-bold text-[var(--brand)] underline" href={ev.sourceUrl} target="_blank" rel="noopener noreferrer">{ev.label} ↗</a>
                            ) : (
                              <span
                                key={ev.id}
                                title={tr(ev.id)}
                                className="num rounded bg-[var(--surface)] px-1.5 py-0.5 text-[9.5px] font-bold text-[var(--brand)] ring-1 ring-[var(--line)]"
                              >
                                {tr(ev.label)}: {tr(ev.value ?? "—")}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Blind spots */}
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--warning)]">{tr("Puntos ciegos")}</p>
                {audit.blindSpots.map((b, idx) => (
                  <div key={idx} className="rounded-lg border border-amber-500/20 bg-amber-500/[0.05] p-2">
                    <strong className="block text-[11px]">{tr(b.title)}</strong>
                    <p className="mt-0.5 text-[10.5px] leading-4 text-[var(--muted)]">{tr(b.detail)}</p>
                  </div>
                ))}
              </div>

              {/* Tough Questions */}
              <div>
                <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">{tr("Preguntas incómodas")}</p>
                <ul className="list-disc space-y-1 pl-4 text-[11px] leading-4 text-[var(--foreground)]/90">
                  {audit.toughQuestions.map((q, idx) => <li key={idx}>{tr(q)}</li>)}
                </ul>
              </div>

              <p className="rounded-lg bg-[var(--brand-soft)]/50 p-2 text-[10.5px] leading-4">
                <strong className="text-[var(--brand)]">{tr("Coherencia Fair Value:")}</strong> {tr(audit.fairValueCheck)}
              </p>

              <p className="num text-[9.5px] text-[var(--muted)]">
                {tr("Última auditoría:")} {tr(audit.auditedAt)}
              </p>
            </div>
          )}
        </section>

        <section className="panel p-4">
          <p className="eyebrow flex items-center gap-1.5">
            <History size={12} className="text-[var(--brand)]" />
            {tr("Historial de versiones")}
          </p>
          <h3 className="mt-0.5 mb-3 text-sm font-bold">{tr("Evolución de tu tesis")}</h3>

          {!existing || existing.versions.length === 0 ? (
            <p className="text-xs text-[var(--muted)]">
              {tr("Al guardar tu tesis se creará una instantánea fechada para comparar tu visión con el tiempo.")}
            </p>
          ) : (
            <ol className="space-y-2.5">
              {[...existing.versions].reverse().map((v) => (
                <li key={v.id} className="rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/60 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="num text-[10px] font-bold text-[var(--brand)]">{tr(v.date)}</span>
                    <span className="rounded bg-[var(--surface)] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[var(--muted)]">
                      {STATUS_OPTIONS.find((s) => s.key === v.status)?.label ?? v.status}
                    </span>
                  </div>
                  <strong className="mt-1 block text-[11px]">{tr(v.note)}</strong>
                  <p className="mt-1 line-clamp-3 text-[11px] leading-4 text-[var(--muted)]">{v.summary}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <ThesisHealthPanel ticker={cleanTicker} redLines={redLines} summary={summary} />
    </div>
  );
}
