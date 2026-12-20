export interface EmbeddingProvider {
  readonly modelId: string;
  readonly dimensions: number;
  embedDocuments(texts: string[]): Promise<number[][]>;
  embedQuery(text: string): Promise<number[]>;
}

function fnv1aHash(token: string, seed = 2166136261): number {
  let h = seed >>> 0;
  for (let i = 0; i < token.length; i++) {
    h ^= token.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

function normalizeVector(vec: number[]): number[] {
  let norm = 0;
  for (const v of vec) norm += v * v;
  if (norm === 0) return vec;
  const inv = 1 / Math.sqrt(norm);
  return vec.map((v) => Number((v * inv).toFixed(6)));
}

/**
 * Deterministic, zero-cost local hashing embedding provider (word + bigram projection).
 * Used automatically in offline mode, CI tests, and when no external embedding key is set.
 */
export class LocalHashEmbeddingProvider implements EmbeddingProvider {
  readonly modelId = "local-ngram-v1";
  readonly dimensions = 256;

  private embedOne(text: string): number[] {
    const vec = new Array<number>(this.dimensions).fill(0);
    const tokens = text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim()
      .split(/\s+/)
      .filter((t) => t.length >= 2);

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const h = fnv1aHash(tok);
      const idx = h % this.dimensions;
      const sign = (h & 1) === 0 ? 1 : -1;
      vec[idx] += sign;

      if (i + 1 < tokens.length) {
        const bg = `${tok}_${tokens[i + 1]}`;
        const hb = fnv1aHash(bg, 16777619);
        vec[hb % this.dimensions] += ((hb & 1) === 0 ? 0.6 : -0.6);
      }
    }
    return normalizeVector(vec);
  }

  async embedDocuments(texts: string[]): Promise<number[][]> {
    return texts.map((t) => this.embedOne(t));
  }

  async embedQuery(text: string): Promise<number[]> {
    return this.embedOne(text);
  }
}

/**
 * Official Google Gemini Embedding Provider (`gemini-embedding-001`).
 */
export class GeminiEmbeddingProvider implements EmbeddingProvider {
  readonly modelId = "gemini-embedding-001";
  readonly dimensions = 768;

  constructor(private readonly apiKey: string) {}

  private async embedSingle(text: string): Promise<number[]> {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${this.modelId}:embedContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": this.apiKey,
        },
        signal: AbortSignal.timeout(20_000),
        body: JSON.stringify({
          content: { parts: [{ text: text.slice(0, 6000) }] },
          outputDimensionality: this.dimensions,
        }),
      },
    );
    if (!res.ok) {
      throw new Error(`Gemini embedding HTTP ${res.status}`);
    }
    const json = await res.json() as { embedding?: { values?: number[] } };
    const values = json.embedding?.values;
    if (!Array.isArray(values) || values.length === 0) {
      throw new Error("Empty embedding response");
    }
    return normalizeVector(values);
  }

  async embedDocuments(texts: string[]): Promise<number[][]> {
    const out: number[][] = [];
    const batchSize = 5;
    for (let i = 0; i < texts.length; i += batchSize) {
      const slice = texts.slice(i, i + batchSize);
      const batch = await Promise.all(slice.map((t) => this.embedSingle(t)));
      out.push(...batch);
    }
    return out;
  }

  async embedQuery(text: string): Promise<number[]> {
    return this.embedSingle(text);
  }
}

export function getEmbeddingProvider(): EmbeddingProvider {
  const mode = process.env.RAG_EMBEDDING_PROVIDER?.trim().toLowerCase();
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (mode === "gemini" && apiKey) {
    return new GeminiEmbeddingProvider(apiKey);
  }
  return new LocalHashEmbeddingProvider();
}
