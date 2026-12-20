"use client";
import { useTranslate } from "@/lib/i18n/language";
import { Suspense } from "react";
import { ReturnCalculator } from "@/components/calculators/return-calculator";

export default function EpsReturnPage() {
  const tr = useTranslate();
  return (
    <Suspense fallback={<div className="page text-sm text-[var(--muted)]">{tr("Cargando calculadora EPS…")}</div>}>
      <ReturnCalculator mode="eps" />
    </Suspense>
  );
}
