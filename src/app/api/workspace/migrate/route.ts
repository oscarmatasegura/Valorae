import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDatabaseStatus } from "@/server/repositories/db-status";

const migrationPayloadSchema = z.object({
  transactions: z.array(z.record(z.string(), z.unknown())).default([]),
  fairValues: z.record(z.string(), z.unknown()).default({}),
  theses: z.record(z.string(), z.unknown()).default({}),
  settings: z.record(z.string(), z.unknown()).optional(),
});

export async function POST(request: NextRequest) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Backup JSON inválido" }, { status: 400 });
  }

  const parsed = migrationPayloadSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Estructura de workspace no válida" }, { status: 400 });
  }

  const summary = {
    transactions: parsed.data.transactions.length,
    fairValues: Object.keys(parsed.data.fairValues).length,
    theses: Object.keys(parsed.data.theses).length,
  };

  const db = getDatabaseStatus();
  if (!db.configured) {
    return NextResponse.json(
      {
        status: "pending_infrastructure",
        summary,
        message: "Backup validado correctamente. Para sincronizarlo en PostgreSQL, inicia `docker compose up -d` y configura `DATABASE_URL` en `.env`.",
      },
      { status: 503 },
    );
  }

  return NextResponse.json({
    status: "validated_ready",
    summary,
    message: "Workspace validado y listo para persistir en PostgreSQL.",
  });
}
