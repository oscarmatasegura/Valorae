import type { FinancialPeriod } from "@/types/financial";

type SecFactEntry = {
  start?: string;
  end: string;
  val: number;
  accn?: string;
  fy?: number;
  fp?: string;
  form: string;
  filed: string;
  frame?: string;
};

type SecConcept = { units: Record<string, SecFactEntry[]> };

export type SecCompanyFacts = {
  cik: number;
  entityName: string;
  facts: {
    "us-gaap"?: Record<string, SecConcept>;
    "ifrs-full"?: Record<string, SecConcept>;
  };
};

const concepts = {
  revenue: [
    "RevenueFromContractWithCustomerExcludingAssessedTax",
    "RevenueFromContractWithCustomerIncludingAssessedTax",
    "SalesRevenueNet",
    "Revenues",
    "Revenue",
  ],
  costOfRevenue: ["CostOfRevenue", "CostOfGoodsAndServicesSold", "CostOfSales"],
  grossProfit: ["GrossProfit"],
  operatingIncome: ["OperatingIncomeLoss", "ProfitLossFromOperatingActivities"],
  netIncome: ["NetIncomeLoss", "ProfitLoss"],
  eps: ["EarningsPerShareDiluted", "DilutedEarningsLossPerShare"],
  operatingCashFlow: [
    "NetCashProvidedByUsedInOperatingActivities",
    "CashFlowsFromUsedInOperatingActivities",
  ],
  capitalExpenditures: [
    "PaymentsToAcquirePropertyPlantAndEquipment",
    "PaymentsForAdditionsToPropertyPlantAndEquipment",
    "PaymentsToAcquireProductiveAssets",
    "PaymentsToAcquirePropertyPlantAndEquipmentAndIntangibleAssets",
    "PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities",
  ],
  dilutedShares: [
    "WeightedAverageNumberOfDilutedSharesOutstanding",
    "AdjustedWeightedAverageShares",
    "WeightedAverageShares",
  ],
  cash: [
    "CashAndCashEquivalentsAtCarryingValue",
    "CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents",
    "CashAndCashEquivalents",
  ],
  debtCurrent: [
    "LongTermDebtAndFinanceLeaseObligationsCurrent",
    "LongTermDebtCurrent",
    "ShortTermBorrowings",
    "CurrentFinancialLiabilities",
  ],
  debtNoncurrent: [
    "LongTermDebtAndFinanceLeaseObligationsNoncurrent",
    "LongTermDebtNoncurrent",
    "NoncurrentFinancialLiabilities",
    "Borrowings",
  ],
  equity: [
    "StockholdersEquity",
    "StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest",
    "Equity",
  ],
  totalAssets: ["Assets"],
  stockBasedCompensation: [
    "ShareBasedCompensation",
    "AllocatedShareBasedCompensationExpense",
  ],
  shareRepurchases: [
    "PaymentsForRepurchaseOfCommonStock",
    "PaymentsForRepurchaseOfEquity",
  ],
  dividendsPaid: [
    "PaymentsOfDividendsCommonStock",
    "PaymentsOfDividends",
    "DividendsPaidClassifiedAsFinancingActivities",
  ],
  interestExpense: [
    "InterestExpense",
    "InterestExpenseDebt",
  ],
  depreciationAndAmortization: [
    "DepreciationDepletionAndAmortization",
    "DepreciationAndAmortization",
    "Depreciation",
  ],
} as const;

type ConceptKey = keyof typeof concepts;
type PeriodMode = "annual" | "quarterly" | "balance";

function durationDays(entry: SecFactEntry) {
  if (!entry.start) return null;
  return Math.round((Date.parse(entry.end) - Date.parse(entry.start)) / 86_400_000);
}

function unitEntries(concept: SecConcept | undefined, key: ConceptKey) {
  if (!concept) return [];
  const preferred = key === "eps" ? ["USD/shares"] : key === "dilutedShares" ? ["shares"] : ["USD"];
  for (const unit of preferred) {
    if (concept.units[unit]) return concept.units[unit];
  }
  return [];
}

