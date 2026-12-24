import { hybridRetrieveChunks } from "@/lib/rag/retrieval";
import type { FinancialEvidence } from "@/lib/trust/evidence";
import type { StoredDocumentChunk } from "@/server/repositories/types";

// Search locally. Never send the investor's thesis to an embedding service.
const SEC_ARCHIVE_URL_RE = /^https:\/\/(?:www\.)?sec\.gov\/Archives\//i;
const MAX_PASSAGES = 12;
const MAX_PER_QUERY = 2;
const EXCERPT_WINDOW = 1200;

const MEASURABLE_AUDIENCE_RE = /\b(?:dap|dau|mau|daily active (?:people|users)|monthly active (?:people|users))\b.{0,80}?\d[\d.,]*\s+(?:billion|million)\b/i;
const QUANT_CURRENCY_RE = /\$\s?\d[\d.,]*/g;
const QUANT_UNIT_RE = /\b\d+(?:[.,]\d+)?\s*(?:%|percent|billion|million|thousand)\b/gi;
const QUANT_VERB_RE = /\b(?:increased|decreased|grew|declined|reached|totaled|generated|was|were|operating income|operating loss|revenue|revenues|capital expenditures|repurchased|backlog|remaining performance obligations|rpo)\b/gi;
const BOILERPLATE_RE = /\b(?:table of contents|forward-looking statements|safe harbor|we report our financial results for our (?:two|three|four) reportable segments|significant accounting policies|basis of presentation|recent accounting pronouncements|exhibit index|pursuant to the requirements of)\b/i;
const DEFINITION_ONLY_RE = /\b(?:we define|is defined as|definition of|consists of our two reportable segments)\b/i;
const PREFERRED_SECTION_RE = /\b(?:md&a|management's discussion|results of operations|segment|liquidity|capital resources|overview|risk factors|business|financial statements)\b/i;

// General bilingual financial & equity-research glossary (company-agnostic).
const BILINGUAL_GLOSSARY: [RegExp, string][] = [
  [/usuarios diarios|daily active|\bda[pu]\b/i, "daily active people users DAP DAU"],
  [/usuarios mensuales|monthly active|\bmau\b/i, "monthly active people users MAU"],
  [/suscriptores?|subscrib/i, "subscribers subscriptions"],
  [/retenci[oó]n|churn|net retention/i, "retention churn"],
  [/cuota de mercado|market share/i, "market share"],
  [/publicidad|publicitari|advertis|\broas\b/i, "advertising revenue impressions price ads"],
  [/nube|\bcloud\b|\biaas\b|\bpaas\b|\bsaas\b/i, "cloud services infrastructure revenue operating income"],
  [/comercio electr[oó]nico|e-?commerce|retail/i, "e-commerce commerce retail gross merchandise"],
  [/semiconductor|chips?|fundici[oó]n|foundry|oblea|wafer|litograf/i, "semiconductor wafer foundry manufacturing capacity"],
  [/centros? de datos|data\s*centers?/i, "data center infrastructure capacity"],
  [/cartera de pedidos|backlog|\brpo\b|remaining performance/i, "remaining performance obligations RPO backlog"],
  [/apalancamiento operativo|operating leverage/i, "operating margin operating income operating expenses"],
  [/margen operativo|operating margin/i, "operating margin operating income"],
  [/margen bruto|gross margin/i, "gross margin gross profit cost of revenue"],
  [/margen neto|net margin/i, "net income net margin"],
  [/p[eé]rdida operativa|operating loss|gasto elevado|gastos?/i, "operating loss expenses research and development"],
  [/\bcapex\b|inversiones? de capital|infraestructura/i, "capital expenditures purchases of property and equipment infrastructure"],
  [/piensa gastar|prev[eé]|previsi[oó]n|este a[ñn]o|pr[oó]ximo a[ñn]o|gu[ií]a|outlook|guidance|anticipate|expect/i, "expect anticipate outlook full year guidance"],
  [/flujo de caja|\bfcf\b|free cash flow|generaci[oó]n de caja/i, "free cash flow operating activities cash flow"],
  [/caja neta|efectivo|liquidez|\bcash\b/i, "cash and cash equivalents marketable securities"],
  [/deuda|apalancamiento|refinanci|intereses|\bdebt\b/i, "debt long-term debt interest expense credit"],
  [/recompra|repurchas|buyback/i, "share repurchases repurchased common stock buyback"],
  [/dividendo|dividend|payout/i, "dividends declared payout"],
  [/compensaci[oó]n en acciones|\bsbc\b|stock-?based|diluci[oó]n/i, "stock-based compensation diluted shares"],
  [/inteligencia artificial|\b(ia|ai)\b|machine learning|llm/i, "artificial intelligence AI machine learning"],
  [/competencia|competidores?|competition/i, "competition competitors competitive"],
  [/regulaci[oó]n|regulatori|antimonopolio|antitrust|privacidad|privacy|litigio/i, "regulation regulatory antitrust litigation privacy"],
  [/arancel|tariff|geopol[ií]tic|exportaci|export control/i, "tariffs geopolitical export controls trade"],
  [/disrupci[oó]n|disrupt/i, "disruption technological change"],
  [/concentraci[oó]n de clientes|customer concentration|proveedor/i, "customer concentration supplier"],
  [/ingresos?|revenue|ventas?|facturaci[oó]n/i, "revenue revenues net sales increased"],
  [/monetizaci[oó]n|monetiz/i, "monetization paid messaging revenue"],
  [/efectos de red|network effects/i, "network effects"],
  [/segmento|segment/i, "segment revenue operating income"],
  [/ciclo|c[ií]clic|cyclical|inventari/i, "cyclical demand inventory"],
  [/tipo de cambio|divisa|currency|fx/i, "foreign currency exchange rate"],
];

const GENERIC_SPANISH_WORDS = new Set([
  "alta", "alto", "altas", "altos", "baja", "bajo", "buena", "bueno", "caja", "cambio",
  "cambios", "capital", "catalizadores", "clave", "como", "con", "constantes", "contra",
  "crecimiento", "cuota", "datos", "debe", "deuda", "deterioro", "diarios", "dificiles",
  "difíciles", "disrupcion", "disrupción", "dominio", "dominante", "ecosistema", "efectos",
  "elevada", "elevado", "empresa", "empresas", "estado", "estable", "estructural", "expansion",
  "expansión", "fuerte", "gasto", "gastos", "generacion", "generación", "gracias", "gran",
  "grandes", "hacer", "ingresos", "inversion", "inversión", "inversor", "largo", "linea",
  "línea", "lineas", "líneas", "margen", "margenes", "márgenes", "mayor", "mejor", "mercado",
  "millones", "moat", "modelo", "monetizacion", "monetización", "mucha", "mucho", "negocio",
  "neta", "neto", "operativo", "operativa", "para", "parte", "perdida", "pérdida", "pero",
  "plazo", "por", "posible", "presion", "presión", "principal", "productos", "publicitaria",
  "publicitario", "puede", "recompra", "recompras", "regulatoria", "regulatorio", "rentable",
  "replicar", "resumen", "riesgo", "riesgos", "sector", "seguir", "segmento", "servicios",
  "sin", "sobre", "solida", "sólida", "sostenida", "sostenible", "tener", "tesis", "todo",
  "una", "uno", "usuarios", "valor", "valoracion", "valoración", "ventaja", "ventajas",
]);

function splitThesisClauses(thesis: string): string[] {
  const raw = thesis
    .split(/[.!?\n;]+/)
    .flatMap((sentence) => {
      const trimmed = sentence.trim();
      if (trimmed.length <= 110) return [trimmed];
      return trimmed.split(/,\s+|\s+(?:además|mientras que|aunque|pero|sin embargo|y también)\s+/i);
    })
    .map((c) => c.trim())
    .filter((c) => c.length >= 8);

  const seen = new Set<string>();
  const out: string[] = [];
  for (const clause of raw) {
    const key = clause.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clause);
  }
  return out;
}

