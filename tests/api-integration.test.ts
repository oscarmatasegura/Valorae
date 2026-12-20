import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));

import { GET as getHealth } from "@/app/api/health/route";
import { GET as getObservability } from "@/app/api/observability/summary/route";
import { GET as getEvalRuns } from "@/app/api/eval/runs/route";
import { POST as evaluateThesis } from "@/app/api/thesis/evaluate/route";
import { POST as proposeConditions } from "@/app/api/thesis/propose-conditions/route";
import { PrismaDocumentStore } from "@/server/repositories/prisma-repository";
import { getEnvHealthReport } from "@/lib/server/env";

describe("API integration & Prisma repository adapter", () => {
  it("exposes /api/health without leaking secrets", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    const prevDb = process.env.DATABASE_URL;
    process.env.GEMINI_API_KEY = "super-secret-test-key";
    process.env.DATABASE_URL = "postgresql://user:super-secret-pw@localhost:5432/vericap";

    try {
      const report = getEnvHealthReport();
      expect(report.aiConfigured).toBe(true);
      expect(report.postgresConfigured).toBe(true);

      const res = await getHealth();
      expect(res.status).toBe(200);
      const raw = await res.text();
      expect(raw).not.toContain("super-secret-test-key");
      expect(raw).not.toContain("super-secret-pw");
      const json = JSON.parse(raw) as { status: string };
      expect(json.status).toBe("ok");
    } finally {
      process.env.GEMINI_API_KEY = prevKey;
      process.env.DATABASE_URL = prevDb;
    }
  });

  it("exposes /api/observability/summary and /api/eval/runs", async () => {
    const obsRes = await getObservability();
    expect(obsRes.status).toBe(200);
    const obsJson = await obsRes.json() as { totalExecutions: number };
    expect(typeof obsJson.totalExecutions).toBe("number");

    const evalRes = await getEvalRuns();
    expect(evalRes.status).toBe(200);
    const evalJson = await evalRes.json() as { dataset: { total: number } };
    expect(evalJson.dataset.total).toBeGreaterThanOrEqual(100);
  });

  it("evaluates thesis conditions deterministically via POST /api/thesis/evaluate", async () => {
    const req = new NextRequest("http://localhost:3000/api/thesis/evaluate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ticker: "NOVA",
        conditions: [
          {
            id: "c-int-1",
            metric: "roicMedian5y",
            label: "ROIC mediana 5A",
            operator: "gte",
            threshold: 0.05,
            unit: "pct",
            severity: "alta",
            active: true,
          },
        ],
      }),
    });
    const res = await evaluateThesis(req);
    expect(res.status).toBe(200);
    const json = await res.json() as { ticker: string; overallStatus: string };
    expect(json.ticker).toBe("NOVA");
    expect(["saludable", "en_vigilancia"]).toContain(json.overallStatus);
  });

  it("returns requiresApproval=true from POST /api/thesis/propose-conditions", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const req = new NextRequest("http://localhost:3000/api/thesis/propose-conditions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticker: "NOVA",
          redLines: "Margen FCF < 22% o margen operativo < 18%",
          summary: "SaaS rentable",
        }),
      });
      const res = await proposeConditions(req);
      expect(res.status).toBe(200);
      const json = await res.json() as { requiresApproval: boolean; proposals: { active: boolean }[] };
      expect(json.requiresApproval).toBe(true);
      expect(json.proposals.length).toBeGreaterThanOrEqual(1);
      expect(json.proposals.every((p) => p.active === false)).toBe(true);
    } finally {
      if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
    }
  });

  it("persists and retrieves documents through PrismaDocumentStore with mocked PrismaClient", async () => {
    const docs: Map<string, Record<string, unknown>> = new Map();
    const chunks: Record<string, unknown>[] = [];

    const mockPrisma = {
      financialDocument: {
        findMany: async () => [...docs.values()] as never[],
        findFirst: async (args: unknown) => {
          const w = (args as { where: { ticker: string; accessionNumber: string } }).where;
          const found = [...docs.values()].find((d) => d.ticker === w.ticker && d.accessionNumber === w.accessionNumber);
          return found ? { id: String(found.id) } : null;
        },
        upsert: async (args: unknown) => {
          const a = args as { where: { id: string }; create: Record<string, unknown>; update: Record<string, unknown> };
          const prev = docs.get(a.where.id);
          docs.set(a.where.id, prev ? { ...prev, ...a.update } : a.create);
          return { id: a.where.id };
        },
      },
      documentChunk: {
        deleteMany: async () => {
          chunks.length = 0;
          return { count: 0 };
        },
        createMany: async (args: unknown) => {
          const data = (args as { data: Record<string, unknown>[] }).data;
          chunks.push(...data);
          return { count: data.length };
        },
        findMany: async () => chunks as never[],
      },
    };

    const store = new PrismaDocumentStore(mockPrisma);
    expect(await store.hasAccession("NVDA", "0001-26-000001")).toBe(false);

    await store.saveDocumentWithChunks(
      {
        id: "doc:NVDA:0001-26-000001",
        ticker: "NVDA",
        cik: "0001045810",
        formType: "10-Q",
        accessionNumber: "0001-26-000001",
        filingDate: "2026-12-09",
        fiscalYear: 2026,
        sourceUrl: "https://www.sec.gov/test",
        parserVersion: "v2.0",
        chunkCount: 1,
        embeddingModel: "local-ngram-v1",
        indexedAt: "2026-12-20T00:00:00.000Z",
      },
      [
        {
          id: "chunk:1",
          ticker: "NVDA",
          documentId: "doc:NVDA:0001-26-000001",
          accessionNumber: "0001-26-000001",
          formType: "10-Q",
          filingDate: "2026-12-09",
          fiscalYear: 2026,
          section: "Risk Factors",
          subsection: null,
          chunkIndex: 0,
          content: "Supply chain risk",
          isTable: false,
          sourceUrl: "https://www.sec.gov/test",
          parserVersion: "v2.0",
          embeddingModel: "local-ngram-v1",
          embedding: [0.1, 0.2],
        },
      ],
    );

    expect(await store.hasAccession("NVDA", "0001-26-000001")).toBe(true);
    const list = await store.listDocuments("NVDA");
    expect(list).toHaveLength(1);
    const loadedChunks = await store.getChunks("NVDA");
    expect(loadedChunks).toHaveLength(1);
    expect(loadedChunks[0].embedding).toEqual([0.1, 0.2]);
  });
});
