import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { analyzeCompany } from "@/lib/financial/insights";
import { evaluateThesisConditions } from "@/lib/thesis/rules-engine";
import { CompanyService } from "@/server/services/company-service";

const conditionSchema = z.object({
  id: z.string().min(1).max(80),
  metric: z.enum([
    "revenueCagr3y",
    "fcfCagr3y",
    "epsCagr3y",
    "roicMedian5y",
    "operatingMargin",
    "grossMargin",
    "fcfMargin",
    "netDebtToEbitda",
    "sbcToFcf",
    "shareChangeCagr",
    "pe",
    "forwardPeFy1",
    "fcfYieldEv",
  ]),
  label: z.string().min(1).max(80),
  operator: z.enum(["gt", "gte", "lt", "lte"]),
  threshold: z.number().finite(),
  unit: z.enum(["pct", "multiple"]),
  tolerancePct: z.number().min(0).max(0.5).optional(),
  severity: z.enum(["alta", "media"]),
  source: z.enum(["manual", "ai_approved"]).optional(),
  active: z.boolean(),
  note: z.string().max(240).optional(),
});

const requestSchema = z.object({
  ticker: z.string().trim().toUpperCase().regex(/^[A-Z0-9.-]{1,15}$/),
  conditions: z.array(conditionSchema).max(20),
});

export async function POST(request: NextRequest) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Condiciones de tesis no válidas" }, { status: 400 });
  }

  const dataset = await CompanyService.get(parsed.data.ticker);
  if (!dataset) {
    return NextResponse.json({ error: `Empresa ${parsed.data.ticker} no encontrada` }, { status: 404 });
  }

  const analysis = analyzeCompany(dataset);
  const report = evaluateThesisConditions(dataset, analysis, parsed.data.conditions);
  return NextResponse.json(report);
}
