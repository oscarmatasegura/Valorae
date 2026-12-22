import { calculateCashFlowBases } from "@/lib/financial/cashflow";
import { calculateTtm } from "@/lib/financial/ttm";
import { cagr, growth } from "@/lib/financial/metrics";
import { CompanyService } from "@/server/services/company-service";
import type { CalculatorCompanyPreset } from "@/types/calculator";
import type { FinancialPeriod } from "@/types/financial";

function metricFor(period: FinancialPeriod, mode: "eps" | "fcf") {
  if (mode === "eps") return period.eps;
  return period.freeCashFlow !== null && period.dilutedShares && period.dilutedShares > 0
    ? period.freeCashFlow / period.dilutedShares
    : null;
}

function round(value: number | null | undefined, digits: number) {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export async function getCalculatorPreset(
  ticker: string,
  mode: "eps" | "fcf",
): Promise<CalculatorCompanyPreset | null> {
  const company = await CompanyService.get(ticker);
  if (!company) return null;

  const ttm = company.ttm ?? calculateTtm(company.quarterly);
  const latestAnnual = company.annual.at(-1) ?? null;
  const rawLatest = ttm ?? latestAnnual;
  const useAnnualFcfFallback = mode === "fcf" && rawLatest !== null && rawLatest.freeCashFlow === null && latestAnnual?.freeCashFlow !== null;
  const latest = useAnnualFcfFallback ? latestAnnual : rawLatest;
  const cashFlowBases = mode === "fcf" ? calculateCashFlowBases(company) : null;
  const baseMetric = latest ? metricFor(latest, mode) : null;
  const validMetric = baseMetric !== null && baseMetric > 0 ? baseMetric : null;
  const history = company.annual
    .map((period) => ({ period, metric: metricFor(period, mode) }))
    .filter((item): item is { period: FinancialPeriod; metric: number } => item.metric !== null && item.metric > 0)
    .slice(-4);
  const first = history[0];
  const last = history.at(-1);
  const years = first && last ? last.period.fiscalYear - first.period.fiscalYear : 0;
  let expectedGrowth = first && last && years > 0 ? cagr(first.metric, last.metric, years) : null;
  const warnings: string[] = [];
  if (mode === "eps") {
    const fy2Growth = company.consensus?.periods.find((p) => p.period === "+1y")?.epsGrowth ?? null;
    if (
      fy2Growth !== null
      && Number.isFinite(fy2Growth)
      && fy2Growth >= -0.5
      && fy2Growth <= 0.8
      && (expectedGrowth === null || expectedGrowth > 0.45)
    ) {
      expectedGrowth = fy2Growth;
      warnings.push("Se usa el crecimiento EPS FY2 de consenso porque el histórico es extremo o insuficiente.");
    }
  }
  const previousAnnual = company.annual.at(-2);
  const companyShares = latest?.dilutedShares ?? latestAnnual?.dilutedShares ?? null;
  const annualShareChange = growth(
    latestAnnual?.dilutedShares ?? null,
    previousAnnual?.dilutedShares ?? null,
  );
  if (company.profile.demo) {
    warnings.push("Datos de demostración ficticios para pruebas sin API key.");
  }
  if (useAnnualFcfFallback) {
    warnings.push("FCF TTM incompleto en el último trimestre; se usa el último ejercicio fiscal anual.");
  } else if (!ttm) {
    warnings.push("TTM no disponible; se usa el último ejercicio fiscal completo.");
  }
  if (
    mode === "fcf"
    && cashFlowBases
    && cashFlowBases.recommendedBasis !== "reported"
    && cashFlowBases.recommendedCashFlowM !== null
    && cashFlowBases.recommendedCashFlowM > 0
  ) {
    const label = cashFlowBases.recommendedBasis === "owner_earnings" ? "Owner Earnings (OCF − D&A)" : "FCF normalizado (margen med. 5A)";
    warnings.push(`Reinversión intensa con alto ROIC: se recomienda ${label} como base del DCF en lugar del FCF puntual.`);
  } else if (validMetric === null) {
    warnings.push(
      mode === "eps"
        ? "No hay EPS diluido positivo disponible. Introduce un EPS normalizado manualmente."
        : "No hay FCF por acción positivo disponible. Introduce un FCF manual para modelizar.",
    );
  }
  if (expectedGrowth === null) {
    warnings.push("No hay suficiente histórico positivo para inferir crecimiento; parte de 0%.");
  }
  if (!companyShares) {
    warnings.push("Faltan acciones diluidas; el modo FCF total requiere introducirlas manualmente.");
  }

  return {
    ticker: company.profile.ticker,
    name: company.profile.name,
    currency: company.profile.currency,
    price: round(company.profile.price, 2) ?? 0,
    demo: company.profile.demo,
    baseMetric: round(baseMetric, 4),
    currentMultiple: round(validMetric ? company.profile.price / validMetric : null, 2),
    expectedGrowth: round(expectedGrowth, 6),
    companyShares: round(companyShares, 3),
    annualShareChange: round(annualShareChange, 6),
    totalFcf: round(latest?.freeCashFlow, 2),
    ownerEarnings: cashFlowBases ? round(cashFlowBases.ownerEarningsM, 2) : null,
    normalizedFcf: cashFlowBases ? round(cashFlowBases.normalizedFcfM, 2) : null,
    capexToOcf: cashFlowBases ? round(cashFlowBases.capexToOcf, 4) : null,
    recommendedCashFlowBasis: cashFlowBases?.recommendedBasis,
    cash: round(latest?.cash, 2),
    totalDebt: round(latest?.totalDebt, 2),
    periodLabel: latest?.label ?? null,
    source: company.profile.demo
      ? "Dataset demo VeriCap (editable)"
      : latest
        ? latest.source
        : "Datos de mercado (SEC EDGAR / Yahoo Finance)",
    warnings,
  };
}
