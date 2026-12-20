import { Suspense } from "react";
import { CompanyComparator } from "@/components/compare/company-comparator";

export default function ComparePage() {
  return (
    <Suspense fallback={<div className="page text-sm text-[var(--muted)]">Cargando comparador…</div>}>
      <CompanyComparator />
    </Suspense>
  );
}