function allEntries(facts: Record<string, SecConcept>, key: ConceptKey) {
  return concepts[key].flatMap((name) => unitEntries(facts[name], key));
}

function matchesMode(entry: SecFactEntry, mode: PeriodMode) {
  const days = durationDays(entry);
  if (mode === "balance") return !entry.start;
  if (mode === "annual") return (entry.form === "10-K" || entry.form === "20-F") && days !== null && days >= 250 && days <= 450;
  return entry.form === "10-Q" && days !== null && days >= 60 && days <= 120;
}

function selectRawValue(
  facts: Record<string, SecConcept>,
  key: ConceptKey,
  end: string,
  mode: PeriodMode,
) {
  for (const conceptName of concepts[key]) {
    const entries = unitEntries(facts[conceptName], key)
      .filter((entry) => entry.end === end && matchesMode(entry, mode))
      .sort((a, b) => b.filed.localeCompare(a.filed));
    if (entries[0]) return entries[0].val;
  }
  return null;
}

type CumulativeFlowKey =
  | "operatingCashFlow"
  | "capitalExpenditures"
  | "stockBasedCompensation"
  | "shareRepurchases"
  | "dividendsPaid";

function selectQuarterFlowEntry(
  facts: Record<string, SecConcept>,
  key: CumulativeFlowKey,
  end: string,
) {
  for (const conceptName of concepts[key]) {
    const entries = unitEntries(facts[conceptName], key)
      .filter((entry) => {
        const days = durationDays(entry);
        return entry.end === end && entry.form === "10-Q" && days !== null && days >= 60 && days <= 310;
      })
      .sort((a, b) => b.filed.localeCompare(a.filed));
    if (entries[0]) return { conceptName, entry: entries[0] };
  }
  return null;
}

function selectStandaloneQuarterFlow(
  facts: Record<string, SecConcept>,
  key: CumulativeFlowKey,
  anchor: SecFactEntry,
  anchors: SecFactEntry[],
) {
  const current = selectQuarterFlowEntry(facts, key, anchor.end);
  if (!current) return null;
  const currentDays = durationDays(current.entry);
  if (currentDays !== null && currentDays <= 120) return current.entry.val;

  const quarter = Number(anchor.fp?.slice(1));
  if (!Number.isInteger(quarter) || quarter <= 1) return current.entry.val;
  const anchorEndMs = Date.parse(anchor.end);
  const previousAnchor = anchors
    .filter((candidate) => {
      if (candidate.fp !== `Q${quarter - 1}`) return false;
      const diffDays = (anchorEndMs - Date.parse(candidate.end)) / 86_400_000;
      return diffDays >= 60 && diffDays <= 130;
    })
    .sort((a, b) => b.end.localeCompare(a.end))[0];
  if (!previousAnchor) return null;

  const previousEntries = unitEntries(facts[current.conceptName], key)
    .filter((entry) => {
      const days = durationDays(entry);
      return entry.end === previousAnchor.end
        && entry.form === "10-Q"
        && days !== null
        && days >= 60
        && days <= 310;
    })
    .sort((a, b) => {
      const durationDifference = (durationDays(b) ?? 0) - (durationDays(a) ?? 0);
      return durationDifference || b.filed.localeCompare(a.filed);
    });
  if (!previousEntries[0]) return null;
  return current.entry.val - previousEntries[0].val;
}

function scale(value: number | null) {
  return value === null ? null : value / 1_000_000;
}

function absOrNull(value: number | null) {
  return value === null ? null : Math.abs(value);
}

