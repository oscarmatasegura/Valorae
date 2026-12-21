import type { CompanyAnalysisSummary } from "@/lib/financial/insights";
import {
  fcfMargin,
  grossMargin,
  netDebt,
  operatingMargin,
  returnOnInvestedCapital,
} from "@/lib/financial/metrics";
import { formatCurrency, formatMillions, formatMultiple, formatPercent } from "@/lib/formatting/numbers";
import type { CompanyDataset, FinancialPeriod } from "@/types/financial";

export type EvidenceKind = "reported" | "calculated" | "estimated";

export type FinancialEvidence = {
  id: string;
  ticker: string;
  metric: string;
  label: string;
  value: string | null;
  rawValue: number | null;
  unit: string;
  currency: string | null;
  fiscalPeriod: string | null;
  periodEnd: string | null;
  filingDate: string | null;
  source: string;
  sourceUrl: string | null;
  accessionNumber: string | null;
  retrievedAt: string;
  kind: EvidenceKind;
  calculationMethod: string | null;
  dependencies: string[];
  staleDays: number | null;
};

export type DataQualityDiagnostic = {
  completenessRatio: number;
  reportedCount: number;
  calculatedCount: number;
  estimatedCount: number;
  missingMetrics: string[];
  staleWarnings: string[];
  providerNotes: string[];
  pointInTimeExact: boolean;
};

export type CompanyEvidenceRegistry = {
  ticker: string;
  retrievedAt: string;
  items: FinancialEvidence[];
  byId: Record<string, FinancialEvidence>;
  byMetric: Record<string, FinancialEvidence>;
  diagnostic: DataQualityDiagnostic;
};

export function extractSecAccession(source: string): string | null {
  const match = source.match(/\b(\d{10}-\d{2}-\d{6})\b/);
  return match ? match[1] : null;
}

export function buildSecFilingUrl(source: string, ticker: string): string | null {
  if (!/SEC\s*(EDGAR|XBRL)/i.test(source)) return null;
  return `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${encodeURIComponent(ticker)}&type=10-&dateb=&owner=include&count=40`;
}

function calcStaleDays(periodEnd: string | null, filingDate: string | null, nowMs: number): number | null {
  const refDate = filingDate ?? periodEnd;
  if (!refDate || !/^\d{4}-\d{2}-\d{2}$/.test(refDate)) return null;
  const refMs = Date.parse(`${refDate}T00:00:00Z`);
  if (!Number.isFinite(refMs)) return null;
  return Math.max(0, Math.floor((nowMs - refMs) / 86_400_000));
}

function periodKey(period: FinancialPeriod | null): string {
  if (!period) return "na";
  if (period.kind === "ttm") return `TTM-${period.periodEnd}`;
  return period.fiscalQuarter ? `FY${period.fiscalYear}Q${period.fiscalQuarter}` : `FY${period.fiscalYear}`;
}

