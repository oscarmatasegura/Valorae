"use client";

import { useTranslate } from "@/lib/i18n/language";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Info, ShieldCheck, Tag } from "lucide-react";
import { recalculateQualityScore, type CompanyAnalysisSummary, type HealthPillar } from "@/lib/financial/insights";
import { useUserWorkspace } from "@/lib/storage/user-workspace";
import { cn } from "@/lib/utils";

function ScoreRing({ score, grade }: { score: number | null; grade: string }) {
  const tr = useTranslate();
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const pct = score !== null ? Math.max(0, Math.min(100, score)) : 0;
  const dashOffset = circumference - (pct / 100) * circumference;
  const color = score === null
    ? "var(--line-strong)"
    : score >= 75
      ? "var(--positive)"
      : score >= 58
        ? "var(--brand)"
        : score >= 42
          ? "var(--warning)"
          : "var(--negative)";

  return (
    <div className="relative grid size-24 shrink-0 place-items-center">
      <svg className="size-24 -rotate-90" viewBox="0 0 96 96">
        <circle cx="48" cy="48" r={radius} fill="none" stroke="var(--line)" strokeWidth="8" />
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <div className="absolute text-center">
        <strong className="num block text-2xl font-extrabold leading-none">{tr(score ?? "—")}</strong>
        <span className="mt-0.5 block text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
          {tr("Grado")} {tr(grade)}
        </span>
      </div>
    </div>
  );
}

function barColor(score: number | null) {
  if (score === null) return "bg-[var(--line-strong)]";
  if (score >= 75) return "bg-[var(--positive)]";
  if (score >= 58) return "bg-[var(--brand)]";
  if (score >= 42) return "bg-[var(--warning)]";
  return "bg-[var(--negative)]";
}