export function expandFinancialQueryBilingual(query: string): string {
  const extras: string[] = [];
  const lower = query.toLowerCase();
  for (const [pattern, englishTerms] of BILINGUAL_GLOSSARY) {
    if (pattern.test(query)) {
      for (const tok of englishTerms.split(/\s+/)) {
        if (tok && !lower.includes(tok.toLowerCase()) && !extras.includes(tok)) {
          extras.push(tok);
        }
      }
    }
  }
  return extras.length > 0 ? `${query} ${extras.join(" ")}` : query;
}

export function extractEntities(text: string): string[] {
  const matches = text.match(/\b[A-Z][A-Za-z0-9&.-]{1,}(?:\s+[A-Z][A-Za-z0-9&.-]{1,}){0,2}\b/g) ?? [];
  const seen = new Set<string>();
  const entities: string[] = [];

  for (const raw of matches) {
    const cleanedTokens = raw
      .split(/\s+/)
      .filter((tok) => {
        const lower = tok.toLowerCase().replace(/[.,;:()]/g, "");
        return lower.length >= 2 && !GENERIC_SPANISH_WORDS.has(lower);
      });
    if (cleanedTokens.length === 0) continue;
    const entity = cleanedTokens.join(" ").trim();
    const key = entity.toLowerCase();
    if (entity.length < 2 || seen.has(key)) continue;
    seen.add(key);
    entities.push(entity);
  }
  return entities.slice(0, 12);
}

