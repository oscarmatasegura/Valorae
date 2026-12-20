"use client";

import { useTranslate } from "@/lib/i18n/language";
import { useMemo, useState } from "react";
import { BarChart3, BookOpen, Camera, Database, FileSpreadsheet, Layers, ShieldAlert, TrendingUp } from "lucide-react";
import type { CompanyDataset, FinancialPeriod, PeriodView } from "@/types/financial";
import type { CompanyAnalysisSummary } from "@/lib/financial/insights";
import { ChartWall } from "@/components/charts/chart-wall";
import { ValuationBands } from "@/components/charts/valuation-bands";
import { CompanyInsightsPanel } from "@/components/financials/company-insights-panel";
import { EstimatesPanel } from "@/components/financials/estimates-panel";
import { FinancialTable } from "@/components/financials/financial-table";
import { MetricCard } from "@/components/financials/metric-card";
import { ThesisEditor } from "@/components/thesis/thesis-editor";
import { EvidenceDrawer } from "@/components/trust/evidence-drawer";
import { buildCompanyEvidenceRegistry } from "@/lib/trust/evidence";
import { downloadBlob, exportCompanySnapshotPng } from "@/lib/export/chart-png";
import { useUserWorkspace } from "@/lib/storage/user-workspace";
import { calculateTtm } from "@/lib/financial/ttm";
import {
  cagr,
  enterpriseValue,
  evToEbit,
  fcfMargin,
  fcfYield,
  operatingMargin,
  returnOnInvestedCapital,
} from "@/lib/financial/metrics";
import { formatMillions, formatMultiple, formatPercent } from "@/lib/formatting/numbers";
import { cn } from "@/lib/utils";

type SectionTab = "overview" | "estimates" | "valuation" | "statements" | "thesis" | "quality";

