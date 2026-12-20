"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Building2,
  Calculator,
  GitCompareArrows,
  LayoutDashboard,
  TrendingUp,
} from "lucide-react";
import { cn } from "@/lib/utils";

const primaryNav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, match: "/dashboard" },
  { href: "/company/NOVA", label: "Empresas", icon: Building2, match: "/company" },
  { href: "/compare", label: "Comparador", icon: GitCompareArrows, match: "/compare" },
];

const valuationNav = [
  { href: "/calculators/eps-return", label: "Retorno EPS", icon: Calculator, match: "/calculators/eps-return" },
  { href: "/calculators/fcf-return", label: "Retorno FCF", icon: BarChart3, match: "/calculators/fcf-return" },
  { href: "/calculators/dcf", label: "DCF y Reverse DCF", icon: TrendingUp, match: "/calculators/dcf" },
];

const mobileNav = [
  { href: "/dashboard", label: "Inicio", icon: LayoutDashboard, match: "/dashboard" },
  { href: "/company/NOVA", label: "Empresa", icon: Building2, match: "/company" },
  { href: "/compare", label: "Comparar", icon: GitCompareArrows, match: "/compare" },
  { href: "/calculators/eps-return", label: "Retorno", icon: Calculator, match: "/calculators/eps-return" },
  { href: "/calculators/dcf", label: "DCF", icon: TrendingUp, match: "/calculators/dcf" },
];

export function Sidebar() {
  const pathname = usePathname();
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[236px] flex-col border-r border-[var(--sidebar-border)] bg-[var(--sidebar)] px-3.5 py-5 text-slate-300 lg:flex">
        <Link href="/dashboard" className="mb-8 flex items-center gap-3 px-2 text-white">
          <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-[#5b8cff] to-[#22d3ee] shadow-lg shadow-blue-500/20">
            <Activity size={18} className="text-white" strokeWidth={2.5} />
          </span>
          <span>
            <strong className="block text-[16px] font-extrabold tracking-tight leading-4">Valorae</strong>
            <span className="text-[10px] font-medium text-slate-400">Análisis Fundamental</span>
          </span>
        </Link>

        <div className="space-y-6">
          <div>
            <p className="mb-2 px-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
              Investigación
            </p>
            <nav className="space-y-1">
              {primaryNav.map(({ href, label, icon: Icon, match }) => {
                const active = pathname.startsWith(match);
                return (
                  <Link
                    key={href}
                    href={href}
                    className={cn(
                      "group flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium transition-all",
                      active
                        ? "bg-gradient-to-r from-[#5b8cff]/20 to-[#22d3ee]/10 text-white ring-1 ring-[#5b8cff]/30"
                        : "text-slate-400 hover:bg-white/5 hover:text-white",
                    )}
                  >
                    <Icon size={16} className={active ? "text-[#7aa5ff]" : "text-slate-500 group-hover:text-slate-200"} />
                    {label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div>
            <p className="mb-2 px-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
              Valoración
            </p>
            <nav className="space-y-1">
              {valuationNav.map(({ href, label, icon: Icon, match }) => {
                const active = pathname.startsWith(match);
                return (
                  <Link
                    key={href}
                    href={href}
                    className={cn(
                      "group flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium transition-all",
                      active
                        ? "bg-gradient-to-r from-[#5b8cff]/20 to-[#22d3ee]/10 text-white ring-1 ring-[#5b8cff]/30"
                        : "text-slate-400 hover:bg-white/5 hover:text-white",
                    )}
                  >
                    <Icon size={16} className={active ? "text-[#7aa5ff]" : "text-slate-500 group-hover:text-slate-200"} />
                    {label}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="mt-auto space-y-3 border-t border-[var(--sidebar-border)] pt-4">
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#7aa5ff]">
              Objetivo GARP
            </p>
            <p className="mt-1 text-[11px] leading-4 text-slate-400">
              Rentabilidad objetivo por defecto: <strong className="text-white num">15.0%</strong> anual sin depender de expansión del múltiplo.
            </p>
          </div>
          <p className="px-2 text-[10px] text-slate-500">
            Datos verificables · Sin IA alucinada
          </p>
        </div>
      </aside>

      <nav className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t border-[var(--line)] bg-[var(--surface)]/95 backdrop-blur lg:hidden">
        {mobileNav.map(({ href, label, icon: Icon, match }) => {
          const active = pathname.startsWith(match);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex flex-col items-center gap-1 px-2 text-[10px] font-semibold",
                active ? "text-[var(--brand)]" : "text-[var(--muted)]",
              )}
            >
              <Icon size={18} />
              {label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
