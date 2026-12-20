export type DiscoveredSecFiling = {
  ticker: string;
  cik: string;
  formType: string;
  accessionNumber: string;
  filingDate: string;
  fiscalYear: number | null;
  primaryDocument: string;
  sourceUrl: string;
};

type SecTickerEntry = { cik_str: number; ticker: string; title: string };
type SecSubmissions = {
  filings?: {
    recent?: {
      form?: string[];
      accessionNumber?: string[];
      filingDate?: string[];
      reportDate?: string[];
      primaryDocument?: string[];
    };
  };
};

let tickerCikCache: { expiresAt: number; map: Map<string, string> } | null = null;

function getSecUserAgent(): string {
  const configured = process.env.SEC_USER_AGENT?.trim();
  if (configured && configured.length >= 6) return configured;
  return "Valorae local research app";
}

async function fetchWithRetry(url: string, options: { maxBytes?: number; timeoutMs?: number; retries?: number } = {}) {
  const retries = options.retries ?? 3;
  const timeoutMs = options.timeoutMs ?? 15_000;
  let lastError: unknown;

  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": getSecUserAgent(),
          Accept: "text/html,application/json;q=0.9,*/*;q=0.8",
        },
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
      });
      if (res.status === 429 || res.status >= 500) {
        lastError = new Error(`SEC HTTP ${res.status}`);
        await new Promise((r) => setTimeout(r, 400 * 2 ** attempt));
        continue;
      }
      if (!res.ok) throw new Error(`SEC HTTP ${res.status}`);
      if (!options.maxBytes) return await res.text();

      const reader = res.body?.getReader();
      if (!reader) return (await res.text()).slice(0, options.maxBytes);
      const decoder = new TextDecoder("utf-8");
      let total = 0;
      let out = "";
      while (total < options.maxBytes) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        out += decoder.decode(value, { stream: true });
      }
      reader.cancel().catch(() => {});
      return out;
    } catch (err) {
      lastError = err;
      if (attempt < retries - 1) {
        await new Promise((r) => setTimeout(r, 400 * 2 ** attempt));
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error("SEC fetch failed");
}

export async function resolveTickerToCik(ticker: string): Promise<string | null> {
  const clean = ticker.trim().toUpperCase();
  if (!tickerCikCache || tickerCikCache.expiresAt <= Date.now()) {
    const raw = await fetchWithRetry("https://www.sec.gov/files/company_tickers.json");
    const json = JSON.parse(raw) as Record<string, SecTickerEntry>;
    const map = new Map<string, string>();
    for (const entry of Object.values(json)) {
      const k = entry.ticker.toUpperCase();
      if (!map.has(k)) map.set(k, String(entry.cik_str).padStart(10, "0"));
    }
    tickerCikCache = { expiresAt: Date.now() + 86_400_000, map };
  }
  return tickerCikCache.map.get(clean) ?? null;
}

export async function discoverSecFilings(
  ticker: string,
  formTypes: string[] = ["10-K", "10-Q", "20-F", "8-K"],
  limit = 6,
): Promise<DiscoveredSecFiling[]> {
  const clean = ticker.trim().toUpperCase();
  const cik = await resolveTickerToCik(clean);
  if (!cik) return [];

  const raw = await fetchWithRetry(`https://data.sec.gov/submissions/CIK${cik}.json`);
  const json = JSON.parse(raw) as SecSubmissions;
  const recent = json.filings?.recent;
  if (!recent?.form || !recent.accessionNumber || !recent.filingDate || !recent.primaryDocument) {
    return [];
  }

  const allowed = new Set(formTypes.map((f) => f.toUpperCase()));
  const cikNoPad = String(Number(cik));
  const out: DiscoveredSecFiling[] = [];

  for (let i = 0; i < recent.form.length && out.length < limit; i++) {
    const form = recent.form[i]?.toUpperCase() ?? "";
    if (!allowed.has(form)) continue;
    const accn = recent.accessionNumber[i];
    const filingDate = recent.filingDate[i];
    const primaryDocument = recent.primaryDocument[i];
    if (!accn || !filingDate || !primaryDocument) continue;
    const reportDate = recent.reportDate?.[i] ?? "";
    const fy = /^\d{4}/.test(reportDate) ? Number(reportDate.slice(0, 4)) : Number(filingDate.slice(0, 4));
    const accnNoDashes = accn.replaceAll("-", "");
    out.push({
      ticker: clean,
      cik,
      formType: form,
      accessionNumber: accn,
      filingDate,
      fiscalYear: Number.isFinite(fy) ? fy : null,
      primaryDocument,
      sourceUrl: `https://www.sec.gov/Archives/edgar/data/${cikNoPad}/${accnNoDashes}/${primaryDocument}`,
    });
  }

  return out;
}

export async function downloadSecFilingHtml(url: string): Promise<string> {
  // Enforce official sec.gov origin allowlist (prevents SSRF)
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || parsed.hostname !== "www.sec.gov") {
    throw new Error("Solo se permiten descargas desde https://www.sec.gov");
  }
  return fetchWithRetry(url, { maxBytes: 1_500_000, timeoutMs: 20_000, retries: 2 });
}