function buildClauseQueries(thesis: string): { query: string; wantsAudience: boolean; wantsQuant: boolean }[] {
  const clauses = splitThesisClauses(thesis);
  const priorityQueries: { query: string; wantsAudience: boolean; wantsQuant: boolean }[] = [];
  const generalQueries: { query: string; wantsAudience: boolean; wantsQuant: boolean }[] = [];
  const seen = new Set<string>();
  const seenEntities = new Set<string>();

  const pushTo = (
    target: { query: string; wantsAudience: boolean; wantsQuant: boolean }[],
    q: string,
    wantsAudience: boolean,
    wantsQuant: boolean,
  ) => {
    const tokens = [...new Set(q.split(/\s+/).map((t) => t.trim()).filter((t) => t.length >= 2))];
    if (tokens.length === 0) return;
    const normalized = tokens.join(" ");
    const key = normalized.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    target.push({ query: normalized, wantsAudience, wantsQuant });
  };

  for (const clause of clauses) {
    const entities = extractEntities(clause);
    const expanded: string[] = [];
    let wantsAudience = false;
    let wantsQuant = false;

    for (const [pattern, englishTerms] of BILINGUAL_GLOSSARY) {
      if (pattern.test(clause)) {
        expanded.push(englishTerms);
        if (/\b(?:DAP|DAU|MAU)\b/.test(englishTerms)) wantsAudience = true;
        if (/\b(?:revenue|operating|margin|loss|capital expenditures|backlog|RPO|free cash flow|repurchases|cash|debt|subscribers|DAP|DAU)\b/i.test(englishTerms)) {
          wantsQuant = true;
        }
      }
    }

    if (entities.length === 0 && expanded.length === 0) continue;

    // Prioritize named entities (segments/products/KPIs) and audience KPIs across ALL clauses
    // so catalysts and risks are never starved behind early summary clauses.
    if (entities.length > 0) {
      const ctxTokens = expanded.length > 0
        ? expanded.slice(0, 2).join(" ")
        : "revenue operating income operating loss expenses";
      for (const ent of entities.slice(0, 3)) {
        const entKey = ent.toLowerCase();
        if (seenEntities.has(entKey)) continue;
        seenEntities.add(entKey);
        pushTo(priorityQueries, `${ent} ${ctxTokens}`, wantsAudience, true);
      }
    }

    if (expanded.length > 0) {
      const target = wantsAudience ? priorityQueries : generalQueries;
      pushTo(target, [...entities.slice(0, 2), ...expanded.slice(0, 2)].join(" "), wantsAudience, wantsQuant);
    }
  }

  return [...priorityQueries, ...generalQueries];
}

function countMatches(text: string, re: RegExp): number {
  const flags = re.flags.includes("g") ? re.flags : `${re.flags}g`;
  const cloned = new RegExp(re.source, flags);
  return text.match(cloned)?.length ?? 0;
}

