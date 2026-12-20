"use client";

import { useTranslate } from "@/lib/i18n/language";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Eye,
  LoaderCircle,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import type { OpenPosition, PortfolioAuditResult } from "@/lib/financial/portfolio";
import { useUserWorkspace, workspaceActions } from "@/lib/storage/user-workspace";
import { cn } from "@/lib/utils";

const VERDICT_META = {
  equilibrada: {
    label: "Cartera equilibrada",
    className: "bg-emerald-500/15 text-[var(--positive)] ring-1 ring-emerald-500/30",
    bar: "bg-[var(--positive)]",
  },
  con_matices: {
    label: "Con matices",
    className: "bg-amber-500/15 text-[var(--warning)] ring-1 ring-amber-500/30",
    bar: "bg-[var(--warning)]",
  },
  riesgo_elevado: {
    label: "Riesgo elevado",
    className: "bg-rose-500/15 text-[var(--negative)] ring-1 ring-rose-500/30",
    bar: "bg-[var(--negative)]",
  },
};

const CATEGORY_LABEL = {
  concentracion: "Concentración",
  calidad: "Calidad",
  valoracion: "Valoración",
  riesgo_oculto: "Riesgo oculto",
  asignacion: "Asignación",
};

const SEVERITY_META = {
  alta: { label: "Alta", className: "bg-rose-500/15 text-[var(--negative)]" },
  media: { label: "Media", className: "bg-amber-500/15 text-[var(--warning)]" },
  positiva: { label: "Fortaleza", className: "bg-emerald-500/15 text-[var(--positive)]" },
};

const ACTION_META = {
  oportunidad: { label: "Oportunidad", className: "bg-emerald-500/15 text-[var(--positive)]" },
  revisar_peso: { label: "Revisar peso", className: "bg-rose-500/15 text-[var(--negative)]" },
  vigilar: { label: "Vigilar", className: "bg-amber-500/15 text-[var(--warning)]" },
  completar_tesis: { label: "Completar tesis", className: "bg-sky-500/15 text-[var(--brand)]" },
};

