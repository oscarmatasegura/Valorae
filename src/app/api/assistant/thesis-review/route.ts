import { NextRequest, NextResponse } from "next/server";
import { CompanyService } from "@/server/services/company-service";
import { analyzeCompany } from "@/lib/financial/insights";
import {
  buildFinancialDossier,
  buildThesisAuditPrompt,
  extractGeminiJsonText,
  GEMINI_RESPONSE_JSON_SCHEMA,
  thesisAuditRequestSchema,
  thesisAuditResponseSchema,
} from "@/lib/ai/thesis-audit";
import { checkAiRateLimit, extractClientIp } from "@/lib/server/rate-limit";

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

  const parsed = thesisAuditRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Datos de tesis no válidos" },
      { status: 400 },
    );
  }

  const { ticker, thesis, fairValue, tone } = parsed.data;
  const model = parsed.data.model?.trim() || process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

  const dataset = await CompanyService.get(ticker);
  if (!dataset) {
    return NextResponse.json({ error: `Empresa ${ticker} no encontrada` }, { status: 404 });
  }

  const analysis = analyzeCompany(dataset);
  const dossier = buildFinancialDossier(dataset, analysis, fairValue);
  const prompt = buildThesisAuditPrompt(dossier, thesis, tone);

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
          responseSchema: GEMINI_RESPONSE_JSON_SCHEMA,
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

    const validated = thesisAuditResponseSchema.safeParse(JSON.parse(text));
    if (!validated.success) {
      return NextResponse.json(
        { error: "La respuesta de Gemini no cumplió el esquema esperado." },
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
