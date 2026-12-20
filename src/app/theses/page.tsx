"use client";
import { useTranslate } from "@/lib/i18n/language";
import { Suspense } from "react";
import { ThesesHub } from "@/components/thesis/theses-hub";

export default function ThesesPage() {
  const tr = useTranslate();
  return (
    <Suspense fallback={<div className="page text-sm text-[var(--muted)]">{tr("Cargando diario de tesis…")}</div>}>
      <ThesesHub />
    </Suspense>
  );
}
