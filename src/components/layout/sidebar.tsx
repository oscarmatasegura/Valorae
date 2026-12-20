"use client";

import { useTranslate } from "@/lib/i18n/language";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  Calculator,
  FlaskConical,
  GitCompareArrows,
  LayoutDashboard,
  Settings,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useUserWorkspace } from "@/lib/storage/user-workspace";
import { formatPercent } from "@/lib/formatting/numbers";
import { cn } from "@/lib/utils";

const primaryNav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, match: "/dashboard" },
  { href: "/company/GOOGL", label: "Empresas", icon: Building2, match: "/company" },
  { href: "/estimates", label: "Estimaciones S&P", icon: TrendingUp, match: "/estimates" },
  { href: "/compare", label: "Comparador", icon: GitCompareArrows, match: "/compare" },
  { href: "/research", label: "Investigación IA", icon: Sparkles, match: "/research" },
];

const valuationNav = [
  { href: "/calculators/eps-return", label: "Retorno EPS", icon: Calculator, match: "/calculators/eps-return" },
  { href: "/calculators/fcf-return", label: "Retorno FCF", icon: BarChart3, match: "/calculators/fcf-return" },
  { href: "/calculators/dcf", label: "DCF y Reverse DCF", icon: TrendingUp, match: "/calculators/dcf" },
];

const profileNav = [
  { href: "/portfolio", label: "Mi Cartera", icon: Briefcase, match: "/portfolio" },
  { href: "/theses", label: "Mis Tesis", icon: BookOpen, match: "/theses" },
  { href: "/alerts", label: "Alertas", icon: Bell, match: "/alerts" },
  { href: "/settings", label: "Configuración", icon: Settings, match: "/settings" },
];

const devNav = [
  { href: "/lab", label: "Laboratorio de IA", icon: FlaskConical, match: "/lab" },
];

const mobileNav = [
  { href: "/dashboard", label: "Inicio", icon: LayoutDashboard, match: "/dashboard" },
  { href: "/company/GOOGL", label: "Empresa", icon: Building2, match: "/company" },
  { href: "/portfolio", label: "Cartera", icon: Briefcase, match: "/portfolio" },
  { href: "/calculators/eps-return", label: "Valorar", icon: Calculator, match: "/calculators" },
  { href: "/theses", label: "Tesis", icon: BookOpen, match: "/theses" },
];

function NavGroup({
  title,
  items,
  pathname,
}: {
  title: string;
  items: typeof primaryNav;
  pathname: string;
}) {
  const tr = useTranslate();
  return (
    <div>
      <p className="mb-2 px-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
        {tr(title)}
      </p>
      <nav className="space-y-1">
        {items.map(({ href, label, icon: Icon, match }) => {
          const active = pathname.startsWith(match);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "group flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium transition-all",
                active
                  ? "bg-gradient-to-r from-[#3b82f6]/25 to-[#06b6d4]/10 text-white ring-1 ring-[#3b82f6]/35 shadow-sm shadow-blue-500/10"
                  : "text-slate-400 hover:bg-white/5 hover:text-white",
              )}
            >
              <Icon size={16} className={active ? "text-[#60a5fa]" : "text-slate-500 group-hover:text-slate-200"} />
              {tr(label)}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export function Sidebar() {
  const tr = useTranslate();
  const pathname = usePathname();
  const workspace = useUserWorkspace();
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[240px] flex-col border-r border-[var(--sidebar-border)] bg-[var(--sidebar)] px-3.5 py-5 text-slate-300 lg:flex">
        <Link href="/dashboard" className="mb-8 flex items-center gap-3 px-2 text-white">
          <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-[#3b82f6] via-[#06b6d4] to-[#10b981] shadow-lg shadow-blue-500/25">
            <Activity size={18} className="text-white" strokeWidth={2.5} />
          </span>
          <span>
            <strong className="block text-[16px] font-extrabold tracking-tight leading-4">{tr("Valorae")}</strong>
            <span className="text-[10px] font-medium text-slate-400">{tr("Research & Portfolio")}</span>
          </span>
        </Link>

        <div className="space-y-5">
          <NavGroup title={tr("Investigación")} items={primaryNav} pathname={pathname} />
          <NavGroup title={tr("Valoración")} items={valuationNav} pathname={pathname} />
          <NavGroup title={tr("Mi Perfil")} items={profileNav} pathname={pathname} />
          {(workspace.settings.developerMode || pathname.startsWith("/lab")) && (
            <NavGroup title={tr("Desarrollador")} items={devNav} pathname={pathname} />
          )}
        </div>

        <div className="mt-auto space-y-3 border-t border-[var(--sidebar-border)] pt-4">
          <Link
            href="/portfolio"
            className="block rounded-xl border border-white/10 bg-gradient-to-br from-blue-500/10 via-transparent to-emerald-500/10 p-3 transition-colors hover:border-blue-400/35"
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#60a5fa]">
              {workspace.settings.profileName === "Mi Perfil GARP" ? tr("Mi Perfil GARP") : workspace.settings.profileName}
            </p>
            <p className="mt-1 text-[11px] leading-4 text-slate-400">
              {tr("Objetivo anual:")} <strong className="num text-white">{formatPercent(workspace.settings.targetAnnualReturn, 1)}</strong> {tr("· MoS:")} <strong className="num text-white">{formatPercent(workspace.settings.defaultMarginOfSafety, 0)}</strong>.
            </p>
          </Link>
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
              {tr(label)}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
