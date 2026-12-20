import Decimal from "decimal.js";
import type { CompanyAnalysisSummary } from "@/lib/financial/insights";
import {
  fcfMargin,
  grossMargin,
  netDebt,
  operatingMargin,
} from "@/lib/financial/metrics";
import type {
  ThesisAlert,
  ThesisCondition,
  ThesisConditionEvaluation,
  ThesisConditionMetric,
  ThesisConditionOperator,
  ThesisConditionStatus,
  ThesisHealthReport,
  ThesisOverallHealth,
} from "@/lib/financial/portfolio";
import type { CompanyDataset } from "@/types/financial";

export type MetricCatalogEntry = {
  metric: ThesisConditionMetric;
  label: string;
  unit: "pct" | "multiple";
  defaultOperator: ThesisConditionOperator;
  defaultThreshold: number;
  description: string;
};

export const THESIS_METRIC_CATALOG: MetricCatalogEntry[] = [
  { metric: "revenueCagr3y", label: "CAGR Ingresos 3A", unit: "pct", defaultOperator: "gte", defaultThreshold: 0.10, description: "Crecimiento compuesto anual de ingresos (últimos 3 ejercicios)." },
  { metric: "fcfCagr3y", label: "CAGR FCF 3A", unit: "pct", defaultOperator: "gte", defaultThreshold: 0.10, description: "Crecimiento compuesto anual del Free Cash Flow (3A)." },
  { metric: "epsCagr3y", label: "CAGR EPS 3A", unit: "pct", defaultOperator: "gte", defaultThreshold: 0.12, description: "Crecimiento compuesto anual del beneficio diluido por acción (3A)." },
  { metric: "roicMedian5y", label: "ROIC mediana 5A", unit: "pct", defaultOperator: "gte", defaultThreshold: 0.15, description: "Mediana de retorno sobre capital invertido de los últimos 5 años." },
  { metric: "operatingMargin", label: "Margen operativo", unit: "pct", defaultOperator: "gte", defaultThreshold: 0.20, description: "EBIT / Ingresos en el último periodo (TTM o anual)." },
  { metric: "grossMargin", label: "Margen bruto", unit: "pct", defaultOperator: "gte", defaultThreshold: 0.50, description: "Beneficio bruto / Ingresos en el último periodo." },
  { metric: "fcfMargin", label: "Margen FCF", unit: "pct", defaultOperator: "gte", defaultThreshold: 0.18, description: "Free Cash Flow / Ingresos en el último periodo." },
  { metric: "netDebtToEbitda", label: "Deuda neta / EBITDA", unit: "multiple", defaultOperator: "lte", defaultThreshold: 2.5, description: "Ratio de apalancamiento neto sobre EBITDA." },
  { metric: "sbcToFcf", label: "SBC / FCF", unit: "pct", defaultOperator: "lte", defaultThreshold: 0.20, description: "Compensación en acciones como porcentaje del Free Cash Flow." },
  { metric: "shareChangeCagr", label: "Cambio anual acciones diluidas", unit: "pct", defaultOperator: "lte", defaultThreshold: 0.01, description: "Negativo = recompra neta; positivo = dilución." },
  { metric: "pe", label: "P/E (TTM)", unit: "multiple", defaultOperator: "lte", defaultThreshold: 30, description: "Precio entre beneficio diluido por acción trailing." },
  { metric: "forwardPeFy1", label: "Forward P/E (FY1)", unit: "multiple", defaultOperator: "lte", defaultThreshold: 28, description: "Precio entre estimación de consenso EPS FY1." },
  { metric: "fcfYieldEv", label: "FCF Yield (sobre EV)", unit: "pct", defaultOperator: "gte", defaultThreshold: 0.03, description: "Free Cash Flow / Enterprise Value." },
];

export const OPERATOR_LABELS: Record<ThesisConditionOperator, string> = {
  gt: ">",
  gte: ">=",
  lt: "<",
  lte: "<=",
};

