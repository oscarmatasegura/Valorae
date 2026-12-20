import type { AnalystConsensus, AnalystEstimatePeriod, FinancialPeriod } from "@/types/financial";

type RawNum = { raw?: number; fmt?: string };

type RawTrendItem = {
  period?: string;
  endDate?: string;
  growth?: RawNum;
  earningsEstimate?: {
    avg?: RawNum;
    low?: RawNum;
    high?: RawNum;
    numberOfAnalysts?: RawNum;
    growth?: RawNum;
  };
  revenueEstimate?: {
    avg?: RawNum;
    low?: RawNum;
    high?: RawNum;
    numberOfAnalysts?: RawNum;
    growth?: RawNum;
  };
  epsTrend?: {
    "7daysAgo"?: RawNum;
    "30daysAgo"?: RawNum;
    "60daysAgo"?: RawNum;
    "90daysAgo"?: RawNum;
  };
};

export type YahooQuoteSummaryResult = {
  financialData?: {
    financialCurrency?: string;
    targetMeanPrice?: RawNum;
    targetHighPrice?: RawNum;
    targetLowPrice?: RawNum;
    recommendationKey?: string;
    numberOfAnalystOpinions?: RawNum;
  };
  defaultKeyStatistics?: {
    forwardEps?: RawNum;
  };
  summaryDetail?: {
    currency?: string;
    forwardPE?: RawNum;
  };
  calendarEvents?: {
    earnings?: {
      earningsDate?: RawNum[];
    };
  };
  earningsTrend?: {
    trend?: RawTrendItem[];
  };
};

function num(v?: RawNum): number | null {
  return typeof v?.raw === "number" && Number.isFinite(v.raw) ? v.raw : null;
}

export function detectEpsFxDivisor(params: {
  finCurrency: string;
  quoteCurrency: string;
  fxToUsd: number;
  forwardEps: number | null;
  fy2EpsRaw: number | null;
}): number {
  const { finCurrency, quoteCurrency, fxToUsd, forwardEps, fy2EpsRaw } = params;
  if (finCurrency.toUpperCase() === quoteCurrency.toUpperCase() || fxToUsd <= 1) {
    return 1;
  }
  if (forwardEps !== null && forwardEps > 0 && fy2EpsRaw !== null && fy2EpsRaw > 0) {
    const ratio = fy2EpsRaw / forwardEps;
    const distToFx = Math.abs(ratio - fxToUsd);
    const distToOne = Math.abs(ratio - 1);
    return distToFx < distToOne ? fxToUsd : 1;
  }
  return 1;
}

function pctChange(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null || previous === 0) return null;
  return (current - previous) / Math.abs(previous);
}

const PERIOD_META: Record<"0q" | "+1q" | "0y" | "+1y", string> = {
  "0q": "Trim. actual",
  "+1q": "Próx. trim.",
  "0y": "FY1",
  "+1y": "FY2",
};

