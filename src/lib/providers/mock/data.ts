import type { CompanyDataset, FinancialPeriod, PricePoint } from "@/types/financial";

type Seed = {
  ticker: string;
  name: string;
  sector: string;
  industry: string;
  country: string;
  currency: string;
  description: string;
  businessModel: string;
  price: number;
  dailyChange: number;
  revenue: number;
  growth: number;
  grossMargin: number;
  operatingMargin: number;
  fcfMargin: number;
  capexRatio: number;
  daRatio: number;
  sbcRatio: number;
  interestRate: number;
  buybackRatio: number;
  dividendRatio: number;
  shares: number;
  shareChange: number;
  cash: number;
  debt: number;
  equity: number;
  assetsMultiplier: number;
  accent: string;
};

const seeds: Seed[] = [
  {
    ticker: "NOVA",
    name: "NovaCloud Systems",
    sector: "Tecnología",
    industry: "Software Empresarial (SaaS)",
    country: "United States",
    currency: "USD",
    description: "Plataforma SaaS rentable de automatización operativa para medianas y grandes empresas.",
    businessModel: "Genera ingresos recurrentes mediante suscripciones anuales B2B con retención neta elevada, costes de cambio significativos y fuerte apalancamiento operativo conforme escala su infraestructura cloud.",
    price: 96.4,
    dailyChange: 0.014,
    revenue: 1850,
    growth: 0.19,
    grossMargin: 0.80,
    operatingMargin: 0.25,
    fcfMargin: 0.29,
    capexRatio: 0.04,
    daRatio: 0.045,
    sbcRatio: 0.055,
    interestRate: 0.042,
    buybackRatio: 0.04,
    dividendRatio: 0,
    shares: 142,
    shareChange: -0.012,
    cash: 920,
    debt: 120,
    equity: 2150,
    assetsMultiplier: 1.48,
    accent: "#5b8cff",
  },
  {
    ticker: "HARV",
    name: "Harbor Consumer Group",
    sector: "Consumo Defensivo",
    industry: "Productos para el Hogar",
    country: "United Kingdom",
    currency: "USD",
    description: "Grupo maduro de marcas de consumo recurrente con generación estable de caja y recompras.",
    businessModel: "Comercializa bienes de primera necesidad con fuerte poder de marca y distribución global; convierte la mayor parte del beneficio en caja libre para dividendos crecientes y recompras netas sostenidas.",
    price: 54.2,
    dailyChange: 0.004,
    revenue: 8200,
    growth: 0.05,
    grossMargin: 0.48,
    operatingMargin: 0.19,
    fcfMargin: 0.15,
    capexRatio: 0.032,
    daRatio: 0.038,
    sbcRatio: 0.008,
    interestRate: 0.045,
    buybackRatio: 0.05,
    dividendRatio: 0.052,
    shares: 390,
    shareChange: -0.028,
    cash: 620,
    debt: 1800,
    equity: 4800,
    assetsMultiplier: 1.72,
    accent: "#10b981",
  },
  {
    ticker: "VRTX",
    name: "Vertexa Robotics",
    sector: "Industriales",
    industry: "Automatización Industrial",
    country: "Germany",
    currency: "EUR",
    description: "Fabricante de robótica industrial autónoma en fase de expansión acelerada y alta reinversión.",
    businessModel: "Vende sistemas robóticos integrados y contratos de mantenimiento/software de control para fábricas logísticas y manufactureras. Reinvierten agresivamente en I+D y capacidad productiva.",
    price: 132.8,
    dailyChange: -0.021,
    revenue: 970,
    growth: 0.29,
    grossMargin: 0.56,
    operatingMargin: 0.13,
    fcfMargin: 0.09,
    capexRatio: 0.085,
    daRatio: 0.055,
    sbcRatio: 0.038,
    interestRate: 0.048,
    buybackRatio: 0,
    dividendRatio: 0,
    shares: 82,
    shareChange: 0.032,
    cash: 410,
    debt: 260,
    equity: 980,
    assetsMultiplier: 1.62,
    accent: "#a78bfa",
  },
  {
    ticker: "ORBT",
    name: "Orbit Telecom Holdings",
    sector: "Telecomunicaciones",
    industry: "Infraestructura de Red",
    country: "Spain",
    currency: "EUR",
    description: "Operador consolidado de torres e infraestructuras de fibra con elevado apalancamiento.",
    businessModel: "Explota contratos de arrendamiento de largo plazo indexados a inflación sobre redes de fibra y telecomunicaciones. Flujos predecibles, pero fuertemente condicionados por el coste de refinanciación de su deuda.",
    price: 28.6,
    dailyChange: -0.008,
    revenue: 6100,
    growth: 0.032,
    grossMargin: 0.63,
    operatingMargin: 0.21,
    fcfMargin: 0.10,
    capexRatio: 0.12,
    daRatio: 0.11,
    sbcRatio: 0.005,
    interestRate: 0.056,
    buybackRatio: 0,
    dividendRatio: 0.045,
    shares: 610,
    shareChange: 0.006,
    cash: 540,
    debt: 7200,
    equity: 3300,
    assetsMultiplier: 3.45,
    accent: "#f59e0b",
  },
  {
    ticker: "CYCX",
    name: "Cyclica Materials",
    sector: "Materiales Básicos",
    industry: "Química Especializada",
    country: "Canada",
    currency: "USD",
    description: "Productor cíclico de materiales avanzados expuesto al ciclo industrial global y precios spot.",
    businessModel: "Suministra polímeros y reactivos especializados para electrónica, energía y automoción. Sus márgenes y caja fluctúan con fuerza entre valles y picos de capacidad industrial.",
    price: 41.7,
    dailyChange: 0.027,
    revenue: 4400,
    growth: 0.068,
    grossMargin: 0.34,
    operatingMargin: 0.15,
    fcfMargin: 0.095,
    capexRatio: 0.072,
    daRatio: 0.064,
    sbcRatio: 0.009,
    interestRate: 0.051,
    buybackRatio: 0.022,
    dividendRatio: 0.018,
    shares: 235,
    shareChange: -0.008,
    cash: 350,
    debt: 1500,
    equity: 2900,
    assetsMultiplier: 1.9,
    accent: "#f43f5e",
  },
];

