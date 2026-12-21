import type { CompanyEvidenceRegistry, EvidenceKind } from "@/lib/trust/evidence";

export type VerificationIssueCode =
  | "unknown_evidence_id"
  | "missing_evidence_for_factual_claim"
  | "irrelevant_evidence"
  | "unmatched_quote"
  | "sign_mismatch"
  | "numeric_mismatch";

export type VerificationIssue = {
  claimIndex: number;
  code: VerificationIssueCode;
  detail: string;
};

export type ResolvedEvidenceChip = {
  sourceUrl?: string;
  id: string;
  label: string;
  value: string | null;
  fiscalPeriod: string | null;
  kind: EvidenceKind;
};

export type SemanticVerificationReport = {
  passed: boolean;
  verifiedClaims: number;
  downgradedClaims: number;
  removedHallucinatedIds: number;
  retryPerformed: boolean;
  injectionSignalsDetected: string[];
  piiRedactedCount: number;
  issues: VerificationIssue[];
};

export type VerifiableClaimInput = {
  claim: string;
  status: "respaldado" | "contradicho" | "no_verificable";
  evidence: string;
  evidenceIds?: string[];
};

function extractPercentMentions(text: string): number[] {
  const matches = text.matchAll(/(-?\d+(?:[.,]\d+)?)\s*%/g);
  const out: number[] = [];
  for (const m of matches) {
    const val = Number(m[1].replace(",", "."));
    if (Number.isFinite(val)) out.push(val / 100);
  }
  return out;
}

const GENERIC_CLAIM_CAP_WORDS = new Set([
  "acciones", "alta", "alto", "altas", "altos", "apalancamiento", "aumento", "baja", "bajo",
  "beneficio", "beneficios", "bruto", "caja", "calidad", "cambio", "capital", "catalizador",
  "catalizadores", "ciclo", "clave", "competencia", "constantes", "crecimiento", "cuota",
  "datos", "deuda", "deterioro", "diarios", "dificiles", "difíciles", "dilucion", "dilución",
  "disrupcion", "disrupción", "dividendo", "dividendos", "dominio", "dominante", "ecosistema",
  "efectos", "elevada", "elevado", "empresa", "empresas", "estable", "estructural", "expansion",
  "expansión", "flujo", "fuerte", "gasto", "gastos", "generacion", "generación", "gracias",
  "gran", "grandes", "ingresos", "inteligencia", "artificial", "inversion", "inversión",
  "largo", "linea", "línea", "margen", "margenes", "márgenes", "mayor", "mejor", "mercado",
  "millones", "moat", "modelo", "monetizacion", "monetización", "negocio", "neta", "neto",
  "nube", "operativo", "operativa", "perdida", "pérdida", "plazo", "posible", "presion",
  "presión", "productos", "publicidad", "publicitaria", "publicitario", "recompra", "recompras",
  "regulatoria", "regulatorio", "rentable", "replicar", "riesgo", "riesgos", "sector", "segmento",
  "servicios", "solida", "sólida", "sostenida", "sostenible", "suscripcion", "suscripción",
  "suscriptores", "usuarios", "valor", "valoracion", "valoración", "ventaja", "ventajas",
  "los", "las", "del", "con", "sin", "por", "para", "una", "uno", "más", "mas", "the", "and",
  "for", "with", "that", "from", "this", "have", "strong", "high", "low", "growth", "margin",
]);

const ENTITY_EQUIVALENTS: Record<string, RegExp> = {
  capex: /\b(?:capex|capital expenditures?)\b/i,
  rpo: /\b(?:rpo|remaining performance obligations?)\b/i,
  fcf: /\b(?:fcf|free cash flow)\b/i,
  sbc: /\b(?:sbc|stock[- ]based compensation|share[- ]based compensation)\b/i,
  oci: /\b(?:oci|oracle cloud infrastructure)\b/i,
  roas: /\b(?:roas|return on ad)\b/i,
  dap: /\b(?:dap|daily active people|daily active users)\b/i,
  dau: /\b(?:dau|daily active users|daily active people)\b/i,
  mau: /\b(?:mau|monthly active people|monthly active users)\b/i,
  arr: /\b(?:arr|annual recurring revenue)\b/i,
  gmv: /\b(?:gmv|gross merchandise)\b/i,
  gpu: /\b(?:gpus?|graphics processing)\b/i,
  gpus: /\b(?:gpus?|graphics processing)\b/i,
  asic: /\b(?:asics?|custom silicon|application[- ]specific)\b/i,
  llm: /\b(?:llms?|large language|ai model)\b/i,
};

