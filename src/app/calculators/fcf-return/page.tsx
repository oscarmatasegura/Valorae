import { Suspense } from "react";
import { ReturnCalculator } from "@/components/calculators/return-calculator";

export default function FcfReturnPage() {
  return (
    <Suspense fallback={<div className="page text-sm text-[var(--muted)]">Cargando calculadora FCF…</div>}>
      <ReturnCalculator mode="fcf" />
    </Suspense>
  );
}
