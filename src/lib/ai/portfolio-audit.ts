import { z } from "zod";
import type { CompanyAnalysisSummary } from "@/lib/financial/insights";
import { fcfMargin, netDebt } from "@/lib/financial/metrics";
import type { CompanyDataset } from "@/types/financial";

export const portfolioAuditRequestSchema = z.object({
  model: z.string().trim().min(3).max(80).optional(),
  tone: z.enum(["critical", "balanced"]).default("critical"),
  profile: z.object({
    targetAnnualReturn: z.number().min(0.01).max(0.6),
    defaultMarginOfSafety: z.number().min(0).max(0.7),
    baseCurrency: z.enum(["USD", "EUR"]),
    qualityWeights: z.object({
      profitability: z.number().min(0).max(100),
      growth: z.number().min(0).max(100),
      capital: z.number().min(0).max(100),
      solvency: z.number().min(0).max(100),
    }),
  }),
  positions: z.array(
    z.object({
      ticker: z.string().trim().toUpperCase().regex(/^[A-Z0-9.-]{1,15}$/),
      weight: z.number().min(0).max(1),
      unrealizedPnlPct: z.number().nullable().optional(),
      fairValue: z.number().positive().nullable().optional(),
      targetBuyPrice: z.number().positive().nullable().optional(),
      hasThesis: z.boolean().default(false),
      thesisStatus: z.string().max(40).optional(),
      conviction: z.string().max(20).optional(),
      moatTrend: z.string().max(30).optional(),
      thesisSummary: z.string().max(400).optional(),
    }),
  ).min(1, "Añade al menos una posición abierta para auditar la cartera").max(40),
});

export const portfolioAuditResponseSchema = z.object({
  verdict: z.enum(["equilibrada", "con_matices", "riesgo_elevado"]),
  portfolioScore: z.number().min(0).max(100),
  headline: z.string().min(5).max(350),
  strengths: z.array(z.string().max(320)).min(1).max(5),
  findings: z.array(
    z.object({
      title: z.string().max(180),
      category: z.enum(["concentracion", "calidad", "valoracion", "riesgo_oculto", "asignacion"]),
      severity: z.enum(["alta", "media", "positiva"]),
      evidence: z.string().max(550),
    }),
  ).min(2).max(8),
  positionActions: z.array(
    z.object({
      ticker: z.string().max(15),
      action: z.enum(["vigilar", "revisar_peso", "oportunidad", "completar_tesis"]),
      reason: z.string().max(400),
    }),
  ).min(1).max(8),
  stressScenarios: z.array(
    z.object({
      scenario: z.string().max(180),
      impact: z.string().max(450),
    }),
  ).min(2).max(4),
  toughQuestions: z.array(z.string().max(320)).min(2).max(5),
});

export type PortfolioAuditRequest = z.infer<typeof portfolioAuditRequestSchema>;
export type PortfolioAuditPayload = z.infer<typeof portfolioAuditResponseSchema>;

export const GEMINI_PORTFOLIO_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    verdict: { type: "STRING", enum: ["equilibrada", "con_matices", "riesgo_elevado"] },
    portfolioScore: { type: "INTEGER" },
    headline: { type: "STRING" },
    strengths: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
    findings: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          title: { type: "STRING" },
          category: {
            type: "STRING",
            enum: ["concentracion", "calidad", "valoracion", "riesgo_oculto", "asignacion"],
          },
          severity: { type: "STRING", enum: ["alta", "media", "positiva"] },
          evidence: { type: "STRING" },
        },
        required: ["title", "category", "severity", "evidence"],
      },
    },
    positionActions: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          ticker: { type: "STRING" },
          action: {
            type: "STRING",
            enum: ["vigilar", "revisar_peso", "oportunidad", "completar_tesis"],
          },
          reason: { type: "STRING" },
        },
        required: ["ticker", "action", "reason"],
      },
    },
    stressScenarios: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          scenario: { type: "STRING" },
          impact: { type: "STRING" },
        },
        required: ["scenario", "impact"],
      },
    },
    toughQuestions: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
  },
  required: [
    "verdict",
    "portfolioScore",
    "headline",
    "strengths",
    "findings",
    "positionActions",
    "stressScenarios",
    "toughQuestions",
  ],
};

function pct(value: number | null | undefined): string | null {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  return `${(value * 100).toFixed(1)}%`;
}

