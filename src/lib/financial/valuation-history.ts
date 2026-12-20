import { enterpriseValue, evToEbit, fcfPerShare } from "@/lib/financial/metrics";
import type { CompanyDataset, FinancialPeriod } from "@/types/financial";

export type ValuationHistoryPoint = {
  date: string;
  label: string;
  price: number;
  pe: number | null;
  pfcf: number | null;
  evEbit: number | null;
  periodLabel: string;
};

export type ValuationStats = {
  current: number | null;
  mean: number | null;
  median: number | null;
  p25: number | null;
  p75: number | null;
  min: number | null;
  max: number | null;
  currentPercentile: number | null;
};

function percentile(sorted: number[], p: number) {
  if (sorted.length === 0) return null;
  const idx = (sorted.length - 1) * p;
  const lower = Math.floor(idx);
  const upper = Math.ceil(idx);
  if (lower === upper) return sorted[lower];
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (idx - lower);
}

function computeStats(values: (number | null)[]): ValuationStats {
  const valid = values
    .filter((v): v is number => v !== null && Number.isFinite(v) && v > 0 && v < 250)
    .sort((a, b) => a - b);
  const currentRaw = [...values].reverse().find((v) => v !== null && Number.isFinite(v) && v > 0) ?? null;

  if (valid.length === 0) {
    return {
      current: currentRaw,
      mean: null,
      median: null,
      p25: null,
      p75: null,
      min: null,
      max: null,
      currentPercentile: null,
    };
  }

  const sum = valid.reduce((acc, v) => acc + v, 0);
  const below = currentRaw !== null ? valid.filter((v) => v <= currentRaw).length : 0;

  return {
    current: currentRaw,
    mean: sum / valid.length,
    median: percentile(valid, 0.5),
    p25: percentile(valid, 0.25),
    p75: percentile(valid, 0.75),
    min: valid[0],
    max: valid[valid.length - 1],
    currentPercentile: currentRaw !== null ? Math.round((below / valid.length) * 100) : null,
  };
}

function availablePeriodForDate(periods: FinancialPeriod[], date: string): FinancialPeriod | null {
  let candidate: FinancialPeriod | null = null;
  for (const period of periods) {
    // Strictly point-in-time: use filingDate when available, else periodEnd
    const availableDate = period.filingDate ?? period.periodEnd;
    if (availableDate <= date) candidate = period;
  }
  return candidate;
}

export function buildValuationHistory(dataset: CompanyDataset) {
  const sortedAnnual = [...dataset.annual]
    .filter((p) => p.kind === "historical")
    .sort((a, b) => (a.filingDate ?? a.periodEnd).localeCompare(b.filingDate ?? b.periodEnd));

  const points: ValuationHistoryPoint[] = [];

  for (const pricePoint of dataset.priceHistory) {
    const period = availablePeriodForDate(sortedAnnual, pricePoint.date) ?? sortedAnnual[0] ?? null;
    if (!period) continue;

    const pe = period.eps !== null && period.eps > 0 ? pricePoint.price / period.eps : null;
    const fcfPs = fcfPerShare(period);
    const pfcf = fcfPs !== null && fcfPs > 0 ? pricePoint.price / fcfPs : null;
    const mktCap = period.dilutedShares && period.dilutedShares > 0
      ? pricePoint.price * period.dilutedShares * 1_000_000
      : null;
    const ev = enterpriseValue(mktCap, period);
    const evEbitVal = evToEbit(ev, period);

    points.push({
      date: pricePoint.date,
      label: pricePoint.date.slice(0, 7),
      price: pricePoint.price,
      pe: pe !== null && pe < 250 ? Number(pe.toFixed(2)) : null,
      pfcf: pfcf !== null && pfcf < 250 ? Number(pfcf.toFixed(2)) : null,
      evEbit: evEbitVal !== null && evEbitVal < 250 ? Number(evEbitVal.toFixed(2)) : null,
      periodLabel: period.label,
    });
  }

  return {
    points,
    stats: {
      pe: computeStats(points.map((p) => p.pe)),
      pfcf: computeStats(points.map((p) => p.pfcf)),
      evEbit: computeStats(points.map((p) => p.evEbit)),
    },
  };
}