function entityMatchesQuote(entity: string, quote: string, qLower: string): boolean {
  const equiv = ENTITY_EQUIVALENTS[entity];
  if (equiv) return equiv.test(quote);
  return qLower.includes(entity);
}

function extractDistinctiveEntities(claim: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];

  const pushEntity = (raw: string) => {
    for (const part of raw.split("/")) {
      const clean = part.replace(/[.,;:()]/g, "").trim();
      const lower = clean.toLowerCase();
      if (lower.length < 3 || GENERIC_CLAIM_CAP_WORDS.has(lower)) continue;
      if (seen.has(lower)) continue;
      seen.add(lower);
      out.push(lower);
    }
  };

  // Match all-caps acronyms anywhere (e.g., OCI, RPO, AWS, CUDA, ARR, DAP, DAU)
  for (const m of claim.matchAll(/\b[A-Z][A-Z0-9]{2,}\b/g)) {
    if (m[0]) pushEntity(m[0]);
  }

  // If the entire claim is a single brand/product token (e.g. "WhatsApp"), include it.
  if (!/\s/.test(claim.trim()) && /^[A-Z][A-Za-z0-9&.-]{2,}$/.test(claim.trim())) {
    pushEntity(claim.trim());
  }

  // Match capitalized words only AFTER the start of the claim (avoiding sentence-initial Spanish verbs like "Crecen", "Tiene", "Mantiene")
  // or multi-word capitalized phrases anywhere (e.g., "Google Cloud", "Reality Labs", "WhatsApp Business")
  for (const m of claim.matchAll(/\b[A-Z][A-Za-z0-9&.-]{2,}(?:\s+[A-Z][A-Za-z0-9&.-]{1,})+\b/g)) {
    const tokens = m[0].split(/\s+/);
    for (const tok of tokens) pushEntity(tok);
  }
  for (const m of claim.matchAll(/\b[A-Z][A-Za-z0-9&.-]{2,}\b/g)) {
    if ((m.index ?? 0) === 0) continue;
    pushEntity(m[0]);
  }

  return out;
}

function relevantQuote(claim: string, quote: string): boolean {
  const qLower = quote.toLowerCase();

  // Universal subject guards (company-agnostic).
  if (/usuarios diarios|daily active|\bda[pu]\b/i.test(claim) && !/daily active|\bda[pu]\b|users|people/i.test(quote)) {
    return false;
  }
  if (/recompra|repurchas|buyback/i.test(claim) && !/repurchas|buyback|treasury stock/i.test(quote)) {
    return false;
  }
  // Qualitative moat claims must not pass solely on a quantitative KPI quote (enforce atomic splitting).
  if (/efectos de red|network effects/i.test(claim) && !/network effects/i.test(quote)) {
    return false;
  }

  // Dynamic entity guard: if the claim names a specific product, segment, or acronym
  // (e.g. WhatsApp, Reality Labs, Google Cloud, OCI, RPO, Azure, AWS, CUDA, CoWoS),
  // at least one token of that named entity must appear in the quoted SEC excerpt.
  const entities = extractDistinctiveEntities(claim);
  if (entities.length > 0 && !entities.some((ent) => entityMatchesQuote(ent, quote, qLower))) {
    return false;
  }

  return true;
}