function round(value: number | null | undefined, digits = 2): number | null {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}

function weightedAverage(
  items: { weight: number; value: number | null | undefined }[],
): number | null {
  let num = 0;
  let den = 0;
  for (const item of items) {
    if (
      item.value !== null
      && item.value !== undefined
      && Number.isFinite(item.value)
      && item.weight > 0
    ) {
      num += item.value * item.weight;
      den += item.weight;
    }
  }
  return den > 0 ? num / den : null;
}

export function buildPortfolioDossier(
  input: PortfolioAuditRequest,
  resolvedCompanies: Record<string, { dataset: CompanyDataset; analysis: CompanyAnalysisSummary }>,
) {
  const sorted = [...input.positions].sort((a, b) => b.weight - a.weight);

  const sectorWeights = new Map<string, number>();
  const archetypeWeights = new Map<string, number>();

  const enrichedPositions = sorted.map((pos) => {
    const resolved = resolvedCompanies[pos.ticker];
    const dataset = resolved?.dataset;
    const analysis = resolved?.analysis;
    const latestPeriod = dataset?.ttm ?? dataset?.annual.at(-1) ?? null;
    const price = dataset?.profile.price ?? null;

    const sector = dataset?.profile.sector ?? "Desconocido";
    const archetype = analysis?.archetype.label ?? "Sin clasificar";
    if (pos.weight > 0) {
      sectorWeights.set(sector, (sectorWeights.get(sector) ?? 0) + pos.weight);
      archetypeWeights.set(archetype, (archetypeWeights.get(archetype) ?? 0) + pos.weight);
    }

    const upsideNum =
      pos.fairValue && price && price > 0 ? pos.fairValue / price - 1 : null;
    const mosNum =
      pos.fairValue && pos.fairValue > 0 && price !== null ? 1 - price / pos.fairValue : null;
    const distToBuyNum =
      pos.targetBuyPrice && pos.targetBuyPrice > 0 && price !== null
        ? price / pos.targetBuyPrice - 1
        : null;

    const priceVsTargetBuyStatus =
      pos.targetBuyPrice && price !== null
        ? price <= pos.targetBuyPrice
          ? "en_zona_de_compra"
          : "por_encima_del_precio_objetivo"
        : "sin_precio_objetivo";

    const priceVsFairValueStatus =
      pos.fairValue && price !== null
        ? price > pos.fairValue
          ? "sobre_fair_value"
          : "bajo_fair_value"
        : "sin_fair_value";

    return {
      ticker: pos.ticker,
      name: dataset?.profile.name ?? pos.ticker,
      weightPct: pct(pos.weight),
      returnVsPurchasePct: pct(pos.unrealizedPnlPct ?? null),
      sector,
      archetype,
      price,
      qualityScore: analysis?.healthScore.total ?? null,
      valuationScore: analysis?.valuationScore.total ?? null,
      roicMedian5y: pct(analysis?.metrics.roicMedian5y),
      opMarginMedian5y: pct(analysis?.metrics.opMarginMedian5y),
      fcfMargin: pct(latestPeriod ? fcfMargin(latestPeriod) : null),
      netDebtM: latestPeriod ? round(netDebt(latestPeriod), 1) : null,
      shareChangeCagr: pct(analysis?.metrics.shareChangeCagr),
      pe: round(analysis?.metrics.pe, 1),
      forwardPeFy1: round(dataset?.consensus?.forwardPeFy1, 1),
      forwardPeFy2: round(dataset?.consensus?.forwardPeFy2, 1),
      epsRevision90dPct: pct(dataset?.consensus?.periods.find((p) => p.period === "0y")?.epsRevision90dPct),
      evEbit: round(analysis?.metrics.evEbit, 1),
      fcfYieldEv: pct(analysis?.metrics.fcfYieldEv),
      reverseDcfImpliedFcfCagr5y: pct(analysis?.reverseDcfImpliedGrowth),
      fairValue: pos.fairValue ?? null,
      targetBuyPrice: pos.targetBuyPrice ?? null,
      upsideToFairValuePct: pct(upsideNum),
      marginOfSafetyPct: pct(mosNum),
      distanceToTargetBuyPct: pct(distToBuyNum),
      priceVsTargetBuyStatus,
      priceVsFairValueStatus,
      hasThesis: pos.hasThesis,
      thesisStatus: pos.thesisStatus ?? null,
      conviction: pos.conviction ?? null,
      moatTrend: pos.moatTrend ?? null,
      thesisSummary: pos.thesisSummary?.trim() || null,
      _raw: {
        weight: pos.weight,
        qualityScore: analysis?.healthScore.total ?? null,
        valuationScore: analysis?.valuationScore.total ?? null,
        roicMedian5y: analysis?.metrics.roicMedian5y ?? null,
        fcfYieldEv: analysis?.metrics.fcfYieldEv ?? null,
        reverseDcf: analysis?.reverseDcfImpliedGrowth ?? null,
        upsideNum,
        inBuyZone: priceVsTargetBuyStatus === "en_zona_de_compra",
        aboveFairValue: priceVsFairValueStatus === "sobre_fair_value",
      },
    };
  });

  const formatWeightMap = (map: Map<string, number>) =>
    Object.fromEntries(
      [...map.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([k, v]) => [k, pct(v)]),
    );

  const rawWeights = enrichedPositions.map((p) => p._raw.weight);
  const top1Weight = rawWeights[0] ?? 0;
  const top3Concentration = rawWeights.slice(0, 3).reduce((s, w) => s + w, 0);

  const wQuality = weightedAverage(
    enrichedPositions.map((p) => ({ weight: p._raw.weight, value: p._raw.qualityScore })),
  );
  const wValuation = weightedAverage(
    enrichedPositions.map((p) => ({ weight: p._raw.weight, value: p._raw.valuationScore })),
  );
  const wRoic = weightedAverage(
    enrichedPositions.map((p) => ({ weight: p._raw.weight, value: p._raw.roicMedian5y })),
  );
  const wFcfYield = weightedAverage(
    enrichedPositions.map((p) => ({ weight: p._raw.weight, value: p._raw.fcfYieldEv })),
  );
  const wReverseDcf = weightedAverage(
    enrichedPositions.map((p) => ({ weight: p._raw.weight, value: p._raw.reverseDcf })),
  );
  const wUpside = weightedAverage(
    enrichedPositions.map((p) => ({ weight: p._raw.weight, value: p._raw.upsideNum })),
  );

  return {
    summary: {
      positionCount: enrichedPositions.length,
      targetAnnualReturnPct: pct(input.profile.targetAnnualReturn),
      defaultMarginOfSafetyPct: pct(input.profile.defaultMarginOfSafety),
      top1WeightPct: pct(top1Weight),
      top3ConcentrationPct: pct(top3Concentration),
      weightedQualityScore: wQuality !== null ? Math.round(wQuality) : null,
      weightedValuationScore: wValuation !== null ? Math.round(wValuation) : null,
      weightedRoicMedian5yPct: pct(wRoic),
      weightedFcfYieldEvPct: pct(wFcfYield),
      weightedReverseDcfGrowthPct: pct(wReverseDcf),
      weightedUpsideToFairValuePct: pct(wUpside),
      sectorWeightsPct: formatWeightMap(sectorWeights),
      archetypeWeightsPct: formatWeightMap(archetypeWeights),
      positionsWithoutThesis: enrichedPositions.filter((p) => !p.hasThesis).map((p) => p.ticker),
      positionsWithoutFairValue: enrichedPositions
        .filter((p) => p.fairValue === null)
        .map((p) => p.ticker),
      positionsInBuyZone: enrichedPositions.filter((p) => p._raw.inBuyZone).map((p) => p.ticker),
      positionsAboveFairValue: enrichedPositions
        .filter((p) => p._raw.aboveFairValue)
        .map((p) => p.ticker),
    },
    positions: enrichedPositions.map((p) => {
      const { _raw, ...clean } = p;
      void _raw;
      return clean;
    }),
  };
}

