import Decimal from "decimal.js";

export type TransactionType = "BUY" | "SELL" | "DIVIDEND";

export type PortfolioTransaction = {
  id: string;
  ticker: string;
  type: TransactionType;
  date: string;
  shares: number;
  price: number;
  fee: number;
  note?: string;
};

export type FairValueEntry = {
  ticker: string;
  fairValue: number;
  targetBuyPrice: number;
  note?: string;
  updatedAt: string;
};

export type ThesisStatus = "watching" | "buying" | "holding" | "trimming" | "sold";
export type MoatTrend = "widening" | "stable" | "narrowing";
export type Conviction = "high" | "medium" | "low";

export type ThesisVersion = {
  id: string;
  date: string;
  summary: string;
  moatTrend: MoatTrend;
  status: ThesisStatus;
  note: string;
};

export type QualityWeights = {
  profitability: number;
  growth: number;
  capital: number;
  solvency: number;
};

export type UserSettings = {
  profileName: string;
  baseCurrency: "USD" | "EUR";
  targetAnnualReturn: number;
  defaultWacc: number;
  defaultMarginOfSafety: number;
  defaultCalculatorMode: "simple" | "advanced";
  defaultChartHorizon: "3y" | "5y" | "10y" | "quarterly";
  showBarLabels: boolean;
  privacyByDefault: boolean;
  qualityWeights: QualityWeights;
  aiModel: string;
  aiTone: "critical" | "balanced";
  developerMode?: boolean;
};

export type ThesisConditionOperator = "gt" | "gte" | "lt" | "lte";

export type ThesisConditionMetric =
  | "revenueCagr3y"
  | "fcfCagr3y"
  | "epsCagr3y"
  | "roicMedian5y"
  | "operatingMargin"
  | "grossMargin"
  | "fcfMargin"
  | "netDebtToEbitda"
  | "sbcToFcf"
  | "shareChangeCagr"
  | "pe"
  | "forwardPeFy1"
  | "fcfYieldEv";

export type ThesisConditionSeverity = "alta" | "media";

export type ThesisConditionStatus =
  | "cumplida"
  | "en_vigilancia"
  | "incumplida"
  | "informacion_insuficiente"
  | "pendiente_actualizacion";

export type ThesisCondition = {
  id: string;
  metric: ThesisConditionMetric;
  label: string;
  operator: ThesisConditionOperator;
  threshold: number;
  unit: "pct" | "multiple";
  tolerancePct?: number;
  severity: ThesisConditionSeverity;
  source?: "manual" | "ai_approved";
  active: boolean;
  note?: string;
};

export type ThesisConditionEvaluation = {
  conditionId: string;
  metric: ThesisConditionMetric;
  label: string;
  operator: ThesisConditionOperator;
  threshold: number;
  unit: "pct" | "multiple";
  actualValue: number | null;
  status: ThesisConditionStatus;
  severity: ThesisConditionSeverity;
  evidenceId: string | null;
  explanation: string;
  changedFromPrevious?: boolean;
};

export type ThesisAlert = {
  id: string;
  ticker: string;
  conditionId: string;
  label: string;
  severity: ThesisConditionSeverity;
  status: "incumplida" | "en_vigilancia";
  message: string;
  createdAt: string;
  acknowledged?: boolean;
};

export type ThesisOverallHealth =
  | "saludable"
  | "en_vigilancia"
  | "deteriorada"
  | "informacion_insuficiente"
  | "sin_condiciones";

export type ThesisHealthReport = {
  ticker: string;
  evaluatedAt: string;
  overallStatus: ThesisOverallHealth;
  counts: {
    cumplida: number;
    en_vigilancia: number;
    incumplida: number;
    informacion_insuficiente: number;
    pendiente_actualizacion: number;
  };
  evaluations: ThesisConditionEvaluation[];
  alerts: ThesisAlert[];
};

