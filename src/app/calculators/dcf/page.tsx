import { Suspense } from "react";
import { DcfCalculator } from "@/components/calculators/dcf-calculator";

export default function DcfPage() {
  return (
    <Suspense fallback={<div className="page text-sm text-[var(--muted)]">Cargando DCF y Reverse DCF…</div>}>
      <DcfCalculator />
    </Suspense>
  );
}