function formatMetricVal(value: number | null, unit: "pct" | "multiple"): string {
  if (value === null || !Number.isFinite(value)) return "—";
  if (unit === "pct") return `${(value * 100).toFixed(1)}%`;
  return `${value.toFixed(2)}x`;
}

export function extractThesisMetricValue(
  dataset: CompanyDataset,
  analysis: CompanyAnalysisSummary,
  metric: ThesisConditionMetric,
): { value: number | null; period: string | null } {
  const latest = dataset.ttm ?? dataset.annual.at(-1) ?? null;
  const period = latest?.label ?? null;

  switch (metric) {
    case "revenueCagr3y":
      return { value: analysis.metrics.revenueCagr3y, period: "3Y" };
    case "fcfCagr3y":
      return { value: analysis.metrics.fcfCagr3y, period: "3Y" };
    case "epsCagr3y":
      return { value: analysis.metrics.epsCagr3y, period: "3Y" };
    case "roicMedian5y":
      return { value: analysis.metrics.roicMedian5y, period: "5Y" };
    case "operatingMargin":
      return { value: latest ? operatingMargin(latest) : null, period };
    case "grossMargin":
      return { value: latest ? grossMargin(latest) : null, period };
    case "fcfMargin":
      return { value: latest ? fcfMargin(latest) : null, period };
    case "netDebtToEbitda": {
      if (!latest || latest.ebitda === null || latest.ebitda === undefined || latest.ebitda <= 0) {
        return { value: null, period };
      }
      const nd = netDebt(latest);
      if (nd === null) return { value: null, period };
      return { value: new Decimal(nd).div(latest.ebitda).toNumber(), period };
    }
    case "sbcToFcf": {
      if (
        !latest
        || latest.stockBasedCompensation === null
        || latest.stockBasedCompensation === undefined
        || latest.freeCashFlow === null
        || latest.freeCashFlow === undefined
        || latest.freeCashFlow <= 0
      ) {
        return { value: null, period };
      }
      return { value: new Decimal(latest.stockBasedCompensation).div(latest.freeCashFlow).toNumber(), period };
    }
    case "shareChangeCagr":
      return { value: analysis.metrics.shareChangeCagr, period: "3Y" };
    case "pe":
      return { value: analysis.metrics.pe, period: "TTM" };
    case "forwardPeFy1":
      return { value: dataset.consensus?.forwardPeFy1 ?? null, period: "FY1" };
    case "fcfYieldEv":
      return { value: analysis.metrics.fcfYieldEv, period: period ?? "TTM" };
  }
}

function evaluateComparison(
  actual: number,
  operator: ThesisConditionOperator,
  threshold: number,
  tolerancePct: number,
): ThesisConditionStatus {
  const a = new Decimal(actual);
  const t = new Decimal(threshold);
  const band = t.abs().times(Math.max(0, Math.min(0.5, tolerancePct)));
  const effectiveBand = band.isZero() ? new Decimal(0.01) : band;

  if (operator === "gte" || operator === "gt") {
    const passes = operator === "gte" ? a.gte(t) : a.gt(t);
    if (passes) {
      return a.lte(t.plus(effectiveBand)) ? "en_vigilancia" : "cumplida";
    }
    return "incumplida";
  }

  // lte or lt
  const passes = operator === "lte" ? a.lte(t) : a.lt(t);
  if (passes) {
    return a.gte(t.minus(effectiveBand)) ? "en_vigilancia" : "cumplida";
  }
  return "incumplida";
}

