import { z } from "zod";
import { calculateCashFlowBases, type CashFlowBasis } from "@/lib/financial/cashflow";
import { calculateDcf, calculateReverseDcf } from "@/lib/financial/dcf";
import { analyzeCompany } from "@/lib/financial/insights";
import {
  fcfMargin,
  grossMargin,
  netDebt,
  operatingMargin,
  returnOnEquity,
  returnOnInvestedCapital,
} from "@/lib/financial/metrics";
import { calculateReturnScenario } from "@/lib/financial/returns";
import { buildValuationHistory } from "@/lib/financial/valuation-history";
import { searchCompanyDocuments } from "@/lib/rag/index-service";
import { buildCompanyEvidenceRegistry } from "@/lib/trust/evidence";
import { CompanyService } from "@/server/services/company-service";

export type AgentToolDefinition = {
  name: string;
  description: string;
  readOnly: true;
  schema: z.ZodTypeAny;
  jsonSchema: {
    type: "OBJECT";
    properties: Record<string, {
      type: string;
      description: string;
      items?: {
        type: string;
        properties?: Record<string, { type: string; description?: string }>;
        required?: string[];
      };
    }>;
    required?: string[];
  };
  execute: (args: unknown) => Promise<unknown>;
};

export type ToolExecutionRecord = {
  tool: string;
  args: Record<string, unknown>;
  ok: boolean;
  latencyMs: number;
  summary: string;
  source: string;
  result: unknown;
};

const tickerArg = z.string().trim().toUpperCase().regex(/^[A-Z0-9.-]{1,15}$/);