export function buildCompanyEvidenceRegistry(
  dataset: CompanyDataset,
  analysis: CompanyAnalysisSummary,
  now: Date = new Date(),
): CompanyEvidenceRegistry {
  const ticker = dataset.profile.ticker.toUpperCase();
  const currency = dataset.profile.currency;
  const retrievedAt = now.toISOString();
  const nowMs = now.getTime();
  const latest = dataset.ttm ?? dataset.annual.at(-1) ?? null;
  const latestAnnual = dataset.annual.at(-1) ?? null;
  const pKey = periodKey(latest);
  const items: FinancialEvidence[] = [];

  const push = (ev: FinancialEvidence) => {
    items.push(ev);
  };

  const makeReported = (
    metric: string,
    label: string,
    rawValue: number | null | undefined,
    unit: string,
    formatted: string | null,
    period: FinancialPeriod | null = latest,
  ) => {
    const val = rawValue !== null && rawValue !== undefined && Number.isFinite(rawValue) ? rawValue : null;
    const src = period?.source ?? (dataset.profile.demo ? "Dataset demo VeriCap" : "No disponible");
    const acc = extractSecAccession(src);
    const id = `ev:${ticker}:${metric}:${periodKey(period)}`;
    push({
      id,
      ticker,
      metric,
      label,
      value: val !== null ? formatted : null,
      rawValue: val,
      unit,
      currency: unit === "ratio" || unit === "percent" || unit === "shares_M" || unit === "score" ? null : currency,
      fiscalPeriod: period?.label ?? null,
      periodEnd: period?.periodEnd ?? null,
      filingDate: period?.filingDate ?? null,
      source: src,
      sourceUrl: buildSecFilingUrl(src, ticker),
      accessionNumber: acc,
      retrievedAt,
      kind: "reported",
      calculationMethod: null,
      dependencies: [],
      staleDays: calcStaleDays(period?.periodEnd ?? null, period?.filingDate ?? null, nowMs),
    });
    return id;
  };

  const makeCalculated = (
    metric: string,
    label: string,
    rawValue: number | null | undefined,
    unit: string,
    formatted: string | null,
    calculationMethod: string,
    dependencies: string[],
    period: FinancialPeriod | null = latest,
  ) => {
    const val = rawValue !== null && rawValue !== undefined && Number.isFinite(rawValue) ? rawValue : null;
    const id = `ev:${ticker}:${metric}:${periodKey(period)}`;
    push({
      id,
      ticker,
      metric,
      label,
      value: val !== null ? formatted : null,
      rawValue: val,
      unit,
      currency: unit === "ratio" || unit === "percent" || unit === "score" ? null : currency,
      fiscalPeriod: period?.label ?? null,
      periodEnd: period?.periodEnd ?? null,
      filingDate: period?.filingDate ?? null,
      source: dataset.profile.demo ? "Motor determinista VeriCap (demo)" : "Motor determinista VeriCap",
      sourceUrl: null,
      accessionNumber: null,
      retrievedAt,
      kind: "calculated",
      calculationMethod,
      dependencies,
      staleDays: calcStaleDays(period?.periodEnd ?? null, period?.filingDate ?? null, nowMs),
    });
    return id;
  };

  const makeEstimated = (
    metric: string,
    label: string,
    rawValue: number | null | undefined,
    unit: string,
    formatted: string | null,
    periodLabel: string,
    periodEnd: string | null,
    method: string | null = null,
    dependencies: string[] = [],
  ) => {
    const val = rawValue !== null && rawValue !== undefined && Number.isFinite(rawValue) ? rawValue : null;
    const consensus = dataset.consensus;
    const id = `ev:${ticker}:${metric}:EST`;
    push({
      id,
      ticker,
      metric,
      label,
      value: val !== null ? formatted : null,
      rawValue: val,
      unit,
      currency: unit === "ratio" || unit === "percent" || unit === "date" ? null : currency,
      fiscalPeriod: periodLabel,
      periodEnd,
      filingDate: null,
      source: consensus?.source ?? "Yahoo Finance · Consenso",
      sourceUrl: null,
      accessionNumber: null,
      retrievedAt,
      kind: "estimated",
      calculationMethod: method,
      dependencies,
      staleDays: consensus ? calcStaleDays(consensus.updatedAt, consensus.updatedAt, nowMs) : null,
    });
    return id;
  };

  // Market price evidence
  const priceId = `ev:${ticker}:price:SPOT`;
  push({
    id: priceId,
    ticker,
    metric: "price",
    label: "Precio actual",
    value: dataset.profile.price > 0 ? formatCurrency(dataset.profile.price, currency) : null,
    rawValue: dataset.profile.price > 0 ? dataset.profile.price : null,
    unit: "currency_per_share",
    currency,
    fiscalPeriod: "Spot",
    periodEnd: dataset.profile.updatedAt,
    filingDate: null,
    source: dataset.profile.demo ? "Dataset demo VeriCap" : "Yahoo Finance (cotización en vivo)",
    sourceUrl: null,
    accessionNumber: null,
    retrievedAt,
    kind: "reported",
    calculationMethod: null,
    dependencies: [],
    staleDays: calcStaleDays(dataset.profile.updatedAt, dataset.profile.updatedAt, nowMs),
  });

  // Reported core financial statements
  const revId = makeReported("revenue", "Ingresos", latest?.revenue, "currency_M", latest?.revenue !== null && latest?.revenue !== undefined ? formatMillions(latest.revenue, currency) : null);
  const gpId = makeReported("grossProfit", "Beneficio bruto", latest?.grossProfit, "currency_M", latest?.grossProfit !== null && latest?.grossProfit !== undefined ? formatMillions(latest.grossProfit, currency) : null);
  const ebitId = makeReported("operatingIncome", "Beneficio operativo (EBIT)", latest?.operatingIncome, "currency_M", latest?.operatingIncome !== null && latest?.operatingIncome !== undefined ? formatMillions(latest.operatingIncome, currency) : null);
  makeReported("netIncome", "Beneficio neto", latest?.netIncome, "currency_M", latest?.netIncome !== null && latest?.netIncome !== undefined ? formatMillions(latest.netIncome, currency) : null);
  const epsId = makeReported("eps", "EPS diluido", latest?.eps, "currency_per_share", latest?.eps !== null && latest?.eps !== undefined ? formatCurrency(latest.eps, currency) : null);
  const ocfId = makeReported("operatingCashFlow", "Flujo de caja operativo (OCF)", latest?.operatingCashFlow, "currency_M", latest?.operatingCashFlow !== null && latest?.operatingCashFlow !== undefined ? formatMillions(latest.operatingCashFlow, currency) : null);
  const capexId = makeReported("capitalExpenditures", "CapEx", latest?.capitalExpenditures, "currency_M", latest?.capitalExpenditures !== null && latest?.capitalExpenditures !== undefined ? formatMillions(latest.capitalExpenditures, currency) : null);
  const fcfPeriod = latest && latest.freeCashFlow !== null ? latest : (latestAnnual ?? latest);
  const fcfId = makeReported("freeCashFlow", "Free Cash Flow (FCF)", fcfPeriod?.freeCashFlow, "currency_M", fcfPeriod?.freeCashFlow !== null && fcfPeriod?.freeCashFlow !== undefined ? formatMillions(fcfPeriod.freeCashFlow, currency) : null, fcfPeriod);
  const sbcId = makeReported("stockBasedCompensation", "Compensación en acciones (SBC)", latest?.stockBasedCompensation, "currency_M", latest?.stockBasedCompensation !== null && latest?.stockBasedCompensation !== undefined ? formatMillions(latest.stockBasedCompensation, currency) : null);
  const sharesId = makeReported("dilutedShares", "Acciones diluidas", latest?.dilutedShares, "shares_M", latest?.dilutedShares !== null && latest?.dilutedShares !== undefined ? `${latest.dilutedShares.toFixed(1)} M` : null);
  const cashId = makeReported("cash", "Caja y equivalentes", latest?.cash, "currency_M", latest?.cash !== null && latest?.cash !== undefined ? formatMillions(latest.cash, currency) : null);
  const debtId = makeReported("totalDebt", "Deuda total", latest?.totalDebt, "currency_M", latest?.totalDebt !== null && latest?.totalDebt !== undefined ? formatMillions(latest.totalDebt, currency) : null);
  const eqId = makeReported("totalEquity", "Patrimonio neto", latest?.totalEquity, "currency_M", latest?.totalEquity !== null && latest?.totalEquity !== undefined ? formatMillions(latest.totalEquity, currency) : null);

  // Derived & valuation metrics with explicit lineage
  const gmVal = latest ? grossMargin(latest) : null;
  makeCalculated("grossMargin", "Margen bruto", gmVal, "percent", formatPercent(gmVal), "grossProfit / revenue", [gpId, revId]);
  const omVal = latest ? operatingMargin(latest) : null;
  makeCalculated("operatingMargin", "Margen operativo", omVal, "percent", formatPercent(omVal), "operatingIncome / revenue", [ebitId, revId]);
  const fmVal = fcfPeriod ? fcfMargin(fcfPeriod) : null;
  makeCalculated("fcfMargin", "Margen FCF", fmVal, "percent", formatPercent(fmVal), "freeCashFlow / revenue", [fcfId, revId], fcfPeriod);
  const ndVal = latest ? netDebt(latest) : null;
  const ndId = makeCalculated("netDebt", "Deuda neta", ndVal, "currency_M", ndVal !== null ? formatMillions(ndVal, currency) : null, "totalDebt - cash", [debtId, cashId]);
  const roicVal = latest ? returnOnInvestedCapital(latest) : null;
  makeCalculated("roic", "ROIC", roicVal, "percent", formatPercent(roicVal), "(operatingIncome × 0.75) / (totalDebt + totalEquity - cash)", [ebitId, debtId, eqId, cashId]);
  const delta = analysis.metrics.operatingMarginChange;
  if (delta != null && analysis.metrics.marginBasePeriod) {
    makeCalculated("operatingMarginChange", "Cambio del margen operativo vs " + analysis.metrics.marginBasePeriod,
      delta, "percentage_points", (delta * 100).toFixed(1) + " pp",
      "Operating margin − operating margin (" + analysis.metrics.marginBasePeriod + ")", [ebitId, revId]);
  }
  makeCalculated("roicMedian5y", "ROIC mediano 5A", analysis.metrics.roicMedian5y, "percent", formatPercent(analysis.metrics.roicMedian5y), "Mediana 5A de NOPAT / Capital Invertido medio", [ebitId, debtId, eqId, cashId], latestAnnual);
  makeCalculated("shareChangeCagr", "CAGR cambio acciones", analysis.metrics.shareChangeCagr, "percent", formatPercent(analysis.metrics.shareChangeCagr), "(dilutedShares_actual / dilutedShares_base)^(1/n) - 1", [sharesId], latestAnnual);
  makeCalculated("pe", "P / E (TTM)", analysis.metrics.pe, "ratio", formatMultiple(analysis.metrics.pe), "price / eps", [priceId, epsId]);
  makeCalculated("evEbit", "EV / EBIT", analysis.metrics.evEbit, "ratio", formatMultiple(analysis.metrics.evEbit), "(marketCap + netDebt) / operatingIncome", [priceId, sharesId, ndId, ebitId]);
  makeCalculated("fcfYield", "FCF Yield / Market Cap", analysis.metrics.fcfYieldVal, "percent", formatPercent(analysis.metrics.fcfYieldVal), "freeCashFlow / marketCap", [fcfId, priceId, sharesId], fcfPeriod);
  makeCalculated("fcfYieldEv", "FCF Yield / EV", analysis.metrics.fcfYieldEv, "percent", formatPercent(analysis.metrics.fcfYieldEv), "freeCashFlow / enterpriseValue", [fcfId, priceId, sharesId, ndId], fcfPeriod);
  makeCalculated("reverseDcfImpliedGrowth", "Crec. FCF implícito (Reverse DCF)", analysis.reverseDcfImpliedGrowth, "percent", formatPercent(analysis.reverseDcfImpliedGrowth), "Bisección DCF 5A (WACC 10%, g_term 3%) igualando precio actual", [priceId, fcfId, ndId, sharesId], fcfPeriod);
  makeCalculated("qualityScore", "Quality Score", analysis.healthScore.total, "score", analysis.healthScore.total !== null ? `${analysis.healthScore.total}/100` : null, "Media ponderada determinista de 4 pilares del negocio (independiente del precio)", [ebitId, fcfId, sbcId, ndId, eqId]);
  makeCalculated("valuationScore", "Score Valoración", analysis.valuationScore.total, "score", analysis.valuationScore.total !== null ? `${analysis.valuationScore.total}/100` : null, "Evaluación determinista de FCF Yield/EV, EV/EBIT, PEG y Reverse DCF", [priceId, fcfId, ebitId, epsId]);

  // Consensus estimates (when available)
  if (dataset.consensus) {
    const c = dataset.consensus;
    const fy1 = c.periods.find((p) => p.period === "0y") ?? null;
    const fy2 = c.periods.find((p) => p.period === "+1y") ?? null;
    makeEstimated("forwardPeFy1", "Forward P/E (FY1)", c.forwardPeFy1, "ratio", formatMultiple(c.forwardPeFy1), fy1?.label ?? "FY1", fy1?.endDate ?? null, "price / epsAvg_FY1", [priceId]);
    makeEstimated("forwardPeFy2", "Forward P/E (FY2)", c.forwardPeFy2, "ratio", formatMultiple(c.forwardPeFy2), fy2?.label ?? "FY2", fy2?.endDate ?? null, "price / epsAvg_FY2", [priceId]);
    makeEstimated("ntmPe", "P/E NTM", c.ntmPe, "ratio", formatMultiple(c.ntmPe), "NTM", null, "price / EPS_NTM_interpolado(FY1, FY2)", [priceId]);
    makeEstimated("epsRevision90dPct", "Revisión EPS 90d (FY1)", fy1?.epsRevision90dPct ?? null, "percent", formatPercent(fy1?.epsRevision90dPct ?? null), fy1?.label ?? "FY1", fy1?.endDate ?? null, "(epsAvg_actual - eps90dAgo) / |eps90dAgo|");
    makeEstimated("targetMeanPrice", "Precio objetivo consenso", c.targetMeanPrice, "currency_per_share", formatCurrency(c.targetMeanPrice, currency), "12M Consenso", null);
  }

  // Also add compact 5Y annual anchor evidence for historical claims (used by semantic AI verifier)
  for (const period of dataset.annual.slice(-5)) {
    const src = period.source;
    const acc = extractSecAccession(src);
    const id = `ev:${ticker}:annual_netDebt:${periodKey(period)}`;
    const nd = netDebt(period);
    push({
      id,
      ticker,
      metric: "annual_netDebt",
      label: `Deuda neta ${period.label}`,
      value: nd !== null ? formatMillions(nd, currency) : null,
      rawValue: nd,
      unit: "currency_M",
      currency,
      fiscalPeriod: period.label,
      periodEnd: period.periodEnd,
      filingDate: period.filingDate ?? null,
      source: src,
      sourceUrl: buildSecFilingUrl(src, ticker),
      accessionNumber: acc,
      retrievedAt,
      kind: "calculated",
      calculationMethod: "totalDebt - cash",
      dependencies: [],
      staleDays: calcStaleDays(period.periodEnd, period.filingDate ?? null, nowMs),
    });
  }

  const byId: Record<string, FinancialEvidence> = {};
  const byMetric: Record<string, FinancialEvidence> = {};
  for (const item of items) {
    byId[item.id] = item;
    if (!byMetric[item.metric]) byMetric[item.metric] = item;
  }

  // Suppress unused variable warnings cleanly while keeping IDs explicit
  void ocfId;
  void capexId;
  void pKey;

  const trackedCoreMetrics = [
    "revenue",
    "grossProfit",
    "operatingIncome",
    "netIncome",
    "eps",
    "operatingCashFlow",
    "capitalExpenditures",
    "freeCashFlow",
    "dilutedShares",
    "cash",
    "totalDebt",
    "totalEquity",
  ];
  const missingMetrics = trackedCoreMetrics.filter((m) => byMetric[m]?.rawValue === null || byMetric[m]?.rawValue === undefined);
  const completenessRatio = (trackedCoreMetrics.length - missingMetrics.length) / trackedCoreMetrics.length;

  const staleWarnings: string[] = [];
  const latestStale = calcStaleDays(latest?.periodEnd ?? null, latest?.filingDate ?? null, nowMs);
  if (latestStale !== null && latestStale > 180) {
    staleWarnings.push(`El último periodo (${latest?.label ?? "—"}) tiene ${latestStale} días de antigüedad.`);
  }

  const providerNotes: string[] = [];
  if (dataset.profile.demo) {
    providerNotes.push("Dataset sintético de demostración (10 años) para uso offline.");
  } else {
    const hasSec = dataset.annual.some((p) => /SEC/i.test(p.source));
    const hasYahoo = dataset.annual.some((p) => /Yahoo/i.test(p.source)) || dataset.quarterly.some((p) => /Yahoo/i.test(p.source));
    if (hasSec && hasYahoo) providerNotes.push("Híbrido: histórico oficial SEC EDGAR XBRL complementado con Yahoo Finance.");
    else if (hasSec) providerNotes.push("Estados históricos oficiales desde SEC EDGAR XBRL.");
    else if (hasYahoo) providerNotes.push("Estados financieros obtenidos desde Yahoo Finance (emisor sin XBRL SEC completo).");
  }

  const pointInTimeExact = dataset.annual.length > 0 && dataset.annual.every((p) => Boolean(p.filingDate));

  return {
    ticker,
    retrievedAt,
    items,
    byId,
    byMetric,
    diagnostic: {
      completenessRatio,
      reportedCount: items.filter((i) => i.kind === "reported").length,
      calculatedCount: items.filter((i) => i.kind === "calculated").length,
      estimatedCount: items.filter((i) => i.kind === "estimated").length,
      missingMetrics,
      staleWarnings,
      providerNotes,
      pointInTimeExact,
    },
  };
}