export function CompanyExplorer({
  company,
  analysis,
}: {
  company: CompanyDataset;
  analysis: CompanyAnalysisSummary;
}) {
  const tr = useTranslate();
  const workspace = useUserWorkspace();
  const [section, setSection] = useState<SectionTab>("overview");
  const [view, setView] = useState<PeriodView>("annual");
  const [snapshotting, setSnapshotting] = useState(false);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [evidenceMetric, setEvidenceMetric] = useState<string | null>(null);
  const ttm = useMemo(() => company.ttm ?? calculateTtm(company.quarterly), [company]);
  const evidenceRegistry = useMemo(
    () => buildCompanyEvidenceRegistry({ ...company, ttm }, analysis),
    [company, ttm, analysis],
  );
  const savedFv = workspace.fairValues[company.profile.ticker];

  async function handleSnapshot() {
    setSnapshotting(true);
    try {
      const isDark = document.documentElement.classList.contains("dark");
      const blob = await exportCompanySnapshotPng({
        company,
        analysis,
        fairValue: savedFv?.fairValue ?? null,
        theme: isDark ? "dark" : "light",
      });
      downloadBlob(blob, `${company.profile.ticker.toLowerCase()}-valorae-snapshot.png`);
    } finally {
      setSnapshotting(false);
    }
  }
  const tablePeriods = useMemo<FinancialPeriod[]>(
    () => (
      view === "quarterly"
        ? company.quarterly
        : view === "ttm"
          ? [...(ttm ? [ttm] : []), ...company.estimates]
          : [...company.annual.slice(-8), ...(ttm ? [ttm] : []), ...company.estimates]
    ),
    [company, ttm, view],
  );
  const latest = ttm ?? company.annual.at(-1);
  const first = company.annual[0];
  const profile = company.profile;

  if (!latest) {
    return (
      <>
        <CompanyInsightsPanel
          analysis={analysis}
          currency={profile.currency}
          fiscalYearEnd={profile.fiscalYearEnd}
          demo={profile.demo}
        />
        <section className="panel p-6">
          <p className="eyebrow">{tr("Disponibilidad de datos")}</p>
          <h2 className="mt-2 text-lg font-bold">{tr("No se encontraron estados SEC normalizados")}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--muted)]">
            {tr("El perfil y el histórico proceden del proveedor de mercado, pero no existe una respuesta US-GAAP compatible en SEC EDGAR o el endpoint no respondió. No se han inventado cifras financieras.")}
          </p>
        </section>
      </>
    );
  }

  const ev = enterpriseValue(profile.marketCap, latest);
  const pe = latest.eps && latest.eps > 0 ? profile.price / latest.eps : null;
  const evEbitVal = evToEbit(ev, latest);
  const fcfYieldVal = fcfYield(latest, profile.marketCap);
  const revCagr = cagr(first?.revenue ?? null, latest.revenue, Math.max(1, company.annual.length - 1));

  return (
    <>
      {/* 6 Top KPI Strip */}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <MetricCard
          label="Ingresos TTM"
          value={formatMillions(latest.revenue, profile.currency)}
          change={revCagr}
          footer={`CAGR ${Math.max(1, company.annual.length - 1)}A`}
        />
        <MetricCard
          label="Margen operativo"
          value={formatPercent(operatingMargin(latest))}
          footer={`Margen FCF: ${formatPercent(fcfMargin(latest))}`}
        />
        <MetricCard
          label="ROIC"
          value={formatPercent(returnOnInvestedCapital(latest))}
          footer="25% impuesto est."
        />
        <MetricCard
          label="P / E"
          value={formatMultiple(pe)}
          footer={company.consensus?.forwardPeFy1
            ? `Fwd FY1: ${formatMultiple(company.consensus.forwardPeFy1)}`
            : "EPS diluido TTM"}
        />
        <MetricCard
          label="EV / EBIT"
          value={formatMultiple(evEbitVal)}
          footer="Valor empresa / EBIT"
        />
        <MetricCard
          label="FCF Yield"
          value={formatPercent(fcfYieldVal)}
          footer={`Rev. DCF: ${formatPercent(analysis.reverseDcfImpliedGrowth)}`}
        />
      </div>

      {/* Section Navigation */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-0">
        <nav className="flex flex-wrap gap-1">
          {([
            ["overview", "Resumen y Gráficos", BarChart3],
            ["estimates", "Estimaciones", TrendingUp],
            ["valuation", "Valoración Histórica", Layers],
            ["statements", "Estados Financieros", FileSpreadsheet],
            ["thesis", "Mi Tesis", BookOpen],
            ["quality", "Calidad de Datos", ShieldAlert],
          ] as [SectionTab, string, typeof BarChart3][]).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSection(key)}
              className={cn(
                "focus-ring inline-flex items-center gap-1.5 border-b-2 px-3.5 pb-3 pt-1 text-xs font-bold transition-colors",
                section === key
                  ? "border-[var(--brand)] text-[var(--brand)]"
                  : "border-transparent text-[var(--muted)] hover:text-[var(--foreground)]",
              )}
            >
              <Icon size={14} />
              {tr(label)}
            </button>
          ))}
        </nav>

        <div className="mb-2 flex items-center gap-2">
          {savedFv && (
            <span className="num rounded-full bg-[var(--brand-soft)] px-2.5 py-1 text-[10.5px] font-bold text-[var(--brand)]">
              {tr("Tu FV:")} {savedFv.fairValue.toFixed(2)} {profile.currency}
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              setEvidenceMetric("revenue");
              setEvidenceOpen(true);
            }}
            className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 text-[11px] font-bold hover:border-[var(--brand)] hover:text-[var(--brand)]"
          >
            <Database size={13} />
            {tr("Ver origen")}
          </button>
          <button
            type="button"
            disabled={snapshotting}
            onClick={() => void handleSnapshot()}
            className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 text-[11px] font-bold hover:border-[var(--brand)] hover:text-[var(--brand)] disabled:opacity-60"
          >
            <Camera size={13} />
            {tr(snapshotting ? "Generando…" : "Foto Ficha")}
          </button>
          {section === "statements" && (
            <div className="flex rounded-lg border border-[var(--line)] bg-[var(--surface)] p-0.5">
              {([
                ["annual", "Anual"],
                ["quarterly", "Trimestral"],
                ["ttm", "TTM + Est."],
              ] as [PeriodView, string][]).map(([option, label]) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setView(option)}
                  className={cn(
                    "focus-ring rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors",
                    view === option
                      ? "bg-[var(--foreground)] text-[var(--surface)]"
                      : "text-[var(--muted)] hover:text-[var(--foreground)]",
                  )}
                >
                  {tr(label)}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {section === "overview" && (
        <div className="space-y-6">
          <CompanyInsightsPanel
            analysis={analysis}
            currency={profile.currency}
            fiscalYearEnd={profile.fiscalYearEnd}
            demo={profile.demo}
          />
          <ChartWall company={company} ttm={ttm} />
          <div className="pt-2">
            <FinancialTable periods={tablePeriods} currency={profile.currency} ticker={profile.ticker} />
          </div>
        </div>
      )}

      {section === "estimates" && (
        <EstimatesPanel
          ticker={profile.ticker}
          price={profile.price}
          currency={profile.currency}
          consensus={company.consensus}
        />
      )}

      {section === "valuation" && (
        <ValuationBands
          company={company}
          reverseDcfImpliedGrowth={analysis.reverseDcfImpliedGrowth}
          historicalFcfCagr={analysis.metrics.fcfCagr3y}
        />
      )}

      {section === "statements" && (
        <FinancialTable periods={tablePeriods} currency={profile.currency} ticker={profile.ticker} />
      )}

      {section === "thesis" && (
        <ThesisEditor key={profile.ticker} ticker={profile.ticker} />
      )}

      {section === "quality" && (
        <section className="panel space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="eyebrow">{tr("Procedencia y auditoría")}</p>
              <h2 className="mt-0.5 text-base font-bold">{tr("Calidad de datos de")} {profile.ticker}</h2>
            </div>
            <span
              className={cn(
                "rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-wider",
                profile.demo
                  ? "border-amber-500/30 bg-amber-500/10 text-[var(--warning)]"
                  : "border-emerald-500/30 bg-emerald-500/10 text-[var(--positive)]",
              )}
            >
              {profile.demo ? tr("Fuente demo sintética") : "SEC EDGAR + Yahoo Finance"}
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-lg border border-[var(--line)] bg-[var(--surface-muted)]/60 p-4">
              <p className="eyebrow">{tr("Periodos históricos")}</p>
              <strong className="num mt-1 block text-lg font-extrabold">
                {company.annual.length} {tr("anuales ·")} {company.quarterly.length} {tr("trim.")}
              </strong>
              <p className="mt-1 text-[11px] text-[var(--muted)]">
                {tr("TTM calculado:")} {ttm ? "Sí (4 trimestres completos)" : "No disponible"}
              </p>
            </div>
            <div className="rounded-lg border border-[var(--line)] bg-[var(--surface-muted)]/60 p-4">
              <p className="eyebrow">{tr("Última actualización")}</p>
              <strong className="num mt-1 block text-lg font-extrabold">
                {new Date(profile.updatedAt).toLocaleDateString(tr("es-ES"))}
              </strong>
              <p className="mt-1 text-[11px] text-[var(--muted)]">
                {tr("Moneda de reporte:")} {profile.currency}
              </p>
            </div>
            <div className="rounded-lg border border-[var(--line)] bg-[var(--surface-muted)]/60 p-4">
              <p className="eyebrow">{tr("Política de nulos")}</p>
              <strong className="mt-1 block text-lg font-extrabold">{tr("Estricta (null ≠ 0)")}</strong>
              <p className="mt-1 text-[11px] text-[var(--muted)]">
                {tr("Nunca se fabrican estimaciones ni balances inexistentes.")}
              </p>
            </div>
          </div>

          <p className="text-xs leading-5 text-[var(--muted)]">
            {tr(profile.demo
              ? "Este dataset contiene 10 años de estados financieros sintéticos diseñados para probar las visualizaciones, el Quality Scorecard, el Reverse DCF y las calculadoras sin necesidad de API key."
              : "Los estados financieros se normalizan desde SEC EDGAR Company Facts (US-GAAP / IFRS 20-F con ajuste ADR) complementados con Yahoo Finance fundamentals-timeseries (con FX en vivo) para cubrir desfases recientes y emisores extranjeros. Las estimaciones de consenso (FY1, FY2, revisiones 30d/90d y precio objetivo) provienen en vivo de Yahoo Finance. Nunca se inventan datos faltantes.")}
          </p>
        </section>
      )}
      <EvidenceDrawer
        open={evidenceOpen}
        onClose={() => setEvidenceOpen(false)}
        registry={evidenceRegistry}
        initialMetric={evidenceMetric}
      />
    </>
  );
}
