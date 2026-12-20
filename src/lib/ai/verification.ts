import type { CompanyEvidenceRegistry, EvidenceKind } from "@/lib/trust/evidence";

export type VerificationIssueCode =
  | "unknown_evidence_id"
  | "missing_evidence_for_factual_claim"
  | "sign_mismatch"
  | "numeric_mismatch";

export type VerificationIssue = {
  claimIndex: number;
  code: VerificationIssueCode;
  detail: string;
};

export type ResolvedEvidenceChip = {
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
    const rawIds = Array.isArray(c.evidenceIds) ? c.evidenceIds : [];
    const validIds: string[] = [];
    const resolvedEvidence: ResolvedEvidenceChip[] = [];

    for (const id of rawIds) {
      const ev = registry.byId[id];
      if (!ev) {
        removedHallucinatedIds += 1;
        issues.push({
          claimIndex: idx,
          code: "unknown_evidence_id",
          detail: `La referencia «${id}» no existe en el registro de evidencias verificado.`,
        });
        continue;
      }
      if (!validIds.includes(id)) {
        validIds.push(id);
        resolvedEvidence.push({
          id: ev.id,
          label: ev.label,
          value: ev.value,
          fiscalPeriod: ev.fiscalPeriod,
          kind: ev.kind,
        });
      }
    }

    let claimHasIssue = false;

    if ((c.status === "respaldado" || c.status === "contradicho") && validIds.length === 0) {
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
          } else if (Math.abs(refVal) >= 0.02 && Math.abs(llmVal - refVal) / Math.abs(refVal) > 0.35) {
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

    if (claimHasIssue && (c.status === "respaldado" || c.status === "contradicho")) {
      downgradedClaims += 1;
      return {
        ...c,
        status: "no_verificable" as const,
        evidence: `${c.evidence} [Degradado: no pudo verificarse automáticamente contra el dossier.]`,
        evidenceIds: validIds,
        resolvedEvidence,
      };
    }

    verifiedClaims += 1;
    return {
      ...c,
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