export function PortfolioAiAuditor({
  positions,
  autoRunSignal = 0,
}: {
  positions: OpenPosition[];
  autoRunSignal?: number;
}) {
  const tr = useTranslate();
  const workspace = useUserWorkspace();
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const lastHandledSignal = useRef(0);

  const audit = workspace.lastPortfolioAudit ?? null;
  const previewPositions = positions
    .filter((p) => (p.weight ?? 0) > 0)
    .map((p) => {
      const thesis = workspace.theses[p.ticker];
      return {
        ticker: p.ticker,
        weightPct: `${((p.weight ?? 0) * 100).toFixed(1)}%`,
        returnVsPurchasePct: p.unrealizedPnlPct !== null ? `${(p.unrealizedPnlPct * 100).toFixed(1)}%` : null,
        fairValue: p.fairValue,
        targetBuyPrice: p.targetBuyPrice,
        hasThesis: Boolean(thesis && thesis.summary.trim().length > 0),
      };
    });

  async function runAudit() {
    if (positions.length === 0) {
      setError("Necesitas al menos una posición abierta para auditar la cartera.");
      return;
    }
    setRunning(true);
    setError(null);

    try {
      const payloadPositions = positions
        .filter((p) => (p.weight ?? 0) > 0)
        .map((p) => {
          const thesis = workspace.theses[p.ticker];
          return {
            ticker: p.ticker,
            weight: p.weight ?? 0,
            unrealizedPnlPct: p.unrealizedPnlPct,
            fairValue: p.fairValue,
            targetBuyPrice: p.targetBuyPrice,
            hasThesis: Boolean(thesis && thesis.summary.trim().length > 0),
            thesisStatus: thesis?.status,
            conviction: thesis?.conviction,
            moatTrend: thesis?.moatTrend,
            thesisSummary: thesis?.summary ? thesis.summary.slice(0, 380) : undefined,
          };
        });

      const res = await fetch("/api/assistant/portfolio-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tone: workspace.settings.aiTone,
          profile: {
            targetAnnualReturn: workspace.settings.targetAnnualReturn,
            defaultMarginOfSafety: workspace.settings.defaultMarginOfSafety,
            baseCurrency: workspace.settings.baseCurrency,
            qualityWeights: workspace.settings.qualityWeights,
          },
          positions: payloadPositions,
        }),
      });

      const data = await res.json() as PortfolioAuditResult | { error?: string };
      if (!res.ok || !("verdict" in data)) {
        throw new Error("error" in data ? data.error : "No se pudo completar la auditoría de cartera");
      }
      workspaceActions.savePortfolioAudit(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al auditar la cartera");
    } finally {
      setRunning(false);
    }
  }

  useEffect(() => {
    if (autoRunSignal > 0 && autoRunSignal !== lastHandledSignal.current) {
      lastHandledSignal.current = autoRunSignal;
      const timer = window.setTimeout(() => {
        void runAudit();
      }, 0);
      return () => window.clearTimeout(timer);
    }
  });

  return (
    <div className="space-y-4">
      <section className="panel border-[var(--brand)]/35 p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="eyebrow flex items-center gap-1.5 text-[var(--accent)]">
                <Sparkles size={12} />
                {tr("Auditor IA de Cartera · Gemini")}
              </p>
            </div>
            <h2 className="text-lg font-extrabold tracking-tight">
              {tr("Revisión global estilo comité de inversión")}
            </h2>
            <p className="flex items-center gap-1.5 text-[11px] text-[var(--muted)]">
              <ShieldCheck size={13} className="shrink-0 text-[var(--positive)]" />
              {tr("Privacidad activa: solo se envían pesos %, métricas calculadas y resúmenes de tesis (nunca importes ni nº de acciones).")}
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-stretch gap-1.5 sm:items-end">
            <button
              type="button"
              disabled={running || positions.length === 0}
              onClick={() => void runAudit()}
              className="focus-ring inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#3b82f6] to-[#06b6d4] px-4 text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {running ? <LoaderCircle size={14} className="animate-spin" /> : <Sparkles size={14} />}
              {tr(running
                ? "Auditando cartera…"
                : audit
                  ? "Re-auditar cartera"
                  : "Auditar cartera con Gemini")}
            </button>
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className="inline-flex items-center justify-center gap-1.5 text-[10.5px] font-semibold text-[var(--muted)] hover:text-[var(--foreground)]"
            >
              <Eye size={12} />
              {tr(showPreview ? "Ocultar datos" : "Ver datos que se enviarán a la IA")}
            </button>
          </div>
        </div>

        {showPreview && (
          <pre className="num mt-3 max-h-48 overflow-auto rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-[10.5px] leading-4 text-[var(--muted)] scrollbar-thin">
            {tr(JSON.stringify({ privacy: "Sin importes absolutos ni nº de acciones", positions: previewPositions }, null, 2))}
          </pre>
        )}

        {error && (
          <p className="mt-4 flex gap-2 rounded-lg bg-rose-500/10 p-3 text-xs leading-5 text-[var(--negative)]">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            {tr(error)}
          </p>
        )}

        {!audit && !running && (
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { title: "Concentración y sesgos", desc: "Top 1, Top 3, exposición sectorial y correlación entre arquetipos." },
              { title: "Calidad vs valoración", desc: "ROIC ponderado, FCF Yield/EV y crecimiento implícito (Reverse DCF)." },
              { title: "Disciplina de tesis", desc: "Detecta posiciones con peso relevante sin tesis escrita o sin Fair Value." },
              { title: "Escenarios de estrés", desc: "Simula shocks concretos sobre tus posiciones actuales y preguntas clave." },
            ].map((item) => (
              <div key={item.title} className="rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/50 p-3.5">
                <strong className="block text-xs font-bold">{tr(item.title)}</strong>
                <p className="mt-1 text-[11px] leading-4 text-[var(--muted)]">{tr(item.desc)}</p>
              </div>
            ))}
          </div>
        )}

        {audit && (
          <div className="mt-5 space-y-5 border-t border-[var(--line)] pt-5">
            {/* Score & Verdict */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className={cn("rounded-full px-3 py-1 text-[11px] font-extrabold", VERDICT_META[audit.verdict].className)}>
                    {tr(VERDICT_META[audit.verdict].label)}
                  </span>
                  <span className="num text-sm font-extrabold">
                    {tr("Score de construcción:")} {tr(audit.portfolioScore)}/100
                  </span>
                </div>
                <p className="text-sm font-semibold leading-5">{tr(audit.headline)}</p>
              </div>
              <span className="num shrink-0 text-[10.5px] text-[var(--muted)]">
                {tr("Última auditoría:")} {tr(audit.auditedAt)}
              </span>
            </div>

            <div className="h-2 overflow-hidden rounded-full bg-[var(--line)]">
              <div
                className={cn("h-full rounded-full transition-all", VERDICT_META[audit.verdict].bar)}
                style={{ width: `${Math.min(100, Math.max(0, audit.portfolioScore))}%` }}
              />
            </div>

            {/* Strengths */}
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.04] p-4">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[var(--positive)]">
                {tr("Fortalezas de la cartera")}
              </p>
              <ul className="space-y-1.5 text-xs">
                {audit.strengths.map((s, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[var(--positive)]" />
                    <span className="leading-5">{tr(s)}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Findings */}
            <div>
              <p className="mb-2.5 text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                {tr("Hallazgos y riesgos ocultos")}
              </p>
              <div className="grid gap-3 md:grid-cols-2">
                {audit.findings.map((f, idx) => (
                  <div key={idx} className="rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/50 p-3.5">
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded bg-[var(--surface)] px-2 py-0.5 text-[10px] font-bold text-[var(--muted)]">
                        {tr(CATEGORY_LABEL[f.category])}
                      </span>
                      <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold", SEVERITY_META[f.severity].className)}>
                        {tr(SEVERITY_META[f.severity].label)}
                      </span>
                    </div>
                    <strong className="block text-xs font-extrabold">{tr(f.title)}</strong>
                    <p className="mt-1 text-[11.5px] leading-4 text-[var(--muted)]">{f.evidence}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Position actions */}
            <div>
              <p className="mb-2.5 text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                {tr("Prioridades por posición")}
              </p>
              <div className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-3">
                {audit.positionActions.map((pa, idx) => (
                  <div key={`${pa.ticker}-${idx}`} className="flex flex-col justify-between rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/40 p-3.5">
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <strong className="num text-sm font-extrabold">{pa.ticker}</strong>
                        <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold", ACTION_META[pa.action].className)}>
                          {tr(ACTION_META[pa.action].label)}
                        </span>
                      </div>
                      <p className="text-[11.5px] leading-4 text-[var(--muted)]">{tr(pa.reason)}</p>
                    </div>
                    <div className="mt-3 flex items-center gap-3 border-t border-[var(--line)] pt-2.5 text-[11px] font-bold">
                      <Link href={`/company/${pa.ticker}`} className="inline-flex items-center gap-1 text-[var(--brand)] hover:underline">
                        {tr("Ficha")} <ArrowRight size={11} />
                      </Link>
                      <Link href={`/theses?ticker=${pa.ticker}`} className="inline-flex items-center gap-1 text-[var(--muted)] hover:text-[var(--foreground)]">
                        <BookOpen size={11} /> {tr("Tesis")}
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Stress scenarios & Tough questions */}
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.04] p-4">
                <p className="mb-2.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--warning)]">
                  <Zap size={12} />
                  {tr("Escenarios de estrés")}
                </p>
                <div className="space-y-2.5">
                  {audit.stressScenarios.map((sc, idx) => (
                    <div key={idx} className="rounded-lg bg-[var(--surface)]/70 p-2.5">
                      <strong className="block text-xs font-bold">{tr(sc.scenario)}</strong>
                      <p className="mt-0.5 text-[11px] leading-4 text-[var(--muted)]">{tr(sc.impact)}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/40 p-4">
                <p className="mb-2.5 text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  {tr("Preguntas de comité de inversión")}
                </p>
                <ul className="list-disc space-y-2 pl-4 text-xs leading-5 text-[var(--foreground)]/90">
                  {audit.toughQuestions.map((q, idx) => (
                    <li key={idx}>{tr(q)}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
