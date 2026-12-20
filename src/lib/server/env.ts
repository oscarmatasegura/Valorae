import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.string().optional(),
  FINANCIAL_DATA_PROVIDER: z.enum(["free", "massive", "mock"]).optional(),
  FINANCIAL_DATA_API_KEY: z.string().optional(),
  SEC_USER_AGENT: z.string().optional(),
  DATABASE_URL: z.string().optional(),
  USE_POSTGRES_DOCUMENT_STORE: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().optional(),
  RAG_EMBEDDING_PROVIDER: z.enum(["local", "gemini"]).optional(),
  AI_RATE_LIMIT_PER_HOUR: z.string().optional(),
  AI_DAILY_GLOBAL_LIMIT: z.string().optional(),
  ENABLE_EVAL_LAB: z.string().optional(),
});

export type EnvHealthReport = {
  nodeEnv: string;
  provider: "free" | "massive" | "mock";
  documentStoreMode: "postgres" | "local_file_memory";
  embeddingProvider: "local" | "gemini";
  aiConfigured: boolean;
  postgresConfigured: boolean;
  secUserAgentConfigured: boolean;
  evalLabAllowed: boolean;
  warnings: string[];
};

/**
 * Safe environment diagnostics — NEVER exposes secret values or connection strings.
 */
export function getEnvHealthReport(rawEnv: NodeJS.ProcessEnv = process.env): EnvHealthReport {
  const parsed = envSchema.safeParse(rawEnv);
  const env = parsed.success ? parsed.data : {};

  const nodeEnv = env.NODE_ENV ?? "development";
  const provider = env.FINANCIAL_DATA_PROVIDER ?? "free";
  const aiConfigured = Boolean(env.GEMINI_API_KEY?.trim());
  const postgresConfigured = Boolean(env.DATABASE_URL?.trim());
  const usePostgres = postgresConfigured && env.USE_POSTGRES_DOCUMENT_STORE?.trim() === "true";
  const secUserAgentConfigured = Boolean(
    env.SEC_USER_AGENT?.trim() && !env.SEC_USER_AGENT.includes("your-email@example.com"),
  );
  const embeddingProvider = env.RAG_EMBEDDING_PROVIDER === "gemini" && aiConfigured ? "gemini" : "local";
  const evalLabAllowed = nodeEnv !== "production" || env.ENABLE_EVAL_LAB?.trim() === "true";

  const warnings: string[] = [];
  if (provider === "free" && !secUserAgentConfigured) {
    warnings.push("Configura SEC_USER_AGENT con un nombre de app y contacto válido antes de indexar masivamente SEC EDGAR.");
  }
  if (provider === "massive" && !env.FINANCIAL_DATA_API_KEY?.trim()) {
    warnings.push("FINANCIAL_DATA_PROVIDER=massive requiere FINANCIAL_DATA_API_KEY.");
  }
  if (!aiConfigured) {
    warnings.push("GEMINI_API_KEY no configurada: VeriCap opera en modo determinista/RAG local sin LLM.");
  }
  if (env.USE_POSTGRES_DOCUMENT_STORE?.trim() === "true" && !postgresConfigured) {
    warnings.push("USE_POSTGRES_DOCUMENT_STORE=true pero falta DATABASE_URL; se usa caché local.");
  }

  return {
    nodeEnv,
    provider,
    documentStoreMode: usePostgres ? "postgres" : "local_file_memory",
    embeddingProvider,
    aiConfigured,
    postgresConfigured,
    secUserAgentConfigured,
    evalLabAllowed,
    warnings,
  };
}
