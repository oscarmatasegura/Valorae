import { defaultDocumentStore } from "@/server/repositories/local-document-store";
import { PrismaDocumentStore } from "@/server/repositories/prisma-repository";
import type { DocumentStore } from "@/server/repositories/types";

let prismaStoreSingleton: PrismaDocumentStore | null = null;

export function isPostgresDocumentStoreEnabled(): boolean {
  return Boolean(
    process.env.DATABASE_URL?.trim()
    && process.env.USE_POSTGRES_DOCUMENT_STORE?.trim() === "true",
  );
}

/**
 * Repository factory decoupling domain services from storage backend.
 * Defaults to local file/memory store so Valorae stays runnable offline without PostgreSQL.
 */
export function getDocumentStore(): DocumentStore {
  if (isPostgresDocumentStoreEnabled()) {
    if (!prismaStoreSingleton) prismaStoreSingleton = new PrismaDocumentStore();
    return prismaStoreSingleton;
  }
  return defaultDocumentStore;
}
