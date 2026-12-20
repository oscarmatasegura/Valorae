export type IndexedDocumentMeta = {
  id: string;
  ticker: string;
  cik: string | null;
  formType: string;
  accessionNumber: string;
  filingDate: string;
  fiscalYear: number | null;
  sourceUrl: string;
  parserVersion: string;
  chunkCount: number;
  embeddingModel: string;
  indexedAt: string;
};

export type StoredDocumentChunk = {
  id: string;
  ticker: string;
  documentId: string;
  accessionNumber: string;
  formType: string;
  filingDate: string;
  fiscalYear: number | null;
  section: string;
  subsection: string | null;
  chunkIndex: number;
  content: string;
  isTable: boolean;
  sourceUrl: string;
  parserVersion: string;
  embeddingModel: string;
  embedding: number[];
};

export interface DocumentStore {
  listDocuments(ticker?: string): Promise<IndexedDocumentMeta[]>;
  hasAccession(ticker: string, accessionNumber: string): Promise<boolean>;
  saveDocumentWithChunks(meta: IndexedDocumentMeta, chunks: StoredDocumentChunk[]): Promise<void>;
  getChunks(ticker?: string): Promise<StoredDocumentChunk[]>;
}
