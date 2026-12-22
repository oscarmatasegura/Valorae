import "server-only";
import type { FinancialDataProvider } from "@/lib/providers/provider";
import { SecCompanyFactsClient } from "@/lib/providers/sec/sec-companyfacts";
import { mockCompanies } from "@/lib/providers/mock/data";
import { enterpriseValue } from "@/lib/financial/metrics";
import {
  normalizeSplitAdjustedPeriods,
  type StockSplitEvent,
} from "@/lib/financial/splits";
import {
  detectYahooCurrency,
  mergeSecAndYahooPeriods,
  normalizeYahooTimeseries,
  YAHOO_FUNDAMENTAL_TYPES,
  type YahooTimeseriesItem,
} from "@/lib/providers/live/yahoo-fundamentals";
import {
  normalizeYahooConsensus,
  YahooQuoteSummaryClient,
} from "@/lib/providers/live/yahoo-estimates";
import type { CompanyDataset, CompanySearchResult, PricePoint } from "@/types/financial";

type CuratedMeta = {
  name: string;
  sector: string;
  exchange: string;
  description: string;
  accent: string;
  adrRatio?: number;
};

export const CURATED_REAL_COMPANIES: Record<string, CuratedMeta> = {
  GOOGL: {
    name: "Alphabet Inc.",
    sector: "Comunicación y Cloud",
    exchange: "NASDAQ",
    description: "Matriz de Google Search, YouTube, Android y Google Cloud. Combina un ecosistema publicitario con altísimo ROIC e infraestructura líder en IA.",
    accent: "#4285f4",
  },
  META: {
    name: "Meta Platforms, Inc.",
    sector: "Comunicación y Redes",
    exchange: "NASDAQ",
    description: "Operadora de Facebook, Instagram y WhatsApp. Monetiza más de 3.000 millones de usuarios diarios con publicidad digital altamente rentable y gran generación de caja.",
    accent: "#0668e1",
  },
  ORCL: {
    name: "Oracle Corporation",
    sector: "Software y Cloud",
    exchange: "NYSE",
    description: "Líder en bases de datos empresariales, ERP en la nube e infraestructura OCI orientada a cargas de trabajo críticas e inteligencia artificial.",
    accent: "#f80000",
  },
  NVDA: {
    name: "NVIDIA Corporation",
    sector: "Semiconductores",
    exchange: "NASDAQ",
    description: "Referente mundial en GPUs, software CUDA y sistemas de centros de datos que impulsan el entrenamiento e inferencia de inteligencia artificial.",
    accent: "#76b900",
  },
  TSM: {
    name: "Taiwan Semiconductor (TSMC)",
    sector: "Semiconductores",
    exchange: "NYSE",
    description: "Mayor fundición independiente de semiconductores avanzados del planeta. Fabrica chips críticos para Apple, NVIDIA, AMD y Qualcomm.",
    accent: "#c8102e",
    adrRatio: 5,
  },
  BABA: {
    name: "Alibaba Group Holding Ltd.",
    sector: "E-Commerce y Cloud",
    exchange: "NYSE",
    description: "Gigante chino de comercio electrónico (Taobao, Tmall), logística y computación en la nube (Alibaba Cloud) con presencia internacional.",
    accent: "#ff6a00",
    adrRatio: 8,
  },
  MSFT: {
    name: "Microsoft Corporation",
    sector: "Software y Cloud",
    exchange: "NASDAQ",
    description: "Líder global en software empresarial (Microsoft 365), infraestructura cloud (Azure), sistemas operativos y herramientas de productividad e IA.",
    accent: "#00a4ef",
  },
  AAPL: {
    name: "Apple Inc.",
    sector: "Tecnología de Consumo",
    exchange: "NASDAQ",
    description: "Diseña iPhone, Mac y wearables integrados en un ecosistema cerrado de servicios de alto margen y fidelización extrema.",
    accent: "#64748b",
  },
  AMZN: {
    name: "Amazon.com, Inc.",
    sector: "Comercio y Cloud",
    exchange: "NASDAQ",
    description: "Líder en comercio electrónico, logística global, publicidad digital y computación en la nube con Amazon Web Services (AWS).",
    accent: "#ff9900",
  },
  ADBE: {
    name: "Adobe Inc.",
    sector: "Software SaaS",
    exchange: "NASDAQ",
    description: "Estándar creativo y documental con Creative Cloud y Document Cloud, modelo de suscripción recurrente y márgenes líderes.",
    accent: "#eb1000",
  },
  ASML: {
    name: "ASML Holding N.V.",
    sector: "Semiconductores",
    exchange: "NASDAQ",
    description: "Monopolio tecnológico en máquinas de litografía EUV imprescindibles para fabricar los nodos de semiconductores más avanzados.",
    accent: "#0f238c",
  },
  MU: {
    name: "Micron Technology, Inc.",
    sector: "Semiconductores",
    exchange: "NASDAQ",
    description: "Fabricante líder de memoria DRAM, HBM para IA y almacenamiento NAND con fuerte exposición al ciclo de semiconductores.",
    accent: "#0077c8",
  },
  APP: {
    name: "AppLovin Corporation",
    sector: "AdTech y Software",
    exchange: "NASDAQ",
    description: "Plataforma de monetización y adquisición publicitaria impulsada por su motor de IA AXON.",
    accent: "#10b981",
  },
  V: {
    name: "Visa Inc.",
    sector: "Pagos Digitales",
    exchange: "NYSE",
    description: "Red global de procesamiento de pagos electrónicos con efectos de red masivos y márgenes operativos excepcionales.",
    accent: "#1a1f71",
  },
  MA: {
    name: "Mastercard Incorporated",
    sector: "Pagos Digitales",
    exchange: "NYSE",
    description: "Infraestructura global de pagos digitales con alta conversión a caja, bajo CapEx y crecimiento secular.",
    accent: "#eb001b",
  },
};

