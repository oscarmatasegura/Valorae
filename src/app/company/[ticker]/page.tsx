import { getLanguage } from "@/lib/i18n/server";
import { translator } from "@/lib/i18n/translate";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Calculator, CalendarClock, GitCompareArrows, Sparkles, TrendingUp } from "lucide-react";
import { CompanyService } from "@/server/services/company-service";
import { analyzeCompany } from "@/lib/financial/insights";
import { CompanyExplorer } from "@/components/financials/company-explorer";
import { Badge } from "@/components/ui/badge";
import { formatCompact, formatCurrency, formatSignedPercent } from "@/lib/formatting/numbers";
import { cn } from "@/lib/utils";

const archetypeStyles = {
  positive: "bg-emerald-500/12 text-[var(--positive)] ring-1 ring-emerald-500/25",
  brand: "bg-[var(--brand-soft)] text-[var(--brand)] ring-1 ring-[var(--brand)]/25",
  warning: "bg-amber-500/12 text-[var(--warning)] ring-1 ring-amber-500/25",
  negative: "bg-rose-500/12 text-[var(--negative)] ring-1 ring-rose-500/25",
  neutral: "bg-[var(--surface-muted)] text-[var(--muted)] ring-1 ring-[var(--line)]",
};

const SMART_PEERS: Record<string, string[]> = {
  GOOGL: ["META", "MSFT"],
  META: ["GOOGL", "AMZN"],
  NVDA: ["TSM", "AMD"],
  TSM: ["NVDA", "ASML"],
  ORCL: ["MSFT", "AMZN"],
  BABA: ["AMZN", "GOOGL"],
  MSFT: ["GOOGL", "AMZN"],
  AAPL: ["MSFT", "GOOGL"],
  AMZN: ["GOOGL", "MSFT"],
  ADBE: ["MSFT", "CRM"],
  ASML: ["TSM", "NVDA"],
  V: ["MA", "AXP"],
  MA: ["V", "AXP"],
};

function compareHrefFor(ticker: string, demo: boolean) {
  if (demo) return `/compare?tickers=${ticker},NOVA,HARV`;
  const peers = SMART_PEERS[ticker] ?? ["GOOGL", "MSFT"].filter((p) => p !== ticker);
  return `/compare?tickers=${[ticker, ...peers].slice(0, 3).join(",")}`;
}

