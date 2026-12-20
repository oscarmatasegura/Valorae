import type { FinancialPeriod } from "@/types/financial";

const BASE_METRIC_KEYS = [
  "OperatingRevenue",
  "GrossProfit",
  "OperatingIncome",
  "NetIncome",
  "OperatingCashFlow",
  "CapitalExpenditure",
  "FreeCashFlow",
  "OrdinarySharesNumber",
  "CashAndCashEquivalents",
  "TotalDebt",
  "StockholdersEquity",
  "TotalAssets",
  "StockBasedCompensation",
  "RepurchaseOfCapitalStock",
  "CashDividendsPaid",
  "InterestExpense",
] as const;

export const YAHOO_FUNDAMENTAL_TYPES = [
  ...BASE_METRIC_KEYS.map((k) => `annual${k}`),
  ...BASE_METRIC_KEYS.map((k) => `quarterly${k}`),
].join(",");

export type YahooTimeseriesPoint = {
  asOfDate?: string;
  currencyCode?: string;
  reportedValue?: { raw?: number };
};

export type YahooTimeseriesItem = {
  meta?: { type?: string[] };
  [key: string]: unknown;
};

export function detectYahooCurrency(items: YahooTimeseriesItem[]): string {
  for (const item of items) {
    const key = item.meta?.type?.[0];
    if (!key || key.includes("SharesNumber")) continue;
    const points = item[key];
    if (!Array.isArray(points)) continue;
    for (const pt of points as YahooTimeseriesPoint[]) {
      if (typeof pt.currencyCode === "string" && pt.currencyCode.trim().length === 3) {
        return pt.currencyCode.trim().toUpperCase();
      }
    }
  }
  return "USD";
}

function buildPeriodsForMode(
  items: YahooTimeseriesItem[],
  mode: "annual" | "quarterly",
  options: { fxToUsd: number; adrRatio: number; reportedCurrency: string },
): FinancialPeriod[] {
  const prefix = mode;
  const byDate = new Map<string, Partial<Record<(typeof BASE_METRIC_KEYS)[number], number>>>();

  for (const item of items) {
    const key = item.meta?.type?.[0];
    if (!key || !key.startsWith(prefix)) continue;
    const metricName = key.slice(prefix.length) as (typeof BASE_METRIC_KEYS)[number];
    const points = item[key];
    if (!Array.isArray(points)) continue;

    for (const pt of points as YahooTimeseriesPoint[]) {
      const date = pt.asOfDate;
      const raw = pt.reportedValue?.raw;
      if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
      if (typeof raw !== "number" || !Number.isFinite(raw)) continue;

      const bucket = byDate.get(date) ?? {};
      bucket[metricName] = raw;
      byDate.set(date, bucket);
    }
  }

  const { fxToUsd, adrRatio, reportedCurrency } = options;
  const scaleMoney = (val: number | undefined): number | null =>
    val === undefined ? null : val / fxToUsd / 1_000_000;
  const scaleMoneyAbs = (val: number | undefined): number | null =>
    val === undefined ? null : Math.abs(val) / fxToUsd / 1_000_000;
  const scaleShares = (val: number | undefined): number | null =>
    val === undefined ? null : val / 1_000_000 / adrRatio;

  const sourceLabel = reportedCurrency !== "USD"
    ? `Yahoo Finance (${reportedCurrency} → USD @ ${fxToUsd.toFixed(2)})`
    : "Yahoo Finance";

  const periods: FinancialPeriod[] = [];

  for (const [date, b] of byDate.entries()) {
    const revenue = scaleMoney(b.OperatingRevenue);
    const netIncome = scaleMoney(b.NetIncome);
    const operatingCashFlow = scaleMoney(b.OperatingCashFlow);

    // Skip sparse balance-only dates with no income or cash-flow data.
    if (revenue === null && netIncome === null && operatingCashFlow === null) continue;

    let capitalExpenditures = scaleMoneyAbs(b.CapitalExpenditure);
    const reportedFcf = scaleMoney(b.FreeCashFlow);
    if (
      capitalExpenditures === null
      && operatingCashFlow !== null
      && reportedFcf !== null
      && operatingCashFlow >= reportedFcf
    ) {
      capitalExpenditures = operatingCashFlow - reportedFcf;
    }
    const freeCashFlow = reportedFcf ?? (
      operatingCashFlow !== null && capitalExpenditures !== null
        ? operatingCashFlow - capitalExpenditures
        : null
    );
    const dilutedShares = scaleShares(b.OrdinarySharesNumber);
    const eps = netIncome !== null && dilutedShares !== null && dilutedShares > 0
      ? netIncome / dilutedShares
      : null;

    const fiscalYear = Number(date.slice(0, 4));
    const month = Number(date.slice(5, 7));
    const fiscalQuarter = mode === "quarterly" ? Math.ceil(month / 3) : undefined;

    periods.push({
      id: `yahoo-${date}-${mode}`,
      label: mode === "annual" ? `FY ${fiscalYear}` : `Q${fiscalQuarter} ${fiscalYear}`,
      fiscalYear,
      fiscalQuarter,
      periodEnd: date,
      filingDate: null,
      kind: "historical",
      source: sourceLabel,
      currency: "USD",
      revenue,
      grossProfit: scaleMoney(b.GrossProfit),
      operatingIncome: scaleMoney(b.OperatingIncome),
      netIncome,
      eps,
      operatingCashFlow,
      capitalExpenditures,
      freeCashFlow,
      dilutedShares,
      cash: scaleMoney(b.CashAndCashEquivalents),
      totalDebt: scaleMoney(b.TotalDebt),
      totalEquity: scaleMoney(b.StockholdersEquity),
      totalAssets: scaleMoney(b.TotalAssets),
      stockBasedCompensation: scaleMoney(b.StockBasedCompensation),
      shareRepurchases: scaleMoneyAbs(b.RepurchaseOfCapitalStock),
      dividendsPaid: scaleMoneyAbs(b.CashDividendsPaid),
      interestExpense: scaleMoneyAbs(b.InterestExpense),
    });
  }

  return periods.sort((a, b) => a.periodEnd.localeCompare(b.periodEnd));
}