function createPeriod(
  facts: Record<string, SecConcept>,
  anchor: SecFactEntry,
  mode: "annual" | "quarterly",
  adrRatio = 1,
): FinancialPeriod {
  const revenue = scale(selectRawValue(facts, "revenue", anchor.end, mode));
  const costOfRevenue = scale(selectRawValue(facts, "costOfRevenue", anchor.end, mode));
  const reportedGrossProfit = scale(selectRawValue(facts, "grossProfit", anchor.end, mode));
  const operatingIncome = scale(selectRawValue(facts, "operatingIncome", anchor.end, mode));
  const operatingCashFlow = scale(selectRawValue(facts, "operatingCashFlow", anchor.end, mode));
  const capitalExpenditures = absOrNull(scale(selectRawValue(facts, "capitalExpenditures", anchor.end, mode)));
  const currentDebt = scale(selectRawValue(facts, "debtCurrent", anchor.end, "balance"));
  const noncurrentDebt = scale(selectRawValue(facts, "debtNoncurrent", anchor.end, "balance"));
  const totalDebt = currentDebt === null && noncurrentDebt === null
    ? null
    : (currentDebt ?? 0) + (noncurrentDebt ?? 0);
  const depreciationAndAmortization = absOrNull(
    scale(selectRawValue(facts, "depreciationAndAmortization", anchor.end, mode)),
  );
  const ebitda = operatingIncome !== null && depreciationAndAmortization !== null
    ? operatingIncome + depreciationAndAmortization
    : null;
  const interestExpense = absOrNull(scale(selectRawValue(facts, "interestExpense", anchor.end, mode)));
  const stockBasedCompensation = scale(selectRawValue(facts, "stockBasedCompensation", anchor.end, mode));
  const shareRepurchases = absOrNull(scale(selectRawValue(facts, "shareRepurchases", anchor.end, mode)));
  const dividendsPaid = absOrNull(scale(selectRawValue(facts, "dividendsPaid", anchor.end, mode)));
  const totalAssets = scale(selectRawValue(facts, "totalAssets", anchor.end, "balance"));
  const endYear = Number(anchor.end.slice(0, 4));
  // For annual 10-K comparative periods, anchor.fy may hold the filing year (endYear + 1),
  // whereas for quarterly 10-Q non-calendar fiscal years (NVDA, ORCL), endYear + 1 is accurate.
  const fiscalYear = mode === "annual"
    ? (anchor.fy && anchor.fy <= endYear && endYear - anchor.fy <= 1 ? anchor.fy : endYear)
    : (anchor.fy && Math.abs(anchor.fy - endYear) <= 1 ? anchor.fy : endYear);
  const fiscalQuarter = mode === "quarterly" && anchor.fp?.match(/^Q[1-4]$/)
    ? Number(anchor.fp.slice(1))
    : undefined;

  return {
    id: `sec-${anchor.end}-${mode}`,
    label: mode === "annual" ? `FY ${fiscalYear}` : `Q${fiscalQuarter ?? "?"} ${fiscalYear}`,
    fiscalYear,
    fiscalQuarter,
    periodEnd: anchor.end,
    filingDate: anchor.filed,
    kind: "historical",
    source: `SEC EDGAR XBRL${anchor.accn ? ` · ${anchor.accn}` : ""}`,
    currency: "USD",
    revenue,
    grossProfit: reportedGrossProfit ?? (revenue !== null && costOfRevenue !== null ? revenue - costOfRevenue : null),
    operatingIncome,
    netIncome: scale(selectRawValue(facts, "netIncome", anchor.end, mode)),
    eps: (() => {
      const rawEps = selectRawValue(facts, "eps", anchor.end, mode);
      return rawEps === null ? null : rawEps * adrRatio;
    })(),
    operatingCashFlow,
    capitalExpenditures,
    freeCashFlow: operatingCashFlow !== null && capitalExpenditures !== null
      ? operatingCashFlow - capitalExpenditures
      : null,
    dilutedShares: (() => {
      const rawShares = scale(selectRawValue(facts, "dilutedShares", anchor.end, mode));
      return rawShares === null ? null : rawShares / adrRatio;
    })(),
    cash: scale(selectRawValue(facts, "cash", anchor.end, "balance")),
    totalDebt,
    totalEquity: scale(selectRawValue(facts, "equity", anchor.end, "balance")),
    totalAssets,
    ebitda,
    depreciationAndAmortization,
    interestExpense,
    stockBasedCompensation,
    shareRepurchases,
    dividendsPaid,
  };
}

