"use client";
import { useTranslate } from "@/lib/i18n/language";
import { Suspense } from "react";
import { CompanyComparator } from "@/components/compare/company-comparator";

export default function ComparePage() {
  const tr = useTranslate();
  return (
    <Suspense fallback={<div className="page text-sm text-[var(--muted)]">{tr("Cargando comparador…")}</div>}>
      <CompanyComparator />
    </Suspense>
  );
}
