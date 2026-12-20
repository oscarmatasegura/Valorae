import {
  cagr,
  ebitdaMargin,
  enterpriseValue,
  evToEbit,
  fcfConversion,
  fcfMargin,
  fcfYield,
  grossMargin,
  interestCoverage,
  netDebt,
  netDebtToEbitda,
  netDebtToOperatingIncome,
  operatingMargin,
  pegRatio,
  returnOnEquity,
  returnOnInvestedCapital,
  sbcToFcf,
  sbcToRevenue,
} from "@/lib/financial/metrics";
import { calculateReverseDcf } from "@/lib/financial/dcf";
import { calculateTtm } from "@/lib/financial/ttm";
import { formatCompact, formatPercent } from "@/lib/formatting/numbers";
import type { CompanyDataset, FinancialPeriod } from "@/types/financial";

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
  highlights: InsightHighlight[];
  reverseDcfImpliedGrowth: number | null;
  metrics: {
    revenueCagr3y: number | null;
    revenueCagr5y: number | null;
    fcfCagr3y: number | null;
    epsCagr3y: number | null;
    shareChangeCagr: number | null;
    roic: number | null;
    roe: number | null;
    opMargin: number | null;
    grossMargin: number | null;
    fcfMargin: number | null;
    netDebtVal: number | null;
    ev: number | null;
    pe: number | null;
    pfcf: number | null;
    evEbit: number | null;
    fcfYieldVal: number | null;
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

function gradeFor(score: number | null): "A" | "B" | "C" | "D" | "—" {
  if (score === null) return "—";
  if (score >= 78) return "A";
  if (score >= 62) return "B";
  if (score >= 45) return "C";
  return "D";
}

function pickPeriodYearsAgo(annual: FinancialPeriod[], years: number) {
  if (annual.length <= years) return annual[0] ?? null;
  return annual[annual.length - 1 - years] ?? null;
}

export function analyzeCompany(dataset: CompanyDataset): CompanyAnalysisSummary {
  const { profile, annual, quarterly, estimates } = dataset;
  const ttm = dataset.ttm ?? calculateTtm(quarterly);
  const latest = ttm ?? annual.at(-1) ?? null;
  const latestAnnual = annual.at(-1) ?? null;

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
  const fcfCagr3y = revBase3 && latestAnnual && yearsRev3 > 0
    ? cagr(revBase3.freeCashFlow, latestAnnual.freeCashFlow, yearsRev3)
    : null;
  const epsCagr3y = revBase3 && latestAnnual && yearsRev3 > 0
    ? cagr(revBase3.eps, latestAnnual.eps, yearsRev3)
    : null;
  const shareChangeCagr = revBase3 && latestAnnual && yearsRev3 > 0
    ? cagr(revBase3.dilutedShares, latestAnnual.dilutedShares, yearsRev3)
    : null;

  const expectedRevCagr = estimates.length > 0 && latestAnnual
    ? cagr(
      latestAnnual.revenue,
      estimates.at(-1)?.revenue ?? null,
      Math.max(1, (estimates.at(-1)?.fiscalYear ?? latestAnnual.fiscalYear) - latestAnnual.fiscalYear),
    )
    : null;

  const roic = latest ? returnOnInvestedCapital(latest) : null;
  const roe = latest ? returnOnEquity(latest) : null;
  const opMargin = latest ? operatingMargin(latest) : null;
  const grMargin = latest ? grossMargin(latest) : null;
  const fcfM = latest ? fcfMargin(latest) : null;
  const ebM = latest ? ebitdaMargin(latest) : null;
  const conv = latest ? fcfConversion(latest) : null;
  const nd = latest ? netDebt(latest) : null;
  const ndToEbit = latest ? netDebtToOperatingIncome(latest) : null;
  const ndToEbitda = latest ? netDebtToEbitda(latest) : null;
  const intCov = latest ? interestCoverage(latest) : null;
  const sbcFcf = latest ? sbcToFcf(latest) : null;
  const sbcRev = latest ? sbcToRevenue(latest) : null;
  const ev = enterpriseValue(profile.marketCap, latest);
  const fcfYieldVal = latest ? fcfYield(latest, profile.marketCap) : null;
  const pe = latest?.eps && latest.eps > 0 && profile.price > 0 ? profile.price / latest.eps : null;
  const pfcf = latest?.freeCashFlow && latest.freeCashFlow > 0 && latest.dilutedShares && latest.dilutedShares > 0 && profile.price > 0
    ? profile.price / (latest.freeCashFlow / latest.dilutedShares)
    : null;
  const evEbit = latest ? evToEbit(ev, latest) : null;
  const growthRef = expectedRevCagr ?? revenueCagr3y ?? revenueCagr5y;
  const peg = pegRatio(pe, growthRef);

  const reverseDcf = latest && latest.freeCashFlow && latest.freeCashFlow > 0 && latest.dilutedShares && latest.dilutedShares > 0 && profile.price > 0
    ? calculateReverseDcf({
      currentPrice: profile.price,
      baseFcf: latest.freeCashFlow,
      years: 5,
      wacc: 0.1,
      terminalGrowth: 0.03,
      debt: latest.totalDebt ?? 0,
      cash: latest.cash ?? 0,
      dilutedShares: latest.dilutedShares,
    })
    : null;
  const reverseDcfImpliedGrowth = reverseDcf?.impliedFcfCagr ?? null;

  // Margin trend detection (latest vs 3Y ago)
  const prevOpMargin = revBase3 ? operatingMargin(revBase3) : null;
  const opMarginDelta = opMargin !== null && prevOpMargin !== null ? opMargin - prevOpMargin : null;

  // Detect cyclicality (revenue dropped >10% or expanded >20% YoY in last 5 years)
  const recentAnnual = annual.slice(-6);
  let maxSwing = 0;
  for (let i = 1; i < recentAnnual.length; i += 1) {
    const prev = recentAnnual[i - 1].revenue;
    const curr = recentAnnual[i].revenue;
    if (prev && prev > 0 && curr !== null) {
      maxSwing = Math.max(maxSwing, Math.abs(curr / prev - 1));
    }
  }
  const hasNegativeYoY = recentAnnual.some((period, i) => {
    if (i === 0) return false;
    const prev = recentAnnual[i - 1].revenue;
    return Boolean(prev && prev > 0 && period.revenue !== null && period.revenue / prev - 1 < -0.07);
  });

  // 5-Pillar Transparent Scorecard
  const growthMetrics: HealthPillarMetric[] = [
    {
      label: "CAGR ingresos (3A)",
      value: formatPercent(revenueCagr3y),
      score: linearScore(revenueCagr3y, -0.02, 0.25),
      formula: "(Ingresos_t / Ingresos_t-3)^(1/3) - 1",
    },
    {
      label: "CAGR FCF (3A)",
      value: formatPercent(fcfCagr3y),
      score: linearScore(fcfCagr3y, 0, 0.28),
      formula: "(FCF_t / FCF_t-3)^(1/3) - 1",
    },
    {
      label: "CAGR EPS (3A)",
      value: formatPercent(epsCagr3y),
      score: linearScore(epsCagr3y, 0, 0.25),
      formula: "(EPS_t / EPS_t-3)^(1/3) - 1",
    },
  ];

  const profitabilityMetrics: HealthPillarMetric[] = [
    {
      label: "ROIC (25% imp. est.)",
      value: formatPercent(roic),
      score: linearScore(roic, 0.04, 0.28),
      formula: "NOPAT / (Deuda + Patrimonio - Caja)",
    },
    {
      label: "Margen operativo",
      value: formatPercent(opMargin),
      score: linearScore(opMargin, 0.05, 0.30),
      formula: "EBIT / Ingresos",
    },
    {
      label: "Margen bruto",
      value: formatPercent(grMargin),
      score: linearScore(grMargin, 0.22, 0.78),
      formula: "Beneficio bruto / Ingresos",
    },
    {
      label: "Margen FCF",
      value: formatPercent(fcfM),
      score: linearScore(fcfM, 0.03, 0.28),
      formula: "FCF / Ingresos",
    },
  ];

  const leverageRatio = ndToEbitda ?? ndToEbit;
  const solvencyMetrics: HealthPillarMetric[] = [
    {
      label: ndToEbitda !== null ? "Deuda neta / EBITDA" : "Deuda neta / EBIT",
      value: leverageRatio !== null ? `${leverageRatio.toFixed(1)}x` : nd !== null && nd <= 0 ? "Caja neta" : "—",
      score: nd !== null && nd <= 0 ? 100 : linearScore(leverageRatio !== null ? -leverageRatio : null, -5, 0.5),
      formula: "(Deuda total - Caja) / EBITDA o EBIT",
    },
    {
      label: "Cobertura intereses",
      value: intCov !== null ? `${intCov.toFixed(1)}x` : "—",
      score: linearScore(intCov, 2, 18),
      formula: "EBIT / Gasto financiero",
    },
  ];

  const capitalMetrics: HealthPillarMetric[] = [
    {
      label: "Conversión FCF / Bº Neto",
      value: formatPercent(conv, 0),
      score: linearScore(conv, 0.5, 1.15),
      formula: "FCF / Beneficio neto",
    },
    {
      label: "Cambio acciones (3A CAGR)",
      value: formatPercent(shareChangeCagr),
      score: linearScore(shareChangeCagr !== null ? -shareChangeCagr : null, -0.04, 0.03),
      formula: "Variación anualizada de acciones diluidas",
    },
    {
      label: "SBC / FCF",
      value: formatPercent(sbcFcf),
      score: linearScore(sbcFcf !== null ? -sbcFcf : null, -0.45, -0.02),
      formula: "Compensación en acciones / FCF",
    },
  ];

  const valuationSpread = reverseDcfImpliedGrowth !== null && (revenueCagr3y !== null || fcfCagr3y !== null)
    ? (fcfCagr3y ?? revenueCagr3y ?? 0) - reverseDcfImpliedGrowth
    : null;

  const valuationMetrics: HealthPillarMetric[] = [
    {
      label: "FCF Yield",
      value: formatPercent(fcfYieldVal),
      score: linearScore(fcfYieldVal, 0.015, 0.075),
      formula: "FCF / Capitalización bursátil",
    },
    {
      label: "PEG estimado",
      value: peg !== null ? `${peg.toFixed(2)}x` : "—",
      score: linearScore(peg !== null ? -peg : null, -3.2, -0.8),
      formula: "P/E / (Crecimiento esperado × 100)",
    },
    {
      label: "Margen crecimiento (vs Rev. DCF)",
      value: valuationSpread !== null ? `${valuationSpread >= 0 ? "+" : ""}${(valuationSpread * 100).toFixed(1)} pp` : "—",
      score: linearScore(valuationSpread, -0.12, 0.08),
      formula: "CAGR histórico/FCF − CAGR implícito mercado",
    },
  ];

  const pillars: HealthPillar[] = [
    { key: "growth", label: "Crecimiento", score: averageScores(growthMetrics.map((m) => m.score)), metrics: growthMetrics },
    { key: "profitability", label: "Rentabilidad y Moat", score: averageScores(profitabilityMetrics.map((m) => m.score)), metrics: profitabilityMetrics },
    { key: "solvency", label: "Salud Financiera", score: averageScores(solvencyMetrics.map((m) => m.score)), metrics: solvencyMetrics },
    { key: "capital", label: "Asignación Capital", score: averageScores(capitalMetrics.map((m) => m.score)), metrics: capitalMetrics },
    { key: "valuation", label: "Valoración", score: averageScores(valuationMetrics.map((m) => m.score)), metrics: valuationMetrics },
  ];

  const totalScore = averageScores(pillars.map((pillar) => pillar.score));

  // Archetype classification
  let archetype: CompanyArchetype = {
    label: "Negocio Consolidado",
    tone: "neutral",
    description: "Perfil equilibrado entre crecimiento, rentabilidad y estructura de balance.",
  };

  if (roic !== null && roic >= 0.16 && (revenueCagr3y ?? 0) >= 0.1 && (fcfM ?? 0) >= 0.15) {
    archetype = {
      label: "Compounder de Calidad",
      tone: "positive",
      description: "Alto retorno sobre el capital, crecimiento compuesto sólido y fuerte conversión de caja.",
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
  } else if ((revenueCagr3y ?? 0) >= 0.2) {
    archetype = {
      label: "Alto Crecimiento · Reinversión",
      tone: "brand",
      description: "Fuerte expansión de ingresos con reinversión intensiva; clave seguir la evolución de márgenes y dilución.",
    };
  } else if ((fcfYieldVal ?? 0) >= 0.045 && (shareChangeCagr ?? 0) < -0.01) {
    archetype = {
      label: "Generadora de Caja Madura",
      tone: "positive",
      description: "Crecimiento moderado pero alta generación de caja libre y retorno neto al accionista.",
    };
  }

  // Deterministic "Lo más impactante" (ProTips)
  const highlights: InsightHighlight[] = [];

  if (roic !== null && roic >= 0.15) {
    highlights.push({
      kind: "strength",
      title: "Ventaja competitiva reflejada en ROIC",
      detail: `Genera un retorno sobre capital invertido de ${formatPercent(roic)}, por encima del umbral típico de calidad (15%).`,
      metric: formatPercent(roic),
      category: "Calidad",
    });
  } else if (roic !== null && roic < 0.08) {
    highlights.push({
      kind: "risk",
      title: "ROIC ajustado",
      detail: `El retorno sobre capital invertido (${formatPercent(roic)}) está por debajo del coste medio habitual del capital.`,
      metric: formatPercent(roic),
      category: "Calidad",
    });
  }

  if (revenueCagr3y !== null && revenueCagr3y >= 0.12) {
    highlights.push({
      kind: "strength",
      title: "Crecimiento compuesto sólido",
      detail: `Los ingresos han crecido a un ritmo anualizado de ${formatPercent(revenueCagr3y)} en los últimos ${yearsRev3} años.`,
      metric: `${formatPercent(revenueCagr3y)} CAGR`,
      category: "Crecimiento",
    });
  } else if (revenueCagr3y !== null && revenueCagr3y < 0.05) {
    highlights.push({
      kind: "risk",
      title: "Crecimiento top-line moderado",
      detail: `Los ingresos avanzan solo un ${formatPercent(revenueCagr3y)} anual; la tesis depende de márgenes, caja o valoración.`,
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
  } else if (leverageRatio !== null && leverageRatio >= 3) {
    highlights.push({
      kind: "risk",
      title: "Apalancamiento financiero alto",
      detail: `La deuda neta equivale a ${leverageRatio.toFixed(1)}x el ${ndToEbitda !== null ? "EBITDA" : "EBIT"}, reduciendo flexibilidad en ciclos adversos.`,
      metric: `${leverageRatio.toFixed(1)}x`,
      category: "Solvencia",
    });
  }

  if (intCov !== null && intCov < 4) {
    highlights.push({
      kind: "risk",
      title: "Cobertura de intereses estrecha",
      detail: `El EBIT cubre solo ${intCov.toFixed(1)}x los gastos financieros anuales.`,
      metric: `${intCov.toFixed(1)}x`,
      category: "Solvencia",
    });
  }

  if (shareChangeCagr !== null && shareChangeCagr <= -0.015) {
    highlights.push({
      kind: "strength",
      title: "Recompras netas reales",
      detail: `El número de acciones diluidas cae a un ritmo de ${formatPercent(shareChangeCagr)} anual, impulsando el valor por acción.`,
      metric: formatPercent(shareChangeCagr),
      category: "Capital",
    });
  } else if (shareChangeCagr !== null && shareChangeCagr >= 0.015) {
    highlights.push({
      kind: "risk",
      title: "Dilución neta del accionista",
      detail: `Las acciones diluidas aumentan un ${formatPercent(shareChangeCagr)} anual, restando retorno por acción.`,
      metric: `+${formatPercent(shareChangeCagr)}`,
      category: "Capital",
    });
  }

  if (sbcFcf !== null && sbcFcf >= 0.25) {
    highlights.push({
      kind: "risk",
      title: "SBC elevada frente al FCF",
      detail: `La compensación en acciones absorbe el ${formatPercent(sbcFcf)} del Free Cash Flow (${formatPercent(sbcRev)} de ingresos).`,
      metric: formatPercent(sbcFcf),
      category: "Capital",
    });
  }

  if (conv !== null && conv >= 0.95) {
    highlights.push({
      kind: "strength",
      title: "Excelente conversión en caja",
      detail: `Convierte el ${formatPercent(conv, 0)} del beneficio neto contable en Free Cash Flow.`,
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

  if (reverseDcfImpliedGrowth !== null) {
    const benchmark = fcfCagr3y ?? revenueCagr3y;
    if (benchmark !== null && reverseDcfImpliedGrowth > benchmark + 0.05) {
      highlights.push({
        kind: "risk",
        title: "Expectativas exigentes en precio",
        detail: `Al precio actual (WACC 10%), el mercado descuenta un crecimiento anual del FCF de ${formatPercent(reverseDcfImpliedGrowth)}, superior al histórico.`,
        metric: `${formatPercent(reverseDcfImpliedGrowth)} impl.`,
        category: "Valoración",
      });
    } else if (benchmark !== null && reverseDcfImpliedGrowth <= benchmark - 0.03) {
      highlights.push({
        kind: "strength",
        title: "Valoración implícita razonable",
        detail: `El Reverse DCF (WACC 10%) implica un crecimiento de FCF de ${formatPercent(reverseDcfImpliedGrowth)} anual frente a ${formatPercent(benchmark)} histórico.`,
        metric: `${formatPercent(reverseDcfImpliedGrowth)} impl.`,
        category: "Valoración",
      });
    }
  }

  const execParts: string[] = [];
  execParts.push(profile.businessModel ?? profile.description);
  if (latest?.revenue) {
    const revStr = formatCompact(latest.revenue * 1_000_000, profile.currency);
    const marginStr = ebM !== null ? `margen EBITDA del ${formatPercent(ebM)}` : opMargin !== null ? `margen operativo del ${formatPercent(opMargin)}` : null;
    const growthStr = revenueCagr3y !== null ? `CAGR de ingresos ${formatPercent(revenueCagr3y)} (${yearsRev3}A)` : null;
    const extras = [marginStr, growthStr].filter(Boolean).join(", ");
    execParts.push(`Factura ${revStr} (${latest.label})${extras ? ` con ${extras}` : ""}.`);
  }

  return {
    archetype,
    executiveSummary: execParts.join(" "),
    healthScore: {
      total: totalScore,
      grade: gradeFor(totalScore),
      pillars,
    },
    highlights,
    reverseDcfImpliedGrowth,
    metrics: {
      revenueCagr3y,
      revenueCagr5y,
      fcfCagr3y,
      epsCagr3y,
      shareChangeCagr,
      roic,
      roe,
      opMargin,
      grossMargin: grMargin,
      fcfMargin: fcfM,
      netDebtVal: nd,
      ev,
      pe,
      pfcf,
      evEbit,
      fcfYieldVal,
    },
  };
}