function buildDowngradeExplanation(claimIssues: VerificationIssue[]): string {
  const codes = new Set(claimIssues.map((i) => i.code));
  if (codes.has("sign_mismatch") || codes.has("numeric_mismatch")) {
    return "Los números citados no coinciden con los estados financieros verificados.";
  }
  if (codes.has("unmatched_quote")) {
    return "No se encontró una cita literal exacta en los extractos SEC cargados que confirme esta afirmación.";
  }
  if (codes.has("irrelevant_evidence")) {
    return "Afirmación compuesta o sin respaldo directo en los datos cargados; requiere evidencia específica del informe o separar el dato cuantitativo de la valoración cualitativa.";
  }
  return "Sin evidencia verificable directa en los estados financieros ni en los extractos SEC cargados.";
}

function normalizeWithIndexMap(input: string): { normalized: string; map: number[] } {
  const chars: string[] = [];
  const map: number[] = [];
  let prevSpace = true;

  for (let i = 0; i < input.length; i++) {
    let ch = input[i];
    if (ch === "’" || ch === "‘") ch = "'";
    else if (ch === "“" || ch === "”" || ch === "«" || ch === "»") ch = '"';
    else if (ch === "–" || ch === "—") ch = "-";
    else if (ch === "|" || ch === "\u00a0") ch = " ";

    const isSpace = /\s/.test(ch);
    if (isSpace) {
      if (!prevSpace) {
        chars.push(" ");
        map.push(i);
        prevSpace = true;
      }
      continue;
    }

    chars.push(ch.toLowerCase());
    map.push(i);
    prevSpace = false;
  }

  while (chars.length > 0 && chars[chars.length - 1] === " ") {
    chars.pop();
    map.pop();
  }

  return { normalized: chars.join(""), map };
}

function extractNumbers(text: string): string[] {
  const matches = text.match(/\d+(?:[.,]\d+)*/g) ?? [];
  return matches.map((n) => n.replace(/,/g, ""));
}

function sliceSentenceAround(cleanSource: string, start: number, end: number): string {
  const previous = cleanSource.lastIndexOf(". ", start);
  const left = Math.max(previous < 0 ? 0 : previous + 2, start - 110);
  const right = cleanSource.indexOf(". ", Math.max(0, end - 1));
  return cleanSource.slice(left, Math.min(end + 130, right === -1 ? cleanSource.length : right + 1)).trim();
}

function allAnchorNumbersPresent(anchor: string, quote: string): boolean {
  const anchorNums = extractNumbers(anchor);
  if (anchorNums.length === 0) return true;
  const quoteNorm = quote.replace(/,/g, "");
  return anchorNums.every((n) => quoteNorm.includes(n));
}

function findVerbatimFilingSentence(source: string, anchor: string): string | null {
  const clean = source.replace(/\s+/g, " ");
  const needleRaw = anchor.trim().replace(/\s+/g, " ");
  if (needleRaw.length < 15 || needleRaw.length > 400) return null;

  const src = normalizeWithIndexMap(clean);
  const ndl = normalizeWithIndexMap(needleRaw).normalized;
  if (ndl.length < 12) return null;

  // 1) Direct normalized match (tolerates casing, smart quotes, dashes, Markdown table pipes)
  const directPos = src.normalized.indexOf(ndl);
  if (directPos >= 0) {
    const start = src.map[directPos] ?? 0;
    const endMapIdx = Math.min(src.map.length - 1, directPos + ndl.length - 1);
    const end = (src.map[endMapIdx] ?? start) + 1;
    const quote = sliceSentenceAround(clean, start, end);
    return allAnchorNumbersPresent(needleRaw, quote) ? quote : null;
  }

  // 2) Sliding window of 5-8 consecutive words (handles brief Spanish intro before English quote)
  const words = ndl.split(" ").filter(Boolean);
  for (const winSize of [8, 6, 5]) {
    if (words.length < winSize) continue;
    for (let i = 0; i <= words.length - winSize; i++) {
      const sub = words.slice(i, i + winSize).join(" ");
      if (sub.length < 22) continue;
      const pos = src.normalized.indexOf(sub);
      if (pos >= 0) {
        const start = src.map[pos] ?? 0;
        const endMapIdx = Math.min(src.map.length - 1, pos + sub.length - 1);
        const end = (src.map[endMapIdx] ?? start) + 1;
        const quote = sliceSentenceAround(clean, start, end);
        if (allAnchorNumbersPresent(sub, quote) && allAnchorNumbersPresent(needleRaw, quote)) {
          return quote;
        }
      }
    }
  }

  return null;
}

