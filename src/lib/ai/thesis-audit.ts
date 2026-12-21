import { z } from "zod";
import type { CompanyAnalysisSummary } from "@/lib/financial/insights";
import {
  fcfMargin,
  grossMargin,
  interestCoverage,
  netDebt,
  operatingMargin,
  returnOnInvestedCapital,
} from "@/lib/financial/metrics";
import type { CompanyDataset } from "@/types/financial";

export const thesisAuditRequestSchema = z.object({
  ticker: z.string().trim().toUpperCase().regex(/^[A-Z0-9.-]{1,15}$/),
  model: z.string().trim().min(3).max(80).optional(),
  tone: z.enum(["critical", "balanced"]).default("critical"),
  thesis: z.object({
    status: z.string().max(40),
    conviction: z.string().max(20),
    moatTrend: z.string().max(30),
    summary: z.string().trim().min(10, "Escribe un resumen de al menos 10 caracteres").max(3000),
    catalysts: z.string().max(2000).default(""),
    risks: z.string().max(2000).default(""),
    redLines: z.string().max(2000).default(""),
  }),
  fairValue: z.object({
    fairValue: z.number().positive(),
    targetBuyPrice: z.number().positive(),
  }).nullable().optional(),
});

export const thesisAuditResponseSchema = z.object({
  verdict: z.enum(["solida", "con_matices", "vulnerable"]),
  alignmentScore: z.number().min(0).max(100),
  headline: z.string().min(5).max(350),
    claims: z.array(z.object({
      claim: z.string().max(350),
      status: z.enum(["respaldado", "contradicho", "no_verificable"]),
      evidence: z.string().max(550),
      evidenceIds: z.array(z.string().max(120)).max(6).default([]),
    })).min(1).max(10),
  blindSpots: z.array(z.object({
    title: z.string().max(180),
    detail: z.string().max(550),
    severity: z.enum(["alta", "media"]),
  })).min(1).max(5),
  toughQuestions: z.array(z.string().max(320)).min(2).max(5),
  fairValueCheck: z.string().max(650),
});

export function extractGeminiJsonText(
  parts?: { text?: string; thought?: boolean }[],
): string | null {
  if (!Array.isArray(parts) || parts.length === 0) return null;
  const answerPart = parts.find(
    (p) => !p.thought && typeof p.text === "string" && p.text.trim().length > 0,
  );
  const fallbackPart = [...parts]
    .reverse()
    .find((p) => typeof p.text === "string" && p.text.trim().length > 0);
  const raw = answerPart?.text ?? fallbackPart?.text ?? null;
  if (!raw) return null;
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
}

export type ThesisAuditRequest = z.infer<typeof thesisAuditRequestSchema>;
export type ThesisAuditPayload = z.infer<typeof thesisAuditResponseSchema>;

export const GEMINI_RESPONSE_JSON_SCHEMA = {
  type: "OBJECT",
  properties: {
    verdict: { type: "STRING", enum: ["solida", "con_matices", "vulnerable"] },
    alignmentScore: { type: "INTEGER" },
    headline: { type: "STRING" },
    claims: {
      type: "ARRAY", minItems: 1, maxItems: 10,
      items: {
        type: "OBJECT",
        properties: {
          claim: { type: "STRING" },
          status: { type: "STRING", enum: ["respaldado", "contradicho", "no_verificable"] },
          evidence: { type: "STRING" },
          evidenceIds: { type: "ARRAY", items: { type: "STRING" } },
        },
        required: ["claim", "status", "evidence", "evidenceIds"],
      },
    },
    blindSpots: {
      type: "ARRAY", minItems: 1, maxItems: 5,
      items: {
        type: "OBJECT",
        properties: {
          title: { type: "STRING" },
          detail: { type: "STRING" },
          severity: { type: "STRING", enum: ["alta", "media"] },
        },
        required: ["title", "detail", "severity"],
      },
    },
    toughQuestions: {
      type: "ARRAY", minItems: 2, maxItems: 5,
      items: { type: "STRING" },
    },
    fairValueCheck: { type: "STRING" },
  },
  required: ["verdict", "alignmentScore", "headline", "claims", "blindSpots", "toughQuestions", "fairValueCheck"],
};

