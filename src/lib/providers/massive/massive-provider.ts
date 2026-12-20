import "server-only";
import type { FinancialDataProvider } from "@/lib/providers/provider";
import { SecCompanyFactsClient } from "@/lib/providers/sec/sec-companyfacts";
import { enterpriseValue } from "@/lib/financial/metrics";
import type { CompanyProfile, FinancialPeriod, PricePoint } from "@/types/financial";

type MassiveListResponse<T> = { results?: T[]; next_url?: string; status?: string };
type MassiveObjectResponse<T> = { results?: T; status?: string };

type MassiveTicker = {
  ticker: string;
  name: string;
  market?: string;
  locale?: string;
  primary_exchange?: string;
  type?: string;
  active?: boolean;
  currency_name?: string;
  currency_symbol?: string;
  cik?: string;
  description?: string;
  homepage_url?: string;
  market_cap?: number;
  weighted_shares_outstanding?: number;
  share_class_shares_outstanding?: number;
  sic_description?: string;
  branding?: { logo_url?: string; icon_url?: string };
};

type MassiveBar = { c: number; t: number };

type MarketSnapshot = {
  history: PricePoint[];
  latestPrice?: number;
  previousPrice?: number;
  high52w?: number | null;
  low52w?: number | null;
};

const exchangeNames: Record<string, string> = {
  XNAS: "NASDAQ",
  XNYS: "NYSE",
  XASE: "NYSE American",
  ARCX: "NYSE Arca",
  BATS: "Cboe BZX",
};

function accentForTicker(ticker: string) {
  const colors = ["#5b8cff", "#10b981", "#a78bfa", "#f59e0b", "#f43f5e", "#22d3ee"];
  const hash = [...ticker].reduce((sum, character) => sum + character.charCodeAt(0), 0);
  return colors[hash % colors.length];
}

export class MassiveFinancialDataProvider implements FinancialDataProvider {
  private readonly sec = new SecCompanyFactsClient();

  constructor(private readonly apiKey: string) {
    if (!apiKey) throw new Error("FINANCIAL_DATA_API_KEY is required for Massive");
  }

  private async request<T>(path: string, params: Record<string, string | number | boolean> = {}) {
    const url = new URL(path, "https://api.massive.com");
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
    url.searchParams.set("apiKey", this.apiKey);
    const response = await fetch(url, { next: { revalidate: 900 } });
    if (!response.ok) throw new Error(`Massive request failed with HTTP ${response.status}`);
    return await response.json() as T;
  }

  async searchCompanies(query: string) {
    const search = query.trim();
    if (!search) return [];
    const response = await this.request<MassiveListResponse<MassiveTicker>>("/v3/reference/tickers", {
      market: "stocks",
      locale: "us",
      active: true,
      type: "CS",
      search,
      limit: 20,
      sort: "ticker",
    });
    return (response.results ?? []).map((ticker) => ({
      ticker: ticker.ticker,
      name: ticker.name,
      exchange: exchangeNames[ticker.primary_exchange ?? ""] ?? ticker.primary_exchange ?? "US",
      sector: ticker.sic_description ?? "Renta variable EE. UU.",
      currency: (ticker.currency_symbol ?? ticker.currency_name ?? "USD").toUpperCase(),
      demo: false,
    }));
  }

  private async getTicker(ticker: string) {
    try {
      const response = await this.request<MassiveObjectResponse<MassiveTicker>>(
        `/v3/reference/tickers/${encodeURIComponent(ticker.trim().toUpperCase())}`,
      );
      return response.results ?? null;
    } catch (error) {
      if (error instanceof Error && error.message.includes("HTTP 404")) return null;
      throw error;
    }
  }

