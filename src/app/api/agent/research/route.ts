import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runFinancialResearchAgent } from "@/lib/agent/orchestrator";
import { checkAiRateLimit, extractClientIp } from "@/lib/server/rate-limit";

const requestSchema = z.object({
  question: z.string().trim().min(5).max(900),
  ticker: z.string().trim().toUpperCase().regex(/^[A-Z0-9.-]{1,15}$/).optional(),
  portfolio: z.array(z.object({
    ticker: z.string().trim().toUpperCase().regex(/^[A-Z0-9.-]{1,15}$/),
    weight: z.number().min(0).max(1),
  })).max(20).optional(),
  useLlm: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  const english = request.cookies.get("valorae-lang")?.value === "en";
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON no válido" }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Consulta inválida (mín. 5 caracteres)" }, { status: 400 });
  }

  if (parsed.data.useLlm !== false && process.env.GEMINI_API_KEY?.trim()) {
    const rate = checkAiRateLimit(extractClientIp(request.headers));
    if (!rate.allowed) {
      return NextResponse.json({ error: rate.reason ?? "Límite de consultas IA alcanzado." }, { status: 429 });
    }
  }

  const result = await runFinancialResearchAgent({ ...parsed.data, english });
  return NextResponse.json(result);
}
