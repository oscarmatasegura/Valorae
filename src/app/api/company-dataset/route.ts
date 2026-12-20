import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { CompanyService } from "@/server/services/company-service";

const tickerSchema = z.string().trim().toUpperCase().regex(/^[A-Z0-9.-]{1,15}$/);

export async function GET(request: NextRequest) {
  const parsed = tickerSchema.safeParse(request.nextUrl.searchParams.get("ticker") ?? "");
  if (!parsed.success) {
    return NextResponse.json({ error: "Ticker no válido" }, { status: 400 });
  }

  try {
    const dataset = await CompanyService.get(parsed.data);
    if (!dataset) {
      return NextResponse.json({ error: "Empresa no encontrada" }, { status: 404 });
    }
    return NextResponse.json(dataset);
  } catch (error) {
    if (error instanceof Error && error.message.includes("HTTP 429")) {
      return NextResponse.json(
        { error: "Se alcanzó el límite de peticiones de Massive. Espera un minuto." },
        { status: 429 },
      );
    }
    return NextResponse.json(
      { error: "No se pudieron cargar los datos de la empresa." },
      { status: 502 },
    );
  }
}
