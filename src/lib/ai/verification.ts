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

function relevantQuote(claim: string, quote: string) {
  const subjects: [RegExp, RegExp][] = [
    [/usuarios diarios|daily active/i, /daily active|\bda[pu]\b/i],
    [/whatsapp/i, /whatsapp/i],
    [/reality labs/i, /reality labs/i],
    [/reels/i, /reels/i],
    [/efectos de red|network effects/i, /network effects/i],
    [/recompra|repurchas|buyback/i, /repurchas|buyback/i],
    [/roas/i, /return on ad|roas/i],
  ];
  return subjects.every(([subject, required]) => !subject.test(claim) || required.test(quote));
}

function findVerbatimFilingSentence(source: string, anchor: string): string | null {
  const clean = source.replace(/\s+/g, " ");
  const needle = anchor.trim().replace(/\s+/g, " ");
  if (needle.length < 15 || needle.length > 180) return null;
  const position = clean.indexOf(needle);
  if (position < 0) return null;
  const end = position + needle.length;
  const previous = clean.lastIndexOf(". ", position);
  const left = Math.max(previous < 0 ? 0 : previous + 2, position - 100);
  const right = clean.indexOf(". ", end - 1);
  return clean.slice(left, Math.min(end + 110, right === -1 ? clean.length : right + 1)).trim();
}

// Only return text taken from the filing. The generated anchor must occur verbatim.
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
    const needsDocument = /recompra|repurchas|buyback|usuarios diarios|daily active|whatsapp|reality labs|reels|roas|gracias a|due to|driven by|efectos de red|network effects/i.test(c.claim);
    const isMargin = /apalancamiento operativo|operating leverage|operating margin|margen operativo/i.test(c.claim);
    if (!hasPassage && (needsDocument || (isMargin && !metrics.some(m => m.startsWith("operatingMargin"))))) {
      claimHasIssue = true;
      issues.push({ claimIndex: idx, code: "irrelevant_evidence", detail: "Falta evidencia directa sobre la métrica o la causa indicada." });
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
      return {
        ...c,
        status: "no_verificable" as const,
        evidence: "",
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
