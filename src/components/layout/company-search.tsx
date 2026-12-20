"use client";

import { useTranslate } from "@/lib/i18n/language";
import { useEffect, useState } from "react";
import Link from "next/link";
import { LoaderCircle, Search, X } from "lucide-react";
import type { CompanySearchResult } from "@/types/financial";

export function CompanySearch() {
  const tr = useTranslate();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CompanySearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const term = query.trim();
    if (!term) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`/api/companies?q=${encodeURIComponent(term)}`, {
          signal: controller.signal,
        });
        if (!response.ok) {
          setResults([]);
          setError("Error al buscar empresas");
          setOpen(true);
          return;
        }
        const payload = await response.json() as CompanySearchResult[];
        setResults(payload);
        setOpen(true);
      } catch {
        if (!controller.signal.aborted) {
          setResults([]);
          setError("Error de red");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 180);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [query]);

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-2.5 text-[var(--muted)]" size={15} />
      <input
        value={query}
        onChange={(event) => {
          const value = event.target.value;
          setQuery(value);
          if (!value.trim()) {
            setResults([]);
            setOpen(false);
            setError(null);
          }
        }}
        onFocus={() => query.trim() && setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 180)}
        aria-label={tr("Buscar empresas")}
        placeholder={tr("Buscar por ticker o nombre (GOOGL, NVDA, TSM…)")}
        className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] pl-9 pr-9 text-sm transition-colors placeholder:text-[var(--muted)] hover:border-[var(--line-strong)]"
      />
      {loading ? (
        <LoaderCircle className="absolute right-2.5 top-2.5 animate-spin text-[var(--brand)]" size={15} />
      ) : query ? (
        <button
          type="button"
          aria-label={tr("Limpiar búsqueda")}
          onClick={() => {
            setQuery("");
            setOpen(false);
            setError(null);
          }}
          className="absolute right-2 top-2 grid size-5 place-items-center rounded text-[var(--muted)] hover:text-[var(--foreground)]"
        >
          <X size={14} />
        </button>
      ) : null}

      {open && (results.length > 0 || error) && (
        <div className="absolute left-0 right-0 top-11 z-40 max-h-80 overflow-y-auto rounded-xl border border-[var(--line-strong)] bg-[var(--surface-raised)] shadow-2xl scrollbar-thin">
          {error ? (
            <p className="px-4 py-3 text-xs text-[var(--negative)]">{tr(error)}</p>
          ) : (
            results.map((company) => (
              <Link
                key={company.ticker}
                onClick={() => {
                  setOpen(false);
                  setQuery("");
                }}
                href={`/company/${company.ticker}`}
                className="flex items-center gap-3 border-b border-[var(--line)] px-3.5 py-2.5 transition-colors last:border-0 hover:bg-[var(--surface-muted)]"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--brand-soft)] text-[10px] font-extrabold text-[var(--brand)]">
                  {tr(company.ticker.slice(0, 3))}
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block truncate text-sm">{company.name}</strong>
                  <span className="block truncate text-[11px] text-[var(--muted)]">
                    {company.exchange} · {tr(company.sector)}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <span
                    className={company.demo
                      ? "rounded bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[var(--warning)]"
                      : "rounded bg-emerald-500/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[var(--positive)]"}
                  >
                    {tr(company.demo ? "Demo" : "Live")}
                  </span>
                  <span className="num text-xs font-bold">{company.ticker}</span>
                </span>
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  );
}
