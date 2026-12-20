import type { DocumentStore, IndexedDocumentMeta, StoredDocumentChunk } from "@/server/repositories/types";

type MinimalPrismaClient = {
  financialDocument: {
    findMany: (args?: unknown) => Promise<{
      id: string;
      ticker: string;
      cik: string | null;
      formType: string;
      accessionNumber: string;
      filingDate: Date;
      fiscalYear: number | null;
      sourceUrl: string;
      parserVersion: string;
      chunkCount: number;
      embeddingModel: string;
      indexedAt: Date;
    }[]>;
    findFirst: (args: unknown) => Promise<{ id: string } | null>;
    upsert: (args: unknown) => Promise<{ id: string }>;
  };
  documentChunk: {
    deleteMany: (args: unknown) => Promise<unknown>;
    createMany: (args: unknown) => Promise<unknown>;
    findMany: (args?: unknown) => Promise<{
      id: string;
      ticker: string;
      documentId: string;
      accessionNumber: string;
      formType: string;
      filingDate: Date;
      fiscalYear: number | null;
      section: string;
      subsection: string | null;
      chunkIndex: number;
      content: string;
      isTable: boolean;
      sourceUrl: string;
      parserVersion: string;
      embeddingModel: string;
      embeddingJson: unknown;
    }[]>;
  };
};

let cachedClient: MinimalPrismaClient | null = null;

async function getLazyPrismaClient(): Promise<MinimalPrismaClient> {
  if (cachedClient) return cachedClient;
  // Lazy dynamic import keeps Prisma strictly server-side and optional for offline/demo builds.
  const prismaModule = await import("@prisma/client") as unknown as {
    PrismaClient: new () => MinimalPrismaClient;
  };
  cachedClient = new prismaModule.PrismaClient();
  return cachedClient;
}

/**
 * PostgreSQL-backed DocumentStore adapter using Prisma 7.
 * Activated only when DATABASE_URL is configured and USE_POSTGRES_DOCUMENT_STORE="true".
 */
export class PrismaDocumentStore implements DocumentStore {
  constructor(private readonly clientOverride?: MinimalPrismaClient) {}

  private async db(): Promise<MinimalPrismaClient> {
    return this.clientOverride ?? await getLazyPrismaClient();
  }

  async listDocuments(ticker?: string): Promise<IndexedDocumentMeta[]> {
    const db = await this.db();
    const rows = await db.financialDocument.findMany({
      where: ticker ? { ticker: ticker.trim().toUpperCase() } : undefined,
      orderBy: { filingDate: "desc" },
    });
    return rows.map((r) => ({
      id: r.id,
      ticker: r.ticker,
      cik: r.cik,
      formType: r.formType,
      accessionNumber: r.accessionNumber,
      filingDate: r.filingDate.toISOString().slice(0, 10),
      fiscalYear: r.fiscalYear,
      sourceUrl: r.sourceUrl,
      parserVersion: r.parserVersion,
      chunkCount: r.chunkCount,
      embeddingModel: r.embeddingModel,
      indexedAt: r.indexedAt.toISOString(),
    }));
  }

  async hasAccession(ticker: string, accessionNumber: string): Promise<boolean> {
    const db = await this.db();
    const row = await db.financialDocument.findFirst({
      where: {
        ticker: ticker.trim().toUpperCase(),
        accessionNumber,
      },
      select: { id: true },
    });
    return Boolean(row);
  }

  async saveDocumentWithChunks(meta: IndexedDocumentMeta, chunks: StoredDocumentChunk[]): Promise<void> {
    const db = await this.db();
    const cleanTicker = meta.ticker.trim().toUpperCase();
    await db.financialDocument.upsert({
      where: { id: meta.id },
      update: {
        chunkCount: chunks.length,
        embeddingModel: meta.embeddingModel,
        parserVersion: meta.parserVersion,
        indexedAt: new Date(meta.indexedAt),
      },
      create: {
        id: meta.id,
        ticker: cleanTicker,
        cik: meta.cik,
        formType: meta.formType,
        accessionNumber: meta.accessionNumber,
        filingDate: new Date(meta.filingDate),
        fiscalYear: meta.fiscalYear,
        sourceUrl: meta.sourceUrl,
        parserVersion: meta.parserVersion,
        chunkCount: chunks.length,
        embeddingModel: meta.embeddingModel,
        indexedAt: new Date(meta.indexedAt),
      },
    });

    await db.documentChunk.deleteMany({
      where: { documentId: meta.id },
    });

    if (chunks.length > 0) {
      await db.documentChunk.createMany({
        data: chunks.map((c) => ({
          id: c.id,
          ticker: cleanTicker,
          documentId: meta.id,
          accessionNumber: c.accessionNumber,
          formType: c.formType,
          filingDate: new Date(c.filingDate),
          fiscalYear: c.fiscalYear,
          section: c.section,
          subsection: c.subsection,
          chunkIndex: c.chunkIndex,
          content: c.content,
          isTable: c.isTable,
          sourceUrl: c.sourceUrl,
          parserVersion: c.parserVersion,
          embeddingModel: c.embeddingModel,
          embeddingJson: c.embedding,
        })),
      });
    }
  }

  async getChunks(ticker?: string): Promise<StoredDocumentChunk[]> {
    const db = await this.db();
    const rows = await db.documentChunk.findMany({
      where: ticker ? { ticker: ticker.trim().toUpperCase() } : undefined,
      orderBy: [{ filingDate: "desc" }, { chunkIndex: "asc" }],
    });
    return rows.map((r) => ({
      id: r.id,
      ticker: r.ticker,
      documentId: r.documentId,
      accessionNumber: r.accessionNumber,
      formType: r.formType,
      filingDate: r.filingDate.toISOString().slice(0, 10),
      fiscalYear: r.fiscalYear,
      section: r.section,
      subsection: r.subsection,
      chunkIndex: r.chunkIndex,
      content: r.content,
      isTable: r.isTable,
      sourceUrl: r.sourceUrl,
      parserVersion: r.parserVersion,
      embeddingModel: r.embeddingModel,
      embedding: Array.isArray(r.embeddingJson) ? r.embeddingJson.map(Number) : [],
    }));
  }
}