function uniqueAnchors(entries: SecFactEntry[]) {
  const byEnd = new Map<string, SecFactEntry>();
  // Keep the earliest filing anchor per periodEnd for true point-in-time metadata
  // (fy, fp, filingDate); selectRawValue sorts descending to pick latest restatements.
  for (const entry of [...entries].sort((a, b) => a.filed.localeCompare(b.filed))) {
    if (!byEnd.has(entry.end)) byEnd.set(entry.end, entry);
  }
  return [...byEnd.values()].sort((a, b) => a.end.localeCompare(b.end));
}

function hydrateQuarterlyCashFlows(
  facts: Record<string, SecConcept>,
  periods: FinancialPeriod[],
  anchors: SecFactEntry[],
) {
  const anchorsByEnd = new Map(anchors.map((anchor) => [anchor.end, anchor]));
  return periods.map((period) => {
    const anchor = anchorsByEnd.get(period.periodEnd);
    if (!anchor) return period;
    const operatingCashFlow = scale(selectStandaloneQuarterFlow(facts, "operatingCashFlow", anchor, anchors));
    const capitalExpenditures = absOrNull(scale(selectStandaloneQuarterFlow(facts, "capitalExpenditures", anchor, anchors)));
    const stockBasedCompensation = scale(selectStandaloneQuarterFlow(facts, "stockBasedCompensation", anchor, anchors));
    const shareRepurchases = absOrNull(scale(selectStandaloneQuarterFlow(facts, "shareRepurchases", anchor, anchors)));
    const dividendsPaid = absOrNull(scale(selectStandaloneQuarterFlow(facts, "dividendsPaid", anchor, anchors)));
    return {
      ...period,
      operatingCashFlow,
      capitalExpenditures,
      freeCashFlow: operatingCashFlow !== null && capitalExpenditures !== null
        ? operatingCashFlow - capitalExpenditures
        : null,
      stockBasedCompensation: stockBasedCompensation ?? period.stockBasedCompensation ?? null,
      shareRepurchases: shareRepurchases ?? period.shareRepurchases ?? null,
      dividendsPaid: dividendsPaid ?? period.dividendsPaid ?? null,
    };
  });
}

const requiredFlowKeys = [
  "revenue",
  "grossProfit",
  "operatingIncome",
  "netIncome",
  "operatingCashFlow",
  "capitalExpenditures",
  "freeCashFlow",
] as const;

const optionalFlowKeys = [
  "ebitda",
  "depreciationAndAmortization",
  "interestExpense",
  "stockBasedCompensation",
  "shareRepurchases",
  "dividendsPaid",
] as const;