function scoreChunkQuality(
  chunk: StoredDocumentChunk & { bm25Score: number },
  wantsAudience: boolean,
  wantsQuant: boolean,
  newestDate: string,
): number {
  const content = chunk.content;
  const currencyCount = countMatches(content, QUANT_CURRENCY_RE);
  const unitCount = countMatches(content, QUANT_UNIT_RE);
  const verbCount = countMatches(content, QUANT_VERB_RE);
  const quantSignals = currencyCount + unitCount;

  let score = chunk.bm25Score;

  // Prefer quantitative evidence in MD&A / Segment Results / Overview / Risk Factors.
  if (PREFERRED_SECTION_RE.test(chunk.section)) score *= 1.18;
  if (wantsQuant) {
    if (quantSignals >= 3) score *= 1.45;
    else if (quantSignals >= 1) score *= 1.25;
    else score *= 0.55;
  } else if (quantSignals >= 2) {
    score *= 1.15;
  }

  if (verbCount >= 2) score *= 1.12;

  // Special safeguard for audience KPI definitions vs actual reported figure.
  if (wantsAudience) {
    if (MEASURABLE_AUDIENCE_RE.test(content)) score *= 2.4;
    else if (quantSignals === 0) score *= 0.25;
  }

  // Strongly penalize boilerplate / TOC / pure definition chunks without reported figures.
  if (BOILERPLATE_RE.test(content) && quantSignals < 2) score *= 0.25;
  if (DEFINITION_ONLY_RE.test(content) && quantSignals < 2) score *= 0.35;
  if (chunk.content.trim().length < 60 && quantSignals === 0) score *= 0.6;

  // Prefer more recent filings (gentle boost so older filings don't outrank fresh 10-K/10-Q).
  if (newestDate && chunk.filingDate) {
    const newestYear = Number.parseInt(newestDate.slice(0, 4), 10);
    const chunkYear = Number.parseInt(chunk.filingDate.slice(0, 4), 10);
    if (Number.isFinite(newestYear) && Number.isFinite(chunkYear)) {
      const yearDiff = Math.max(0, newestYear - chunkYear);
      score *= Math.max(0.75, 1.0 - yearDiff * 0.08);
    }
  }

  return score;
}

function extractBestWindow(contentRaw: string, query: string, wantsAudience: boolean): string {
  const content = contentRaw.replace(/\s+/g, " ").trim();
  if (content.length <= EXCERPT_WINDOW) return content;

  if (wantsAudience) {
    const audMatch = content.match(MEASURABLE_AUDIENCE_RE);
    if (audMatch?.index !== undefined) {
      const start = Math.max(0, audMatch.index - 180);
      const end = Math.min(content.length, start + EXCERPT_WINDOW);
      return content.slice(start, end).trim();
    }
  }

  const terms = [...new Set(query.toLowerCase().split(/\s+/).filter((t) => t.length >= 3))];
  const lower = content.toLowerCase();
  const step = 200;
  let bestStart = 0;
  let bestScore = -1;

  for (let start = 0; start < content.length; start += step) {
    const slice = lower.slice(start, start + EXCERPT_WINDOW);
    let winScore = 0;
    for (const term of terms) {
      if (slice.includes(term)) winScore += term.length >= 5 ? 3 : 2;
    }
    const rawSlice = content.slice(start, start + EXCERPT_WINDOW);
    winScore += Math.min(6, countMatches(rawSlice, QUANT_CURRENCY_RE) + countMatches(rawSlice, QUANT_UNIT_RE));
    if (winScore > bestScore) {
      bestScore = winScore;
      bestStart = start;
    }
  }

  // Align window start slightly to sentence boundary when close.
  let alignedStart = bestStart;
  if (bestStart > 0) {
    const prevDot = content.lastIndexOf(". ", bestStart);
    if (prevDot >= 0 && bestStart - (prevDot + 2) <= 140) {
      alignedStart = prevDot + 2;
    }
  }
  let alignedEnd = Math.min(content.length, alignedStart + EXCERPT_WINDOW);
  if (alignedEnd < content.length) {
    const nextDot = content.indexOf(". ", Math.max(alignedStart + 200, alignedEnd - 180));
    if (nextDot >= 0 && nextDot + 1 - alignedStart <= EXCERPT_WINDOW + 120) {
      alignedEnd = nextDot + 1;
    }
  }

  return content.slice(alignedStart, alignedEnd).trim();
}

