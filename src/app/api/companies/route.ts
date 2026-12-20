import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { CompanyService } from "@/server/services/company-service";

const querySchema = z.string().trim().max(80).default("");

export async function GET(request: NextRequest) {
  const parsed = querySchema.safeParse(request.nextUrl.searchParams.get("q") ?? "");
  if (!parsed.success) {
    return NextResponse.json({ error: "Consulta de búsqueda no válida" }, { status: 400 });
  }
  try {
    return NextResponse.json(await CompanyService.search(parsed.data));
  } catch (error) {
    if (error instanceof Error && error.message.includes("HTTP 429")) {
      return NextResponse.json(
        { error: "Se alcanzó el límite de peticiones de Massive. Espera un minuto e inténtalo de nuevo." },
        { status: 429 },
      );
    }
    return NextResponse.json(
      { error: "No se pudo consultar el proveedor de empresas en este momento." },
      { status: 502 },
    );
  }
}
