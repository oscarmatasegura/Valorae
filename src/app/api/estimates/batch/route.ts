import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { SecYahooFinancialDataProvider } from "@/lib/providers/live/sec-yahoo-provider";

const batchSchema = z.object({
  tickers: z
    .array(z.string().trim().toUpperCase().regex(/^[A-Z0-9.-]{1,15}$/))
    .min(1)
    .max(15),
});

const liveProvider = new SecYahooFinancialDataProvider();

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx]);
    }
  });
  await Promise.all(runners);
  return results;
}

export async function POST(request: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON no válido" }, { status: 400 });
  }

  const parsed = batchSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Lista de tickers no válida (máx. 15)" }, { status: 400 });
  }

  const unique = [...new Set(parsed.data.tickers)];
  const items = await mapWithConcurrency(unique, 5, async (ticker) => {
    try {
      return await liveProvider.getEstimateSnapshot(ticker);
    } catch {
      return {
        ticker,
        price: null,
        dailyChange: null,
        currency: "USD",
        forwardPeFy1: null,
        forwardPeFy2: null,
        ntmPe: null,
        epsFy1: null,
        epsFy2: null,
        epsGrowthFy2: null,
        revFy1M: null,
        revFy2M: null,
        revGrowthFy2: null,
        epsRevision30dPct: null,
        epsRevision90dPct: null,
        targetMeanPrice: null,
        targetUpsidePct: null,
        analysts: null,
        recommendationKey: null,
        nextEarningsDate: null,
      };
    }
  });

  return NextResponse.json({ items, updatedAt: new Date().toISOString().slice(0, 10) });
}