type SecTickerRow = {
  cik_str: number;
  ticker: string;
  title: string;
};

type YahooChartResponse = {
  chart?: {
    result?: {
      meta?: {
        currency?: string;
        exchangeName?: string;
        shortName?: string;
        regularMarketPrice?: number;
        chartPreviousClose?: number;
        previousClose?: number;
        fiftyTwoWeekHigh?: number;
        fiftyTwoWeekLow?: number;
      };
      timestamp?: number[];
      indicators?: {
        quote?: { close?: (number | null)[] }[];
      };
      events?: {
        splits?: Record<
          string,
          { date?: number; numerator?: number; denominator?: number; splitRatio?: string }
        >;
      };
    }[];
  };
};

type YahooMarketSnapshot = {
  price: number;
  previousClose: number | null;
  high52w: number | null;
  low52w: number | null;
  currency: string;
  exchange: string;
  shortName: string | null;
  history: PricePoint[];
  splits: StockSplitEvent[];
};

const EXCHANGE_LABELS: Record<string, string> = {
  NMS: "NASDAQ",
  NGM: "NASDAQ",
  NCM: "NASDAQ",
  NYQ: "NYSE",
  ASE: "NYSE American",
  PCX: "NYSE Arca",
};

function accentForTicker(ticker: string) {
  const palette = ["#3b82f6", "#10b981", "#8b5cf6", "#f59e0b", "#06b6d4", "#f43f5e"];
  const hash = [...ticker].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return palette[hash % palette.length];
}

export class SecYahooFinancialDataProvider implements FinancialDataProvider {
  private readonly sec = new SecCompanyFactsClient();
  private readonly quoteSummary = new YahooQuoteSummaryClient();
  private secDirectoryCache: { expiresAt: number; rows: SecTickerRow[]; byTicker: Map<string, SecTickerRow> } | null = null;
  private readonly yahooCache = new Map<string, { expiresAt: number; data: YahooMarketSnapshot | null }>();
  private readonly fxCache = new Map<string, { expiresAt: number; rate: number | null }>();
  private readonly yahooFinCache = new Map<
    string,
    { expiresAt: number; data: ReturnType<typeof normalizeYahooTimeseries> | null }
  >();

