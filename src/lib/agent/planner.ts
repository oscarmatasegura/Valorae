export type PlannedCall = {
  tool: string;
  args: Record<string, unknown>;
};

const KNOWN_TICKERS = ["GOOGL", "META", "NVDA", "TSM", "ORCL", "BABA", "MSFT", "AAPL", "AMZN", "ADBE", "ASML", "AMD", "V", "MA", "NOVA", "HARV", "VRTX"];

const NAME_TO_TICKER: [RegExp, string][] = [
  [/\bgoogle|alphabet\b/i, "GOOGL"],
  [/\bmeta|facebook\b/i, "META"],
  [/\bnvidia\b/i, "NVDA"],
  [/\btsmc|taiwan\s+semi/i, "TSM"],
  [/\boracle\b/i, "ORCL"],
  [/\balibaba\b/i, "BABA"],
  [/\bmicrosoft\b/i, "MSFT"],
  [/\bapple\b/i, "AAPL"],
  [/\bamazon\b/i, "AMZN"],
];

function extractTickersFromQuestion(question: string, fallbackTicker?: string): string[] {
  const found: string[] = [];
  for (const [regex, ticker] of NAME_TO_TICKER) {
    if (regex.test(question) && !found.includes(ticker)) found.push(ticker);
  }
  const upperMatches = question.match(/\b[A-Z]{2,5}\b/g) ?? [];
  for (const tok of upperMatches) {
    if (KNOWN_TICKERS.includes(tok) && !found.includes(tok)) found.push(tok);
  }
  if (found.length === 0 && fallbackTicker) found.push(fallbackTicker.toUpperCase());
  return found.slice(0, 4);
}

/**
 * Pure deterministic tool planner shared by the Research Agent fallback
 * and the offline AI Evaluation Lab (zero server-only/DB imports).
 */
export function planDeterministicToolCalls(
  question: string,
  fallbackTicker?: string,
  portfolio?: { ticker: string; weight: number }[],
): PlannedCall[] {
  const q = question.toLowerCase();
  const tickers = extractTickersFromQuestion(question, fallbackTicker);
  const primary = tickers[0] ?? "GOOGL";
  const calls: PlannedCall[] = [];

  const discountMatch = q.match(/(\d{1,2})\s*%/);
  const wacc = discountMatch ? Math.min(0.2, Math.max(0.05, Number(discountMatch[1]) / 100)) : 0.1;

  if (q.includes("cartera") || q.includes("portfolio") || q.includes("concentraci")) {
    if (portfolio && portfolio.length > 0) {
      calls.push({ tool: "analyzePortfolioExposure", args: { positions: portfolio } });
    }
    return calls.length > 0 ? calls : [{ tool: "getFinancialMetrics", args: { ticker: primary } }];
  }

  if ((q.includes("compar") || tickers.length >= 2) && tickers.length >= 2) {
    calls.push({ tool: "compareCompanies", args: { tickers } });
    return calls;
  }

  if (q.includes("reverse dcf") || q.includes("descuenta") || q.includes("implícito") || q.includes("implicito") || /justificar|justify|implied|priced in/.test(q)) {
    calls.push({ tool: "getFinancialMetrics", args: { ticker: primary } });
    calls.push({ tool: "calculateReverseDCF", args: { ticker: primary, wacc, terminalGrowth: 0.03, years: 5 } });
  } else if (q.includes("dcf") || q.includes("intrínseco") || q.includes("intrinseco")) {
    calls.push({ tool: "calculateDCF", args: { ticker: primary, wacc, terminalGrowth: 0.03, growthRate: 0.12, years: 5 } });
  }

  if (q.includes("riesgo") || q.includes("risk") || q.includes("10-k") || /informe|report|filing|document/.test(q) || q.includes("documento") || q.includes("capex")) {
    calls.push({ tool: "searchFinancialDocuments", args: { ticker: primary, query: question.slice(0, 120), topK: 4 } });
    if (q.includes("capex")) {
      calls.push({ tool: "getFinancialStatements", args: { ticker: primary, period: "annual", limit: 3 } });
    }
  }

  if (q.includes("estimaci") || q.includes("forward") || /consenso|consensus|estimates/.test(q)) {
    calls.push({ tool: "getAnalystEstimates", args: { ticker: primary } });
  }

  if (calls.length === 0) {
    calls.push({ tool: "getFinancialMetrics", args: { ticker: primary } });
    calls.push({ tool: "getAnalystEstimates", args: { ticker: primary } });
    calls.push({ tool: "calculateReverseDCF", args: { ticker: primary, wacc: 0.1, terminalGrowth: 0.03, years: 5 } });
  }

  return calls.slice(0, 4);
}