export type ThesisAuditVerdict = "solida" | "con_matices" | "vulnerable";

export type ThesisAuditClaim = {
  claim: string;
  status: "respaldado" | "contradicho" | "no_verificable";
  evidence: string;
  evidenceIds?: string[];
  resolvedEvidence?: {
    sourceUrl?: string;
    id: string;
    label: string;
    value: string | null;
    fiscalPeriod: string | null;
    kind: "reported" | "calculated" | "estimated";
  }[];
};

export type AuditVerificationSummary = {
  passed: boolean;
  verifiedClaims: number;
  secCoverage?: "empty" | "unavailable" | "no_match" | "included" | "demo";
  secPassages?: number;
  downgradedClaims: number;
  removedHallucinatedIds: number;
  retryPerformed: boolean;
  injectionSignalsDetected: string[];
  piiRedactedCount: number;
  issues: { claimIndex: number; code: string; detail: string }[];
};

export type ThesisAuditBlindSpot = {
  title: string;
  detail: string;
  severity: "alta" | "media";
};

export type ThesisAuditResult = {
  verdict: ThesisAuditVerdict;
  alignmentScore: number;
  headline: string;
  claims: ThesisAuditClaim[];
  blindSpots: ThesisAuditBlindSpot[];
  toughQuestions: string[];
  fairValueCheck: string;
  verification?: AuditVerificationSummary;
  modelUsed: string;
  auditedAt: string;
};

export type PortfolioAuditVerdict = "equilibrada" | "con_matices" | "riesgo_elevado";

export type PortfolioAuditFinding = {
  title: string;
  category: "concentracion" | "calidad" | "valoracion" | "riesgo_oculto" | "asignacion";
  severity: "alta" | "media" | "positiva";
  evidence: string;
};

export type PortfolioAuditAction = {
  ticker: string;
  action: "vigilar" | "revisar_peso" | "oportunidad" | "completar_tesis";
  reason: string;
};

export type PortfolioAuditStressScenario = {
  scenario: string;
  impact: string;
};

export type PortfolioAuditResult = {
  verdict: PortfolioAuditVerdict;
  portfolioScore: number;
  headline: string;
  strengths: string[];
  findings: PortfolioAuditFinding[];
  positionActions: PortfolioAuditAction[];
  stressScenarios: PortfolioAuditStressScenario[];
  toughQuestions: string[];
  modelUsed: string;
  auditedAt: string;
};

export type CompanyThesis = {
  ticker: string;
  status: ThesisStatus;
  conviction: Conviction;
  moatTrend: MoatTrend;
  summary: string;
  catalysts: string;
  risks: string;
  redLines: string;
  preEarnings?: string;
  postEarnings?: string;
  postMortem?: string;
  horizonYears?: number;
  entryPrice?: number;
  targetReturn?: number;
  conditions?: ThesisCondition[];
  lastHealthReport?: ThesisHealthReport;
  healthHistory?: { evaluatedAt: string; overallStatus: ThesisOverallHealth; breachedCount: number; watchCount: number }[];
  lastAudit?: ThesisAuditResult;
  updatedAt: string;
  versions: ThesisVersion[];
};

export type PortfolioCompanyMeta = {
  name: string;
  currency: string;
  sector: string;
  archetype: string;
  accent: string;
  qualityScore: number | null;
  valuationScore: number | null;
  roic: number | null;
  fcfYield: number | null;
  reverseDcfImpliedGrowth: number | null;
};

export type PortfolioBreakdownSlice = {
  name: string;
  weight: number;
  color: string;
};

export type PortfolioQualitySummary = {
  weightedQualityScore: number | null;
  weightedRoic: number | null;
  weightedFcfYield: number | null;
  weightedUpsideToFv: number | null;
  top3Concentration: number;
  bySector: PortfolioBreakdownSlice[];
  byArchetype: PortfolioBreakdownSlice[];
};