export function filingEvidence(
  ticker: string,
  thesis: string,
  chunks: StoredDocumentChunk[],
): FinancialEvidence[] {
  const available = chunks.filter(
    (c) => c.ticker === ticker && SEC_ARCHIVE_URL_RE.test(c.sourceUrl),
  );
  if (!available.length) return [];

  const newestDate = available.reduce(
    (latest, c) => (c.filingDate > latest ? c.filingDate : latest),
    "",
  );
  const queries = buildClauseQueries(thesis);
  if (!queries.length) return [];

  const selected = new Map<string, FinancialEvidence>();
  const retrievedAt = new Date().toISOString();

  // Pre-rank candidates for every query so we can allocate slots round-robin
  // (ensuring catalysts and risks are never starved by early summary clauses).
  const rankedByQuery = queries.map(({ query, wantsAudience, wantsQuant }) => {
    const candidates = wantsAudience
      ? (() => {
          const measured = available.filter((c) => MEASURABLE_AUDIENCE_RE.test(c.content));
          return measured.length ? [...measured].sort((a, b) => b.filingDate.localeCompare(a.filingDate)) : available;
        })()
      : available;

    const matches = hybridRetrieveChunks(candidates, query, [], {
      mode: "lexical",
      topK: 16,
      maxTotalChars: 48000,
    });

    const ranked = matches
      .filter((c) => c.bm25Score > 0)
      .map((chunk) => ({
        chunk,
        qualityScore: scoreChunkQuality(chunk, wantsAudience, wantsQuant, newestDate),
      }))
      .sort((a, b) => b.qualityScore - a.qualityScore);

    return { query, wantsAudience, ranked, pickedSections: new Set<string>() };
  });

  const addChunk = (
    entry: (typeof rankedByQuery)[number],
    chunk: StoredDocumentChunk & { bm25Score: number },
  ) => {
    const excerpt = extractBestWindow(chunk.content, entry.query, entry.wantsAudience);
    selected.set(chunk.id, {
      id: `sec:${chunk.accessionNumber}:${chunk.chunkIndex}`,
      ticker,
      metric: "secPassage",
      label: `${chunk.formType} · ${chunk.filingDate} · ${chunk.section}`,
      value: excerpt,
      rawValue: null,
      unit: "text",
      currency: null,
      fiscalPeriod: chunk.fiscalYear?.toString() ?? null,
      periodEnd: null,
      filingDate: chunk.filingDate,
      source: "SEC EDGAR",
      sourceUrl: chunk.sourceUrl,
      accessionNumber: chunk.accessionNumber,
      retrievedAt,
      kind: "reported",
      calculationMethod: null,
      dependencies: [],
      staleDays: null,
    });
    entry.pickedSections.add(`${chunk.accessionNumber}:${chunk.section}`);
  };

  // Pass 1: give every distinct query its single best SEC passage first.
  for (const entry of rankedByQuery) {
    if (selected.size >= MAX_PASSAGES) break;
    const best = entry.ranked.find(({ chunk }) => !selected.has(chunk.id));
    if (best) addChunk(entry, best.chunk);
  }

  // Pass 2: fill remaining slots with a diverse 2nd passage per query.
  for (let round = 1; round < MAX_PER_QUERY; round++) {
    if (selected.size >= MAX_PASSAGES) break;
    for (const entry of rankedByQuery) {
      if (selected.size >= MAX_PASSAGES) break;
      const alt = entry.ranked.find(
        ({ chunk }) =>
          !selected.has(chunk.id) &&
          (!entry.pickedSections.has(`${chunk.accessionNumber}:${chunk.section}`) || entry.ranked.length <= 2),
      );
      if (alt) addChunk(entry, alt.chunk);
    }
  }

  return [...selected.values()];
}
