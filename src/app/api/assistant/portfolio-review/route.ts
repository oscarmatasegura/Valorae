import { NextRequest, NextResponse } from "next/server";
import { CompanyService } from "@/server/services/company-service";
import { analyzeCompany, type CompanyAnalysisSummary } from "@/lib/financial/insights";
import { extractGeminiJsonText } from "@/lib/ai/thesis-audit";
import {
  buildPortfolioAuditPrompt,
  buildPortfolioDossier,
  GEMINI_PORTFOLIO_RESPONSE_SCHEMA,
  portfolioAuditRequestSchema,
  portfolioAuditResponseSchema,
} from "@/lib/ai/portfolio-audit";
import { checkAiRateLimit, extractClientIp } from "@/lib/server/rate-limit";
import type { CompanyDataset } from "@/types/financial";

export async function POST(request: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "Falta GEMINI_API_KEY en el archivo .env del servidor. Añádela y reinicia el servidor." },
      { status: 503 },
    );
  }

  const rate = checkAiRateLimit(extractClientIp(request.headers));
  if (!rate.allowed) {
    return NextResponse.json(
      { error: rate.reason ?? "Límite de auditorías IA alcanzado." },
      {
        status: 429,
        headers: rate.retryAfterSec ? { "Retry-After": String(rate.retryAfterSec) } : undefined,
      },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON no válido" }, { status: 400 });
  }

  const parsed = portfolioAuditRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Datos de cartera no válidos" },
      { status: 400 },
    );
  }

  const model = parsed.data.model?.trim() || process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const uniqueTickers = [...new Set(parsed.data.positions.map((p) => p.ticker))];

  const resolvedEntries = await Promise.all(
    uniqueTickers.map(async (ticker) => {
      const dataset = await CompanyService.get(ticker);
      if (!dataset) return null;
      const analysis = analyzeCompany(dataset, parsed.data.profile.qualityWeights);
      return [ticker, { dataset, analysis }] as const;
    }),
  );

  const resolvedCompanies: Record<string, { dataset: CompanyDataset; analysis: CompanyAnalysisSummary }> = {};
  for (const entry of resolvedEntries) {
    if (entry) resolvedCompanies[entry[0]] = entry[1];
  }

  const dossier = buildPortfolioDossier(parsed.data, resolvedCompanies);
  const prompt = buildPortfolioAuditPrompt(dossier, parsed.data.tone);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const geminiRes = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json",
          responseSchema: GEMINI_PORTFOLIO_RESPONSE_SCHEMA,
        },
      }),
    });

    if (!geminiRes.ok) {
      if (geminiRes.status === 429) {
        return NextResponse.json(
          { error: "Límite de peticiones de Gemini alcanzado. Espera unos segundos e inténtalo de nuevo." },
          { status: 429 },
        );
      }
      if (geminiRes.status === 404) {
        return NextResponse.json(
          { error: `El modelo «${model}» no está disponible en tu clave de Gemini. Revisa el ID exacto en /settings.` },
          { status: 404 },
        );
      }
      let detail = "";
      try {
        const errBody = await geminiRes.json() as { error?: { message?: string } };
        if (typeof errBody.error?.message === "string") {
          detail = ` (${errBody.error.message.slice(0, 180)})`;
        }
      } catch {}
      return NextResponse.json(
        { error: `Gemini respondió con error HTTP ${geminiRes.status}${detail}.` },
        { status: 502 },
      );
    }

    const data = await geminiRes.json() as {
      candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
    };
    const text = extractGeminiJsonText(data.candidates?.[0]?.content?.parts);
    if (!text) {
      return NextResponse.json({ error: "Gemini no devolvió texto analizable." }, { status: 502 });
    }

    const validated = portfolioAuditResponseSchema.safeParse(JSON.parse(text));
    if (!validated.success) {
      return NextResponse.json(
        { error: "La respuesta de Gemini no cumplió el esquema esperado para la auditoría de cartera." },
        { status: 502 },
      );
    }

    return NextResponse.json({
      ...validated.data,
      modelUsed: model,
      auditedAt: new Date().toISOString().slice(0, 10),
    });
  } catch {
    return NextResponse.json(
      { error: "No se pudo conectar con la API de Gemini en este momento." },
      { status: 502 },
    );
  }
}