  private toProfile(
    ticker: MassiveTicker,
    market?: MarketSnapshot,
    latestPeriod?: FinancialPeriod | null,
  ): CompanyProfile {
    const shares = ticker.weighted_shares_outstanding ?? ticker.share_class_shares_outstanding;
    const inferredPrice = ticker.market_cap && shares ? ticker.market_cap / shares : 0;
    const price = market?.latestPrice ?? inferredPrice;
    const marketCap = ticker.market_cap ?? (shares && price ? shares * price : 0);
    const ev = enterpriseValue(marketCap, latestPeriod) ?? marketCap;
    const dailyChange = market?.latestPrice && market?.previousPrice && market.previousPrice > 0
      ? market.latestPrice / market.previousPrice - 1
      : null;

    return {
      ticker: ticker.ticker,
      name: ticker.name,
      exchange: exchangeNames[ticker.primary_exchange ?? ""] ?? ticker.primary_exchange ?? "US",
      sector: "Clasificación SEC",
      industry: ticker.sic_description ?? "No clasificado",
      country: "United States",
      currency: (ticker.currency_symbol ?? ticker.currency_name ?? "USD").toUpperCase(),
      fiscalYearEnd: "Reportado por la empresa",
      description: ticker.description ?? "Sin descripción disponible en el proveedor.",
      website: ticker.homepage_url ?? "",
      price,
      dailyChange,
      high52w: market?.high52w ?? null,
      low52w: market?.low52w ?? null,
      marketCap,
      enterpriseValue: ev,
      updatedAt: new Date().toISOString(),
      demo: false,
      accent: accentForTicker(ticker.ticker),
    };
  }

  async getCompanyProfile(ticker: string) {
    const details = await this.getTicker(ticker);
    return details ? this.toProfile(details) : null;
  }

  private async getSecFinancials(ticker: string) {
    const details = await this.getTicker(ticker);
    if (!details?.cik) return { annual: [] as FinancialPeriod[], quarterly: [] as FinancialPeriod[] };
    try {
      return await this.sec.getFinancials(details.cik);
    } catch {
      return { annual: [] as FinancialPeriod[], quarterly: [] as FinancialPeriod[] };
    }
  }

  async getHistoricalFinancials(ticker: string, period: "annual" | "quarterly") {
    return (await this.getSecFinancials(ticker))[period];
  }

  async getAnalystEstimates() {
    return [];
  }

  private async getMarketSnapshot(ticker: string): Promise<MarketSnapshot> {
    const end = new Date();
    const start = new Date(end);
    start.setUTCFullYear(start.getUTCFullYear() - 3);
    const response = await this.request<MassiveListResponse<MassiveBar>>(
      `/v2/aggs/ticker/${encodeURIComponent(ticker.trim().toUpperCase())}/range/1/day/${start.toISOString().slice(0, 10)}/${end.toISOString().slice(0, 10)}`,
      { adjusted: true, sort: "asc", limit: 50_000 },
    );
    const bars = response.results ?? [];
    const latestPrice = bars.at(-1)?.c;
    const previousPrice = bars.length >= 2 ? bars.at(-2)?.c : undefined;
    const oneYearAgo = Date.now() - 365 * 86_400_000;
    const recentBars = bars.filter((bar) => bar.t >= oneYearAgo);
    const high52w = recentBars.length > 0 ? Math.max(...recentBars.map((bar) => bar.c)) : null;
    const low52w = recentBars.length > 0 ? Math.min(...recentBars.map((bar) => bar.c)) : null;

    const monthly = new Map<string, PricePoint>();
    for (const bar of bars) {
      const date = new Date(bar.t).toISOString().slice(0, 10);
      monthly.set(date.slice(0, 7), { date, price: bar.c });
    }
    return {
      history: [...monthly.values()],
      latestPrice,
      previousPrice,
      high52w,
      low52w,
    };
  }

  async getMarketData(ticker: string): Promise<PricePoint[]> {
    return (await this.getMarketSnapshot(ticker)).history;
  }

  async getShareCountHistory(ticker: string) {
    const financials = await this.getSecFinancials(ticker);
    return [...financials.annual, ...financials.quarterly];
  }

  async getCompanyDataset(ticker: string) {
    const details = await this.getTicker(ticker);
    if (!details) return null;
    const [market, financials] = await Promise.all([
      this.getMarketSnapshot(ticker).catch(() => ({ history: [] as PricePoint[] })),
      details.cik
        ? this.sec.getFinancials(details.cik).catch(() => ({ annual: [], quarterly: [] }))
        : Promise.resolve({ annual: [], quarterly: [] }),
    ]);
    const latestBalance = financials.quarterly.at(-1) ?? financials.annual.at(-1) ?? null;
    return {
      profile: this.toProfile(details, market, latestBalance),
      annual: financials.annual,
      quarterly: financials.quarterly,
      estimates: [],
      priceHistory: market.history,
    };
  }
}