function deriveFourthQuarters(annual: FinancialPeriod[], quarters: FinancialPeriod[]) {
  const derived: FinancialPeriod[] = [];
  for (const year of annual) {
    const yearEndMs = Date.parse(year.periodEnd);
    const hasQ4 = quarters.some((quarter) => {
      const qEndMs = Date.parse(quarter.periodEnd);
      const diffDays = Math.abs(yearEndMs - qEndMs) / 86_400_000;
      return quarter.fiscalQuarter === 4 && diffDays <= 20;
    });
    if (hasQ4) continue;

    // Match strictly prior Q1-Q3 ending 45..335 days before the annual periodEnd
    // so non-calendar fiscal years (NVDA, ORCL, MSFT, AAPL) never subtract next FY's quarters.
    const candidatesByQuarter = new Map<number, FinancialPeriod>();
    for (const quarter of quarters) {
      const qNum = quarter.fiscalQuarter ?? 0;
      if (![1, 2, 3].includes(qNum)) continue;
      if (quarter.periodEnd >= year.periodEnd) continue;
      const diffDays = (yearEndMs - Date.parse(quarter.periodEnd)) / 86_400_000;
      if (diffDays < 45 || diffDays > 335) continue;
      const existing = candidatesByQuarter.get(qNum);
      if (!existing || quarter.periodEnd > existing.periodEnd) {
        candidatesByQuarter.set(qNum, quarter);
      }
    }
    if (candidatesByQuarter.size !== 3) continue;
    const firstThree = [...candidatesByQuarter.values()];
    const q4: FinancialPeriod = {
      ...year,
      id: `sec-derived-${year.periodEnd}-q4`,
      label: `Q4 ${year.fiscalYear}`,
      fiscalQuarter: 4,
      source: `Calculated from SEC XBRL · FY ${year.fiscalYear} minus Q1–Q3`,
    };
    for (const key of requiredFlowKeys) {
      const annualValue = year[key];
      const quarterValues = firstThree.map((quarter) => quarter[key]);
      q4[key] = annualValue === null || quarterValues.some((value) => value === null)
        ? null
        : annualValue - quarterValues.reduce<number>((sum, value) => sum + (value ?? 0), 0);
    }
    for (const key of optionalFlowKeys) {
      const annualValue = year[key] ?? null;
      const quarterValues = firstThree.map((quarter) => quarter[key] ?? null);
      q4[key] = annualValue === null || quarterValues.some((value) => value === null)
        ? null
        : annualValue - quarterValues.reduce<number>((sum, value) => sum + (value ?? 0), 0);
    }
    q4.dilutedShares = year.dilutedShares;
    q4.eps = q4.netIncome !== null && q4.dilutedShares
      ? q4.netIncome / q4.dilutedShares
      : null;
    derived.push(q4);
  }
  return derived;
}

export function normalizeSecCompanyFacts(
  payload: SecCompanyFacts,
  options?: { adrRatio?: number },
) {
  const adrRatio = options?.adrRatio && options.adrRatio > 0 ? options.adrRatio : 1;
  const facts = {
    ...(payload.facts["ifrs-full"] ?? {}),
    ...(payload.facts["us-gaap"] ?? {}),
  };
  const anchorKeys: ConceptKey[] = ["revenue", "netIncome", "operatingCashFlow"];
  const candidates = anchorKeys.flatMap((key) => allEntries(facts, key));
  const annualAnchors = uniqueAnchors(candidates.filter((entry) => matchesMode(entry, "annual")));
  const quarterlyAnchors = uniqueAnchors(
    candidates.filter(
      (entry) => matchesMode(entry, "quarterly") && /^Q[1-3]$/.test(entry.fp ?? ""),
    ),
  );
  const annual = annualAnchors.map((anchor) => createPeriod(facts, anchor, "annual", adrRatio)).slice(-12);
  const reportedQuarters = hydrateQuarterlyCashFlows(
    facts,
    quarterlyAnchors.map((anchor) => createPeriod(facts, anchor, "quarterly", adrRatio)),
    quarterlyAnchors,
  );
  const quarterly = [...reportedQuarters, ...deriveFourthQuarters(annual, reportedQuarters)]
    .sort((a, b) => a.periodEnd.localeCompare(b.periodEnd))
    .slice(-16);
  return { annual, quarterly };
}

export class SecCompanyFactsClient {
  private readonly cache = new Map<string, { expiresAt: number; value: ReturnType<typeof normalizeSecCompanyFacts> }>();

  async getFinancials(cik: string, options?: { adrRatio?: number }) {
    const paddedCik = cik.replace(/\D/g, "").padStart(10, "0");
    const adrRatio = options?.adrRatio && options.adrRatio > 0 ? options.adrRatio : 1;
    const cacheKey = `${paddedCik}:${adrRatio}`;
    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) return cached.value;
    const response = await fetch(`https://data.sec.gov/api/xbrl/companyfacts/CIK${paddedCik}.json`, {
      headers: {
        "User-Agent": process.env.SEC_USER_AGENT ?? "VeriCap local research contact@vericap.local",
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`SEC Company Facts request failed with HTTP ${response.status}`);
    const value = normalizeSecCompanyFacts(await response.json() as SecCompanyFacts, { adrRatio });
    this.cache.set(cacheKey, { expiresAt: Date.now() + 21_600_000, value });
    return value;
  }
}
