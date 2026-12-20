import Link from "next/link";
import { Briefcase, Plus } from "lucide-react";
import { CompanySearch } from "@/components/layout/company-search";
import { CommandPalette } from "@/components/layout/command-palette";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export function Topbar() {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-[var(--line)] bg-[color:var(--background)]/88 px-4 backdrop-blur-md lg:px-8">
      <div className="max-w-lg flex-1">
        <CompanySearch />
      </div>
      <CommandPalette />
      <Link
        href="/portfolio"
        className="focus-ring hidden h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--brand)] sm:flex"
      >
        <Briefcase size={14} className="text-[var(--positive)]" />
        Mi Cartera
      </Link>
      <ThemeToggle />
      <Link
        href="/calculators/eps-return"
        className="focus-ring hidden h-9 shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#3b82f6] to-[#2563eb] px-3.5 text-xs font-bold text-white shadow-sm shadow-blue-500/20 transition-opacity hover:opacity-90 sm:flex"
      >
        <Plus size={14} strokeWidth={2.5} />
        Valorar
      </Link>
    </header>
  );
}