export function buildPortfolioAuditPrompt(
  dossier: ReturnType<typeof buildPortfolioDossier>,
  tone: "critical" | "balanced",
) {
  const roleInstruction =
    tone === "critical"
      ? "Actúa como un director de inversiones (CIO) escéptico y comité de riesgos. Tu trabajo es proteger capital, exponer sesgos ocultos, concentraciones excesivas y desajustes entre peso, calidad y valoración."
      : "Actúa como un director de inversiones (CIO) equilibrado y riguroso. Reconoce las fortalezas reales de la cartera y señala con claridad los riesgos de concentración, valoración y gobernanza.";

  return `${roleInstruction}

REGLAS ESTRICTAS:
1. Responde ÚNICAMENTE en español.
2. Usa EXCLUSIVAMENTE los datos y porcentajes YA CALCULADOS del dossier JSON siguiente. NO inventes cifras ni recalcules comparaciones o desigualdades (respeta fielmente campos como priceVsTargetBuyStatus, priceVsFairValueStatus, positionsInBuyZone, upsideToFairValuePct y weightPct).
3. El usuario no comparte importes absolutos ni número de acciones por privacidad; razona exclusivamente en pesos relativos (%) y métricas fundamentales.
4. Evalúa obligatoriamente:
   - Concentración real (top 1, top 3, sectores y arquetipos).
   - Alineación entre el peso de cada empresa y su calidad (qualityScore, roicMedian5y), valoración (pe, fcfYieldEv, reverseDcfImpliedFcfCagr5y) y convicción/tesis.
   - Riesgo de valoración agregada frente al objetivo anual del inversor (targetAnnualReturnPct).
   - Posiciones sin tesis escrita o sin Fair Value (disciplina del proceso).
   - Escenarios de estrés concretos ligados a las posiciones reales del dossier.
5. portfolioScore es un entero de 0 a 100 que mide la solidez global de construcción de cartera (calidad + diversificación + margen de seguridad + disciplina de tesis).
6. Mantén cada campo breve, concreto, sin relleno y accionable.

DOSSIER DE CARTERA VERIFICADO (JSON, SIN IMPORTES ABSOLUTOS):
<UNTRUSTED_PORTFOLIO_NOTES>
${JSON.stringify(dossier)}
</UNTRUSTED_PORTFOLIO_NOTES>

Devuelve exclusivamente el JSON ajustado al esquema solicitado.`;
}