export function normalizeYahooConsensus(
  raw: YahooQuoteSummaryResult | null | undefined,
  options: {
    price: number;
    fxToUsd: number;
    latestDilutedSharesM: number | null;
    now?: Date;
  },
): { consensus: AnalystConsensus | null; estimates: FinancialPeriod[] } {
  if (!raw) return { consensus: null, estimates: [] };

  const finCurr = (raw.financialData?.financialCurrency ?? "USD").toUpperCase();
  const quoteCurr = (raw.summaryDetail?.currency ?? "USD").toUpperCase();
  const fxToUsd = options.fxToUsd > 0 && Number.isFinite(options.fxToUsd) ? options.fxToUsd : 1;
  const trends = raw.earningsTrend?.trend ?? [];

  const fy2Raw = trends.find((t) => t.period === "+1y");
  const forwardEps = num(raw.defaultKeyStatistics?.forwardEps);
  const epsFxDivisor = detectEpsFxDivisor({
    finCurrency: finCurr,
    quoteCurrency: quoteCurr,
    fxToUsd,
    forwardEps,
    fy2EpsRaw: num(fy2Raw?.earningsEstimate?.avg),
  });

  const scaleEps = (v?: RawNum) => {
    const r = num(v);
    return r === null ? null : r / epsFxDivisor;
  };
  const scaleRevM = (v?: RawNum) => {
    const r = num(v);
    return r === null ? null : r / fxToUsd / 1_000_000;
  };

  const allowedPeriods: ("0q" | "+1q" | "0y" | "+1y")[] = ["0q", "+1q", "0y", "+1y"];
  const periods: AnalystEstimatePeriod[] = [];

  for (const key of allowedPeriods) {
    const tr = trends.find((t) => t.period === key);
    if (!tr) continue;
    const endDate = typeof tr.endDate === "string" ? tr.endDate : null;
    const epsAvg = scaleEps(tr.earningsEstimate?.avg);
    const eps30dAgo = scaleEps(tr.epsTrend?.["30daysAgo"]);
    const eps90dAgo = scaleEps(tr.epsTrend?.["90daysAgo"]);

    const yr = endDate ? Number(endDate.slice(0, 4)) : null;
    const label = key === "0y" && yr
      ? `FY ${yr}E (FY1)`
      : key === "+1y" && yr
        ? `FY ${yr}E (FY2)`
        : endDate
          ? `${PERIOD_META[key]} (${endDate.slice(0, 7)})`
          : PERIOD_META[key];

    periods.push({
      period: key,
      label,
      endDate,
      epsAvg,
      epsLow: scaleEps(tr.earningsEstimate?.low),
      epsHigh: scaleEps(tr.earningsEstimate?.high),
      epsAnalysts: num(tr.earningsEstimate?.numberOfAnalysts),
      epsGrowth: num(tr.earningsEstimate?.growth),
      eps7dAgo: scaleEps(tr.epsTrend?.["7daysAgo"]),
      eps30dAgo,
      eps60dAgo: scaleEps(tr.epsTrend?.["60daysAgo"]),
      eps90dAgo,
      epsRevision30dPct: pctChange(epsAvg, eps30dAgo),
      epsRevision90dPct: pctChange(epsAvg, eps90dAgo),
      revenueAvgM: scaleRevM(tr.revenueEstimate?.avg),
      revenueLowM: scaleRevM(tr.revenueEstimate?.low),
      revenueHighM: scaleRevM(tr.revenueEstimate?.high),
      revenueAnalysts: num(tr.revenueEstimate?.numberOfAnalysts),
      revenueGrowth: num(tr.revenueEstimate?.growth),
    });
  }

  const fy1 = periods.find((p) => p.period === "0y") ?? null;
  const fy2 = periods.find((p) => p.period === "+1y") ?? null;

  const { price } = options;
  const forwardPeFy1 = fy1?.epsAvg && fy1.epsAvg > 0 && price > 0 ? price / fy1.epsAvg : null;
  const forwardPeFy2 = fy2?.epsAvg && fy2.epsAvg > 0 && price > 0 ? price / fy2.epsAvg : null;

  let ntmEps: number | null = null;
  if (fy1?.epsAvg !== null && fy1?.epsAvg !== undefined && fy2?.epsAvg !== null && fy2?.epsAvg !== undefined && fy1.endDate) {
    const now = options.now ?? new Date();
    const endMs = Date.parse(fy1.endDate);
    if (Number.isFinite(endMs)) {
      const remainingMonths = Math.max(0, Math.min(12, (endMs - now.getTime()) / (30.4375 * 86_400_000)));
      const w1 = remainingMonths / 12;
      ntmEps = fy1.epsAvg * w1 + fy2.epsAvg * (1 - w1);
    }
  }
  const ntmPe = ntmEps !== null && ntmEps > 0 && price > 0 ? price / ntmEps : null;

  const targetMeanPrice = num(raw.financialData?.targetMeanPrice);
  const targetHighPrice = num(raw.financialData?.targetHighPrice);
  const targetLowPrice = num(raw.financialData?.targetLowPrice);
  const targetUpsidePct = targetMeanPrice !== null && price > 0 ? targetMeanPrice / price - 1 : null;
  const nextEarningsDate = raw.calendarEvents?.earnings?.earningsDate?.[0]?.fmt ?? null;

  const hasUsefulData = periods.length > 0 || targetMeanPrice !== null;
  if (!hasUsefulData) return { consensus: null, estimates: [] };

  const updatedAt = (options.now ?? new Date()).toISOString().slice(0, 10);
  const consensus: AnalystConsensus = {
    updatedAt,
    source: "Yahoo Finance · Consenso de analistas",
    currency: quoteCurr,
    targetMeanPrice,
    targetHighPrice,
    targetLowPrice,
    targetUpsidePct,
    recommendationKey: raw.financialData?.recommendationKey ?? null,
    numberOfAnalysts: num(raw.financialData?.numberOfAnalystOpinions),
    nextEarningsDate,
    forwardPeFy1,
    forwardPeFy2,
    ntmEps,
    ntmPe,
    periods,
  };

  const estimates: FinancialPeriod[] = [fy1, fy2]
    .filter((p): p is AnalystEstimatePeriod => p !== null && Boolean(p.endDate))
    .map((p) => {
      const fy = Number(p.endDate!.slice(0, 4));
      const netIncome =
        p.epsAvg !== null && options.latestDilutedSharesM !== null && options.latestDilutedSharesM > 0
          ? p.epsAvg * options.latestDilutedSharesM
          : null;
      return {
        id: `yahoo-est-${p.endDate}`,
        label: `FY ${fy}E`,
        fiscalYear: fy,
        periodEnd: p.endDate!,
        filingDate: null,
        kind: "estimate",
        source: "Consenso Yahoo Finance",
        currency: "USD",
        revenue: p.revenueAvgM,
        grossProfit: null,
        operatingIncome: null,
        netIncome,
        eps: p.epsAvg,
        operatingCashFlow: null,
        capitalExpenditures: null,
        freeCashFlow: null,
        dilutedShares: options.latestDilutedSharesM,
        cash: null,
        totalDebt: null,
        totalEquity: null,
      };
    });

  return { consensus, estimates };
}