export type OpenPosition = {
  ticker: string;
  shares: number;
  avgCost: number;
  costBasis: number;
  currentPrice: number | null;
  marketValue: number | null;
  weight: number | null;
  unrealizedPnl: number | null;
  unrealizedPnlPct: number | null;
  realizedPnl: number;
  dividends: number;
  totalPnl: number | null;
  fairValue: number | null;
  targetBuyPrice: number | null;
  upsideToFairValue: number | null;
  marginOfSafety: number | null;
  belowTargetBuy: boolean;
};

export type ClosedPosition = {
  ticker: string;
  realizedPnl: number;
  totalInvested: number;
  returnPct: number | null;
  dividends: number;
  lastExitDate: string;
};

export type EnrichedTransaction = PortfolioTransaction & {
  realizedPnl: number | null;
};

export type PortfolioCalculation = {
  positions: OpenPosition[];
  closedPositions: ClosedPosition[];
  enrichedTransactions: EnrichedTransaction[];
  totals: {
    marketValue: number;
    costBasis: number;
    unrealizedPnl: number;
    realizedPnl: number;
    dividends: number;
    totalPnl: number;
    totalReturnPct: number | null;
  };
};

type Ledger = {
  shares: Decimal;
  costBasis: Decimal;
  realizedPnl: Decimal;
  totalBoughtCost: Decimal;
  dividends: Decimal;
  lastExitDate: string;
};