export function normalizeYahooTimeseries(
  items: YahooTimeseriesItem[],
  options: { fxToUsd: number; adrRatio?: number; reportedCurrency?: string },
) {
  const fxToUsd = options.fxToUsd > 0 && Number.isFinite(options.fxToUsd) ? options.fxToUsd : 1;
  const adrRatio = options.adrRatio && options.adrRatio > 0 ? options.adrRatio : 1;
  const reportedCurrency = (options.reportedCurrency ?? "USD").toUpperCase();

  return {
    annual: buildPeriodsForMode(items, "annual", { fxToUsd, adrRatio, reportedCurrency }),
    quarterly: buildPeriodsForMode(items, "quarterly", { fxToUsd, adrRatio, reportedCurrency }),
  };
}

const PATCHABLE_FIELDS = [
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
  "totalAssets",
  "stockBasedCompensation",
  "shareRepurchases",
  "dividendsPaid",
  "interestExpense",
] as const;

export function mergeSecAndYahooPeriods(
  secPeriods: FinancialPeriod[],
  yahooPeriods: FinancialPeriod[],
  mode: "annual" | "quarterly",
): FinancialPeriod[] {
  const merged = secPeriods.map((p) => ({ ...p }));
  const maxDays = (mode === "annual" ? 45 : 10) * 86_400_000;

  for (const y of yahooPeriods) {
    const yTime = Date.parse(y.periodEnd);
    const matchIdx = merged.findIndex((s) => {
      const diff = Math.abs(Date.parse(s.periodEnd) - yTime);
      if (diff <= 10 * 86_400_000) return true;
      return mode === "annual" && s.fiscalYear === y.fiscalYear && diff <= maxDays;
    });

    if (matchIdx === -1) {
      merged.push(y);
      continue;
    }

    const target = merged[matchIdx];
    for (const field of PATCHABLE_FIELDS) {
      if (target[field] === null || target[field] === undefined) {
        const patchVal = y[field];
        if (patchVal !== null && patchVal !== undefined) {
          (target as Record<string, unknown>)[field] = patchVal;
        }
      }
    }

    if (
      (target.freeCashFlow === null || target.freeCashFlow === undefined)
      && target.operatingCashFlow !== null
      && target.capitalExpenditures !== null
    ) {
      target.freeCashFlow = target.operatingCashFlow - target.capitalExpenditures;
    }

    if (
      (target.eps === null || target.eps === undefined)
      && target.netIncome !== null
      && target.dilutedShares !== null
      && target.dilutedShares > 0
    ) {
      target.eps = target.netIncome / target.dilutedShares;
    }
  }

  const limit = mode === "annual" ? 12 : 16;
  return merged
    .sort((a, b) => a.periodEnd.localeCompare(b.periodEnd))
    .slice(-limit);
}
