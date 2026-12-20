import Link from "next/link";
import { Database, Plus } from "lucide-react";
import { CompanySearch } from "@/components/layout/company-search";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export function Topbar() {
  const liveProvider = process.env.FINANCIAL_DATA_PROVIDER?.toLowerCase() === "massive"
    && Boolean(process.env.FINANCIAL_DATA_API_KEY);
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-[var(--line)] bg-[color:var(--background)]/88 px-4 backdrop-blur-md lg:px-8">
      <div className="max-w-xl flex-1">
        <CompanySearch />
      </div>
      <span
        className="hidden items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--muted)] md:flex"
      >
        <span
          className={liveProvider
            ? "size-1.5 rounded-full bg-[var(--positive)]"
            : "size-1.5 rounded-full bg-[var(--warning)]"}
        />
        <Database size={11} />
        {liveProvider ? "Massive + SEC" : "Modo Demo"}
      </span>
      <ThemeToggle />
      <Link
        href="/calculators/eps-return"
        className="focus-ring hidden h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--brand)] px-3.5 text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-90 sm:flex"
      >
        <Plus size={14} strokeWidth={2.5} />
        Nuevo escenario
      </Link>
    </header>
  );
}