  private async fetchFxToUsd(currency: string): Promise<number | null> {
    const clean = currency.trim().toUpperCase();
    if (!clean || clean === "USD") return 1;
    const cached = this.fxCache.get(clean);
    if (cached && cached.expiresAt > Date.now()) return cached.rate;

    try {
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(clean)}=X?range=5d&interval=1d`;
      const response = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0" },
        cache: "no-store",
      });
      if (!response.ok) {
        this.fxCache.set(clean, { expiresAt: Date.now() + 300_000, rate: null });
        return null;
      }
      const json = await response.json() as YahooChartResponse;
      const rate = json.chart?.result?.[0]?.meta?.regularMarketPrice ?? null;
      const valid = typeof rate === "number" && Number.isFinite(rate) && rate > 0 ? rate : null;
      this.fxCache.set(clean, { expiresAt: Date.now() + 21_600_000, rate: valid });
      return valid;
    } catch {
      this.fxCache.set(clean, { expiresAt: Date.now() + 300_000, rate: null });
      return null;
    }
  }

  private async fetchYahooFundamentals(ticker: string, adrRatio: number) {
    const clean = ticker.toUpperCase();
    const cacheKey = `${clean}:${adrRatio}`;
    const cached = this.yahooFinCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) return cached.data;

    try {
      const period2 = Math.floor(Date.now() / 1000) + 86_400;
      const url = `https://query1.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/${encodeURIComponent(clean)}?type=${YAHOO_FUNDAMENTAL_TYPES}&period1=1609459200&period2=${period2}`;
      const response = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0" },
        cache: "no-store",
      });
      if (!response.ok) {
        this.yahooFinCache.set(cacheKey, { expiresAt: Date.now() + 300_000, data: null });
        return null;
      }
      const json = await response.json() as { timeseries?: { result?: YahooTimeseriesItem[] } };
      const items = json.timeseries?.result ?? [];
      const reportedCurrency = detectYahooCurrency(items);
      const fxToUsd = await this.fetchFxToUsd(reportedCurrency);
      if (fxToUsd === null) {
        this.yahooFinCache.set(cacheKey, { expiresAt: Date.now() + 300_000, data: null });
        return null;
      }
      const data = normalizeYahooTimeseries(items, { fxToUsd, adrRatio, reportedCurrency });
      this.yahooFinCache.set(cacheKey, { expiresAt: Date.now() + 21_600_000, data });
      return data;
    } catch {
      this.yahooFinCache.set(cacheKey, { expiresAt: Date.now() + 300_000, data: null });
      return null;
    }
  }

  private async getSecDirectory() {
    if (this.secDirectoryCache && this.secDirectoryCache.expiresAt > Date.now()) {
      return this.secDirectoryCache;
    }
    try {
      const response = await fetch("https://www.sec.gov/files/company_tickers.json", {
        headers: {
          "User-Agent": process.env.SEC_USER_AGENT ?? "VeriCap local research contact@vericap.local",
          Accept: "application/json",
        },
        cache: "no-store",
      });
      if (!response.ok) throw new Error(`SEC tickers HTTP ${response.status}`);
      const json = await response.json() as Record<string, SecTickerRow>;
      const rows = Object.values(json);
      const byTicker = new Map<string, SecTickerRow>();
      for (const row of rows) {
        const key = row.ticker.toUpperCase();
        if (!byTicker.has(key)) byTicker.set(key, row);
      }
      this.secDirectoryCache = {
        expiresAt: Date.now() + 86_400_000,
        rows,
        byTicker,
      };
      return this.secDirectoryCache;
    } catch {
      return this.secDirectoryCache ?? { expiresAt: 0, rows: [], byTicker: new Map<string, SecTickerRow>() };
    }
  }

  private async fetchYahooMarket(ticker: string): Promise<YahooMarketSnapshot | null> {
    const clean = ticker.toUpperCase();
    const cached = this.yahooCache.get(clean);
    if (cached && cached.expiresAt > Date.now()) return cached.data;

    try {
      const historyUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(clean)}?range=max&interval=1mo&events=split`;
      const dailyUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(clean)}?range=1d&interval=1d`;
      const [response, dailyResponse] = await Promise.all([
        fetch(historyUrl, { headers: { "User-Agent": "Mozilla/5.0" }, cache: "no-store" }),
        fetch(dailyUrl, { headers: { "User-Agent": "Mozilla/5.0" }, cache: "no-store" }).catch(() => null),
      ]);
      if (!response.ok) {
        this.yahooCache.set(clean, { expiresAt: Date.now() + 300_000, data: null });
        return null;
      }
      const json = await response.json() as YahooChartResponse;
      const result = json.chart?.result?.[0];
      const meta = result?.meta;
      const dailyJson = dailyResponse?.ok
        ? (await dailyResponse.json().catch(() => null)) as YahooChartResponse | null
        : null;
      const dailyMeta = dailyJson?.chart?.result?.[0]?.meta;
      const price =
        typeof dailyMeta?.regularMarketPrice === "number" && Number.isFinite(dailyMeta.regularMarketPrice) && dailyMeta.regularMarketPrice > 0
          ? dailyMeta.regularMarketPrice
          : meta?.regularMarketPrice;
      if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) {
        this.yahooCache.set(clean, { expiresAt: Date.now() + 300_000, data: null });
        return null;
      }

      const timestamps = result?.timestamp ?? [];
      const closes = result?.indicators?.quote?.[0]?.close ?? [];
      const cutoffDateObj = new Date();
      cutoffDateObj.setUTCFullYear(cutoffDateObj.getUTCFullYear() - 5);
      const cutoffDate = cutoffDateObj.toISOString().slice(0, 10);
      const history: PricePoint[] = [];
      for (let i = 0; i < timestamps.length; i++) {
        const c = closes[i];
        const ts = timestamps[i];
        if (typeof c === "number" && Number.isFinite(c) && typeof ts === "number") {
          const date = new Date(ts * 1000).toISOString().slice(0, 10);
          if (date >= cutoffDate) {
            history.push({
              date,
              price: Number(c.toFixed(2)),
            });
          }
        }
      }

      const splits: StockSplitEvent[] = [];
      const rawSplits = result?.events?.splits;
      if (rawSplits && typeof rawSplits === "object") {
        for (const entry of Object.values(rawSplits)) {
          const ts = entry?.date;
          const num = entry?.numerator;
          const den = entry?.denominator;
          if (
            typeof ts === "number" &&
            Number.isFinite(ts) &&
            typeof num === "number" &&
            Number.isFinite(num) &&
            num > 0 &&
            typeof den === "number" &&
            Number.isFinite(den) &&
            den > 0
          ) {
            const ratio = num / den;
            if (ratio > 0 && ratio !== 1) {
              splits.push({
                date: new Date(ts * 1000).toISOString().slice(0, 10),
                ratio,
              });
            }
          }
        }
        splits.sort((a, b) => a.date.localeCompare(b.date));
      }

      // Only trust previousClose from the 1-day chart (never 5Y chartPreviousClose).
      const dailyPrevClose =
        typeof dailyMeta?.previousClose === "number" && dailyMeta.previousClose > 0
          ? dailyMeta.previousClose
          : typeof dailyMeta?.chartPreviousClose === "number" && dailyMeta.chartPreviousClose > 0
            ? dailyMeta.chartPreviousClose
            : null;

      const data: YahooMarketSnapshot = {
        price,
        previousClose: dailyPrevClose,
        high52w: typeof meta?.fiftyTwoWeekHigh === "number" ? meta.fiftyTwoWeekHigh : null,
        low52w: typeof meta?.fiftyTwoWeekLow === "number" ? meta.fiftyTwoWeekLow : null,
        currency: (meta?.currency ?? "USD").toUpperCase(),
        exchange: EXCHANGE_LABELS[meta?.exchangeName ?? ""] ?? meta?.exchangeName ?? "US",
        shortName: meta?.shortName ?? null,
        history,
        splits,
      };
      this.yahooCache.set(clean, { expiresAt: Date.now() + 900_000, data });
      return data;
    } catch {
      this.yahooCache.set(clean, { expiresAt: Date.now() + 180_000, data: null });
      return null;
    }
  }

  async searchCompanies(query: string): Promise<CompanySearchResult[]> {
    const term = query.trim().toLowerCase();
    const demoMatches: CompanySearchResult[] = mockCompanies
      .filter((c) => !term || c.profile.ticker.toLowerCase().includes(term) || c.profile.name.toLowerCase().includes(term))
      .map((c) => ({
        ticker: c.profile.ticker,
        name: c.profile.name,
        exchange: c.profile.exchange,
        sector: c.profile.sector,
        currency: c.profile.currency,
        demo: true,
      }));

    if (!term) {
      const featured = ["GOOGL", "META", "ORCL", "NVDA", "TSM", "BABA", "MSFT", "AAPL", "AMZN"];
      const realResults: CompanySearchResult[] = featured.map((t) => {
        const m = CURATED_REAL_COMPANIES[t];
        return {
          ticker: t,
          name: m.name,
          exchange: m.exchange,
          sector: m.sector,
          currency: "USD",
          demo: false,
        };
      });
      return [...realResults, ...demoMatches];
    }

    const dir = await this.getSecDirectory();
    const matches = dir.rows
      .filter((r) => r.ticker.toLowerCase().includes(term) || r.title.toLowerCase().includes(term))
      .sort((a, b) => {
        const aExact = a.ticker.toLowerCase() === term ? 0 : a.ticker.toLowerCase().startsWith(term) ? 1 : 2;
        const bExact = b.ticker.toLowerCase() === term ? 0 : b.ticker.toLowerCase().startsWith(term) ? 1 : 2;
        return aExact - bExact || a.ticker.localeCompare(b.ticker);
      })
      .slice(0, 15)
      .map<CompanySearchResult>((r) => {
        const curated = CURATED_REAL_COMPANIES[r.ticker.toUpperCase()];
        return {
          ticker: r.ticker.toUpperCase(),
          name: curated?.name ?? r.title,
          exchange: curated?.exchange ?? "US",
          sector: curated?.sector ?? "Renta variable EE. UU.",
          currency: "USD",
          demo: false,
        };
      });

    const seen = new Set(matches.map((m) => m.ticker));
    return [...matches, ...demoMatches.filter((d) => !seen.has(d.ticker))];
  }

  async getCompanyDataset(ticker: string): Promise<CompanyDataset | null> {
    const clean = ticker.trim().toUpperCase();
    // Keep mock demo tickers deterministic
    if (mockCompanies.some((c) => c.profile.ticker === clean)) return null;

    const dir = await this.getSecDirectory();
    const secRow = dir.byTicker.get(clean) ?? null;
    const curated = CURATED_REAL_COMPANIES[clean];

    if (!secRow && !curated) return null;

    const cik = secRow ? String(secRow.cik_str).padStart(10, "0") : null;
    const adrRatio = curated?.adrRatio ?? 1;
    const [market, secData, yahooFin, rawSummary] = await Promise.all([
      this.fetchYahooMarket(clean),
      cik
        ? this.sec.getFinancials(cik, { adrRatio }).catch(() => null)
        : Promise.resolve(null),
      this.fetchYahooFundamentals(clean, adrRatio),
      this.quoteSummary.getQuoteSummary(clean),
    ]);

    const rawAnnual = mergeSecAndYahooPeriods(secData?.annual ?? [], yahooFin?.annual ?? [], "annual");
    const rawQuarterly = mergeSecAndYahooPeriods(secData?.quarterly ?? [], yahooFin?.quarterly ?? [], "quarterly");

    const refQuarterShares =
      [...rawQuarterly].reverse().find((p) => p.dilutedShares !== null && p.dilutedShares > 0)?.dilutedShares ?? null;
    const refAnnualShares =
      [...rawAnnual].reverse().find((p) => p.dilutedShares !== null && p.dilutedShares > 0)?.dilutedShares ?? null;
    const referenceSharesM = refQuarterShares ?? refAnnualShares;
    const splits = market?.splits ?? [];

    const annual = normalizeSplitAdjustedPeriods(rawAnnual, splits, referenceSharesM);
    const quarterly = normalizeSplitAdjustedPeriods(rawQuarterly, splits, referenceSharesM);

    if (!market && annual.length === 0 && quarterly.length === 0) {
      return null;
    }

    const latestAnnual = annual.at(-1) ?? null;
    const latestPeriod = quarterly.at(-1) ?? latestAnnual;

    const price = market?.price ?? 0;
    const dailyChange = market?.previousClose && market.previousClose > 0 && market.price > 0
      ? market.price / market.previousClose - 1
      : null;
    const latestQuarterShares = [...quarterly].reverse().find((p) => p.dilutedShares && p.dilutedShares > 0)?.dilutedShares ?? null;
    const latestAnnualShares = [...annual].reverse().find((p) => p.dilutedShares && p.dilutedShares > 0)?.dilutedShares ?? null;
    const sharesM = latestQuarterShares ?? latestAnnualShares;
    const marketCap = sharesM && price > 0 ? sharesM * 1_000_000 * price : 0;
    const ev = marketCap > 0 ? (enterpriseValue(marketCap, latestPeriod) ?? marketCap) : 0;

    const finCurr = (rawSummary?.financialData?.financialCurrency ?? "USD").toUpperCase();
    const summaryFx = rawSummary ? ((await this.fetchFxToUsd(finCurr)) ?? 1) : 1;
    const { consensus, estimates } = normalizeYahooConsensus(rawSummary, {
      price,
      fxToUsd: summaryFx,
      latestDilutedSharesM: sharesM,
    });

    return {
      profile: {
        ticker: clean,
        name: curated?.name ?? market?.shortName ?? secRow?.title ?? clean,
        exchange: curated?.exchange ?? market?.exchange ?? "US",
        sector: curated?.sector ?? "Renta variable EE. UU.",
        industry: curated?.sector ?? "Renta variable EE. UU.",
        country: clean === "TSM" ? "TW" : clean === "BABA" ? "CN" : clean === "ASML" ? "NL" : "US",
        fiscalYearEnd: latestAnnual ? latestAnnual.periodEnd.slice(5) : "12-31",
        website: "",
        updatedAt: new Date().toISOString().slice(0, 10),
        currency: market?.currency ?? "USD",
        description: curated?.description ?? `${secRow?.title ?? clean} — Datos oficiales obtenidos de SEC EDGAR y Yahoo Finance.`,
        price,
        dailyChange,
        marketCap,
        enterpriseValue: ev,
        high52w: market?.high52w ?? null,
        low52w: market?.low52w ?? null,
        demo: false,
        accent: curated?.accent ?? accentForTicker(clean),
      },
      annual,
      quarterly,
      ttm: null,
      estimates,
      consensus,
      priceHistory: market?.history ?? [],
    };
  }

  async getEstimateSnapshot(ticker: string) {
    const clean = ticker.trim().toUpperCase();
    const [market, rawSummary] = await Promise.all([
      this.fetchYahooMarket(clean),
      this.quoteSummary.getQuoteSummary(clean),
    ]);
    const price = market?.price ?? 0;
    const dailyChange = market?.previousClose && market.previousClose > 0 && price > 0
      ? price / market.previousClose - 1
      : null;
    const finCurr = (rawSummary?.financialData?.financialCurrency ?? "USD").toUpperCase();
    const fxToUsd = rawSummary ? ((await this.fetchFxToUsd(finCurr)) ?? 1) : 1;
    const { consensus } = normalizeYahooConsensus(rawSummary, {
      price,
      fxToUsd,
      latestDilutedSharesM: null,
    });
    const fy1 = consensus?.periods.find((p) => p.period === "0y") ?? null;
    const fy2 = consensus?.periods.find((p) => p.period === "+1y") ?? null;
    return {
      ticker: clean,
      price: price > 0 ? price : null,
      dailyChange,
      currency: consensus?.currency ?? market?.currency ?? "USD",
      forwardPeFy1: consensus?.forwardPeFy1 ?? null,
      forwardPeFy2: consensus?.forwardPeFy2 ?? null,
      ntmPe: consensus?.ntmPe ?? null,
      epsFy1: fy1?.epsAvg ?? null,
      epsFy2: fy2?.epsAvg ?? null,
      epsGrowthFy2: fy2?.epsGrowth ?? null,
      revFy1M: fy1?.revenueAvgM ?? null,
      revFy2M: fy2?.revenueAvgM ?? null,
      revGrowthFy2: fy2?.revenueGrowth ?? null,
      epsRevision30dPct: fy1?.epsRevision30dPct ?? null,
      epsRevision90dPct: fy1?.epsRevision90dPct ?? null,
      targetMeanPrice: consensus?.targetMeanPrice ?? null,
      targetUpsidePct: consensus?.targetUpsidePct ?? null,
      analysts: consensus?.numberOfAnalysts ?? fy1?.epsAnalysts ?? null,
      recommendationKey: consensus?.recommendationKey ?? null,
      nextEarningsDate: consensus?.nextEarningsDate ?? null,
    };
  }

  async getCompanyProfile(ticker: string) {
    return (await this.getCompanyDataset(ticker))?.profile ?? null;
  }

  async getHistoricalFinancials(ticker: string, period: "annual" | "quarterly") {
    const dataset = await this.getCompanyDataset(ticker);
    if (!dataset) return [];
    return period === "annual" ? dataset.annual : dataset.quarterly;
  }

  async getAnalystEstimates(ticker: string) {
    return (await this.getCompanyDataset(ticker))?.estimates ?? [];
  }

  async getMarketData(ticker: string) {
    return (await this.getCompanyDataset(ticker))?.priceHistory ?? [];
  }

  async getShareCountHistory(ticker: string) {
    return (await this.getCompanyDataset(ticker))?.annual ?? [];
  }
}
