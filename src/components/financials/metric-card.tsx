"use client";
import { useTranslate } from "@/lib/i18n/language";
import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

export function MetricCard({
  label,
  value,
  change,
  footer,
  icon,
  tone,
}: {
  label: string;
  value: string;
  change?: number | null;
  footer?: string;
  icon?: ReactNode;
  tone?: "brand" | "positive" | "warning" | "negative";
}) {
  const tr = useTranslate();
  const ChangeIcon = change === undefined || change === null ? Minus : change >= 0 ? ArrowUpRight : ArrowDownRight;
  const iconTone = tone === "positive"
    ? "bg-emerald-500/12 text-[var(--positive)]"
    : tone === "warning"
      ? "bg-amber-500/12 text-[var(--warning)]"
      : tone === "negative"
        ? "bg-rose-500/12 text-[var(--negative)]"
        : "bg-[var(--brand-soft)] text-[var(--brand)]";

  return (
    <div className="panel panel-hover min-w-0 p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="truncate text-[10.5px] font-bold uppercase tracking-[0.08em] text-[var(--muted)]">
          {tr(label)}
        </span>
        {icon && (
          <span className={cn("grid size-7 shrink-0 place-items-center rounded-lg", iconTone)}>
            {icon}
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-wrap items-baseline gap-2">
        <strong className="num text-xl font-bold tracking-tight 2xl:text-2xl">{tr(value)}</strong>
        {change !== undefined && (
          <span
            className={cn(
              "num inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10.5px] font-bold",
              change === null
                ? "bg-[var(--surface-muted)] text-[var(--muted)]"
                : change >= 0
                  ? "bg-emerald-500/12 text-[var(--positive)]"
                  : "bg-rose-500/12 text-[var(--negative)]",
            )}
          >
            <ChangeIcon size={11} />
            {tr(change === null ? "—" : `${Math.abs(change * 100).toFixed(1)}%`)}
          </span>
        )}
      </div>
      {footer && <p className="mt-1.5 truncate text-[11px] text-[var(--muted)]">{tr(footer)}</p>}
    </div>
  );
}
