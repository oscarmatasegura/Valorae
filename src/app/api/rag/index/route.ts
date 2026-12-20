import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { compareAnnualSection, indexCompanyFilings } from "@/lib/rag/index-service";
import { defaultDocumentStore } from "@/server/repositories/local-document-store";

const indexRequestSchema = z.object({
  ticker: z.string().trim().toUpperCase().regex(/^[A-Z0-9.-]{1,15}$/),
  maxFilings: z.number().int().min(1).max(4).default(2),
  formTypes: z.array(z.enum(["10-K", "10-Q", "20-F", "8-K", "6-K"])).optional(),
});

export async function GET(request: NextRequest) {
  const ticker = request.nextUrl.searchParams.get("ticker")?.trim().toUpperCase() || undefined;
  const compareSection = request.nextUrl.searchParams.get("compareSection")?.trim() || undefined;

  if (ticker && compareSection) {
    const diff = await compareAnnualSection(ticker, compareSection);
    return NextResponse.json(diff);
  }

  const documents = await defaultDocumentStore.listDocuments(ticker);
  return NextResponse.json({ ticker: ticker ?? null, documents });
}

export async function POST(request: NextRequest) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON no válido" }, { status: 400 });
  }

  const parsed = indexRequestSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Parámetros de indexación no válidos" }, { status: 400 });
  }

  try {
    const result = await indexCompanyFilings(parsed.data.ticker, {
      maxFilings: parsed.data.maxFilings,
      formTypes: parsed.data.formTypes,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "No se pudieron indexar los filings SEC." },
      { status: 502 },
    );
  }
}