export const AGENT_TOOL_LIST: AgentToolDefinition[] = [
  {
    name: "searchCompanies",
    description: "Busca empresas por ticker o nombre en SEC EDGAR y modo demo.",
    readOnly: true,
    schema: z.object({ query: z.string().max(60) }),
    jsonSchema: {
      type: "OBJECT",
      properties: { query: { type: "STRING", description: "Texto de búsqueda" } },
      required: ["query"],
    },
    execute: async (raw) => {
      const { query } = z.object({ query: z.string().max(60) }).parse(raw);
      return await CompanyService.search(query);
    },
  },
  {
    name: "getCompanyOverview",
    description: "Obtiene perfil, precio, market cap, EV, arquetipo y scores deterministas.",
    readOnly: true,
    schema: z.object({ ticker: tickerArg }),
    jsonSchema: {
      type: "OBJECT",
      properties: { ticker: { type: "STRING", description: "Ticker bursátil (ej. GOOGL)" } },
      required: ["ticker"],
    },
    execute: async (raw) => {
      const { ticker } = z.object({ ticker: tickerArg }).parse(raw);
      const ds = await CompanyService.get(ticker);
      if (!ds) return { error: `Empresa ${ticker} no encontrada` };
      const analysis = analyzeCompany(ds);
      return {
        ticker: ds.profile.ticker,
        name: ds.profile.name,
        sector: ds.profile.sector,
        price: ds.profile.price,
        currency: ds.profile.currency,
        marketCap: ds.profile.marketCap,
        enterpriseValue: ds.profile.enterpriseValue,
        archetype: analysis.archetype.label,
        qualityScore: analysis.healthScore.total,
        valuationScore: analysis.valuationScore.total,
      };
    },
  },
  {
    name: "getFinancialStatements",
    description: "Devuelve los últimos periodos anuales y/o trimestrales normalizados.",
    readOnly: true,
    schema: z.object({
      ticker: tickerArg,
      period: z.enum(["annual", "quarterly"]).default("annual"),
      limit: z.number().int().min(1).max(10).default(5),
    }),
    jsonSchema: {
      type: "OBJECT",
      properties: {
        ticker: { type: "STRING", description: "Ticker" },
        period: { type: "STRING", description: "annual o quarterly" },
        limit: { type: "INTEGER", description: "Número de periodos" },
      },
      required: ["ticker"],
    },
    execute: async (raw) => {
      const args = z.object({
        ticker: tickerArg,
        period: z.enum(["annual", "quarterly"]).default("annual"),
        limit: z.number().int().min(1).max(10).default(5),
      }).parse(raw);
      const ds = await CompanyService.get(args.ticker);
      if (!ds) return { error: `Empresa ${args.ticker} no encontrada` };
      const list = args.period === "quarterly" ? ds.quarterly : ds.annual;
      return { ticker: ds.profile.ticker, period: args.period, rows: list.slice(-args.limit) };
    },
  },
  {
    name: "getFinancialMetrics",
    description: "Calcula márgenes, ROIC, ROE, deuda neta, CAGR y múltiplos deterministas.",
    readOnly: true,
    schema: z.object({ ticker: tickerArg }),
    jsonSchema: {
      type: "OBJECT",
      properties: { ticker: { type: "STRING", description: "Ticker" } },
      required: ["ticker"],
    },
    execute: async (raw) => {
      const { ticker } = z.object({ ticker: tickerArg }).parse(raw);
      const ds = await CompanyService.get(ticker);
      if (!ds) return { error: `Empresa ${ticker} no encontrada` };
      const a = analyzeCompany(ds);
      const latest = ds.ttm ?? ds.annual.at(-1);
      return {
        ticker,
        period: latest?.label ?? null,
        grossMargin: latest ? grossMargin(latest) : null,
        operatingMargin: latest ? operatingMargin(latest) : null,
        fcfMargin: latest ? fcfMargin(latest) : null,
        roic: latest ? returnOnInvestedCapital(latest) : null,
        roicMedian5y: a.metrics.roicMedian5y,
        roe: latest ? returnOnEquity(latest) : null,
        netDebtM: latest ? netDebt(latest) : null,
        revenueCagr3y: a.metrics.revenueCagr3y,
        fcfCagr3y: a.metrics.fcfCagr3y,
        epsCagr3y: a.metrics.epsCagr3y,
        pe: a.metrics.pe,
        evEbit: a.metrics.evEbit,
        fcfYieldEv: a.metrics.fcfYieldEv,
        qualityScore: a.healthScore.total,
        valuationScore: a.valuationScore.total,
      };
    },
  },
  {
    name: "getHistoricalValuation",
    description: "Devuelve bandas históricas point-in-time de P/E, P/FCF y EV/EBIT con metadatos de precisión.",
    readOnly: true,
    schema: z.object({ ticker: tickerArg }),
    jsonSchema: {
      type: "OBJECT",
      properties: { ticker: { type: "STRING", description: "Ticker" } },
      required: ["ticker"],
    },
    execute: async (raw) => {
      const { ticker } = z.object({ ticker: tickerArg }).parse(raw);
      const ds = await CompanyService.get(ticker);
      if (!ds) return { error: `Empresa ${ticker} no encontrada` };
      const h = buildValuationHistory(ds);
      return { ticker, metadata: h.metadata, stats: h.stats, pointCount: h.points.length };
    },
  },
  {
    name: "getAnalystEstimates",
    description: "Obtiene consenso Forward P/E (FY1/FY2/NTM), revisiones a 30d/90d y precio objetivo.",
    readOnly: true,
    schema: z.object({ ticker: tickerArg }),
    jsonSchema: {
      type: "OBJECT",
      properties: { ticker: { type: "STRING", description: "Ticker" } },
      required: ["ticker"],
    },
    execute: async (raw) => {
      const { ticker } = z.object({ ticker: tickerArg }).parse(raw);
      const ds = await CompanyService.get(ticker);
      if (!ds) return { error: `Empresa ${ticker} no encontrada` };
      return { ticker, consensus: ds.consensus ?? null };
    },
  },
  {
    name: "calculateDCF",
    description: "Ejecuta un modelo DCF determinista (Decimal.js) con WACC y crecimiento terminal. En modo 'auto' usa Owner Earnings (OCF - D&A) o FCF normalizado cuando hay Growth CapEx elevado con alto ROIC, devolviendo también la comparativa con FCF reportado.",
    readOnly: true,
    schema: z.object({
      ticker: tickerArg,
      wacc: z.number().min(0.04).max(0.25).default(0.1),
      terminalGrowth: z.number().min(0).max(0.06).default(0.03),
      growthRate: z.number().min(-0.3).max(0.8).default(0.12),
      years: z.number().int().min(3).max(10).default(5),
      cashFlowBasis: z.enum(["auto", "reported", "owner_earnings", "normalized_fcf"]).default("auto"),
    }),
    jsonSchema: {
      type: "OBJECT",
      properties: {
        ticker: { type: "STRING", description: "Ticker" },
        wacc: { type: "NUMBER", description: "Tasa descuento decimal (0.10 = 10%)" },
        terminalGrowth: { type: "NUMBER", description: "Crecimiento terminal decimal" },
        growthRate: { type: "NUMBER", description: "Crecimiento anual FCF decimal" },
        years: { type: "INTEGER", description: "Años de proyección" },
        cashFlowBasis: { type: "STRING", description: "auto | reported | owner_earnings | normalized_fcf" },
      },
      required: ["ticker"],
    },
    execute: async (raw) => {
      const args = z.object({
        ticker: tickerArg,
        wacc: z.number().min(0.04).max(0.25).default(0.1),
        terminalGrowth: z.number().min(0).max(0.06).default(0.03),
        growthRate: z.number().min(-0.3).max(0.8).default(0.12),
        years: z.number().int().min(3).max(10).default(5),
        cashFlowBasis: z.enum(["auto", "reported", "owner_earnings", "normalized_fcf"]).default("auto"),
      }).parse(raw);
      const ds = await CompanyService.get(args.ticker);
      if (!ds) return { error: `Empresa ${args.ticker} no encontrada` };
      const bases = calculateCashFlowBases(ds);
      const p = bases.period;
      if (!p || !p.dilutedShares || p.dilutedShares <= 0) {
        return { ticker: args.ticker, error: "Acciones diluidas no disponibles para DCF." };
      }

      const pickFlow = (basis: CashFlowBasis): { basis: CashFlowBasis; value: number | null } => {
        if (basis === "owner_earnings" && bases.ownerEarningsM !== null && bases.ownerEarningsM > 0) {
          return { basis: "owner_earnings", value: bases.ownerEarningsM };
        }
        if (basis === "normalized_fcf" && bases.normalizedFcfM !== null && bases.normalizedFcfM > 0) {
          return { basis: "normalized_fcf", value: bases.normalizedFcfM };
        }
        return { basis: "reported", value: bases.reportedFcfM };
      };

      const chosen = args.cashFlowBasis === "auto"
        ? pickFlow(bases.recommendedBasis)
        : pickFlow(args.cashFlowBasis);
      if (chosen.value === null || chosen.value <= 0) {
        return { ticker: args.ticker, error: "Flujo de caja base positivo no disponible para DCF." };
      }

      const res = calculateDcf({
        baseFcf: chosen.value,
        annualGrowthRates: Array.from({ length: args.years }, () => args.growthRate),
        wacc: args.wacc,
        terminalGrowth: args.terminalGrowth,
        debt: p.totalDebt ?? 0,
        cash: p.cash ?? 0,
        dilutedShares: p.dilutedShares,
        marginOfSafety: 0.2,
        currentPrice: ds.profile.price,
      });

      const reportedRes =
        chosen.basis !== "reported" && bases.reportedFcfM !== null && bases.reportedFcfM > 0
          ? calculateDcf({
              baseFcf: bases.reportedFcfM,
              annualGrowthRates: Array.from({ length: args.years }, () => args.growthRate),
              wacc: args.wacc,
              terminalGrowth: args.terminalGrowth,
              debt: p.totalDebt ?? 0,
              cash: p.cash ?? 0,
              dilutedShares: p.dilutedShares,
              marginOfSafety: 0.2,
              currentPrice: ds.profile.price,
            })
          : null;

      return {
        ticker: args.ticker,
        currentPrice: ds.profile.price,
        cashFlowBasisUsed: chosen.basis,
        baseFcfM: chosen.value,
        baseCashFlowM: chosen.value,
        reportedFcfM: bases.reportedFcfM,
        ownerEarningsM: bases.ownerEarningsM,
        normalizedFcfM: bases.normalizedFcfM,
        capexToOcf: bases.capexToOcf,
        isHighRoicReinvestment: bases.isHighRoicReinvestment,
        period: p.label,
        fairValuePerShare: Number(res.fairValuePerShare.toFixed(2)),
        reportedFcfFairValuePerShare: reportedRes ? Number(reportedRes.fairValuePerShare.toFixed(2)) : null,
        buyPrice20MoS: Number(res.buyPrice.toFixed(2)),
        impliedUpside: res.impliedUpside,
      };
    },
  },
  {
    name: "calculateReverseDCF",
    description: "Calcula el crecimiento anual implícito en el precio actual mediante bisección determinista. En modo 'auto' usa Owner Earnings (OCF - D&A) o FCF normalizado cuando hay Growth CapEx elevado con alto ROIC, devolviendo también la comparativa con FCF reportado.",
    readOnly: true,
    schema: z.object({
      ticker: tickerArg,
      wacc: z.number().min(0.04).max(0.25).default(0.1),
      terminalGrowth: z.number().min(0).max(0.06).default(0.03),
      years: z.number().int().min(3).max(10).default(5),
      cashFlowBasis: z.enum(["auto", "reported", "owner_earnings", "normalized_fcf"]).default("auto"),
    }),
    jsonSchema: {
      type: "OBJECT",
      properties: {
        ticker: { type: "STRING", description: "Ticker" },
        wacc: { type: "NUMBER", description: "WACC decimal (ej. 0.10)" },
        terminalGrowth: { type: "NUMBER", description: "Crecimiento terminal decimal" },
        years: { type: "INTEGER", description: "Horizonte en años" },
        cashFlowBasis: { type: "STRING", description: "auto | reported | owner_earnings | normalized_fcf" },
      },
      required: ["ticker"],
    },
    execute: async (raw) => {
      const args = z.object({
        ticker: tickerArg,
        wacc: z.number().min(0.04).max(0.25).default(0.1),
        terminalGrowth: z.number().min(0).max(0.06).default(0.03),
        years: z.number().int().min(3).max(10).default(5),
        cashFlowBasis: z.enum(["auto", "reported", "owner_earnings", "normalized_fcf"]).default("auto"),
      }).parse(raw);
      const ds = await CompanyService.get(args.ticker);
      if (!ds) return { error: `Empresa ${args.ticker} no encontrada` };
      const bases = calculateCashFlowBases(ds);
      const p = bases.period;
      if (!p || !p.dilutedShares || p.dilutedShares <= 0) {
        return { ticker: args.ticker, error: "Acciones diluidas no disponibles para Reverse DCF." };
      }

      const pickFlow = (basis: CashFlowBasis): { basis: CashFlowBasis; value: number | null } => {
        if (basis === "owner_earnings" && bases.ownerEarningsM !== null && bases.ownerEarningsM > 0) {
          return { basis: "owner_earnings", value: bases.ownerEarningsM };
        }
        if (basis === "normalized_fcf" && bases.normalizedFcfM !== null && bases.normalizedFcfM > 0) {
          return { basis: "normalized_fcf", value: bases.normalizedFcfM };
        }
        return { basis: "reported", value: bases.reportedFcfM };
      };

      const chosen = args.cashFlowBasis === "auto"
        ? pickFlow(bases.recommendedBasis)
        : pickFlow(args.cashFlowBasis);
      if (chosen.value === null || chosen.value <= 0) {
        return { ticker: args.ticker, error: "Sin flujo de caja base positivo suficiente para Reverse DCF." };
      }

      const res = calculateReverseDcf({
        currentPrice: ds.profile.price,
        baseFcf: chosen.value,
        years: args.years,
        wacc: args.wacc,
        terminalGrowth: args.terminalGrowth,
        debt: p.totalDebt ?? 0,
        cash: p.cash ?? 0,
        dilutedShares: p.dilutedShares,
      });

      const reportedRes =
        chosen.basis !== "reported" && bases.reportedFcfM !== null && bases.reportedFcfM > 0
          ? calculateReverseDcf({
              currentPrice: ds.profile.price,
              baseFcf: bases.reportedFcfM,
              years: args.years,
              wacc: args.wacc,
              terminalGrowth: args.terminalGrowth,
              debt: p.totalDebt ?? 0,
              cash: p.cash ?? 0,
              dilutedShares: p.dilutedShares,
            })
          : null;

      return {
        ticker: args.ticker,
        currentPrice: ds.profile.price,
        cashFlowBasisUsed: chosen.basis,
        baseFcfM: chosen.value,
        baseCashFlowM: chosen.value,
        reportedFcfM: bases.reportedFcfM,
        ownerEarningsM: bases.ownerEarningsM,
        normalizedFcfM: bases.normalizedFcfM,
        capexToOcf: bases.capexToOcf,
        isHighRoicReinvestment: bases.isHighRoicReinvestment,
        period: p.label,
        wacc: args.wacc,
        terminalGrowth: args.terminalGrowth,
        impliedFcfCagr: res.impliedFcfCagr,
        reportedFcfImpliedCagr: reportedRes?.impliedFcfCagr ?? null,
        reachable: res.reachable,
      };
    },
  },
  {
    name: "calculateExpectedReturns",
    description: "Proyecta rentabilidad anualizada futura basada en EPS, crecimiento y múltiplo de salida.",
    readOnly: true,
    schema: z.object({
      ticker: tickerArg,
      growthRate: z.number().min(-0.3).max(0.6).default(0.12),
      exitMultiple: z.number().min(5).max(60).default(22),
      years: z.number().int().min(1).max(10).default(5),
    }),
    jsonSchema: {
      type: "OBJECT",
      properties: {
        ticker: { type: "STRING", description: "Ticker" },
        growthRate: { type: "NUMBER", description: "Crecimiento anual EPS decimal" },
        exitMultiple: { type: "NUMBER", description: "P/E de salida" },
        years: { type: "INTEGER", description: "Años" },
      },
      required: ["ticker"],
    },
    execute: async (raw) => {
      const args = z.object({
        ticker: tickerArg,
        growthRate: z.number().min(-0.3).max(0.6).default(0.12),
        exitMultiple: z.number().min(5).max(60).default(22),
        years: z.number().int().min(1).max(10).default(5),
      }).parse(raw);
      const ds = await CompanyService.get(args.ticker);
      if (!ds) return { error: `Empresa ${args.ticker} no encontrada` };
      const latest = ds.ttm ?? ds.annual.at(-1);
      if (!latest?.eps || latest.eps <= 0) return { ticker: args.ticker, error: "Sin EPS positivo." };
      const res = calculateReturnScenario({
        name: "Base",
        currentPrice: ds.profile.price,
        baseMetric: latest.eps,
        currentMultiple: ds.profile.price / latest.eps,
        growthRate: args.growthRate,
        years: args.years,
        exitMultiple: args.exitMultiple,
        annualDividend: 0,
        dividendGrowth: 0,
        withholdingTax: 0,
        sharesOwned: 1,
      });
      return {
        ticker: args.ticker,
        exitPrice: Number(res.exitPrice.toFixed(2)),
        totalReturn: res.totalReturn,
        annualizedReturn: res.annualizedReturn,
        maximumPurchasePriceAt15: Number(res.maximumPurchasePrice.toFixed(2)),
      };
    },
  },
  {
    name: "compareCompanies",
    description: "Compara hasta 4 empresas en ROIC, crecimiento FCF, valoración, Forward P/E y Reverse DCF.",
    readOnly: true,
    schema: z.object({ tickers: z.array(tickerArg).min(2).max(4) }),
    jsonSchema: {
      type: "OBJECT",
      properties: {
        tickers: { type: "ARRAY", description: "Lista de 2 a 4 tickers", items: { type: "STRING" } },
      },
      required: ["tickers"],
    },
    execute: async (raw) => {
      const { tickers } = z.object({ tickers: z.array(tickerArg).min(2).max(4) }).parse(raw);
      const rows = await Promise.all(
        tickers.map(async (t) => {
          const ds = await CompanyService.get(t);
          if (!ds) return { ticker: t, error: "No encontrada" };
          const a = analyzeCompany(ds);
          return {
            ticker: t,
            price: ds.profile.price,
            qualityScore: a.healthScore.total,
            valuationScore: a.valuationScore.total,
            roicMedian5y: a.metrics.roicMedian5y,
            fcfCagr3y: a.metrics.fcfCagr3y,
            pe: a.metrics.pe,
            forwardPeFy1: ds.consensus?.forwardPeFy1 ?? null,
            fcfYieldEv: a.metrics.fcfYieldEv,
            reverseDcfImpliedGrowth: a.reverseDcfImpliedGrowth,
          };
        }),
      );
      return { comparisons: rows };
    },
  },
  {
    name: "searchFinancialDocuments",
    description: "Busca evidencia textual en filings SEC indexados (10-K/10-Q/20-F) usando RAG híbrido.",
    readOnly: true,
    schema: z.object({ ticker: tickerArg, query: z.string().min(3).max(200), topK: z.number().int().min(1).max(6).default(4) }),
    jsonSchema: {
      type: "OBJECT",
      properties: {
        ticker: { type: "STRING", description: "Ticker" },
        query: { type: "STRING", description: "Pregunta o término" },
        topK: { type: "INTEGER", description: "Máximo de fragmentos" },
      },
      required: ["ticker", "query"],
    },
    execute: async (raw) => {
      const args = z.object({ ticker: tickerArg, query: z.string().min(3).max(200), topK: z.number().int().min(1).max(6).default(4) }).parse(raw);
      const { chunks, embeddingModel } = await searchCompanyDocuments(args.query, { filter: { ticker: args.ticker }, topK: args.topK });
      return {
        ticker: args.ticker,
        embeddingModel,
        hits: chunks.map((c) => ({
          id: c.id,
          formType: c.formType,
          filingDate: c.filingDate,
          section: c.section,
          sourceUrl: c.sourceUrl,
          excerpt: c.content.slice(0, 520),
        })),
      };
    },
  },
  {
    name: "getDocumentEvidence",
    description: "Obtiene el catálogo estructurado de evidencias verificables (FinancialEvidence) de una empresa.",
    readOnly: true,
    schema: z.object({ ticker: tickerArg }),
    jsonSchema: {
      type: "OBJECT",
      properties: { ticker: { type: "STRING", description: "Ticker" } },
      required: ["ticker"],
    },
    execute: async (raw) => {
      const { ticker } = z.object({ ticker: tickerArg }).parse(raw);
      const ds = await CompanyService.get(ticker);
      if (!ds) return { error: `Empresa ${ticker} no encontrada` };
      const reg = buildCompanyEvidenceRegistry(ds, analyzeCompany(ds));
      return {
        ticker,
        diagnostic: reg.diagnostic,
        evidence: reg.items.slice(0, 18).map((i) => ({
          id: i.id,
          label: i.label,
          value: i.value,
          kind: i.kind,
          period: i.fiscalPeriod,
        })),
      };
    },
  },
  {
    name: "analyzePortfolioExposure",
    description: "Analiza concentración de pesos (%) y calidad ponderada de una lista de posiciones (sin importes).",
    readOnly: true,
    schema: z.object({
      positions: z.array(z.object({ ticker: tickerArg, weight: z.number().min(0).max(1) })).min(1).max(20),
    }),
    jsonSchema: {
      type: "OBJECT",
      properties: {
        positions: {
          type: "ARRAY",
          description: "Lista de {ticker, weight}",
          items: {
            type: "OBJECT",
            properties: {
              ticker: { type: "STRING", description: "Ticker bursátil" },
              weight: { type: "NUMBER", description: "Peso en la cartera entre 0 y 1" },
            },
            required: ["ticker", "weight"],
          },
        },
      },
      required: ["positions"],
    },
    execute: async (raw) => {
      const { positions } = z.object({
        positions: z.array(z.object({ ticker: tickerArg, weight: z.number().min(0).max(1) })).min(1).max(20),
      }).parse(raw);
      const sorted = [...positions].sort((a, b) => b.weight - a.weight);
      const top1 = sorted[0]?.weight ?? 0;
      const top3 = sorted.slice(0, 3).reduce((s, p) => s + p.weight, 0);
      return {
        positionCount: positions.length,
        top1WeightPct: `${(top1 * 100).toFixed(1)}%`,
        top3WeightPct: `${(top3 * 100).toFixed(1)}%`,
        sortedPositions: sorted.map((p) => ({ ticker: p.ticker, weightPct: `${(p.weight * 100).toFixed(1)}%` })),
      };
    },
  },
  {
    name: "reviewInvestmentThesis",
    description: "Prepara el diagnóstico determinista rápido de una empresa frente a un Fair Value dado.",
    readOnly: true,
    schema: z.object({ ticker: tickerArg, fairValue: z.number().positive().optional() }),
    jsonSchema: {
      type: "OBJECT",
      properties: {
        ticker: { type: "STRING", description: "Ticker" },
        fairValue: { type: "NUMBER", description: "Fair Value estimado opcional" },
      },
      required: ["ticker"],
    },
    execute: async (raw) => {
      const args = z.object({ ticker: tickerArg, fairValue: z.number().positive().optional() }).parse(raw);
      const ds = await CompanyService.get(args.ticker);
      if (!ds) return { error: `Empresa ${args.ticker} no encontrada` };
      const a = analyzeCompany(ds);
      return {
        ticker: args.ticker,
        qualityScore: a.healthScore.total,
        valuationScore: a.valuationScore.total,
        price: ds.profile.price,
        upsideToFairValuePct: args.fairValue && ds.profile.price > 0 ? (args.fairValue / ds.profile.price - 1) : null,
        highlights: a.highlights,
      };
    },
  },
];

