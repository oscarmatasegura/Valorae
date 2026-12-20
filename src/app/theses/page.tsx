import { Suspense } from "react";
import { ThesesHub } from "@/components/thesis/theses-hub";

export default function ThesesPage() {
  return (
    <Suspense fallback={<div className="page text-sm text-[var(--muted)]">Cargando diario de tesis…</div>}>
      <ThesesHub />
    </Suspense>
  );
}
