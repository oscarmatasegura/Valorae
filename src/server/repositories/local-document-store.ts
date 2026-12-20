import { promises as fs } from "node:fs";
import path from "node:path";
import type { DocumentStore, IndexedDocumentMeta, StoredDocumentChunk } from "@/server/repositories/types";

const CACHE_ROOT = path.join(process.cwd(), ".valorae-cache", "rag");

function safeTicker(ticker: string): string {
  return ticker.trim().toUpperCase().replace(/[^A-Z0-9.-]/g, "");
}

function filePathFor(ticker: string): string {
  return path.join(CACHE_ROOT, `${safeTicker(ticker)}.json`);
}

type TickerRagBundle = {
  documents: IndexedDocumentMeta[];
  chunks: StoredDocumentChunk[];
};

export class LocalDocumentStore implements DocumentStore {
  private readonly memory = new Map<string, TickerRagBundle>();

  private async readBundle(ticker: string): Promise<TickerRagBundle> {
    const clean = safeTicker(ticker);
    const cached = this.memory.get(clean);
    if (cached) return cached;

    try {
      const raw = await fs.readFile(filePathFor(clean), "utf8");
      const parsed = JSON.parse(raw) as TickerRagBundle;
      const bundle: TickerRagBundle = {
        documents: Array.isArray(parsed.documents) ? parsed.documents : [],
        chunks: Array.isArray(parsed.chunks) ? parsed.chunks : [],
      };
      this.memory.set(clean, bundle);
      return bundle;
    } catch {
      return { documents: [], chunks: [] };
    }
  }

  private async writeBundle(ticker: string, bundle: TickerRagBundle): Promise<void> {
    const clean = safeTicker(ticker);
    this.memory.set(clean, bundle);
    try {
      await fs.mkdir(CACHE_ROOT, { recursive: true });
      await fs.writeFile(filePathFor(clean), JSON.stringify(bundle), "utf8");
    } catch {
      // Serverless read-only filesystems fall back gracefully to in-memory cache.
    }
  }

  async listDocuments(ticker?: string): Promise<IndexedDocumentMeta[]> {
    if (ticker) {
      return (await this.readBundle(ticker)).documents;
    }
    try {
      const files = await fs.readdir(CACHE_ROOT);
      const all: IndexedDocumentMeta[] = [];
      for (const f of files) {
        if (!f.endsWith(".json")) continue;
        const b = await this.readBundle(f.slice(0, -5));
        all.push(...b.documents);
      }
      return all.sort((a, b) => b.filingDate.localeCompare(a.filingDate));
    } catch {
      const all: IndexedDocumentMeta[] = [];
      for (const b of this.memory.values()) all.push(...b.documents);
      return all.sort((a, b) => b.filingDate.localeCompare(a.filingDate));
    }
  }

  async hasAccession(ticker: string, accessionNumber: string): Promise<boolean> {
    const bundle = await this.readBundle(ticker);
    return bundle.documents.some((d) => d.accessionNumber === accessionNumber);
  }

  async saveDocumentWithChunks(meta: IndexedDocumentMeta, chunks: StoredDocumentChunk[]): Promise<void> {
    const bundle = await this.readBundle(meta.ticker);
    const documents = [
      ...bundle.documents.filter((d) => d.accessionNumber !== meta.accessionNumber),
      meta,
    ].sort((a, b) => b.filingDate.localeCompare(a.filingDate));
    const keptChunks = bundle.chunks.filter((c) => c.accessionNumber !== meta.accessionNumber);
    await this.writeBundle(meta.ticker, {
      documents,
      chunks: [...keptChunks, ...chunks],
    });
  }

  async getChunks(ticker?: string): Promise<StoredDocumentChunk[]> {
    if (ticker) {
      return (await this.readBundle(ticker)).chunks;
    }
    const docs = await this.listDocuments();
    const tickers = [...new Set(docs.map((d) => d.ticker))];
    const all: StoredDocumentChunk[] = [];
    for (const t of tickers) {
      all.push(...(await this.readBundle(t)).chunks);
    }
    return all;
  }
}

export const defaultDocumentStore = new LocalDocumentStore();