export const AGENT_TOOL_MAP = new Map<string, AgentToolDefinition>(
  AGENT_TOOL_LIST.map((t) => [t.name, t]),
);

export function getGeminiFunctionDeclarations() {
  return AGENT_TOOL_LIST.map((tool) => ({
    name: tool.name,
    description: tool.description,
    parameters: tool.jsonSchema,
  }));
}

export async function executeAgentTool(
  name: string,
  rawArgs: Record<string, unknown>,
): Promise<ToolExecutionRecord> {
  const start = Date.now();
  const tool = AGENT_TOOL_MAP.get(name);
  if (!tool) {
    return {
      tool: name,
      args: rawArgs,
      ok: false,
      latencyMs: Date.now() - start,
      summary: `Herramienta no permitida: ${name}`,
      source: "allowlist",
      result: { error: "Tool not in allowlist" },
    };
  }

  try {
    const validatedArgs = tool.schema.parse(rawArgs);
    const result = await Promise.race([
      tool.execute(validatedArgs),
      new Promise((_, reject) => setTimeout(() => reject(new Error("Tool timeout")), 15_000)),
    ]);
    return {
      tool: name,
      args: rawArgs,
      ok: true,
      latencyMs: Date.now() - start,
      summary: `${name} completada`,
      source: name.includes("Document") ? "SEC EDGAR RAG" : "Motor determinista VeriCap",
      result,
    };
  } catch (err) {
    return {
      tool: name,
      args: rawArgs,
      ok: false,
      latencyMs: Date.now() - start,
      summary: `Error en ${name}: ${err instanceof Error ? err.message : "fallo"}`,
      source: "error",
      result: { error: err instanceof Error ? err.message : "Tool execution failed" },
    };
  }
}