export function calculatePortfolio(
  transactions: PortfolioTransaction[],
  currentPrices: Record<string, number>,
  fairValues: Record<string, FairValueEntry>,
): PortfolioCalculation {
  const sorted = [...transactions].sort(
    (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id),
  );

  const ledgers = new Map<string, Ledger>();
  const enrichedTransactions: EnrichedTransaction[] = [];

  for (const tx of sorted) {
    const ticker = tx.ticker.trim().toUpperCase();
    const ledger: Ledger = ledgers.get(ticker) ?? {
      shares: new Decimal(0),
      costBasis: new Decimal(0),
      realizedPnl: new Decimal(0),
      totalBoughtCost: new Decimal(0),
      dividends: new Decimal(0),
      lastExitDate: tx.date,
    };

    const shares = new Decimal(Math.max(0, tx.shares));
    const price = new Decimal(Math.max(0, tx.price));
    const fee = new Decimal(Math.max(0, tx.fee || 0));
    let txRealized: number | null = null;

    if (tx.type === "BUY") {
      const totalCost = shares.times(price).plus(fee);
      ledger.shares = ledger.shares.plus(shares);
      ledger.costBasis = ledger.costBasis.plus(totalCost);
      ledger.totalBoughtCost = ledger.totalBoughtCost.plus(totalCost);
    } else if (tx.type === "SELL") {
      const qtyToSell = Decimal.min(shares, ledger.shares);
      if (qtyToSell.gt(0) && ledger.shares.gt(0)) {
        const avgCost = ledger.costBasis.div(ledger.shares);
        const removedCost = avgCost.times(qtyToSell);
        const proceeds = qtyToSell.times(price).minus(fee);
        const realized = proceeds.minus(removedCost);
        ledger.shares = ledger.shares.minus(qtyToSell);
        ledger.costBasis = Decimal.max(0, ledger.costBasis.minus(removedCost));
        ledger.realizedPnl = ledger.realizedPnl.plus(realized);
        ledger.lastExitDate = tx.date;
        txRealized = realized.toDecimalPlaces(2).toNumber();
      }
    } else if (tx.type === "DIVIDEND") {
      const netDiv = shares.gt(0) ? shares.times(price).minus(fee) : price.minus(fee);
      ledger.dividends = ledger.dividends.plus(netDiv);
    }

    ledgers.set(ticker, ledger);
    enrichedTransactions.push({ ...tx, ticker, realizedPnl: txRealized });
  }

  let totalMarketValue = new Decimal(0);
  let totalOpenCost = new Decimal(0);
  let totalUnrealized = new Decimal(0);
  let totalRealized = new Decimal(0);
  let totalDividends = new Decimal(0);
  let totalBoughtAll = new Decimal(0);

  const rawPositions: Omit<OpenPosition, "weight">[] = [];
  const closedPositions: ClosedPosition[] = [];

  for (const [ticker, ledger] of ledgers.entries()) {
    totalRealized = totalRealized.plus(ledger.realizedPnl);
    totalDividends = totalDividends.plus(ledger.dividends);
    totalBoughtAll = totalBoughtAll.plus(ledger.totalBoughtCost);

    if (ledger.shares.gt(0.00001)) {
      const avgCost = ledger.costBasis.div(ledger.shares);
      const currentPrice = currentPrices[ticker] ?? null;
      const marketValue = currentPrice !== null ? ledger.shares.times(currentPrice) : null;
      const unrealized = marketValue !== null ? marketValue.minus(ledger.costBasis) : null;
      const unrealizedPct = unrealized !== null && ledger.costBasis.gt(0)
        ? unrealized.div(ledger.costBasis).toNumber()
        : null;

      if (marketValue !== null) totalMarketValue = totalMarketValue.plus(marketValue);
      totalOpenCost = totalOpenCost.plus(ledger.costBasis);
      if (unrealized !== null) totalUnrealized = totalUnrealized.plus(unrealized);

      const fvEntry = fairValues[ticker];
      const fv = fvEntry?.fairValue ?? null;
      const targetBuy = fvEntry?.targetBuyPrice ?? null;
      const upside = fv !== null && currentPrice !== null && currentPrice > 0
        ? fv / currentPrice - 1
        : null;
      const mos = fv !== null && fv > 0 && currentPrice !== null
        ? 1 - currentPrice / fv
        : null;

      rawPositions.push({
        ticker,
        shares: ledger.shares.toDecimalPlaces(4).toNumber(),
        avgCost: avgCost.toDecimalPlaces(2).toNumber(),
        costBasis: ledger.costBasis.toDecimalPlaces(2).toNumber(),
        currentPrice,
        marketValue: marketValue !== null ? marketValue.toDecimalPlaces(2).toNumber() : null,
        unrealizedPnl: unrealized !== null ? unrealized.toDecimalPlaces(2).toNumber() : null,
        unrealizedPnlPct: unrealizedPct !== null ? Number(unrealizedPct.toFixed(4)) : null,
        realizedPnl: ledger.realizedPnl.toDecimalPlaces(2).toNumber(),
        dividends: ledger.dividends.toDecimalPlaces(2).toNumber(),
        totalPnl: unrealized !== null
          ? unrealized.plus(ledger.realizedPnl).plus(ledger.dividends).toDecimalPlaces(2).toNumber()
          : null,
        fairValue: fv,
        targetBuyPrice: targetBuy,
        upsideToFairValue: upside !== null ? Number(upside.toFixed(4)) : null,
        marginOfSafety: mos !== null ? Number(mos.toFixed(4)) : null,
        belowTargetBuy: Boolean(targetBuy !== null && currentPrice !== null && currentPrice <= targetBuy),
      });
    } else if (ledger.totalBoughtCost.gt(0)) {
      closedPositions.push({
        ticker,
        realizedPnl: ledger.realizedPnl.toDecimalPlaces(2).toNumber(),
        totalInvested: ledger.totalBoughtCost.toDecimalPlaces(2).toNumber(),
        returnPct: ledger.totalBoughtCost.gt(0)
          ? ledger.realizedPnl.plus(ledger.dividends).div(ledger.totalBoughtCost).toDecimalPlaces(4).toNumber()
          : null,
        dividends: ledger.dividends.toDecimalPlaces(2).toNumber(),
        lastExitDate: ledger.lastExitDate,
      });
    }
  }

  const positions: OpenPosition[] = rawPositions
    .map((p) => ({
      ...p,
      weight: p.marketValue !== null && totalMarketValue.gt(0)
        ? Number((p.marketValue / totalMarketValue.toNumber()).toFixed(4))
        : null,
    }))
    .sort((a, b) => (b.weight ?? -1) - (a.weight ?? -1));

  const totalPnl = totalUnrealized.plus(totalRealized).plus(totalDividends);

  return {
    positions,
    closedPositions: closedPositions.sort((a, b) => b.lastExitDate.localeCompare(a.lastExitDate)),
    enrichedTransactions: [...enrichedTransactions].reverse(),
    totals: {
      marketValue: totalMarketValue.toDecimalPlaces(2).toNumber(),
      costBasis: totalOpenCost.toDecimalPlaces(2).toNumber(),
      unrealizedPnl: totalUnrealized.toDecimalPlaces(2).toNumber(),
      realizedPnl: totalRealized.toDecimalPlaces(2).toNumber(),
      dividends: totalDividends.toDecimalPlaces(2).toNumber(),
      totalPnl: totalPnl.toDecimalPlaces(2).toNumber(),
      totalReturnPct: totalBoughtAll.gt(0)
        ? totalPnl.div(totalBoughtAll).toDecimalPlaces(4).toNumber()
        : null,
    },
  };
}