export default async function CompanyPage({
  params,
}: {
  params: Promise<{ ticker: string }>;
}) {
  const tr = translator(await getLanguage());
  const { ticker } = await params;
  const company = await CompanyService.get(ticker);
  if (!company) notFound();

  const analysis = analyzeCompany(company);
  const { profile } = company;

  const hasRange = profile.low52w !== null
    && profile.low52w !== undefined
    && profile.high52w !== null
    && profile.high52w !== undefined
    && profile.high52w > profile.low52w;
  const rangePct = hasRange
    ? Math.max(0, Math.min(100, ((profile.price - profile.low52w!) / (profile.high52w! - profile.low52w!)) * 100))
    : 50;

  return (
    <div className="page">
      <section className="panel-hero mb-6 p-5 sm:p-6">
        <div className="flex flex-col gap-6 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-start gap-4">
            <span
              style={{ background: profile.accent }}
              className="grid size-14 shrink-0 place-items-center rounded-2xl text-lg font-extrabold text-white shadow-lg"
            >
              {tr(profile.ticker.slice(0, 2))}
            </span>
            <div className="min-w-0">
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-extrabold tracking-tight">{profile.name}</h1>
                <Badge className="num bg-[var(--brand-soft)] text-[var(--brand)]">{tr(profile.ticker)}</Badge>
                <Badge
                  className={profile.demo
                    ? "bg-amber-500/12 text-[var(--warning)]"
                    : "bg-emerald-500/12 text-[var(--positive)]"}
                >
                  {tr(profile.demo ? "Demo" : "En vivo")}
                </Badge>
                <span className={cn("rounded-full px-2.5 py-0.5 text-[10px] font-bold", archetypeStyles[analysis.archetype.tone])}>
                  {tr(analysis.archetype.label)}
                </span>
              </div>
              <p className="text-xs font-medium text-[var(--muted)]">
                {tr(profile.exchange)} · {tr(profile.sector)} · {tr(profile.industry)}
              </p>

              {/* Quick actions */}
              <div className="mt-3.5 flex flex-wrap items-center gap-2">
                <Link
                  href={`/calculators/eps-return?ticker=${profile.ticker}`}
                  className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--brand)] px-3 text-[11px] font-bold text-white transition-opacity hover:opacity-90"
                >
                  <Calculator size={13} />
                  {tr("Modelar retorno")}
                </Link>
                <Link
                  href={`/calculators/dcf?ticker=${profile.ticker}`}
                  className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--line-strong)] bg-[var(--surface-raised)] px-3 text-[11px] font-bold transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  <TrendingUp size={13} />
                  {tr("DCF / Reverse DCF")}
                </Link>
                <Link
                  href={compareHrefFor(profile.ticker, profile.demo)}
                  className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--line-strong)] bg-[var(--surface-raised)] px-3 text-[11px] font-bold transition-colors hover:border-[var(--brand)]"
                >
                  <GitCompareArrows size={13} />
                  {tr("Comparar")}
                </Link>
                <Link
                  href={`/research?ticker=${profile.ticker}`}
                  className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--brand)]/40 bg-[var(--brand-soft)] px-3 text-[11px] font-bold text-[var(--brand)] transition-colors hover:bg-[var(--brand)] hover:text-white"
                >
                  <Sparkles size={13} />
                  {tr("Investigación IA")}
                </Link>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 border-t border-[var(--line)] pt-4 xl:border-l xl:border-t-0 xl:pl-6 xl:pt-0">
            <div>
              <p className="eyebrow">{tr("Último precio")}</p>
              <div className="mt-1 flex items-baseline gap-2">
                <strong className="num text-3xl font-extrabold tracking-tight">
                  {tr(formatCurrency(profile.price, profile.currency))}
                </strong>
                <span
                  className={cn(
                    "num rounded-full px-2 py-0.5 text-[11px] font-bold",
                    profile.dailyChange === null
                      ? "bg-[var(--surface-muted)] text-[var(--muted)]"
                      : profile.dailyChange >= 0
                        ? "bg-emerald-500/12 text-[var(--positive)]"
                        : "bg-rose-500/12 text-[var(--negative)]",
                  )}
                >
                  {tr(formatSignedPercent(profile.dailyChange))}
                </span>
              </div>
              {hasRange && (
                <div className="mt-2.5 w-48">
                  <div className="mb-1 flex justify-between text-[10px] font-semibold text-[var(--muted)]">
                    <span className="num">{tr(formatCurrency(profile.low52w, profile.currency, 0))}</span>
                    <span>{tr("Rango 52s")}</span>
                    <span className="num">{tr(formatCurrency(profile.high52w, profile.currency, 0))}</span>
                  </div>
                  <div className="relative h-1.5 rounded-full bg-[var(--line-strong)]">
                    <div
                      className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--brand)] ring-2 ring-[var(--surface)]"
                      style={{ left: `${rangePct}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2 border-l border-[var(--line)] pl-5 text-xs">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">{tr("Cap. bursátil")}</p>
                <strong className="num text-sm font-bold">{tr(formatCompact(profile.marketCap, profile.currency))}</strong>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">{tr("Valor empresa (EV)")}</p>
                <strong className="num text-sm font-bold">{tr(formatCompact(analysis.metrics.ev, profile.currency))}</strong>
              </div>
              <p className="flex items-center gap-1 text-[10px] text-[var(--muted)]">
                <CalendarClock size={11} />
                {new Date(profile.updatedAt).toLocaleDateString(tr("es-ES"))}
              </p>
            </div>
          </div>
        </div>
      </section>

      <CompanyExplorer company={company} analysis={analysis} />
    </div>
  );
}
