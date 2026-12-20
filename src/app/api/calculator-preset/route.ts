import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCalculatorPreset } from "@/server/services/calculator-preset-service";

const requestSchema = z.object({
  ticker: z.string().trim().toUpperCase().regex(/^[A-Z0-9.-]{1,15}$/),
  mode: z.enum(["eps", "fcf"]),
});

export async function GET(request: NextRequest) {
  const parsed = requestSchema.safeParse({
    ticker: request.nextUrl.searchParams.get("ticker"),
    mode: request.nextUrl.searchParams.get("mode"),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Ticker o modo de calculadora no válido" }, { status: 400 });
  }

  try {
    const preset = await getCalculatorPreset(parsed.data.ticker, parsed.data.mode);
    if (!preset) {
      return NextResponse.json({ error: "Empresa no encontrada en el proveedor" }, { status: 404 });
    }
    return NextResponse.json(preset);
  } catch (error) {
    if (error instanceof Error && error.message.includes("HTTP 429")) {
      return NextResponse.json(
        { error: "Se alcanzó el límite del plan gratuito de Massive. Espera un minuto y reintenta." },
        { status: 429 },
      );
    }
    return NextResponse.json(
      { error: "No se pudieron cargar los datos de la empresa en este momento" },
      { status: 502 },
    );
  }
}
