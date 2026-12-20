"use client";

import { useTranslate } from "@/lib/i18n/language";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  Calculator,
  FlaskConical,
  GitCompareArrows,
  LayoutDashboard,
  LoaderCircle,
  Search,
  Settings,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import type { CompanySearchResult } from "@/types/financial";
import { cn } from "@/lib/utils";

type PaletteItem = {
  id: string;
  label: string;
  subtitle: string;
  href: string;
  group: "Navegación" | "Empresas";
  badge?: string;
  icon: typeof LayoutDashboard;
};

const quickLinks: PaletteItem[] = [
  { id: "nav-dash", label: "Dashboard", subtitle: "Watchlist inteligente y oportunidades", href: "/dashboard", group: "Navegación", icon: LayoutDashboard },
  { id: "nav-res", label: "Investigación IA", subtitle: "Agente financiero y RAG sobre SEC EDGAR", href: "/research", group: "Navegación", icon: Sparkles },
  { id: "nav-est", label: "Estimaciones S&P 500", subtitle: "503 empresas · Forward P/E y revisiones 90d", href: "/estimates", group: "Navegación", icon: TrendingUp },
  { id: "nav-port", label: "Mi Cartera", subtitle: "Posiciones, movimientos, P&L y Auditor IA", href: "/portfolio", group: "Navegación", icon: Briefcase },
  { id: "nav-theses", label: "Mis Tesis", subtitle: "Diario de inversión y versiones históricas", href: "/theses", group: "Navegación", icon: BookOpen },
  { id: "nav-alerts", label: "Alertas de Tesis", subtitle: "Vigilancia determinista de líneas rojas", href: "/alerts", group: "Navegación", icon: Bell },
  { id: "nav-cmp", label: "Comparador", subtitle: "Evaluar hasta 4 empresas lado a lado", href: "/compare", group: "Navegación", icon: GitCompareArrows },
  { id: "nav-eps", label: "Calculadora Retorno EPS", subtitle: "Modo simple y avanzado con escenarios", href: "/calculators/eps-return", group: "Navegación", icon: Calculator },
  { id: "nav-fcf", label: "Calculadora Retorno FCF", subtitle: "Caja libre, recompras y dilución", href: "/calculators/fcf-return", group: "Navegación", icon: BarChart3 },
  { id: "nav-dcf", label: "DCF y Reverse DCF", subtitle: "Valor intrínseco y crecimiento implícito", href: "/calculators/dcf", group: "Navegación", icon: TrendingUp },
  { id: "nav-lab", label: "Laboratorio de IA", subtitle: "Evaluaciones, RAG y observabilidad", href: "/lab", group: "Navegación", icon: FlaskConical },
  { id: "nav-set", label: "Configuración", subtitle: "Pesos Scorecard, perfil y backup JSON", href: "/settings", group: "Navegación", icon: Settings },
];

export function CommandPalette() {
  const tr = useTranslate();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [companies, setCompanies] = useState<CompanySearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((prev) => !prev);
      } else if (event.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return;
    const term = query.trim();
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/companies?q=${encodeURIComponent(term)}`, { signal: controller.signal });
        if (res.ok) {
          setCompanies(await res.json() as CompanySearchResult[]);
        }
      } catch {
        if (!controller.signal.aborted) setCompanies([]);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, term ? 140 : 0);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [open, query]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const filteredNav = q
      ? quickLinks.filter((i) => [i.label, i.subtitle, tr(i.label), tr(i.subtitle)].some((text) => text.toLowerCase().includes(q)))
      : quickLinks;
    const companyItems: PaletteItem[] = companies.slice(0, 8).map((c) => ({
      id: `co-${c.ticker}`,
      label: `${c.ticker} · ${c.name}`,
      subtitle: `${c.exchange} · ${c.sector}`,
      href: `/company/${c.ticker}`,
      group: "Empresas",
      badge: c.demo ? "Demo" : "Live",
      icon: Building2,
    }));
    return [...companyItems, ...filteredNav];
  }, [query, companies, tr]);

  function select(item: PaletteItem) {
    setOpen(false);
    setQuery("");
    router.push(item.href);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="focus-ring hidden h-9 items-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--brand)] hover:text-[var(--foreground)] md:flex"
      >
        <Search size={13} />
        <span>{tr("Ir a…")}</span>
        <kbd className="num rounded border border-[var(--line-strong)] bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] font-bold">
          {tr("Ctrl K")}
        </kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-[12vh] backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--line-strong)] bg-[var(--surface-raised)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-[var(--line)] px-4 py-3">
              <Search size={16} className="text-[var(--brand)]" />
              <input
                autoFocus
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setActiveIndex((idx) => Math.min(items.length - 1, idx + 1));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setActiveIndex((idx) => Math.max(0, idx - 1));
                  } else if (e.key === "Enter" && items[activeIndex]) {
                    e.preventDefault();
                    select(items[activeIndex]);
                  }
                }}
                placeholder={tr("Buscar empresa, calculadora, cartera o tesis…")}
                className="flex-1 bg-transparent text-sm text-[var(--foreground)] outline-none placeholder:text-[var(--muted)]"
              />
              {loading && <LoaderCircle size={15} className="animate-spin text-[var(--brand)]" />}
              <button
                type="button"
                aria-label={tr("Cerrar paleta")}
                onClick={() => setOpen(false)}
                className="grid size-7 place-items-center rounded-md text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
              >
                <X size={15} />
              </button>
            </div>

            <div className="max-h-96 overflow-y-auto p-2 scrollbar-thin">
              {items.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--muted)]">
                  {tr("Sin resultados para «")}{query}».
                </p>
              ) : (
                items.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => select(item)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors",
                        active ? "bg-[var(--brand-soft)] text-[var(--foreground)]" : "hover:bg-[var(--surface-muted)]",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-8 shrink-0 place-items-center rounded-lg",
                          active ? "bg-[var(--brand)] text-white" : "bg-[var(--surface-muted)] text-[var(--muted)]",
                        )}
                      >
                        <Icon size={15} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <strong className="block truncate text-xs font-bold">{tr(item.label)}</strong>
                        <span className="block truncate text-[11px] text-[var(--muted)]">{tr(item.subtitle)}</span>
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                        {tr(item.badge ?? item.group)}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
