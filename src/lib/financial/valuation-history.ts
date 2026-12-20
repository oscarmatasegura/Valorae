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
  availableFrom: string;
  isApproximate: boolean;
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

export type ValuationHistoryMetadata = {
  mode: "strict_point_in_time" | "approximate";
  policy: string;
  omittedPoints: number;
  periodsWithFilingDate: number;
  totalHistoricalPeriods: number;
};

const DEFAULT_PUBLICATION_LAG_DAYS = 60;

function addCalendarDays(isoDate: string, days: number): string {
  const ms = Date.parse(`${isoDate}T00:00:00Z`);
  if (!Number.isFinite(ms)) return isoDate;
  return new Date(ms + days * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Conservative point-in-time availability date:
 * - If filingDate is known, add +1 calendar day because SEC filings can occur after market close.
 * - If filingDate is missing, apply a conservative +60-day lag after periodEnd and flag as approximate.
 */
export function getConservativeAvailableDate(period: FinancialPeriod): {
  date: string;
  isApproximate: boolean;
} {
  if (period.filingDate && /^\d{4}-\d{2}-\d{2}$/.test(period.filingDate)) {
    return {
      date: addCalendarDays(period.filingDate, 1),
      isApproximate: false,
    };
  }
  return {
    date: addCalendarDays(period.periodEnd, DEFAULT_PUBLICATION_LAG_DAYS),
    isApproximate: true,
  };
}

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

type IndexedPeriod = {
  period: FinancialPeriod;
  availableFrom: string;
  isApproximate: boolean;
};

function availablePeriodForDate(periods: IndexedPeriod[], date: string): IndexedPeriod | null {
  let candidate: IndexedPeriod | null = null;
  for (const item of periods) {
    if (item.availableFrom <= date) {
      candidate = item;
    }
  }
  return candidate;
}

export function buildValuationHistory(dataset: CompanyDataset) {
  const historical = dataset.annual.filter((p) => p.kind === "historical");
  const indexed: IndexedPeriod[] = historical
    .map((period) => {
      const avail = getConservativeAvailableDate(period);
      return {
        period,
        availableFrom: avail.date,
        isApproximate: avail.isApproximate,
      };
    })
    .sort((a, b) => a.availableFrom.localeCompare(b.availableFrom) || a.period.periodEnd.localeCompare(b.period.periodEnd));

  const periodsWithFilingDate = indexed.filter((item) => !item.isApproximate).length;
  const usedApproximate = new Set<boolean>();
  const points: ValuationHistoryPoint[] = [];
  let omittedPoints = 0;

  for (const pricePoint of dataset.priceHistory) {
    // Strictly point-in-time: NEVER fall back to a future period (no look-ahead bias).
    const match = availablePeriodForDate(indexed, pricePoint.date);
    if (!match) {
      omittedPoints += 1;
      continue;
    }

    const { period, availableFrom, isApproximate } = match;
    usedApproximate.add(isApproximate);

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
      availableFrom,
      isApproximate,
    });
  }

  const allStrict = usedApproximate.size > 0 && !usedApproximate.has(true);
  const metadata: ValuationHistoryMetadata = {
    mode: allStrict ? "strict_point_in_time" : "approximate",
    policy: allStrict
      ? "Política conservadora: cada filing se activa el día natural posterior a su filingDate (filingDate + 1d)."
      : "Algunos periodos carecen de filingDate verificable; se aplica un retardo conservador de +60 días tras periodEnd y se marca como aproximado.",
    omittedPoints,
    periodsWithFilingDate,
    totalHistoricalPeriods: indexed.length,
  };

  return {
    points,
    metadata,
    stats: {
      pe: computeStats(points.map((p) => p.pe)),
      pfcf: computeStats(points.map((p) => p.pfcf)),
      evEbit: computeStats(points.map((p) => p.evEbit)),
    },
  };
}