function round(value: number, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

const cycleFactors = [0.88, 0.96, 1.09, 0.92, 0.80, 1.03, 1.18, 0.86, 0.91, 1.0];

function createAnnual(seed: Seed): FinancialPeriod[] {
  const years = [2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025];
  return years.map((year, index) => {
    const distance = years.length - 1 - index;
    const cycle = seed.ticker === "CYCX" ? cycleFactors[index] : 1;
    const revenue = (seed.revenue / (1 + seed.growth) ** distance) * cycle;
    const marginRamp = (index - (years.length - 1)) * (seed.growth > 0.15 ? 0.009 : 0.0028);
    const cyclicalMarginAdj = seed.ticker === "CYCX" ? (cycle - 1) * 0.22 : 0;

    const grossProfit = revenue * Math.max(0.18, Math.min(0.88, seed.grossMargin + marginRamp * 0.5 + cyclicalMarginAdj * 0.6));
    const operatingIncome = revenue * Math.max(0.04, seed.operatingMargin + marginRamp + cyclicalMarginAdj);
    const da = revenue * seed.daRatio;
    const ebitda = operatingIncome + da;
    const debtAtPeriod = seed.debt * (1 + distance * (seed.ticker === "ORBT" ? -0.02 : 0.02));
    const interest = debtAtPeriod * seed.interestRate;
    const pretax = Math.max(operatingIncome - interest, operatingIncome * 0.15);
    const netIncome = pretax * 0.77;
    const capex = revenue * seed.capexRatio * (seed.ticker === "CYCX" && cycle > 1.05 ? 1.25 : 1);
    const fcf = revenue * Math.max(0.02, seed.fcfMargin + marginRamp * 0.65 + cyclicalMarginAdj * 0.75);
    const ocf = fcf + capex;
    const shares = seed.shares / (1 + seed.shareChange) ** distance;
    const cashAtPeriod = seed.cash * Math.max(0.35, 1 - distance * 0.055);
    const equityAtPeriod = seed.equity * Math.max(0.38, 1 - distance * 0.058);
    const totalAssets = (equityAtPeriod + debtAtPeriod) * (seed.assetsMultiplier / 1.55);

    return {
      id: `${seed.ticker}-${year}`,
      label: `FY ${year}`,
      fiscalYear: year,
      periodEnd: `${year}-12-31`,
      filingDate: `${year + 1}-02-18`,
      kind: "historical",
      source: "VeriCap demo dataset (10A)",
      currency: seed.currency,
      revenue: round(revenue),
      grossProfit: round(grossProfit),
      operatingIncome: round(operatingIncome),
      netIncome: round(netIncome),
      eps: round(netIncome / shares, 2),
      operatingCashFlow: round(ocf),
      capitalExpenditures: round(capex),
      freeCashFlow: round(fcf),
      dilutedShares: round(shares, 2),
      cash: round(cashAtPeriod),
      totalDebt: round(debtAtPeriod),
      totalEquity: round(equityAtPeriod),
      totalAssets: round(totalAssets),
      depreciationAndAmortization: round(da),
      ebitda: round(ebitda),
      interestExpense: round(interest),
      stockBasedCompensation: round(revenue * seed.sbcRatio),
      shareRepurchases: round(revenue * seed.buybackRatio),
      dividendsPaid: round(revenue * seed.dividendRatio),
    };
  });
}

function createQuarterly(seed: Seed, annual: FinancialPeriod[]): FinancialPeriod[] {
  const latestTwo = annual.slice(-2);
  const seasonality = [0.23, 0.245, 0.255, 0.27];
  const quarters: FinancialPeriod[] = [];
  const quarterMonths = ["03-31", "06-30", "09-30", "12-31"];
  const filingMonths = ["05-02", "08-01", "11-01", "02-18"];

  latestTwo.forEach((fy) => {
    seasonality.forEach((weight, idx) => {
      const qNum = idx + 1;
      const rev = (fy.revenue ?? 0) * weight;
      const gp = (fy.grossProfit ?? 0) * weight;
      const op = (fy.operatingIncome ?? 0) * weight;
      const ni = (fy.netIncome ?? 0) * weight;
      const ocf = (fy.operatingCashFlow ?? 0) * weight;
      const capex = (fy.capitalExpenditures ?? 0) * weight;
      const fcf = (fy.freeCashFlow ?? 0) * weight;
      const da = (fy.depreciationAndAmortization ?? 0) * weight;
      const sbc = (fy.stockBasedCompensation ?? 0) * weight;
      const interest = (fy.interestExpense ?? 0) * weight;
      const shares = fy.dilutedShares ?? seed.shares;

      quarters.push({
        id: `${seed.ticker}-${fy.fiscalYear}-Q${qNum}`,
        label: `Q${qNum} ${fy.fiscalYear}`,
        fiscalYear: fy.fiscalYear,
        fiscalQuarter: qNum,
        periodEnd: `${fy.fiscalYear}-${quarterMonths[idx]}`,
        filingDate: `${qNum === 4 ? fy.fiscalYear + 1 : fy.fiscalYear}-${filingMonths[idx]}`,
        kind: "historical",
        source: "VeriCap demo dataset (trimestral)",
        currency: seed.currency,
        revenue: round(rev),
        grossProfit: round(gp),
        operatingIncome: round(op),
        netIncome: round(ni),
        eps: round(ni / shares, 2),
        operatingCashFlow: round(ocf),
        capitalExpenditures: round(capex),
        freeCashFlow: round(fcf),
        dilutedShares: round(shares, 2),
        cash: fy.cash,
        totalDebt: fy.totalDebt,
        totalEquity: fy.totalEquity,
        totalAssets: fy.totalAssets,
        depreciationAndAmortization: round(da),
        ebitda: round(op + da),
        interestExpense: round(interest),
        stockBasedCompensation: round(sbc),
        shareRepurchases: round((fy.shareRepurchases ?? 0) * weight),
        dividendsPaid: round((fy.dividendsPaid ?? 0) * weight),
      });
    });
  });

  return quarters;
}

function createEstimates(seed: Seed, latest: FinancialPeriod): FinancialPeriod[] {
  return [2026, 2027, 2028].map((year, index) => {
    const step = index + 1;
    const growthRate = seed.growth * (1 - index * 0.08);
    const revenue = (latest.revenue ?? seed.revenue) * (1 + growthRate) ** step;
    const grossMargin = Math.min(0.86, seed.grossMargin + 0.004 * step);
    const opMargin = seed.operatingMargin + (seed.growth > 0.15 ? 0.012 : 0.003) * step;
    const fcfMargin = seed.fcfMargin + 0.006 * step;
    const operatingIncome = revenue * opMargin;
    const netIncome = operatingIncome * (seed.debt > seed.revenue ? 0.56 : 0.77);
    const shares = (latest.dilutedShares ?? seed.shares) * (1 + seed.shareChange) ** step;
    const da = revenue * seed.daRatio;
    const fcf = revenue * fcfMargin;
    const capex = revenue * seed.capexRatio;

    return {
      id: `${seed.ticker}-${year}E`,
      label: `FY ${year}E`,
      fiscalYear: year,
      periodEnd: `${year}-12-31`,
      filingDate: null,
      kind: "estimate",
      source: "Consenso sintético demo",
      currency: seed.currency,
      revenue: round(revenue),
      grossProfit: round(revenue * grossMargin),
      operatingIncome: round(operatingIncome),
      netIncome: round(netIncome),
      eps: round(netIncome / shares, 2),
      operatingCashFlow: round(fcf + capex),
      capitalExpenditures: round(capex),
      freeCashFlow: round(fcf),
      dilutedShares: round(shares, 2),
      cash: null,
      totalDebt: null,
      totalEquity: null,
      totalAssets: null,
      depreciationAndAmortization: round(da),
      ebitda: round(operatingIncome + da),
      interestExpense: null,
      stockBasedCompensation: round(revenue * seed.sbcRatio),
      shareRepurchases: null,
      dividendsPaid: null,
    };
  });
}

function createPriceHistory(seed: Seed): PricePoint[] {
  const points: PricePoint[] = [];
  const totalMonths = 36;
  const startPrice = seed.price / (1 + Math.max(0.02, seed.growth * 0.72)) ** 3;
  for (let i = 0; i < totalMonths; i += 1) {
    const year = 2023 + Math.floor(i / 12);
    const month = (i % 12) + 1;
    const progress = i / (totalMonths - 1);
    const wave = seed.ticker === "CYCX"
      ? Math.sin(i * 0.65) * 0.14
      : seed.ticker === "VRTX"
        ? Math.sin(i * 0.55) * 0.11
        : Math.sin(i * 0.45) * 0.055;
    const drift = startPrice + (seed.price - startPrice) * progress ** 1.12;
    const price = i === totalMonths - 1 ? seed.price : Math.max(5, drift * (1 + wave));
    points.push({
      date: `${year}-${String(month).padStart(2, "0")}-28`,
      price: round(price, 2),
    });
  }
  return points;
}

export const mockCompanies: CompanyDataset[] = seeds.map((seed) => {
  const annual = createAnnual(seed);
  const latest = annual.at(-1)!;
  const quarterly = createQuarterly(seed, annual);
  const estimates = createEstimates(seed, latest);
  const priceHistory = createPriceHistory(seed);
  const last12m = priceHistory.slice(-12).map((p) => p.price);
  const high52w = round(Math.max(...last12m, seed.price * 1.03), 2);
  const low52w = round(Math.min(...last12m, seed.price * 0.94), 2);
  const marketCap = round(seed.price * seed.shares * 1_000_000, 0);
  const ev = round(marketCap + (seed.debt - seed.cash) * 1_000_000, 0);

  return {
    profile: {
      ticker: seed.ticker,
      name: seed.name,
      exchange: seed.country === "United States" ? "NASDAQ" : "EURONEXT",
      sector: seed.sector,
      industry: seed.industry,
      country: seed.country,
      currency: seed.currency,
      fiscalYearEnd: "Diciembre",
      description: seed.description,
      businessModel: seed.businessModel,
      website: `https://example.com/${seed.ticker.toLowerCase()}`,
      price: seed.price,
      dailyChange: seed.dailyChange,
      high52w,
      low52w,
      marketCap,
      enterpriseValue: ev,
      updatedAt: "2026-12-20T09:00:00Z",
      demo: true,
      accent: seed.accent,
    },
    annual,
    quarterly,
    estimates,
    priceHistory,
  };
});