function PillarRow({
  pillar,
  isOpen,
  onToggle,
}: {
  pillar: HealthPillar;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const tr = useTranslate();
  return (
    <div className="overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--surface-muted)]/35">
      <button
        type="button"
        onClick={onToggle}
        className="focus-ring flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--surface-muted)]"
      >
        <span className="w-40 shrink-0 text-xs font-semibold">
          {tr(pillar.label)}
          {pillar.weight !== undefined && (
            <span className="num ml-1.5 text-[10px] font-bold text-[var(--muted)]">
              {tr(pillar.weight)}%
            </span>
          )}
        </span>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--line)]">
          <div
            className={cn("h-full rounded-full transition-all", barColor(pillar.score))}
            style={{ width: `${pillar.score ?? 0}%` }}
          />
        </div>
        <span className="num w-8 text-right text-xs font-extrabold">{tr(pillar.score ?? "—")}</span>
        {isOpen ? (
          <ChevronUp size={14} className="text-[var(--muted)]" />
        ) : (
          <ChevronDown size={14} className="text-[var(--muted)]" />
        )}
      </button>
      {isOpen && (
        <div className="border-t border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5">
          <dl className="space-y-2 text-[11px]">
            {pillar.metrics.map((metric) => (
              <div key={metric.label} className="flex items-start justify-between gap-2">
                <div>
                  <dt className="font-semibold text-[var(--foreground)]">{tr(metric.label)}</dt>
                  <dd className="text-[10px] text-[var(--muted)]">{tr(metric.formula)}</dd>
                </div>
                <div className="text-right">
                  <span className="num block font-bold">{tr(metric.value)}</span>
                  <span className="num text-[9px] text-[var(--muted)]">
                    {tr(metric.score !== null ? `${metric.score}/100` : "—")}
                  </span>
                </div>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}

export function CompanyInsightsPanel({
  analysis,
  currency,
  fiscalYearEnd,
}: {
  analysis: CompanyAnalysisSummary;
  currency: string;
  fiscalYearEnd: string;
  demo?: boolean;
}) {
  const tr = useTranslate();
  const workspace = useUserWorkspace();
  const [expandedPillar, setExpandedPillar] = useState<string | null>(null);
  const customQuality = recalculateQualityScore(
    analysis.healthScore.pillars,
    workspace.settings.qualityWeights,
  );
  const strengths = analysis.highlights.filter((h) => h.kind === "strength");
  const risks = analysis.highlights.filter((h) => h.kind === "risk");
  const valScore = analysis.valuationScore;

  return (
    <div className="mb-6 grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      {/* Left: Executive Summary + Lo más impactante */}
      <div className="space-y-4">
        <section className="panel p-5">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <p className="eyebrow flex items-center gap-1.5">
              <Info size={12} className="text-[var(--brand)]" />
              {tr("Resumen del negocio · ¿De qué trata?")}
            </p>
            <span className="text-[10px] font-semibold text-[var(--muted)]">
              {tr("Moneda:")} {tr(currency)} {tr("· Cierre fiscal:")} {tr(fiscalYearEnd)}
            </span>
          </div>
          <p className="text-[13.5px] leading-6 text-[var(--foreground)]/92">
            {tr(analysis.executiveSummary)}
          </p>
          <p className="mt-2.5 text-[11px] leading-4 text-[var(--muted)]">
            {tr(analysis.archetype.description)}
          </p>
        </section>

        <section className="panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-3">
            <div>
              <p className="eyebrow">{tr("Señales VeriCap")}</p>
              <h2 className="mt-0.5 text-sm font-bold">{tr("Lo más impactante de la empresa")}</h2>
            </div>
            <span className="rounded-full bg-[var(--brand-soft)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--brand)]">
              {tr("Análisis cuantitativo")}
            </span>
          </div>
          <div className="grid divide-y divide-[var(--line)] md:grid-cols-2 md:divide-x md:divide-y-0">
            <div className="p-4">
              <p className="mb-3 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--positive)]">
                <CheckCircle2 size={14} />
                {tr("Fortalezas clave (")}{strengths.length})
              </p>
              {strengths.length === 0 ? (
                <p className="text-xs text-[var(--muted)]">
                  {tr("No se detectan fortalezas cuantitativas destacadas con los datos disponibles.")}
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {strengths.map((item) => (
                    <li
                      key={item.title}
                      className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.05] p-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <strong className="text-xs leading-snug">{tr(item.title)}</strong>
                        <span className="num shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-[var(--positive)]">
                          {tr(item.metric)}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-4 text-[var(--muted)]">{tr(item.detail)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="p-4">
              <p className="mb-3 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--warning)]">
                <AlertTriangle size={14} />
                {tr("Alertas y riesgos (")}{risks.length})
              </p>
              {risks.length === 0 ? (
                <p className="text-xs text-[var(--muted)]">
                  {tr("Sin alertas cuantitativas críticas detectadas. Revisa riesgos cualitativos y competencia.")}
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {risks.map((item) => (
                    <li
                      key={item.title}
                      className="rounded-lg border border-amber-500/20 bg-amber-500/[0.05] p-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <strong className="text-xs leading-snug">{tr(item.title)}</strong>
                        <span className="num shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-[var(--warning)]">
                          {tr(item.metric)}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-4 text-[var(--muted)]">{tr(item.detail)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Right: Quality Scorecard v2 (Business Quality vs Price/Valuation separated) */}
      <section className="panel flex flex-col p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="eyebrow flex items-center gap-1.5">
              <ShieldCheck size={12} className="text-[var(--positive)]" />
              {tr("Quality Scorecard")}
            </p>
            <h2 className="mt-0.5 text-sm font-bold">{tr("Calidad del negocio vs Valoración")}</h2>
          </div>
          <span className="text-[10px] text-[var(--muted)]">{tr("Clic para desglose")}</span>
        </div>

        <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto]">
          <div className="flex items-center gap-4 rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/60 p-3.5">
            <ScoreRing score={customQuality.total} grade={customQuality.grade} />
            <div className="min-w-0 flex-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--positive)]">
                {tr("Calidad del negocio")}
              </span>
              <strong className="mt-0.5 block text-sm font-bold">{tr(analysis.archetype.label)}</strong>
              <p className="mt-1 text-[11px] leading-4 text-[var(--muted)]">
                {tr("Independiente del precio. Basado en medianas de 5 años.")}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/60 px-4 py-3 text-center sm:min-w-[112px]">
            <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--brand)]">
              <Tag size={10} />
              {tr("Precio")}
            </span>
            <strong
              className={cn(
                "num mt-1 text-2xl font-extrabold",
                valScore.total === null
                  ? "text-[var(--muted)]"
                  : valScore.total >= 65
                    ? "positive"
                    : valScore.total >= 40
                      ? "warning"
                      : "negative",
              )}
            >
              {tr(valScore.total ?? "—")}
            </strong>
            <span className="mt-0.5 text-[10px] font-bold text-[var(--muted)]">
              {tr(valScore.label)}
            </span>
          </div>
        </div>

        <div className="space-y-2">
          {customQuality.pillars.map((pillar) => (
            <PillarRow
              key={pillar.key}
              pillar={pillar}
              isOpen={expandedPillar === pillar.key}
              onToggle={() => setExpandedPillar(expandedPillar === pillar.key ? null : pillar.key)}
            />
          ))}
        </div>

        <div className="mt-3 border-t border-[var(--line)] pt-3">
          <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
            {tr("Atractivo del precio (independiente de la calidad)")}
          </p>
          <PillarRow
            pillar={valScore.pillar}
            isOpen={expandedPillar === "valuation"}
            onToggle={() => setExpandedPillar(expandedPillar === "valuation" ? null : "valuation")}
          />
        </div>
      </section>
    </div>
  );
}