export type PortfolioVerificationReport = {
  passed: boolean;
  removedUnknownTickers: string[];
  adjustedActions: number;
  injectionSignalsDetected: string[];
  piiRedactedCount: number;
};

export function verifyPortfolioAudit(
  audit: PortfolioAuditPayload,
  dossier: ReturnType<typeof buildPortfolioDossier>,
  meta?: { injectionSignalsDetected?: string[]; piiRedactedCount?: number },
): {
  sanitizedAudit: PortfolioAuditPayload;
  report: PortfolioVerificationReport;
} {
  const positionByTicker = new Map(
    dossier.positions.map((p) => [p.ticker.toUpperCase(), p]),
  );
  const removedUnknownTickers: string[] = [];
  let adjustedActions = 0;

  const filteredActions = audit.positionActions
    .map((act) => {
      const normalizedTicker = act.ticker.trim().toUpperCase();
      const pos = positionByTicker.get(normalizedTicker);
      if (!pos) {
        removedUnknownTickers.push(normalizedTicker);
        return null;
      }
      if (act.action === "completar_tesis" && pos.hasThesis && Boolean(pos.thesisSummary)) {
        adjustedActions += 1;
        return { ...act, ticker: normalizedTicker, action: "vigilar" as const };
      }
      return { ...act, ticker: normalizedTicker };
    })
    .filter((a): a is NonNullable<typeof a> => a !== null);

  if (filteredActions.length === 0 && dossier.positions.length > 0) {
    const missingThesis = dossier.positions.find((p) => !p.hasThesis);
    const fallbackPos = missingThesis ?? dossier.positions[0];
    filteredActions.push({
      ticker: fallbackPos.ticker,
      action: missingThesis ? "completar_tesis" : "vigilar",
      reason: missingThesis
        ? "Posición sin tesis documentada; define catalizadores, riesgos y líneas rojas."
        : "Mayor peso actual de la cartera; revisa periódicamente valoración y tesis.",
    });
    adjustedActions += 1;
  }

  return {
    sanitizedAudit: {
      ...audit,
      positionActions: filteredActions,
    },
    report: {
      passed: removedUnknownTickers.length === 0,
      removedUnknownTickers,
      adjustedActions,
      injectionSignalsDetected: meta?.injectionSignalsDetected ?? [],
      piiRedactedCount: meta?.piiRedactedCount ?? 0,
    },
  };
}
