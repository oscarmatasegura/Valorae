"use client";
import { useTranslate } from "@/lib/i18n/language";
import { Suspense } from "react";
import { ReturnCalculator } from "@/components/calculators/return-calculator";

export default function FcfReturnPage() {
  const tr = useTranslate();
  return (
    <Suspense fallback={<div className="page text-sm text-[var(--muted)]">{tr("Cargando calculadora FCF…")}</div>}>
      <ReturnCalculator mode="fcf" />
    </Suspense>
  );
}