export function evaluateThesisConditions(
  dataset: CompanyDataset,
  analysis: CompanyAnalysisSummary,
  conditions: ThesisCondition[],
  options?: {
    previousReport?: ThesisHealthReport;
    evaluatedAt?: string;
    asOfDate?: string;
  },
): ThesisHealthReport {
  const ticker = dataset.profile.ticker.toUpperCase();
  const evaluatedAt = options?.evaluatedAt ?? new Date().toISOString();
  const activeConditions = conditions.filter((c) => c.active);

  const counts = {
    cumplida: 0,
    en_vigilancia: 0,
    incumplida: 0,
    informacion_insuficiente: 0,
    pendiente_actualizacion: 0,
  };

  if (activeConditions.length === 0) {
    return {
      ticker,
      evaluatedAt,
      overallStatus: "sin_condiciones",
      counts,
      evaluations: [],
      alerts: [],
    };
  }

  const prevMap = new Map<string, ThesisConditionStatus>();
  for (const prev of options?.previousReport?.evaluations ?? []) {
    prevMap.set(prev.conditionId, prev.status);
  }

  const evaluations: ThesisConditionEvaluation[] = [];
  const alerts: ThesisAlert[] = [];

  for (const cond of activeConditions) {
    const { value, period } = extractThesisMetricValue(dataset, analysis, cond.metric);
    const evidenceId = period ? `ev:${ticker}:${cond.metric}:${period}` : null;

    let status: ThesisConditionStatus;
    let explanation: string;

    if (value === null || !Number.isFinite(value)) {
      status = "informacion_insuficiente";
      explanation = `No hay dato fiable disponible para «${cond.label}». Nunca se sustituye por cero.`;
    } else {
      const tolerance = cond.tolerancePct ?? 0.1;
      status = evaluateComparison(value, cond.operator, cond.threshold, tolerance);
      const actualStr = formatMetricVal(value, cond.unit);
      const thresholdStr = formatMetricVal(cond.threshold, cond.unit);
      const opStr = OPERATOR_LABELS[cond.operator];
      if (status === "cumplida") {
        explanation = `Valor actual ${actualStr} cumple con holgura ${opStr} ${thresholdStr}.`;
      } else if (status === "en_vigilancia") {
        explanation = `Valor actual ${actualStr} cumple ${opStr} ${thresholdStr}, pero está cerca del umbral (banda ${Math.round(tolerance * 100)}%).`;
      } else {
        explanation = `Línea roja vulnerada: valor actual ${actualStr} no cumple ${opStr} ${thresholdStr}.`;
      }
    }

    counts[status] += 1;
    const prevStatus = prevMap.get(cond.id);
    const changedFromPrevious = Boolean(prevStatus && prevStatus !== status);

    evaluations.push({
      conditionId: cond.id,
      metric: cond.metric,
      label: cond.label,
      operator: cond.operator,
      threshold: cond.threshold,
      unit: cond.unit,
      actualValue: value !== null && Number.isFinite(value) ? Number(value.toFixed(6)) : null,
      status,
      severity: cond.severity,
      evidenceId,
      explanation,
      changedFromPrevious,
    });

    if (status === "incumplida" || status === "en_vigilancia") {
      alerts.push({
        id: `alr:${ticker}:${cond.id}:${status}`,
        ticker,
        conditionId: cond.id,
        label: cond.label,
        severity: cond.severity,
        status,
        message: explanation,
        createdAt: evaluatedAt,
      });
    }
  }

  let overallStatus: ThesisOverallHealth;
  if (counts.incumplida > 0) {
    overallStatus = "deteriorada";
  } else if (counts.en_vigilancia > 0) {
    overallStatus = "en_vigilancia";
  } else if (counts.cumplida > 0) {
    overallStatus = "saludable";
  } else {
    overallStatus = "informacion_insuficiente";
  }

  return {
    ticker,
    evaluatedAt,
    overallStatus,
    counts,
    evaluations,
    alerts,
  };
}

/**
 * Deterministic rule extractor from free-text redLines/summary so condition suggestions
 * also work offline without an LLM. Proposed conditions always require user approval.
 */