const SLICE_PALETTE = ["#3b82f6", "#10b981", "#8b5cf6", "#f59e0b", "#06b6d4", "#f43f5e", "#ec4899"];

function weightedAvg(
  positions: OpenPosition[],
  getter: (p: OpenPosition) => number | null | undefined,
): number | null {
  let num = 0;
  let den = 0;
  for (const pos of positions) {
    const val = getter(pos);
    const w = pos.weight;
    if (val !== null && val !== undefined && Number.isFinite(val) && w !== null && w > 0) {
      num += val * w;
      den += w;
    }
  }
  return den > 0 ? num / den : null;
}

export function calculatePortfolioQuality(
  positions: OpenPosition[],
  meta: Record<string, PortfolioCompanyMeta>,
): PortfolioQualitySummary {
  const weightedQualityScore = weightedAvg(positions, (p) => meta[p.ticker]?.qualityScore);
  const weightedRoic = weightedAvg(positions, (p) => meta[p.ticker]?.roic);
  const weightedFcfYield = weightedAvg(positions, (p) => meta[p.ticker]?.fcfYield);
  const weightedUpsideToFv = weightedAvg(positions, (p) => p.upsideToFairValue);

  const sortedWeights = positions
    .map((p) => p.weight ?? 0)
    .sort((a, b) => b - a);
  const top3Concentration = Number(
    sortedWeights.slice(0, 3).reduce((sum, w) => sum + w, 0).toFixed(4),
  );

  const sectorMap = new Map<string, number>();
  const archetypeMap = new Map<string, number>();

  for (const pos of positions) {
    const w = pos.weight ?? 0;
    if (w <= 0) continue;
    const m = meta[pos.ticker];
    const sector = m?.sector ?? "Otros";
    const archetype = m?.archetype ?? "Sin clasificar";
    sectorMap.set(sector, (sectorMap.get(sector) ?? 0) + w);
    archetypeMap.set(archetype, (archetypeMap.get(archetype) ?? 0) + w);
  }

  const toSlices = (map: Map<string, number>): PortfolioBreakdownSlice[] =>
    [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name, weight], idx) => ({
        name,
        weight: Number(weight.toFixed(4)),
        color: SLICE_PALETTE[idx % SLICE_PALETTE.length],
      }));

  return {
    weightedQualityScore: weightedQualityScore !== null ? Math.round(weightedQualityScore) : null,
    weightedRoic,
    weightedFcfYield,
    weightedUpsideToFv,
    top3Concentration,
    bySector: toSlices(sectorMap),
    byArchetype: toSlices(archetypeMap),
  };
}