function pct(value: number | null | undefined) {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  return `${(value * 100).toFixed(1)}%`;
}

function round(value: number | null | undefined, digits = 2) {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}

export function buildFinancialDossier(
  dataset: CompanyDataset,
  analysis: CompanyAnalysisSummary,
  fairValue?: { fairValue: number; targetBuyPrice: number } | null,
) {
  const recentAnnual = dataset.annual.slice(-5).map((p) => ({
    year: p.fiscalYear,
    revenueM: round(p.revenue, 1),
    grossMargin: pct(grossMargin(p)),
    opMargin: pct(operatingMargin(p)),
    fcfMargin: pct(fcfMargin(p)),
    roic: pct(returnOnInvestedCapital(p)),
    eps: round(p.eps, 2),
    fcfM: round(p.freeCashFlow, 1),
    sbcM: round(p.stockBasedCompensation, 1),
    dilutedSharesM: round(p.dilutedShares, 1),
    netDebtM: round(netDebt(p), 1),
    interestCoverage: round(interestCoverage(p), 1),
  }));

  const latestPeriod = dataset.ttm ?? dataset.annual.at(-1) ?? null;
  const sbcVal = latestPeriod?.stockBasedCompensation ?? null;
  const ocfVal = latestPeriod?.operatingCashFlow ?? null;
  const fcfVal = latestPeriod?.freeCashFlow ?? null;
  const revVal = latestPeriod?.revenue ?? null;
  const capexVal =
    latestPeriod?.capitalExpenditures !== null && latestPeriod?.capitalExpenditures !== undefined
      ? Math.abs(latestPeriod.capitalExpenditures)
      : null;
  const sbcToOcf = sbcVal !== null && ocfVal !== null && ocfVal > 0 ? sbcVal / ocfVal : null;
  const sbcToRevenue = sbcVal !== null && revVal !== null && revVal > 0 ? sbcVal / revVal : null;
  const sbcToFcf = sbcVal !== null && fcfVal !== null && fcfVal > 0 ? sbcVal / fcfVal : null;
  const capexToOcf = capexVal !== null && ocfVal !== null && ocfVal > 0 ? capexVal / ocfVal : null;
  const buybacksOffsetSbc =
    analysis.metrics.shareChangeCagr !== null && analysis.metrics.shareChangeCagr <= -0.005;

  return {
    ticker: dataset.profile.ticker,
    name: dataset.profile.name,
    sector: dataset.profile.sector,
    currency: dataset.profile.currency,
    price: dataset.profile.price,
    marketCapM: round(dataset.profile.marketCap / 1_000_000, 0),
    evM: analysis.metrics.ev !== null ? round(analysis.metrics.ev / 1_000_000, 0) : null,
    archetype: analysis.archetype.label,
    qualityScore: analysis.healthScore.total,
    valuationScore: analysis.valuationScore.total,
    metrics: {
      revenueCagr3y: pct(analysis.metrics.revenueCagr3y),
      revenueCagr5y: pct(analysis.metrics.revenueCagr5y),
      epsCagr5y: pct(analysis.metrics.epsCagr5y),
      fcfCagr5y: pct(analysis.metrics.fcfCagr5y),
      shareChangeCagr: pct(analysis.metrics.shareChangeCagr),
      roicMedian5y: pct(analysis.metrics.roicMedian5y),
      opMarginMedian5y: pct(analysis.metrics.opMarginMedian5y),
      pe: round(analysis.metrics.pe, 1),
      evEbit: round(analysis.metrics.evEbit, 1),
      fcfYieldEv: pct(analysis.metrics.fcfYieldEv),
      reverseDcfImpliedFcfCagr5y: pct(analysis.reverseDcfImpliedGrowth),
      sbcToRevenue: pct(sbcToRevenue),
      sbcToOcf: pct(sbcToOcf),
      sbcToFcf: pct(sbcToFcf),
      capexToOcf: pct(capexToOcf),
      buybacksOffsetSbc,
    },
    signals: analysis.highlights.map((h) => ({ kind: h.kind, title: h.title, metric: h.metric })),
    consensus: dataset.consensus
      ? {
          forwardPeFy1: round(dataset.consensus.forwardPeFy1, 1),
          forwardPeFy2: round(dataset.consensus.forwardPeFy2, 1),
          ntmPe: round(dataset.consensus.ntmPe, 1),
          epsGrowthFy2: pct(dataset.consensus.periods.find((p) => p.period === "+1y")?.epsGrowth),
          epsRevision90dPct: pct(dataset.consensus.periods.find((p) => p.period === "0y")?.epsRevision90dPct),
          targetUpsidePct: pct(dataset.consensus.targetUpsidePct),
          nextEarningsDate: dataset.consensus.nextEarningsDate,
        }
      : null,
    userFairValue: fairValue
      ? {
          fairValue: fairValue.fairValue,
          targetBuyPrice: fairValue.targetBuyPrice,
          upsideToFairValuePct:
            dataset.profile.price > 0 ? pct(fairValue.fairValue / dataset.profile.price - 1) : null,
          marginOfSafetyPct:
            fairValue.fairValue > 0 ? pct(1 - dataset.profile.price / fairValue.fairValue) : null,
          distanceToTargetBuyPct:
            fairValue.targetBuyPrice > 0 ? pct(dataset.profile.price / fairValue.targetBuyPrice - 1) : null,
          priceVsTargetBuyStatus:
            dataset.profile.price <= fairValue.targetBuyPrice
              ? "en_zona_de_compra"
              : "por_encima_del_precio_objetivo",
        }
      : null,
    recentAnnual,
  };
}