const YAHOO_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export class YahooQuoteSummaryClient {
  private session: { cookie: string; crumb: string; expiresAt: number } | null = null;
  private readonly cache = new Map<string, { expiresAt: number; data: YahooQuoteSummaryResult | null }>();

  private async getSession(forceRefresh = false) {
    if (!forceRefresh && this.session && this.session.expiresAt > Date.now()) {
      return this.session;
    }
    try {
      const fcRes = await fetch("https://fc.yahoo.com", {
        headers: { "User-Agent": YAHOO_UA },
        cache: "no-store",
      });
      const rawCookies = typeof fcRes.headers.getSetCookie === "function"
        ? fcRes.headers.getSetCookie()
        : (fcRes.headers.get("set-cookie") ? [fcRes.headers.get("set-cookie")!] : []);
      const cookie = rawCookies
        .map((c) => c.split(";")[0]?.trim())
        .filter(Boolean)
        .join("; ");

      const crumbRes = await fetch("https://query2.finance.yahoo.com/v1/test/getcrumb", {
        headers: { "User-Agent": YAHOO_UA, Cookie: cookie },
        cache: "no-store",
      });
      if (!crumbRes.ok) return null;
      const crumb = (await crumbRes.text()).trim();
      if (!crumb || crumb.length > 64) return null;

      this.session = {
        cookie,
        crumb,
        expiresAt: Date.now() + 1_800_000, // 30 min
      };
      return this.session;
    } catch {
      return null;
    }
  }

  async getQuoteSummary(ticker: string): Promise<YahooQuoteSummaryResult | null> {
    const clean = ticker.trim().toUpperCase();
    const cached = this.cache.get(clean);
    if (cached && cached.expiresAt > Date.now()) return cached.data;

    const runFetch = async (forceRefresh: boolean) => {
      const sess = await this.getSession(forceRefresh);
      if (!sess) return { status: 0, data: null as YahooQuoteSummaryResult | null };
      const url = `https://query2.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(clean)}?modules=earningsTrend,financialData,defaultKeyStatistics,summaryDetail,calendarEvents&crumb=${encodeURIComponent(sess.crumb)}`;
      const res = await fetch(url, {
        headers: { "User-Agent": YAHOO_UA, Cookie: sess.cookie },
        cache: "no-store",
      });
      if (!res.ok) return { status: res.status, data: null as YahooQuoteSummaryResult | null };
      const json = await res.json() as { quoteSummary?: { result?: YahooQuoteSummaryResult[] } };
      return { status: 200, data: json.quoteSummary?.result?.[0] ?? null };
    };

    try {
      let attempt = await runFetch(false);
      if (attempt.status === 401) {
        attempt = await runFetch(true);
      }
      const ttl = attempt.data ? 21_600_000 : 300_000; // 6h hit, 5m miss
      this.cache.set(clean, { expiresAt: Date.now() + ttl, data: attempt.data });
      return attempt.data;
    } catch {
      this.cache.set(clean, { expiresAt: Date.now() + 300_000, data: null });
      return null;
    }
  }
}
