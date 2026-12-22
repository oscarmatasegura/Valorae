import {
  cagr,
  ebitda,
  ebitdaMargin,
  enterpriseValue,
  evToEbit,
  fcfConversion,
  fcfExSbcConversion,
  fcfMargin,
  fcfYield,
  fcfYieldOnEv,
  grossMargin,
  interestCoverage,
  netDebt,
  netDebtToEbitda,
  netDebtToOperatingIncome,
  operatingMargin,
  pegRatio,
  returnOnAverageInvestedCapital,
  returnOnEquity,
  sbcToFcf,
  sbcToRevenue,
} from "@/lib/financial/metrics";
import { calculateReverseDcf } from "@/lib/financial/dcf";
import { calculateTtm } from "@/lib/financial/ttm";
import { formatCompact, formatPercent } from "@/lib/formatting/numbers";
import type { CompanyDataset, FinancialPeriod } from "@/types/financial";
import type { QualityWeights } from "@/lib/financial/portfolio";

export const DEFAULT_QUALITY_WEIGHTS: QualityWeights = {
  profitability: 35,
  growth: 25,
  capital: 20,
  solvency: 20,
};

export function recalculateQualityScore(
  pillars: HealthPillar[],
  weights: Partial<QualityWeights>,
): { total: number | null; grade: "A" | "B" | "C" | "D" | "—"; pillars: HealthPillar[] } {
  const merged: QualityWeights = {
    profitability: Math.max(0, weights.profitability ?? DEFAULT_QUALITY_WEIGHTS.profitability),
    growth: Math.max(0, weights.growth ?? DEFAULT_QUALITY_WEIGHTS.growth),
    capital: Math.max(0, weights.capital ?? DEFAULT_QUALITY_WEIGHTS.capital),
    solvency: Math.max(0, weights.solvency ?? DEFAULT_QUALITY_WEIGHTS.solvency),
  };

  const sumWeights = merged.profitability + merged.growth + merged.capital + merged.solvency;
  const norm = sumWeights > 0
    ? {
      profitability: Math.round((merged.profitability / sumWeights) * 100),
      growth: Math.round((merged.growth / sumWeights) * 100),
      capital: Math.round((merged.capital / sumWeights) * 100),
      solvency: Math.round((merged.solvency / sumWeights) * 100),
    }
    : DEFAULT_QUALITY_WEIGHTS;

  const updatedPillars = pillars.map((pillar) => {
    const w = pillar.key === "valuation" ? pillar.weight : norm[pillar.key];
    return { ...pillar, weight: w };
  });

  const total = weightedScores(
    updatedPillars.map((pillar) => ({
      score: pillar.score,
      weight: pillar.key === "valuation" ? 0 : (pillar.weight ?? 0),
    })),
  );

  return {
    total,
    grade: gradeFor(total),
    pillars: updatedPillars,
  };
}

export type HealthPillarKey = "growth" | "profitability" | "solvency" | "capital" | "valuation";

export type HealthPillarMetric = {
  label: string;
  value: string;
  score: number | null;
  formula: string;
};

export type HealthPillar = {
  key: HealthPillarKey;
  label: string;
  weight?: number;
  score: number | null;
  metrics: HealthPillarMetric[];
};

export type InsightHighlight = {
  kind: "strength" | "risk";
  title: string;
  detail: string;
  metric: string;
  category: string;
};

export type CompanyArchetype = {
  label: string;
  tone: "brand" | "positive" | "warning" | "negative" | "neutral";
  description: string;
};

export type CompanyAnalysisSummary = {
  archetype: CompanyArchetype;
  executiveSummary: string;
  healthScore: {
    total: number | null;
    grade: "A" | "B" | "C" | "D" | "—";
    pillars: HealthPillar[];
  };
  valuationScore: {
    total: number | null;
    grade: "A" | "B" | "C" | "D" | "—";
    label: "Atractiva" | "Razonable" | "Exigente" | "—";
    pillar: HealthPillar;
  };
  highlights: InsightHighlight[];
  reverseDcfImpliedGrowth: number | null;
  metrics: {
    revenueCagr3y: number | null;
    revenueCagr5y: number | null;
    fcfCagr3y: number | null;
    fcfCagr5y: number | null;
    epsCagr3y: number | null;
    epsCagr5y: number | null;
    shareChangeCagr: number | null;
    roic: number | null;
    operatingMarginChange: number | null;
    marginBasePeriod: string | null;
    roicMedian5y: number | null;
    roe: number | null;
    opMargin: number | null;
    opMarginMedian5y: number | null;
    grossMargin: number | null;
    fcfMargin: number | null;
    netDebtVal: number | null;
    ev: number | null;
    pe: number | null;
    pfcf: number | null;
    evEbit: number | null;
    fcfYieldVal: number | null;
    fcfYieldEv: number | null;
    revenueGrowth12m?: number | null;
    revenueGrowthAcceleration?: number | null;
  };
};

function clampScore(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function linearScore(value: number | null, low: number, high: number): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  if (high === low) return value >= high ? 100 : 0;
  return clampScore(((value - low) / (high - low)) * 100);
}

function averageScores(values: (number | null)[]) {
  const valid = values.filter((v): v is number => v !== null && Number.isFinite(v));
  if (valid.length === 0) return null;
  return clampScore(valid.reduce((sum, v) => sum + v, 0) / valid.length);
}

function weightedScores(items: { score: number | null; weight: number }[]) {
  const valid = items.filter((item): item is { score: number; weight: number } => (
    item.score !== null && Number.isFinite(item.score) && item.weight > 0
  ));
  if (valid.length === 0) return null;
  const totalWeight = valid.reduce((sum, item) => sum + item.weight, 0);
  if (totalWeight <= 0) return null;
  return clampScore(valid.reduce((sum, item) => sum + item.score * item.weight, 0) / totalWeight);
}

function median(values: (number | null | undefined)[]): number | null {
  const valid = values
    .filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v))
    .sort((a, b) => a - b);
  if (valid.length === 0) return null;
  const mid = Math.floor(valid.length / 2);
  if (valid.length % 2 === 1) return valid[mid];
  return (valid[mid - 1] + valid[mid]) / 2;
}

