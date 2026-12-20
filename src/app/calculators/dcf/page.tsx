"use client";
import { useTranslate } from "@/lib/i18n/language";
import { Suspense } from "react";
import { DcfCalculator } from "@/components/calculators/dcf-calculator";

export default function DcfPage() {
  const tr = useTranslate();
  return (
    <Suspense fallback={<div className="page text-sm text-[var(--muted)]">{tr("Cargando DCF y Reverse DCF…")}</div>}>
      <DcfCalculator />
    </Suspense>
  );
}