// Only return text taken from the filing. The generated anchor must occur verbatim (up to formatting).
export function resolveFilingQuote(source: string, anchor: string, claim: string): string | null {
  const quote = findVerbatimFilingSentence(source, anchor);
  if (!quote) return null;
  return relevantQuote(claim, quote) ? quote : null;
}

export function verifyThesisAuditClaims(
  claims: VerifiableClaimInput[],
  registry: CompanyEvidenceRegistry,
  meta?: { retryPerformed?: boolean; injectionSignalsDetected?: string[]; piiRedactedCount?: number },
): {
  report: SemanticVerificationReport;
  sanitizedClaims: (VerifiableClaimInput & { resolvedEvidence: ResolvedEvidenceChip[] })[];
} {
  const issues: VerificationIssue[] = [];
  let removedHallucinatedIds = 0;
  let verifiedClaims = 0;
  let downgradedClaims = 0;

  const sanitizedClaims = claims.map((c, idx) => {
    if (c.status === "no_verificable") {
      return { ...c, evidenceIds: [], resolvedEvidence: [] };
    }
    const rawIds = Array.isArray(c.evidenceIds) ? c.evidenceIds : [];
    const validIds: string[] = [];
    const excerpts: string[] = [];
    const resolvedEvidence: ResolvedEvidenceChip[] = [];

    for (const id of rawIds) {
      const ev = registry.byId[id];
      if (!ev?.value || ev.ticker !== registry.ticker) {
        removedHallucinatedIds += 1;
        issues.push({
          claimIndex: idx,
          code: "unknown_evidence_id",
          detail: `La referencia «${id}» no existe en el registro de evidencias verificado.`,
        });
        continue;
      }
      if (ev.metric === "secPassage") {
        const quotes = [...c.evidence.matchAll(/["“«]([^"”»]{15,180})["”»]/g)];
        const anchors = quotes.length ? quotes.map(m => m[1]) : [c.evidence];
        const verbatim = anchors.map(a => findVerbatimFilingSentence(ev.value!, a)).find(Boolean) ?? null;
        if (!verbatim) {
          issues.push({ claimIndex: idx, code: "unmatched_quote", detail: "Copia literalmente entre 5 y 12 palabras consecutivas del extracto SEC indicado, sin reformular." });
          continue;
        }
        if (!relevantQuote(c.claim, verbatim)) {
          issues.push({
            claimIndex: idx,
            code: "irrelevant_evidence",
            detail: "La cita SEC es literal pero no cubre todos los conceptos del claim. Sepáralo en hechos independientes: deja el hecho respaldado por la cita literal en un claim y marca la parte cualitativa sin respaldo como no_verificable con evidenceIds=[].",
          });
          continue;
        }
        excerpts.push("«" + verbatim + "»");
      }
      if (!validIds.includes(id)) {
        validIds.push(id);
        resolvedEvidence.push({
          id: ev.id,
          label: ev.label,
          value: ev.metric === "secPassage" ? null : ev.value,
          sourceUrl: ev.metric === "secPassage" ? ev.sourceUrl ?? undefined : undefined,
          fiscalPeriod: ev.fiscalPeriod,
          kind: ev.kind,
        });
      }
    }

    let claimHasIssue = issues.some(issue => issue.claimIndex === idx);
    const metrics = validIds.map(id => registry.byId[id].metric);
    const hasPassage = metrics.includes("secPassage");
    const requiresSecPassage = /recompra|repurchas|buyback|usuarios diarios|daily active|\bda[pu]\b|suscriptores|subscribers|efectos de red|network effects/i.test(c.claim);
    const hasCausalClaim = /gracias a|due to|driven by|impulsado por/i.test(c.claim);
    const isMargin = /apalancamiento operativo|operating leverage|operating margin|margen operativo/i.test(c.claim);
    if (!hasPassage && (requiresSecPassage || (hasCausalClaim && !metrics.some((m) => m.startsWith("operatingMargin") || m.startsWith("revenue"))) || (isMargin && !metrics.some((m) => m.startsWith("operatingMargin"))))) {
      claimHasIssue = true;
      issues.push({ claimIndex: idx, code: "irrelevant_evidence", detail: "Falta evidencia directa sobre la métrica o la causa indicada." });
    }
    if (!hasPassage && hasCausalClaim && isMargin && !metrics.some((m) => m.startsWith("operatingMargin"))) {
      claimHasIssue = true;
      issues.push({ claimIndex: idx, code: "irrelevant_evidence", detail: "Para atribuir una causa al apalancamiento operativo se requiere una cita SEC directa." });
    }
    for (const m of c.evidence.matchAll(/([+-]?\d+(?:[.,]\d+)?)\s*pp\b/gi)) {
      const delta = Number(m[1].replace(",", "."));
      if (!hasPassage && !validIds.some(id => {
        const ev = registry.byId[id];
        return ev.unit === "percentage_points" && ev.rawValue !== null && Math.abs(ev.rawValue * 100 - delta) <= 0.051;
      })) {
        claimHasIssue = true;
        issues.push({ claimIndex: idx, code: "numeric_mismatch", detail: "Cambio en puntos porcentuales sin evidencia coincidente." });
      }
    }

    if (validIds.length === 0) {
      claimHasIssue = true;
      issues.push({
        claimIndex: idx,
        code: "missing_evidence_for_factual_claim",
        detail: `Afirmación marcada como «${c.status}» sin ninguna evidencia válida vinculada.`,
      });
    }

    // Check single-metric percentage sign & rough magnitude consistency
    if (validIds.length === 1) {
      const ev = registry.byId[validIds[0]];
      if (ev && ev.unit === "percent" && ev.rawValue !== null) {
        const mentioned = extractPercentMentions(c.evidence);
        if (mentioned.length === 1) {
          const refVal = ev.rawValue;
          const llmVal = mentioned[0];
          const oppositeSign = (refVal > 0.005 && llmVal < -0.005) || (refVal < -0.005 && llmVal > 0.005);
          if (oppositeSign) {
            claimHasIssue = true;
            issues.push({
              claimIndex: idx,
              code: "sign_mismatch",
              detail: `Signo opuesto detectado para ${ev.label}: dossier ${ev.value ?? refVal} vs texto ${(llmVal * 100).toFixed(1)}%.`,
            });
          } else if (Math.abs(llmVal - refVal) > 0.00501) {
            claimHasIssue = true;
            issues.push({
              claimIndex: idx,
              code: "numeric_mismatch",
              detail: `Divergencia numérica para ${ev.label}: dossier ${ev.value ?? refVal} vs texto ${(llmVal * 100).toFixed(1)}%.`,
            });
          }
        }
      }
    }

    if (claimHasIssue) {
      downgradedClaims += 1;
      const claimIssues = issues.filter((issue) => issue.claimIndex === idx);
      return {
        ...c,
        status: "no_verificable" as const,
        evidence: buildDowngradeExplanation(claimIssues),
        evidenceIds: [],
        resolvedEvidence: [],
      };
    }

    verifiedClaims += 1;
    return {
      ...c,
      evidence: excerpts.length ? excerpts.join(" ") : c.evidence,
      evidenceIds: validIds,
      resolvedEvidence,
    };
  });

  const report: SemanticVerificationReport = {
    passed: issues.length === 0,
    verifiedClaims,
    downgradedClaims,
    removedHallucinatedIds,
    retryPerformed: Boolean(meta?.retryPerformed),
    injectionSignalsDetected: meta?.injectionSignalsDetected ?? [],
    piiRedactedCount: meta?.piiRedactedCount ?? 0,
    issues,
  };

  return { report, sanitizedClaims };
}