function gradeFor(score: number | null): "A" | "B" | "C" | "D" | "—" {
  if (score === null) return "—";
  if (score >= 78) return "A";
  if (score >= 62) return "B";
  if (score >= 45) return "C";
  return "D";
}

function valuationLabelFor(score: number | null): "Atractiva" | "Razonable" | "Exigente" | "—" {
  if (score === null) return "—";
  if (score >= 65) return "Atractiva";
  if (score >= 40) return "Razonable";
  return "Exigente";
}

function pickPeriodYearsAgo(annual: FinancialPeriod[], years: number) {
  if (annual.length <= years) return annual[0] ?? null;
  return annual[annual.length - 1 - years] ?? null;
}

function safeCagrOrZeroOnTurnNegative(
  start: number | null | undefined,
  end: number | null | undefined,
  years: number,
): { cagrVal: number | null; turnedNegative: boolean } {
  if (start === null || start === undefined || end === null || end === undefined || years <= 0) {
    return { cagrVal: null, turnedNegative: false };
  }
  if (start > 0 && end <= 0) {
    return { cagrVal: null, turnedNegative: true };
  }
  return { cagrVal: cagr(start, end, years), turnedNegative: false };
}

export function analyzeCompany(
  dataset: CompanyDataset,
  customWeights?: Partial<QualityWeights>,
): CompanyAnalysisSummary {
  const { profile, annual, quarterly, estimates } = dataset;
  const ttm = dataset.ttm ?? calculateTtm(quarterly);
  const latest = ttm ?? annual.at(-1) ?? null;
  const latestAnnual = annual.at(-1) ?? null;
  const prevAnnual = annual.length >= 2 ? annual[annual.length - 2] : null;

  // 5Y rolling window for medians & consistency (reduces cyclical & capex spike noise)
  const window5 = annual.slice(-5);
  const revBase3 = pickPeriodYearsAgo(annual, 3);
  const revBase5 = pickPeriodYearsAgo(annual, 5);
  const yearsRev3 = revBase3 && latestAnnual ? Math.max(1, latestAnnual.fiscalYear - revBase3.fiscalYear) : 0;
  const yearsRev5 = revBase5 && latestAnnual ? Math.max(1, latestAnnual.fiscalYear - revBase5.fiscalYear) : 0;

  const revenueCagr3y = revBase3 && latestAnnual && yearsRev3 > 0
    ? cagr(revBase3.revenue, latestAnnual.revenue, yearsRev3)
    : null;
  const revenueCagr5y = revBase5 && latestAnnual && yearsRev5 >= 4
    ? cagr(revBase5.revenue, latestAnnual.revenue, yearsRev5)
    : null;

  // 12M revenue growth (last 4 quarters vs prior 4 quarters; fallback to latest annual YoY)
  const validQuarters = quarterly.filter((q) => q.revenue !== null && Number.isFinite(q.revenue));
  let revGrowth12m: number | null = null;
  if (validQuarters.length >= 8) {
    const recent4Sum = validQuarters.slice(-4).reduce((s, q) => s + (q.revenue ?? 0), 0);
    const prior4Sum = validQuarters.slice(-8, -4).reduce((s, q) => s + (q.revenue ?? 0), 0);
    if (prior4Sum > 0) revGrowth12m = (recent4Sum - prior4Sum) / prior4Sum;
  } else if (
    latestAnnual?.revenue !== null
    && latestAnnual?.revenue !== undefined
    && prevAnnual?.revenue !== null
    && prevAnnual?.revenue !== undefined
    && prevAnnual.revenue > 0
  ) {
    revGrowth12m = (latestAnnual.revenue - prevAnnual.revenue) / prevAnnual.revenue;
  }
  const revenueGrowthAcceleration = revGrowth12m !== null && revenueCagr3y !== null
    ? revGrowth12m - revenueCagr3y
    : null;
  const growthAccelerationScore = revenueGrowthAcceleration !== null
    ? clampScore(55 + (revenueGrowthAcceleration / 0.1) * 45)
    : null;

  const fcf3 = safeCagrOrZeroOnTurnNegative(revBase3?.freeCashFlow, latestAnnual?.freeCashFlow, yearsRev3);
  const fcf5 = yearsRev5 >= 4
    ? safeCagrOrZeroOnTurnNegative(revBase5?.freeCashFlow, latestAnnual?.freeCashFlow, yearsRev5)
    : { cagrVal: null, turnedNegative: false };
  const eps3 = safeCagrOrZeroOnTurnNegative(revBase3?.eps, latestAnnual?.eps, yearsRev3);
  const eps5 = yearsRev5 >= 4
    ? safeCagrOrZeroOnTurnNegative(revBase5?.eps, latestAnnual?.eps, yearsRev5)
    : { cagrVal: null, turnedNegative: false };

  const shareBase = yearsRev5 >= 4 ? revBase5 : revBase3;
  const shareYears = yearsRev5 >= 4 ? yearsRev5 : yearsRev3;
  const shareChangeCagr = shareBase && latestAnnual && shareYears > 0
    ? cagr(shareBase.dilutedShares, latestAnnual.dilutedShares, shareYears)
    : null;

  const expectedRevCagr = estimates.length > 0 && latestAnnual
    ? cagr(
      latestAnnual.revenue,
      estimates.at(-1)?.revenue ?? null,
      Math.max(1, (estimates.at(-1)?.fiscalYear ?? latestAnnual.fiscalYear) - latestAnnual.fiscalYear),
    )
    : null;

  // ROIC using average invested capital across each period of the 5Y window
  const roicSeries5y: (number | null)[] = window5.map((period) => {
    const idx = annual.findIndex((p) => p.id === period.id);
    const prev = idx > 0 ? annual[idx - 1] : null;
    return returnOnAverageInvestedCapital(period, prev);
  });
  const roicLatest = latest ? returnOnAverageInvestedCapital(latest, prevAnnual) : null;
  const roicMedian5y = median(roicSeries5y) ?? roicLatest;
  const validRoics = roicSeries5y.filter((v): v is number => v !== null && Number.isFinite(v));
  const roicConsistency = validRoics.length > 0
    ? validRoics.filter((v) => v >= 0.15).length / validRoics.length
    : null;

  const roe = latest ? returnOnEquity(latest) : null;
  const opMargin = latest ? operatingMargin(latest) : null;
  const opMarginMedian5y = median(window5.map(operatingMargin)) ?? opMargin;
  const grMargin = latest ? grossMargin(latest) : null;
  const baseGrMargin = revBase5 ? grossMargin(revBase5) : revBase3 ? grossMargin(revBase3) : null;
  const grossMarginDelta = grMargin !== null && baseGrMargin !== null ? grMargin - baseGrMargin : null;
  const fcfM = latest ? fcfMargin(latest) : null;
  const fcfMarginMedian5y = median(window5.map(fcfMargin)) ?? fcfM;
  const ebM = latest ? ebitdaMargin(latest) : null;
  const conv = latest ? fcfConversion(latest) : null;

  // Real cash conversion ex-SBC (avoids rewarding heavy share dilution as "high cash conversion")
  const realConvSeries = window5.map(fcfExSbcConversion);
  const realConvMedian = median(realConvSeries) ?? (latest ? fcfExSbcConversion(latest) : null);
  const latestRealConvNegative = Boolean(
    latest
    && latest.netIncome !== null
    && latest.netIncome > 0
    && latest.freeCashFlow !== null
    && (latest.freeCashFlow - (latest.stockBasedCompensation ?? 0)) <= 0,
  );

  // Revenue growth consistency over last 5 YoY transitions
  const consistencyWindow = annual.slice(-6);
  let yoyChecks = 0;
  let yoyPositive = 0;
  for (let i = 1; i < consistencyWindow.length; i += 1) {
    const prevRev = consistencyWindow[i - 1].revenue;
    const currRev = consistencyWindow[i].revenue;
    if (prevRev !== null && prevRev > 0 && currRev !== null) {
      yoyChecks += 1;
      if (currRev > prevRev) yoyPositive += 1;
    }
  }
  const growthConsistency = yoyChecks >= 2 ? yoyPositive / yoyChecks : null;

  const nd = latest ? netDebt(latest) : null;
  const ebLatest = latest ? ebitda(latest) : null;
  const ndToEbit = latest ? netDebtToOperatingIncome(latest) : null;
  const ndToEbitda = latest ? netDebtToEbitda(latest) : null;
  const intCov = latest ? interestCoverage(latest) : null;
  const sbcFcf = latest ? sbcToFcf(latest) : null;
  const sbcRev = latest ? sbcToRevenue(latest) : null;
  const ev = enterpriseValue(profile.marketCap, latest);
  const fcfPeriod = latest && latest.freeCashFlow !== null ? latest : (latestAnnual ?? latest);
  const fcfYieldVal = fcfPeriod ? fcfYield(fcfPeriod, profile.marketCap) : null;
  const fcfYieldEv = fcfPeriod ? fcfYieldOnEv(fcfPeriod, ev) : null;
  const pe = latest?.eps && latest.eps > 0 && profile.price > 0 ? profile.price / latest.eps : null;
  const pfcf = fcfPeriod?.freeCashFlow && fcfPeriod.freeCashFlow > 0 && fcfPeriod.dilutedShares && fcfPeriod.dilutedShares > 0 && profile.price > 0
    ? profile.price / (fcfPeriod.freeCashFlow / fcfPeriod.dilutedShares)
    : null;
  const evEbit = latest ? evToEbit(ev, latest) : null;

  // PEG uses real EPS growth first (never silently punishes margin expansion / buybacks)
  const epsGrowthForPeg = eps5.cagrVal ?? eps3.cagrVal;
  const growthRefForPeg = epsGrowthForPeg ?? expectedRevCagr ?? revenueCagr5y ?? revenueCagr3y;
  const peg = pegRatio(pe, growthRefForPeg);

  const reverseDcf = fcfPeriod && fcfPeriod.freeCashFlow && fcfPeriod.freeCashFlow > 0 && fcfPeriod.dilutedShares && fcfPeriod.dilutedShares > 0 && profile.price > 0
    ? calculateReverseDcf({
      currentPrice: profile.price,
      baseFcf: fcfPeriod.freeCashFlow,
      years: 5,
      wacc: 0.1,
      terminalGrowth: 0.03,
      debt: latest?.totalDebt ?? fcfPeriod.totalDebt ?? 0,
      cash: latest?.cash ?? fcfPeriod.cash ?? 0,
      dilutedShares: fcfPeriod.dilutedShares,
    })
    : null;
  const reverseDcfImpliedGrowth = reverseDcf?.impliedFcfCagr ?? null;

  // Margin trend detection (latest vs 3Y ago)
  const prevOpMargin = revBase3 ? operatingMargin(revBase3) : null;
  const opMarginDelta = opMargin !== null && prevOpMargin !== null ? opMargin - prevOpMargin : null;

  // Detect cyclicality (revenue swings in last 5 years)
  let maxSwing = 0;
  for (let i = 1; i < consistencyWindow.length; i += 1) {
    const prev = consistencyWindow[i - 1].revenue;
    const curr = consistencyWindow[i].revenue;
    if (prev && prev > 0 && curr !== null) {
      maxSwing = Math.max(maxSwing, Math.abs(curr / prev - 1));
    }
  }
  const hasNegativeYoY = consistencyWindow.some((period, i) => {
    if (i === 0) return false;
    const prev = consistencyWindow[i - 1].revenue;
    return Boolean(prev && prev > 0 && period.revenue !== null && period.revenue / prev - 1 < -0.07);
  });

  // =========================================================================
  // QUALITY SCORE v2 (BUSINESS ONLY — Strictly independent of stock price!)
  // =========================================================================

  // Pillar 1: Rentabilidad y Moat (35%)
  const profitabilityMetrics: HealthPillarMetric[] = [
    {
      label: "ROIC mediana 5A (IC medio)",
      value: formatPercent(roicMedian5y),
      score: linearScore(roicMedian5y, 0.05, 0.26),
      formula: "Mediana 5A de NOPAT / Capital invertido medio",
    },
    {
      label: "Consistencia ROIC (>15%)",
      value: roicConsistency !== null ? `${Math.round(roicConsistency * 100)}% años` : "—",
      score: linearScore(roicConsistency, 0, 1),
      formula: "% de los últimos 5 años con ROIC ≥ 15%",
    },
    {
      label: "Margen operativo (med. 5A)",
      value: formatPercent(opMarginMedian5y),
      score: linearScore(opMarginMedian5y, 0.05, 0.28),
      formula: "Mediana 5A de EBIT / Ingresos",
    },
    {
      label: "Estabilidad margen bruto (5A)",
      value: grossMarginDelta !== null ? `${grossMarginDelta >= 0 ? "+" : ""}${(grossMarginDelta * 100).toFixed(1)} pp` : "—",
      score: grossMarginDelta !== null
        ? clampScore(65 + (grossMarginDelta / 0.04) * 35)
        : null,
      formula: "Variación margen bruto (proxy de pricing power, sin sesgo sectorial)",
    },
    {
      label: "Margen FCF (med. 5A)",
      value: formatPercent(fcfMarginMedian5y),
      score: linearScore(fcfMarginMedian5y, 0.03, 0.25),
      formula: "Mediana 5A de FCF / Ingresos",
    },
  ];

  // Pillar 2: Crecimiento y Consistencia (25%)
  const revGrowthMetric = revenueCagr5y ?? revenueCagr3y;
  const revGrowthLabel = revenueCagr5y !== null ? "CAGR ingresos (5A)" : "CAGR ingresos (3A)";
  const bottomGrowthVal = eps5.cagrVal ?? fcf5.cagrVal ?? eps3.cagrVal ?? fcf3.cagrVal;
  const bottomTurnedNeg = eps5.turnedNegative || fcf5.turnedNegative || eps3.turnedNegative || fcf3.turnedNegative;
  const growthMetrics: HealthPillarMetric[] = [
    {
      label: revGrowthLabel,
      value: formatPercent(revGrowthMetric),
      score: linearScore(revGrowthMetric, -0.02, 0.22),
      formula: "(Ingresos_t / Ingresos_0)^(1/n) - 1",
    },
    {
      label: eps5.cagrVal !== null ? "CAGR EPS (5A)" : fcf5.cagrVal !== null ? "CAGR FCF (5A)" : "CAGR EPS/FCF (3A)",
      value: bottomTurnedNeg ? "Negativo" : formatPercent(bottomGrowthVal),
      score: bottomTurnedNeg ? 0 : linearScore(bottomGrowthVal, 0, 0.24),
      formula: "Crecimiento compuesto del beneficio/caja (0 si pasa a pérdidas)",
    },
    {
      label: "Consistencia crecimiento",
      value: growthConsistency !== null ? `${yoyPositive}/${yoyChecks} años` : "—",
      score: linearScore(growthConsistency, 0.2, 1),
      formula: "% de años recientes con crecimiento positivo de ingresos",
    },
    {
      label: "Aceleración ingresos (12M vs 3A)",
      value: revenueGrowthAcceleration !== null
        ? `${revenueGrowthAcceleration >= 0 ? "+" : ""}${(revenueGrowthAcceleration * 100).toFixed(1)} pp`
        : "—",
      score: growthAccelerationScore,
      formula: "Crecimiento ingresos últimos 12M − media anualizada 3A (puntúa según desviación)",
    },
  ];

  // Pillar 3: Asignación de Capital (20%)
  // Detect high-ROIC Growth CapEx upfront so Capital Allocation & Valuation Score share one definition.
  const capexAbs = fcfPeriod?.capitalExpenditures !== null && fcfPeriod?.capitalExpenditures !== undefined
    ? Math.abs(fcfPeriod.capitalExpenditures)
    : null;
  const ocfLatest = fcfPeriod?.operatingCashFlow ?? null;
  const ocfPrev = prevAnnual?.operatingCashFlow ?? null;
  const capexToOcf = capexAbs !== null && ocfLatest !== null && ocfLatest > 0 ? capexAbs / ocfLatest : null;
  const daLatest = fcfPeriod?.depreciationAndAmortization !== null && fcfPeriod?.depreciationAndAmortization !== undefined && fcfPeriod.depreciationAndAmortization >= 0
    ? fcfPeriod.depreciationAndAmortization
    : ebLatest !== null && fcfPeriod?.operatingIncome !== null && fcfPeriod?.operatingIncome !== undefined && ebLatest > fcfPeriod.operatingIncome
      ? ebLatest - fcfPeriod.operatingIncome
      : null;

  const isHighRoicReinvestment = Boolean(
    roicMedian5y !== null
    && roicMedian5y >= 0.15
    && ocfLatest !== null
    && ocfLatest > 0
    && (ocfPrev === null || ocfPrev <= 0 || ocfLatest >= ocfPrev * 0.9)
    && (
      (capexToOcf !== null && capexToOcf >= 0.45)
      || (capexAbs !== null && daLatest !== null && daLatest > 0 && capexAbs >= daLatest * 1.5)
    ),
  );

  const sbcToOcf =
    latest &&
    latest.stockBasedCompensation !== null &&
    latest.stockBasedCompensation !== undefined &&
    latest.operatingCashFlow !== null &&
    latest.operatingCashFlow > 0
      ? latest.stockBasedCompensation / latest.operatingCashFlow
      : null;

  const sbcNegativeFcf = Boolean(
    latest
    && latest.freeCashFlow !== null
    && latest.freeCashFlow <= 0
    && latest.stockBasedCompensation !== null
    && latest.stockBasedCompensation !== undefined
    && latest.stockBasedCompensation > 0,
  );
  const useSbcToOcf = isHighRoicReinvestment && sbcToOcf !== null;
  const sbcScore = useSbcToOcf
    ? linearScore(-sbcToOcf, -0.25, -0.02)
    : sbcNegativeFcf
      ? 0
      : sbcFcf !== null
        ? linearScore(-sbcFcf, -0.4, -0.02)
        : sbcRev !== null
          ? linearScore(-sbcRev, -0.12, -0.01)
          : null;

  const capitalMetrics: HealthPillarMetric[] = [
    {
      label: isHighRoicReinvestment ? "Conversión FCF ex-SBC (med. 5A)" : "Conversión FCF ex-SBC / Bº Neto",
      value: !isHighRoicReinvestment && latestRealConvNegative ? "≤ 0%" : formatPercent(realConvMedian, 0),
      score: !isHighRoicReinvestment && latestRealConvNegative ? 0 : linearScore(realConvMedian, 0.4, 1.05),
      formula: isHighRoicReinvestment
        ? "Mediana 5A de (FCF − SBC) / Beneficio neto (sin penalizar pico puntual de Growth CapEx)"
        : "Mediana 5A de (FCF − SBC) / Beneficio neto",
    },
    {
      label: useSbcToOcf ? "SBC / OCF (fase CapEx)" : sbcFcf !== null ? "SBC / FCF" : "SBC / Ingresos",
      value: useSbcToOcf
        ? formatPercent(sbcToOcf)
        : sbcNegativeFcf
          ? "FCF ≤ 0 con SBC"
          : formatPercent(sbcFcf ?? sbcRev),
      score: sbcScore,
      formula: useSbcToOcf
        ? "Compensación en acciones sobre flujo operativo (fase Growth CapEx con ROIC ≥ 15%)"
        : "Compensación en acciones frente a FCF real (0 si FCF ≤ 0)",
    },
    {
      label: yearsRev5 >= 4 ? "Cambio acciones (5A CAGR)" : "Cambio acciones (3A CAGR)",
      value: formatPercent(shareChangeCagr),
      score: linearScore(shareChangeCagr !== null ? -shareChangeCagr : null, -0.035, 0.03),
      formula: "Variación anualizada de acciones diluidas (premia recompras netas)",
    },
  ];

  // Pillar 4: Salud Financiera (20%)
  const leverageRatio = ndToEbitda ?? ndToEbit;
  const indebtedLossMaking = Boolean(
    nd !== null
    && nd > 0
    && ((ebLatest !== null && ebLatest <= 0) || (latest?.operatingIncome !== null && (latest?.operatingIncome ?? 0) <= 0)),
  );
  const leverageScore = nd !== null && nd <= 0
    ? 100
    : indebtedLossMaking
      ? 0
      : linearScore(leverageRatio !== null ? -leverageRatio : null, -5, 0);

  const debtFreeNoInterest = Boolean(
    nd !== null
    && nd <= 0
    && (latest?.interestExpense === null || latest?.interestExpense === undefined || latest.interestExpense === 0),
  );
  const opLossWithInterest = Boolean(
    latest
    && latest.operatingIncome !== null
    && latest.operatingIncome <= 0
    && latest.interestExpense !== null
    && latest.interestExpense !== undefined
    && latest.interestExpense > 0,
  );
  const intCovScore = debtFreeNoInterest
    ? 100
    : opLossWithInterest
      ? 0
      : linearScore(intCov, 1.5, 18);

  const solvencyMetrics: HealthPillarMetric[] = [
    {
      label: ndToEbitda !== null ? "Deuda neta / EBITDA" : "Deuda neta / EBIT",
      value: nd !== null && nd <= 0
        ? "Caja neta"
        : indebtedLossMaking
          ? "Deuda + pérdidas"
          : leverageRatio !== null
            ? `${leverageRatio.toFixed(1)}x`
            : "—",
      score: leverageScore,
      formula: "(Deuda total − Caja) / EBITDA o EBIT (0 si pierde dinero con deuda)",
    },
    {
      label: "Cobertura intereses",
      value: debtFreeNoInterest
        ? "Sin deuda neta"
        : opLossWithInterest
          ? "Pérdidas"
          : intCov !== null
            ? `${intCov.toFixed(1)}x`
            : "—",
      score: intCovScore,
      formula: "EBIT / Gasto financiero (100 sin deuda neta ni intereses)",
    },
  ];

  const qualityPillars: HealthPillar[] = [
    { key: "profitability", label: "Rentabilidad y Moat", weight: 35, score: averageScores(profitabilityMetrics.map((m) => m.score)), metrics: profitabilityMetrics },
    { key: "growth", label: "Crecimiento y Const.", weight: 25, score: averageScores(growthMetrics.map((m) => m.score)), metrics: growthMetrics },
    { key: "capital", label: "Asignación Capital", weight: 20, score: averageScores(capitalMetrics.map((m) => m.score)), metrics: capitalMetrics },
    { key: "solvency", label: "Salud Financiera", weight: 20, score: averageScores(solvencyMetrics.map((m) => m.score)), metrics: solvencyMetrics },
  ];

  const qualityScoreResult = recalculateQualityScore(qualityPillars, customWeights ?? DEFAULT_QUALITY_WEIGHTS);
  const totalQualityScore = qualityScoreResult.total;
  const finalQualityPillars = qualityScoreResult.pillars;

  // =========================================================================
  // VALUATION SCORE (SEPARATE — Never contaminates business quality!)
  // =========================================================================
  const normalizedGrowthCandidates = [revenueCagr5y ?? revenueCagr3y, fcf5.cagrVal ?? fcf3.cagrVal, eps5.cagrVal ?? eps3.cagrVal]
    .filter((v): v is number => v !== null && Number.isFinite(v));
  const normalizedGrowth = normalizedGrowthCandidates.length > 0
    ? Math.min(0.3, median(normalizedGrowthCandidates) ?? 0)
    : null;

  // Distinguish high-ROIC Growth CapEx from value-destroying CapEx so reinvestment phases
  // aren't double-penalized in Valuation Score (reported FCF Yield metrics stay untouched).

  let valuationCashFlow: number | null = fcfPeriod?.freeCashFlow ?? null;
  let valuationCashFlowMode: "reported" | "owner_earnings" | "normalized_fcf" = "reported";
  if (isHighRoicReinvestment && ocfLatest !== null) {
    let candidate: number | null = null;
    let candidateMode: "owner_earnings" | "normalized_fcf" | null = null;
    if (daLatest !== null && capexAbs !== null && capexAbs > daLatest) {
      const oe = ocfLatest - daLatest;
      if (oe > 0) {
        candidate = oe;
        candidateMode = "owner_earnings";
      }
    }
    if (candidate === null && fcfPeriod?.revenue !== null && fcfPeriod?.revenue !== undefined && fcfPeriod.revenue > 0 && fcfMarginMedian5y !== null && fcfMarginMedian5y > 0) {
      candidate = fcfPeriod.revenue * fcfMarginMedian5y;
      candidateMode = "normalized_fcf";
    }
    if (candidate !== null && candidateMode !== null && candidate > (fcfPeriod?.freeCashFlow ?? -Infinity)) {
      valuationCashFlow = candidate;
      valuationCashFlowMode = candidateMode;
    }
  }

  const valuationYieldEv = valuationCashFlowMode !== "reported" && valuationCashFlow !== null && ev !== null && ev > 0
    ? (valuationCashFlow * 1_000_000) / ev
    : fcfYieldEv;

  const valuationReverseDcf = valuationCashFlowMode !== "reported"
    && valuationCashFlow !== null
    && valuationCashFlow > 0
    && fcfPeriod?.dilutedShares
    && fcfPeriod.dilutedShares > 0
    && profile.price > 0
    ? calculateReverseDcf({
      currentPrice: profile.price,
      baseFcf: valuationCashFlow,
      years: 5,
      wacc: 0.1,
      terminalGrowth: 0.03,
      debt: latest?.totalDebt ?? fcfPeriod.totalDebt ?? 0,
      cash: latest?.cash ?? fcfPeriod.cash ?? 0,
      dilutedShares: fcfPeriod.dilutedShares,
    })
    : reverseDcf;
  const effectiveReverseDcfGrowth = valuationReverseDcf?.impliedFcfCagr ?? null;

  const valuationSpread = effectiveReverseDcfGrowth !== null && normalizedGrowth !== null
    ? normalizedGrowth - effectiveReverseDcfGrowth
    : null;

  const pegNegativeGrowth = Boolean(pe !== null && growthRefForPeg !== null && growthRefForPeg <= 0);
  const fcfYieldEvScore = valuationCashFlowMode !== "reported"
    ? linearScore(valuationYieldEv, 0.015, 0.075)
    : latest !== null && latest.freeCashFlow !== null && latest.freeCashFlow <= 0
      ? 0
      : linearScore(fcfYieldEv, 0.015, 0.075);
  const evEbitScore = latest !== null && latest.operatingIncome !== null && latest.operatingIncome <= 0
    ? 0
    : linearScore(evEbit !== null ? -evEbit : null, -38, -10);

  const cashYieldLabel = valuationCashFlowMode === "owner_earnings"
    ? "Owner Earnings / EV"
    : valuationCashFlowMode === "normalized_fcf"
      ? "FCF normalizado / EV"
      : "FCF Yield sobre EV";
  const cashYieldFormula = valuationCashFlowMode === "owner_earnings"
    ? "OCF − D&A (CapEx de crecimiento con ROIC ≥ 15%) / EV"
    : valuationCashFlowMode === "normalized_fcf"
      ? "Ingresos × Margen FCF med. 5A (reinversión ROIC ≥ 15%) / EV"
      : "FCF / Enterprise Value (incluye deuda y caja)";
  const reverseDcfLabel = valuationCashFlowMode === "owner_earnings"
    ? "Margen Reverse DCF (5A · Owner Earnings)"
    : valuationCashFlowMode === "normalized_fcf"
      ? "Margen Reverse DCF (5A · normalizado)"
      : "Margen Reverse DCF (5A)";

  const valuationMetrics: HealthPillarMetric[] = [
    {
      label: cashYieldLabel,
      value: formatPercent(valuationYieldEv),
      score: fcfYieldEvScore,
      formula: cashYieldFormula,
    },
    {
      label: "EV / EBIT",
      value: evEbit !== null
        ? `${evEbit.toFixed(1)}x`
        : latest !== null && latest.operatingIncome !== null && latest.operatingIncome <= 0
          ? "N/M"
          : "—",
      score: evEbitScore,
      formula: "Enterprise Value / Beneficio operativo",
    },
    {
      label: epsGrowthForPeg !== null ? "PEG (con EPS)" : "PEG estimado",
      value: pegNegativeGrowth ? "Crec. ≤ 0" : peg !== null ? `${peg.toFixed(2)}x` : "—",
      score: pegNegativeGrowth ? 0 : linearScore(peg !== null ? -peg : null, -3.0, -0.8),
      formula: "P/E / (CAGR EPS × 100)",
    },
    {
      label: reverseDcfLabel,
      value: valuationSpread !== null ? `${valuationSpread >= 0 ? "+" : ""}${(valuationSpread * 100).toFixed(1)} pp` : "—",
      score: linearScore(valuationSpread, -0.12, 0.08),
      formula: "Crecimiento mediano 5A (tope 30%) − CAGR implícito mercado",
    },
  ];

  const forwardPe = dataset.consensus?.ntmPe ?? dataset.consensus?.forwardPeFy1 ?? null;
  if (forwardPe !== null && forwardPe > 0) {
    valuationMetrics.push({
      label: dataset.consensus?.ntmPe ? "Forward P/E (NTM)" : "Forward P/E (FY1)",
      value: `${forwardPe.toFixed(1)}x`,
      score: linearScore(-forwardPe, -40, -12),
      formula: "Precio actual / EPS estimado próximos 12M (o FY1)",
    });
  }

  const valuationPillar: HealthPillar = {
    key: "valuation",
    label: "Valoración",
    score: averageScores(valuationMetrics.map((m) => m.score)),
    metrics: valuationMetrics,
  };

  // Archetype classification (based on normalized 5Y medians!)
  let archetype: CompanyArchetype = {
    label: "Negocio Consolidado",
    tone: "neutral",
    description: "Perfil equilibrado entre crecimiento, rentabilidad y estructura de balance.",
  };

  if (roicMedian5y !== null && roicMedian5y >= 0.16 && (revGrowthMetric ?? 0) >= 0.1 && (fcfMarginMedian5y ?? 0) >= 0.15) {
    archetype = {
      label: "Compounder de Calidad",
      tone: "positive",
      description: "Alto retorno sobre el capital sostenido en el tiempo, crecimiento compuesto sólido y fuerte conversión de caja.",
    };
  } else if (hasNegativeYoY && maxSwing >= 0.18) {
    archetype = {
      label: "Negocio Cíclico",
      tone: "warning",
      description: "Ingresos y márgenes con fuerte volatilidad histórica; conviene normalizar beneficios antes de valorar.",
    };
  } else if (leverageRatio !== null && leverageRatio >= 3) {
    archetype = {
      label: "Apalancamiento Elevado",
      tone: "negative",
      description: "La deuda neta pesa significativamente sobre la generación operativa; vigilar cobertura de intereses.",
    };
  } else if ((revGrowthMetric ?? 0) >= 0.2) {
    archetype = {
      label: "Alto Crecimiento · Reinversión",
      tone: "brand",
      description: "Fuerte expansión de ingresos con reinversión intensiva; clave seguir márgenes y dilución.",
    };
  } else if ((fcfYieldEv ?? fcfYieldVal ?? 0) >= 0.045 && (shareChangeCagr ?? 0) < -0.01) {
    archetype = {
      label: "Generadora de Caja Madura",
      tone: "positive",
      description: "Crecimiento moderado pero alta generación de caja libre y retorno neto al accionista.",
    };
  }

  // Quantitative Highlights
  const highlights: InsightHighlight[] = [];

  if (roicMedian5y !== null && roicMedian5y >= 0.15) {
    highlights.push({
      kind: "strength",
      title: "ROIC sostenido por encima del 15%",
      detail: `Su mediana de 5 años es ${formatPercent(roicMedian5y)} sobre capital invertido medio (${roicConsistency !== null ? `${Math.round(roicConsistency * 100)}% de años >15%` : "—"}).`,
      metric: formatPercent(roicMedian5y),
      category: "Calidad",
    });
  } else if (roicMedian5y !== null && roicMedian5y < 0.08) {
    highlights.push({
      kind: "risk",
      title: "ROIC ajustado en ciclo medio",
      detail: `La mediana de retorno sobre capital (${formatPercent(roicMedian5y)}) está por debajo del coste medio habitual del capital.`,
      metric: formatPercent(roicMedian5y),
      category: "Calidad",
    });
  }

  if (revenueCagr3y !== null && revenueCagr3y >= 0.12) {
    highlights.push({
      kind: "strength",
      title: "Crecimiento compuesto sólido",
      detail: `Los ingresos crecen a un ritmo anualizado de ${formatPercent(revenueCagr3y)} en los últimos ${yearsRev3} años.`,
      metric: `${formatPercent(revenueCagr3y)} CAGR`,
      category: "Crecimiento",
    });
  } else if (revenueCagr3y !== null && revenueCagr3y < 0.05) {
    highlights.push({
      kind: "risk",
      title: "Crecimiento top-line moderado",
      detail: `Los ingresos avanzan un ${formatPercent(revenueCagr3y)} anual; la rentabilidad dependerá más de márgenes, recompras o precio.`,
      metric: `${formatPercent(revenueCagr3y)} CAGR`,
      category: "Crecimiento",
    });
  }

  if (opMarginDelta !== null && opMarginDelta >= 0.015) {
    highlights.push({
      kind: "strength",
      title: "Apalancamiento operativo visible",
      detail: `El margen operativo se ha expandido +${(opMarginDelta * 100).toFixed(1)} pp frente a hace ${yearsRev3} años.`,
      metric: `+${(opMarginDelta * 100).toFixed(1)} pp`,
      category: "Márgenes",
    });
  } else if (opMarginDelta !== null && opMarginDelta <= -0.015) {
    highlights.push({
      kind: "risk",
      title: "Compresión reciente de márgenes",
      detail: `El margen operativo ha caído ${(opMarginDelta * 100).toFixed(1)} pp en los últimos ${yearsRev3} años.`,
      metric: `${(opMarginDelta * 100).toFixed(1)} pp`,
      category: "Márgenes",
    });
  }

  if (nd !== null && nd < 0) {
    highlights.push({
      kind: "strength",
      title: "Balance en caja neta",
      detail: `Dispone de ${formatCompact(Math.abs(nd) * 1_000_000, profile.currency)} más en caja que en deuda total.`,
      metric: "Caja neta",
      category: "Solvencia",
    });
  } else if (indebtedLossMaking || (leverageRatio !== null && leverageRatio >= 3)) {
    highlights.push({
      kind: "risk",
      title: "Apalancamiento financiero alto",
      detail: indebtedLossMaking
        ? "Mantiene deuda neta positiva con pérdidas operativas."
        : `La deuda neta equivale a ${leverageRatio!.toFixed(1)}x el ${ndToEbitda !== null ? "EBITDA" : "EBIT"}.`,
      metric: indebtedLossMaking ? "Riesgo alto" : `${leverageRatio!.toFixed(1)}x`,
      category: "Solvencia",
    });
  }

  if (opLossWithInterest || (intCov !== null && intCov < 4)) {
    highlights.push({
      kind: "risk",
      title: "Cobertura de intereses estrecha",
      detail: opLossWithInterest
        ? "El resultado operativo no cubre los gastos financieros del periodo."
        : `El EBIT cubre solo ${intCov!.toFixed(1)}x los gastos financieros anuales.`,
      metric: opLossWithInterest ? "N/M" : `${intCov!.toFixed(1)}x`,
      category: "Solvencia",
    });
  }

  if (shareChangeCagr !== null && shareChangeCagr <= -0.015) {
    highlights.push({
      kind: "strength",
      title: "Recompras netas reales",
      detail: `Las acciones diluidas caen a un ritmo de ${formatPercent(shareChangeCagr)} anual, aumentando tu participación.`,
      metric: formatPercent(shareChangeCagr),
      category: "Capital",
    });
  } else if (shareChangeCagr !== null && shareChangeCagr >= 0.015) {
    highlights.push({
      kind: "risk",
      title: "Dilución neta del accionista",
      detail: `Las acciones diluidas crecen un ${formatPercent(shareChangeCagr)} anual, restando retorno por acción.`,
      metric: `+${formatPercent(shareChangeCagr)}`,
      category: "Capital",
    });
  }

  const buybacksOffsetSbc = shareChangeCagr !== null && shareChangeCagr <= -0.005;
  const sbcRiskMaterialNegativeFcf = sbcNegativeFcf && (sbcRev === null || sbcRev >= 0.05);
  const sbcRiskElevated =
    sbcFcf !== null &&
    sbcFcf >= 0.25 &&
    (!buybacksOffsetSbc ||
      (sbcToOcf !== null && sbcToOcf >= 0.2) ||
      (sbcRev !== null && sbcRev >= 0.12));

  if (sbcRiskMaterialNegativeFcf || sbcRiskElevated) {
    highlights.push({
      kind: "risk",
      title: "SBC elevada frente al FCF",
      detail: sbcRiskMaterialNegativeFcf
        ? "Emite compensación en acciones mientras el Free Cash Flow es nulo o negativo."
        : `La compensación en acciones absorbe el ${formatPercent(sbcFcf)} del FCF (${formatPercent(sbcRev)} de ingresos).`,
      metric: sbcRiskMaterialNegativeFcf ? "Alerta" : formatPercent(sbcFcf),
      category: "Capital",
    });
  }

  if (realConvMedian !== null && realConvMedian >= 0.9 && !latestRealConvNegative) {
    highlights.push({
      kind: "strength",
      title: "Alta conversión real en caja",
      detail: `Incluso descontando SBC, convierte el ${formatPercent(realConvMedian, 0)} del beneficio neto en caja.`,
      metric: formatPercent(realConvMedian, 0),
      category: "Caja",
    });
  } else if (conv !== null && conv >= 0.95 && (sbcFcf ?? 0) < 0.15) {
    highlights.push({
      kind: "strength",
      title: "Excelente conversión en caja",
      detail: `Convierte el ${formatPercent(conv, 0)} del beneficio neto en Free Cash Flow.`,
      metric: formatPercent(conv, 0),
      category: "Caja",
    });
  }

  if (hasNegativeYoY && maxSwing >= 0.18) {
    highlights.push({
      kind: "risk",
      title: "Exposición cíclica relevante",
      detail: "Se observan caídas de ingresos en el histórico reciente; un múltiplo bajo en pico de ciclo puede ser engañoso.",
      metric: "Cíclica",
      category: "Riesgo",
    });
  }

  if (revenueGrowthAcceleration !== null && revenueGrowthAcceleration >= 0.03 && revGrowth12m !== null && revenueCagr3y !== null) {
    highlights.push({
      kind: "strength",
      title: "Aceleración del crecimiento",
      detail: `Los ingresos de los últimos 12M (${formatPercent(revGrowth12m)}) superan en +${(revenueGrowthAcceleration * 100).toFixed(1)} pp a la media de 3 años (${formatPercent(revenueCagr3y)}).`,
      metric: `+${(revenueGrowthAcceleration * 100).toFixed(1)} pp`,
      category: "Crecimiento",
    });
  }

  if (valuationCashFlowMode !== "reported" && capexToOcf !== null) {
    const cfLabel = valuationCashFlowMode === "owner_earnings" ? "Owner Earnings" : "FCF normalizado";
    highlights.push({
      kind: "risk",
      title: "Fase de reinversión intensa (CapEx)",
      detail: `El CapEx consume el ${formatPercent(capexToOcf, 0)} del flujo operativo; la valoración usa ${cfLabel} dado un ROIC mediano ≥15%, pero conviene vigilar el retorno de esa inversión.`,
      metric: formatPercent(capexToOcf, 0),
      category: "Capital",
    });
  }

  if (effectiveReverseDcfGrowth !== null && normalizedGrowth !== null) {
    const dcfBasis = valuationCashFlowMode === "owner_earnings"
      ? "Owner Earnings"
      : valuationCashFlowMode === "normalized_fcf"
        ? "FCF normalizado"
        : "FCF";
    if (effectiveReverseDcfGrowth > normalizedGrowth + 0.05) {
      highlights.push({
        kind: "risk",
        title: "Expectativas exigentes en precio",
        detail: `El Reverse DCF (WACC 10%, base ${dcfBasis}) descuenta un ${formatPercent(effectiveReverseDcfGrowth)} anual frente a ${formatPercent(normalizedGrowth)} histórico.`,
        metric: `${formatPercent(effectiveReverseDcfGrowth)} impl.`,
        category: "Valoración",
      });
    } else if (effectiveReverseDcfGrowth <= normalizedGrowth - 0.03) {
      highlights.push({
        kind: "strength",
        title: "Valoración implícita razonable",
        detail: `El Reverse DCF (WACC 10%, base ${dcfBasis}) implica un ${formatPercent(effectiveReverseDcfGrowth)} anual frente a ${formatPercent(normalizedGrowth)} histórico.`,
        metric: `${formatPercent(effectiveReverseDcfGrowth)} impl.`,
        category: "Valoración",
      });
    }
  }

  const execParts: string[] = [];
  execParts.push(profile.businessModel ?? profile.description);
  if (latest?.revenue) {
    const revStr = formatCompact(latest.revenue * 1_000_000, profile.currency);
    const marginStr = ebM !== null
      ? `margen EBITDA del ${formatPercent(ebM)}`
      : opMargin !== null
        ? `margen operativo del ${formatPercent(opMargin)}`
        : null;
    const growthStr = revenueCagr3y !== null ? `CAGR de ingresos ${formatPercent(revenueCagr3y)} (${yearsRev3}A)` : null;
    const extras = [marginStr, growthStr].filter(Boolean).join(", ");
    execParts.push(`Factura ${revStr} (${latest.label})${extras ? ` con ${extras}` : ""}.`);
  }

  return {
    archetype,
    executiveSummary: execParts.join(" "),
    healthScore: {
      total: totalQualityScore,
      grade: gradeFor(totalQualityScore),
      pillars: finalQualityPillars,
    },
    valuationScore: {
      total: valuationPillar.score,
      grade: gradeFor(valuationPillar.score),
      label: valuationLabelFor(valuationPillar.score),
      pillar: valuationPillar,
    },
    highlights,
    reverseDcfImpliedGrowth,
    metrics: {
      revenueCagr3y,
      revenueCagr5y,
      fcfCagr3y: fcf3.cagrVal,
      fcfCagr5y: fcf5.cagrVal,
      epsCagr3y: eps3.cagrVal,
      epsCagr5y: eps5.cagrVal,
      shareChangeCagr,
      roic: roicLatest,
      operatingMarginChange: opMarginDelta,
      marginBasePeriod: revBase3?.label ?? null,
      roicMedian5y,
      roe,
      opMargin,
      opMarginMedian5y,
      grossMargin: grMargin,
      fcfMargin: fcfM,
      netDebtVal: nd,
      ev,
      pe,
      pfcf,
      evEbit,
      fcfYieldVal,
      fcfYieldEv,
      revenueGrowth12m: revGrowth12m,
      revenueGrowthAcceleration,
    },
  };
}
