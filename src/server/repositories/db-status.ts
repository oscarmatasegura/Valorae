export type DatabaseStatus = {
  configured: boolean;
  mode: "postgres_configured" | "local_first_fallback";
  note: string;
};

export function getDatabaseStatus(): DatabaseStatus {
  const url = process.env.DATABASE_URL?.trim();
  const isPlaceholder = !url || url.includes("localhost:5432") && process.env.VERCEL === "1";
  if (!url || isPlaceholder) {
    return {
      configured: false,
      mode: "local_first_fallback",
      note: "Sin PostgreSQL configurado: la app opera en modo local-first (localStorage + caché RAG local). Usa docker-compose.yml para activar PostgreSQL + pgvector.",
    };
  }
  return {
    configured: true,
    mode: "postgres_configured",
    note: "DATABASE_URL detectada para persistencia PostgreSQL + Prisma 7.",
  };
}