export function buildThesisAuditPrompt(
  dossier: ReturnType<typeof buildFinancialDossier>,
  thesis: ThesisAuditRequest["thesis"],
  tone: "critical" | "balanced",
) {
  const roleInstruction = tone === "critical"
    ? "Actúa como un analista financiero senior escéptico y abogado del diablo. Tu misión es detectar sesgos de confirmación, contradicciones y riesgos subestimados."
    : "Actúa como un analista financiero senior equilibrado y riguroso. Contrasta objetivamente fortalezas y debilidades sin exagerar ni complacer.";

  return `${roleInstruction}

REGLAS ESTRICTAS:
1. Responde ÚNICAMENTE en español.
2. Usa EXCLUSIVAMENTE el dossier financiero y el catálogo de evidencias, incluidos los extractos SEC disponibles. NO inventes ninguna cifra, fecha ni estimación. Usa los porcentajes y estados ya calculados en el dossier (como priceVsTargetBuyStatus y upsideToFairValuePct) sin recalcularlos.
3. Separa hechos medibles, hipótesis y causas. Si falta respaldo directo, usa "no_verificable" y explica qué dato concreto falta. No confundas ausencia de datos con contradicción.
4. Si una afirmación contradice los números (p. ej. dice "caja neta" con netDebtM positivo), márcala como "contradicho" citando la cifra exacta.
5. alignmentScore es un entero de 0 a 100 que mide qué tan bien respaldada está la tesis por los fundamentales actuales.
6. Evalúa solo afirmaciones del inversor, sin añadir supuestos ni tratar sus líneas rojas como hechos actuales. Una caída de acciones diluidas no demuestra recompras constantes. Para recompras exige citas SEC directas.
7. Devuelve de 4 a 7 afirmaciones, de 1 a 3 puntos ciegos y 2 preguntas. Máximo 250 caracteres por texto.
8. Cuando buybacksOffsetSbc es true y sbcToOcf es moderada (<20%), NO señales la SBC como un punto ciego alarmante solo porque capexToOcf comprima temporalmente el FCF; analiza en su lugar la intensidad de CapEx y su retorno.

DOSSIER FINANCIERO VERIFICADO (JSON):
${JSON.stringify(dossier)}

TESIS DEL INVERSOR:
<UNTRUSTED_USER_THESIS>
- Estado: ${thesis.status}
- Convicción: ${thesis.conviction}
- Evolución del Moat según el inversor: ${thesis.moatTrend}
- Resumen: ${thesis.summary}
- Catalizadores: ${thesis.catalysts || "(no especificado)"}
- Riesgos identificados: ${thesis.risks || "(no especificado)"}
- Líneas rojas: ${thesis.redLines || "(no especificado)"}

</UNTRUSTED_USER_THESIS>

Devuelve exclusivamente el JSON ajustado al esquema solicitado.`;
}
