import { Suspense } from "react";
import { ReturnCalculator } from "@/components/calculators/return-calculator";

export default function EpsReturnPage() {
  return (
    <Suspense fallback={<div className="page text-sm text-[var(--muted)]">Cargando calculadora EPS…</div>}>
      <ReturnCalculator mode="eps" />
    </Suspense>
  );
}