export function proposeConditionsDeterministic(
  redLines: string,
  summary = "",
): Omit<ThesisCondition, "id">[] {
  const text = `${redLines}\n${summary}`.toLowerCase();
  const out: Omit<ThesisCondition, "id">[] = [];
  const seen = new Set<string>();

  const pushUnique = (item: Omit<ThesisCondition, "id">) => {
    const key = `${item.metric}:${item.operator}:${item.threshold}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(item);
    }
  };

  const patterns: { re: RegExp; metric: ThesisConditionMetric; label: string; unit: "pct" | "multiple"; op: ThesisConditionOperator; scale: number }[] = [
    { re: /margen\s+fcf[^0-9]{0,25}(\d+(?:[.,]\d+)?)\s*%/i, metric: "fcfMargin", label: "Margen FCF", unit: "pct", op: "gte", scale: 0.01 },
    { re: /margen\s+operativo[^0-9]{0,25}(\d+(?:[.,]\d+)?)\s*%/i, metric: "operatingMargin", label: "Margen operativo", unit: "pct", op: "gte", scale: 0.01 },
    { re: /margen\s+bruto[^0-9]{0,25}(\d+(?:[.,]\d+)?)\s*%/i, metric: "grossMargin", label: "Margen bruto", unit: "pct", op: "gte", scale: 0.01 },
    { re: /(?:ingresos|revenue)[^0-9]{0,30}(\d+(?:[.,]\d+)?)\s*%/i, metric: "revenueCagr3y", label: "CAGR Ingresos 3A", unit: "pct", op: "gte", scale: 0.01 },
    { re: /roic[^0-9]{0,20}(\d+(?:[.,]\d+)?)\s*%/i, metric: "roicMedian5y", label: "ROIC mediana 5A", unit: "pct", op: "gte", scale: 0.01 },
    { re: /deuda\s+neta\s*\/\s*ebitda[^0-9]{0,20}(\d+(?:[.,]\d+)?)/i, metric: "netDebtToEbitda", label: "Deuda neta / EBITDA", unit: "multiple", op: "lte", scale: 1 },
    { re: /sbc[^0-9]{0,25}(\d+(?:[.,]\d+)?)\s*%/i, metric: "sbcToFcf", label: "SBC / FCF", unit: "pct", op: "lte", scale: 0.01 },
  ];

  for (const p of patterns) {
    const match = text.match(p.re);
    if (match?.[1]) {
      const val = Number(match[1].replace(",", ".")) * p.scale;
      if (Number.isFinite(val) && val >= 0) {
        pushUnique({
          metric: p.metric,
          label: p.label,
          operator: p.op,
          threshold: Number(val.toFixed(4)),
          unit: p.unit,
          tolerancePct: 0.1,
          severity: "alta",
          source: "manual",
          active: false,
          note: "Sugerida desde tus líneas rojas (requiere aprobación).",
        });
      }
    }
  }

  // Helpful fallback if no numeric pattern matched
  if (out.length === 0) {
    pushUnique({
      metric: "roicMedian5y",
      label: "ROIC mediana 5A",
      operator: "gte",
      threshold: 0.15,
      unit: "pct",
      tolerancePct: 0.1,
      severity: "alta",
      source: "manual",
      active: false,
      note: "Regla base de calidad (requiere aprobación).",
    });
    pushUnique({
      metric: "fcfMargin",
      label: "Margen FCF",
      operator: "gte",
      threshold: 0.15,
      unit: "pct",
      tolerancePct: 0.1,
      severity: "media",
      source: "manual",
      active: false,
      note: "Regla base de generación de caja (requiere aprobación).",
    });
  }

  return out.slice(0, 5);
}

/**
 * Idempotent batch evaluation interface ready for manual button or scheduled worker job.
 */
export async function runIdempotentThesisBatchEvaluation(
  items: { ticker: string; conditions: ThesisCondition[]; previousReport?: ThesisHealthReport }[],
  loadCompany: (ticker: string) => Promise<{ dataset: CompanyDataset; analysis: CompanyAnalysisSummary } | null>,
): Promise<ThesisHealthReport[]> {
  const seen = new Set<string>();
  const reports: ThesisHealthReport[] = [];

  for (const item of items) {
    const clean = item.ticker.trim().toUpperCase();
    if (seen.has(clean)) continue;
    seen.add(clean);
    const loaded = await loadCompany(clean);
    if (!loaded) continue;
    reports.push(evaluateThesisConditions(loaded.dataset, loaded.analysis, item.conditions, {
      previousReport: item.previousReport,
    }));
  }

  return reports;
}
