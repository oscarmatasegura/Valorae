import sp500Raw from "@/lib/data/sp500.json";

export type Sp500Company = {
  ticker: string;
  name: string;
  sector: string;
  subIndustry: string;
};

export const SP500_COMPANIES: Sp500Company[] = sp500Raw as Sp500Company[];

export const SP500_SECTORS: { name: string; count: number }[] = (() => {
  const counts = new Map<string, number>();
  for (const c of SP500_COMPANIES) {
    counts.set(c.sector, (counts.get(c.sector) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, count }));
})();

export const SP500_FEATURED_TICKERS = [
  "NVDA",
  "AAPL",
  "MSFT",
  "GOOGL",
  "AMZN",
  "META",
  "AVGO",
  "ORCL",
  "ADBE",
  "AMD",
  "V",
  "MA",
  "NFLX",
  "LLY",
  "COST",
];
