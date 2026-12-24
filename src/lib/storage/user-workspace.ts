"use client";

import { useSyncExternalStore } from "react";
import type {
  CompanyThesis,
  FairValueEntry,
  PortfolioAuditResult,
  PortfolioTransaction,
  ThesisAuditResult,
  ThesisCondition,
  ThesisHealthReport,
  UserSettings,
} from "@/lib/financial/portfolio";

export type UserWorkspace = {
  privacyMode: boolean;
  settings: UserSettings;
  transactions: PortfolioTransaction[];
  fairValues: Record<string, FairValueEntry>;
  theses: Record<string, CompanyThesis>;
  lastPortfolioAudit?: PortfolioAuditResult;
};

const STORAGE_KEY = "vericap-workspace-v1";

export const DEFAULT_SETTINGS: UserSettings = {
  profileName: "Mi Perfil GARP",
  baseCurrency: "EUR",
  targetAnnualReturn: 0.15,
  defaultWacc: 0.1,
  defaultMarginOfSafety: 0.2,
  defaultCalculatorMode: "simple",
  defaultChartHorizon: "5y",
  showBarLabels: true,
  privacyByDefault: false,
  qualityWeights: {
    profitability: 35,
    growth: 25,
    capital: 20,
    solvency: 20,
  },
  aiModel: "gemini-3.5-flash-lite",
  aiTone: "critical",
  developerMode: false,
};

const SAMPLE_WORKSPACE: UserWorkspace = {
  privacyMode: false,
  settings: DEFAULT_SETTINGS,
  transactions: [
    { id: "tx-1", ticker: "NOVA", type: "BUY", date: "2024-03-14", shares: 45, price: 68.5, fee: 1.5, note: "Entrada inicial tras caída de resultados" },
    { id: "tx-2", ticker: "NOVA", type: "BUY", date: "2025-01-22", shares: 25, price: 82.0, fee: 1.5, note: "Refuerzo por aceleración de FCF" },
    { id: "tx-3", ticker: "HARV", type: "BUY", date: "2024-06-10", shares: 90, price: 47.4, fee: 1.5, note: "Generadora de caja y recompras constantes" },
    { id: "tx-4", ticker: "HARV", type: "DIVIDEND", date: "2025-09-15", shares: 90, price: 1.25, fee: 0, note: "Dividendo anual neto" },
    { id: "tx-5", ticker: "VRTX", type: "BUY", date: "2025-04-08", shares: 22, price: 118.0, fee: 2, note: "Posición inicial de crecimiento" },
    { id: "tx-6", ticker: "CYCX", type: "BUY", date: "2023-11-12", shares: 60, price: 31.2, fee: 1.5, note: "Entrada en parte baja del ciclo" },
    { id: "tx-7", ticker: "CYCX", type: "SELL", date: "2025-10-04", shares: 60, price: 43.8, fee: 1.5, note: "Toma de beneficios al normalizar márgenes" },
  ],
  fairValues: {
    NOVA: { ticker: "NOVA", fairValue: 122, targetBuyPrice: 98, note: "DCF base 14% CAGR FCF · WACC 10%", updatedAt: "2026-12-18" },
    HARV: { ticker: "HARV", fairValue: 64, targetBuyPrice: 52, note: "16x FCF normalizado + recompras", updatedAt: "2026-12-15" },
    VRTX: { ticker: "VRTX", fairValue: 145, targetBuyPrice: 116, note: "Vigilar dilución SBC", updatedAt: "2026-12-10" },
    ORBT: { ticker: "ORBT", fairValue: 30, targetBuyPrice: 23, note: "Exigir mayor descuento por deuda", updatedAt: "2026-12-12" },
  },
  theses: {
    NOVA: {
      ticker: "NOVA",
      status: "holding",
      conviction: "high",
      moatTrend: "widening",
      summary: "Negocio SaaS B2B con altos costes de cambio, márgenes operativos en expansión y caja neta. La conversión a FCF permite reinvertir y recomprar acciones sin endeudarse.",
      catalysts: "Expansión internacional, adopción de automatizaciones premium y recompra neta acelerada.",
      risks: "Competencia en IA generativa, posible desaceleración de grandes cuentas y múltiplo exigente si cae el crecimiento por debajo del 12%.",
      redLines: "Dos trimestres consecutivos con margen FCF < 22% o crecimiento de ingresos < 10% YoY.",
      preEarnings: "Vigilar crecimiento orgánico, expansión de margen operativo y evolución real de acciones diluidas.",
      postEarnings: "Último trimestre sólido con retención neta estable y guía conservadora.",
      conditions: [
        { id: "c-nova-1", metric: "fcfMargin", label: "Margen FCF", operator: "gte", threshold: 0.22, unit: "pct", tolerancePct: 0.1, severity: "alta", source: "manual", active: true },
        { id: "c-nova-2", metric: "revenueCagr3y", label: "CAGR Ingresos 3A", operator: "gte", threshold: 0.10, unit: "pct", tolerancePct: 0.1, severity: "alta", source: "manual", active: true },
        { id: "c-nova-3", metric: "roicMedian5y", label: "ROIC mediana 5A", operator: "gte", threshold: 0.15, unit: "pct", tolerancePct: 0.1, severity: "media", source: "manual", active: true },
      ],
      updatedAt: "2026-12-18",
      versions: [
        {
          id: "v-nova-1",
          date: "2024-03-14",
          summary: "Entrada inicial apostando por transición rentable en SaaS con caja neta.",
          moatTrend: "widening",
          status: "buying",
          note: "Versión inicial de compra",
        },
        {
          id: "v-nova-2",
          date: "2026-12-18",
          summary: "Tesis confirmada: el apalancamiento operativo se materializó y el FCF crece más rápido que ingresos.",
          moatTrend: "widening",
          status: "holding",
          note: "Revisión anual 2026",
        },
      ],
    },
    CYCX: {
      ticker: "CYCX",
      status: "sold",
      conviction: "medium",
      moatTrend: "stable",
      summary: "Operación cíclica táctica: comprada con márgenes deprimidos y vendida cerca de márgenes medios-altos.",
      catalysts: "Recuperación de demanda industrial y disciplina en CapEx.",
      risks: "Sobrecapacidad global y presión en precios spot.",
      redLines: "Si CapEx supera el 10% de ingresos durante dos años seguidos.",
      postMortem: "Acerté en esperar al valle de margen para entrar. Aprendizaje: no enamorarse de cíclicas cuando el P/E parece barato en pico de ciclo.",
      updatedAt: "2025-10-04",
      versions: [
        {
          id: "v-cycx-1",
          date: "2025-10-04",
          summary: "Cierre completo de posición con +40% de retorno antes de nueva fase cíclica.",
          moatTrend: "stable",
          status: "sold",
          note: "Cierre y post-mortem",
        },
      ],
    },
  },
};

export const REAL_SAMPLE_WORKSPACE: Pick<UserWorkspace, "transactions" | "fairValues" | "theses"> = {
  transactions: [
    { id: "real-1", ticker: "GOOGL", type: "BUY", date: "2024-04-12", shares: 22, price: 158.0, fee: 2, note: "Posición core en Search, YouTube y Cloud" },
    { id: "real-2", ticker: "META", type: "BUY", date: "2024-05-20", shares: 7, price: 468.0, fee: 2, note: "Efecto de red global y mejora de márgenes" },
    { id: "real-3", ticker: "NVDA", type: "BUY", date: "2024-08-05", shares: 34, price: 102.0, fee: 2, note: "Infraestructura clave de entrenamiento e inferencia IA" },
    { id: "real-4", ticker: "TSM", type: "BUY", date: "2024-09-18", shares: 11, price: 172.0, fee: 2, note: "Fundición líder indispensable para nodos avanzados" },
    { id: "real-5", ticker: "ORCL", type: "BUY", date: "2025-02-10", shares: 22, price: 145.0, fee: 2, note: "Aceleración de OCI y cartera RPO en expansión" },
    { id: "real-6", ticker: "BABA", type: "BUY", date: "2024-11-15", shares: 24, price: 89.0, fee: 2, note: "Posición oportunista en China con valoración deprimida" },
  ],
  fairValues: {
    GOOGL: { ticker: "GOOGL", fairValue: 330, targetBuyPrice: 270, note: "Calidad compounder · Cloud y Search", updatedAt: "2026-12-20" },
    META: { ticker: "META", fairValue: 780, targetBuyPrice: 640, note: "Publicidad digital + disciplina en costes", updatedAt: "2026-12-20" },
    NVDA: { ticker: "NVDA", fairValue: 185, targetBuyPrice: 145, note: "Liderazgo CUDA y demanda de centros de datos", updatedAt: "2026-12-20" },
    TSM: { ticker: "TSM", fairValue: 390, targetBuyPrice: 320, note: "Poder de fijación de precios en 3nm/2nm", updatedAt: "2026-12-20" },
    ORCL: { ticker: "ORCL", fairValue: 155, targetBuyPrice: 120, note: "Vigilar CapEx y FCF tras inversión cloud", updatedAt: "2026-12-20" },
    BABA: { ticker: "BABA", fairValue: 125, targetBuyPrice: 88, note: "Exigir mayor MoS por riesgo regulatorio/geopolítico", updatedAt: "2026-12-20" },
  },
  theses: {
    GOOGL: {
      ticker: "GOOGL",
      status: "holding",
      conviction: "high",
      moatTrend: "stable",
      summary: "Ecosistema dominante en búsquedas, YouTube y Android con fuerte crecimiento rentable en Google Cloud, caja neta y recompras constantes.",
      catalysts: "Monetización de IA en Search, expansión de márgenes en Cloud y crecimiento de YouTube.",
      risks: "Disrupción de búsquedas por IA, presión regulatoria antimonopolio y fuerte aumento de CapEx.",
      redLines: "Pérdida sostenida de cuota en búsquedas o deterioro estructural del margen operativo por debajo del 24%.",
      conditions: [
        { id: "c-googl-1", metric: "operatingMargin", label: "Margen operativo", operator: "gte", threshold: 0.24, unit: "pct", tolerancePct: 0.1, severity: "alta", source: "manual", active: true },
        { id: "c-googl-2", metric: "roicMedian5y", label: "ROIC mediana 5A", operator: "gte", threshold: 0.18, unit: "pct", tolerancePct: 0.1, severity: "media", source: "manual", active: true },
      ],
      updatedAt: "2026-12-20",
      versions: [
        { id: "v-googl-1", date: "2026-12-20", summary: "Tesis inicial en Alphabet.", moatTrend: "stable", status: "holding", note: "Carga ejemplo real" },
      ],
    },
    META: {
      ticker: "META",
      status: "holding",
      conviction: "high",
      moatTrend: "widening",
      summary: "Efectos de red difíciles de replicar con más de 3.000 millones de usuarios diarios y gran apalancamiento operativo gracias a IA publicitaria.",
      catalysts: "Monetización de WhatsApp Business, mejora de ROAS con IA y expansión de Reels.",
      risks: "Gasto elevado en Reality Labs/IA, ciclicidad publicitaria y regulación de privacidad.",
      redLines: "Desaceleración de ingresos publicitarios acompañada de caída de margen FCF bajo el 20%.",
      conditions: [
        { id: "c-meta-1", metric: "fcfMargin", label: "Margen FCF", operator: "gte", threshold: 0.20, unit: "pct", tolerancePct: 0.1, severity: "alta", source: "manual", active: true },
      ],
      updatedAt: "2026-12-20",
      versions: [
        { id: "v-meta-1", date: "2026-12-20", summary: "Tesis inicial en Meta Platforms.", moatTrend: "widening", status: "holding", note: "Carga ejemplo real" },
      ],
    },
    NVDA: {
      ticker: "NVDA",
      status: "holding",
      conviction: "high",
      moatTrend: "widening",
      summary: "Estándar de facto en computación acelerada e IA gracias a la integración vertical de GPUs, redes y ecosistema de software CUDA.",
      catalysts: "Adopción de inferencia empresarial, nuevas arquitecturas de datacenter y software recurrente.",
      risks: "Ciclicidad del CapEx de hyperscalers, competencia de chips ASIC propios y restricciones de exportación.",
      redLines: "Compresión sostenida de margen bruto por debajo del 65% o pérdida clara de tracción de CUDA.",
      conditions: [
        { id: "c-nvda-1", metric: "grossMargin", label: "Margen bruto", operator: "gte", threshold: 0.65, unit: "pct", tolerancePct: 0.1, severity: "alta", source: "manual", active: true },
      ],
      updatedAt: "2026-12-20",
      versions: [
        { id: "v-nvda-1", date: "2026-12-20", summary: "Tesis inicial en NVIDIA.", moatTrend: "widening", status: "holding", note: "Carga ejemplo real" },
      ],
    },
    TSM: {
      ticker: "TSM",
      status: "holding",
      conviction: "medium",
      moatTrend: "widening",
      summary: "Fundición de referencia para semiconductores de vanguardia con escala, yields y capacidad de reinversión sin rival real en nodos líderes.",
      catalysts: "Subida de precios en nodos avanzados, empaquetado CoWoS y diversificación de fábricas en EE. UU. y Japón.",
      risks: "Riesgo geopolítico en Taiwán, alta intensidad de CapEx y ciclicidad del sector.",
      redLines: "Pérdida de liderazgo tecnológico en el próximo nodo o caída persistente de márgenes brutos.",
      updatedAt: "2026-12-20",
      versions: [
        { id: "v-tsm-1", date: "2026-12-20", summary: "Tesis inicial en TSMC.", moatTrend: "widening", status: "holding", note: "Carga ejemplo real" },
      ],
    },
  },
};

const LEGACY_GEMINI_MODELS = new Set([
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
  "gemini-2.0-flash",
]);

function mergeSettings(raw?: Partial<UserSettings>): UserSettings {
  const aiModel = raw?.aiModel && !LEGACY_GEMINI_MODELS.has(raw.aiModel)
    ? raw.aiModel
    : DEFAULT_SETTINGS.aiModel;
  return {
    ...DEFAULT_SETTINGS,
    ...raw,
    aiModel,
    qualityWeights: {
      ...DEFAULT_SETTINGS.qualityWeights,
      ...(raw?.qualityWeights ?? {}),
    },
  };
}

const INITIAL_WORKSPACE: UserWorkspace = { ...SAMPLE_WORKSPACE, ...REAL_SAMPLE_WORKSPACE };

let cachedRaw: string | null = null;
let cachedParsed: UserWorkspace = INITIAL_WORKSPACE;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function readSnapshot(): UserWorkspace {
  if (typeof window === "undefined") return INITIAL_WORKSPACE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_WORKSPACE;
    if (raw === cachedRaw) return cachedParsed;
    const parsed = JSON.parse(raw) as Partial<UserWorkspace>;
    const settings = mergeSettings(parsed.settings);
    cachedRaw = raw;
    cachedParsed = {
      privacyMode: parsed.privacyMode ?? settings.privacyByDefault,
      settings,
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      fairValues: parsed.fairValues ?? {},
      theses: parsed.theses ?? {},
      lastPortfolioAudit: parsed.lastPortfolioAudit,
    };
    return cachedParsed;
  } catch {
    return INITIAL_WORKSPACE;
  }
}

function getServerSnapshot(): UserWorkspace {
  return INITIAL_WORKSPACE;
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) callback();
  };
  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}

function persist(next: UserWorkspace) {
  const serialized = JSON.stringify(next);
  cachedRaw = serialized;
  cachedParsed = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, serialized);
    } catch {}
  }
  emit();
}

export function useUserWorkspace() {
  return useSyncExternalStore(subscribe, readSnapshot, getServerSnapshot);
}

export const workspaceActions = {
  togglePrivacyMode() {
    const current = readSnapshot();
    persist({ ...current, privacyMode: !current.privacyMode });
  },

  updateSettings(partial: Partial<UserSettings>) {
    const current = readSnapshot();
    const nextSettings = mergeSettings({
      ...current.settings,
      ...partial,
      qualityWeights: {
        ...current.settings.qualityWeights,
        ...(partial.qualityWeights ?? {}),
      },
    });
    persist({
      ...current,
      settings: nextSettings,
      privacyMode: partial.privacyByDefault !== undefined ? partial.privacyByDefault : current.privacyMode,
    });
  },

  resetSettings() {
    const current = readSnapshot();
    persist({ ...current, settings: DEFAULT_SETTINGS });
  },

  addTransaction(tx: Omit<PortfolioTransaction, "id">) {
    const current = readSnapshot();
    const id = `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    persist({
      ...current,
      transactions: [...current.transactions, { ...tx, ticker: tx.ticker.trim().toUpperCase(), id }],
    });
  },

  deleteTransaction(id: string) {
    const current = readSnapshot();
    persist({
      ...current,
      transactions: current.transactions.filter((tx) => tx.id !== id),
    });
  },

  upsertFairValue(ticker: string, fairValue: number, targetBuyPrice: number, note?: string) {
    const clean = ticker.trim().toUpperCase();
    const current = readSnapshot();
    persist({
      ...current,
      fairValues: {
        ...current.fairValues,
        [clean]: {
          ticker: clean,
          fairValue: Number(fairValue.toFixed(2)),
          targetBuyPrice: Number(targetBuyPrice.toFixed(2)),
          note,
          updatedAt: new Date().toISOString().slice(0, 10),
        },
      },
    });
  },

  deleteFairValue(ticker: string) {
    const clean = ticker.trim().toUpperCase();
    const current = readSnapshot();
    const next = { ...current.fairValues };
    delete next[clean];
    persist({ ...current, fairValues: next });
  },

  saveThesis(thesis: Omit<CompanyThesis, "updatedAt" | "versions" | "lastAudit">, versionNote?: string) {
    const clean = thesis.ticker.trim().toUpperCase();
    const current = readSnapshot();
    const existing = current.theses[clean];
    const today = new Date().toISOString().slice(0, 10);
    const nextVersions = [
      ...(existing?.versions ?? []),
      {
        id: `v-${clean}-${Date.now()}`,
        date: today,
        summary: thesis.summary.slice(0, 260),
        moatTrend: thesis.moatTrend,
        status: thesis.status,
        note: versionNote?.trim() || (existing ? "Actualización de tesis" : "Versión inicial"),
      },
    ];
    persist({
      ...current,
      theses: {
        ...current.theses,
        [clean]: {
          ...thesis,
          ticker: clean,
          conditions: thesis.conditions ?? existing?.conditions,
          lastHealthReport: existing?.lastHealthReport,
          healthHistory: existing?.healthHistory,
          lastAudit: existing?.lastAudit,
          updatedAt: today,
          versions: nextVersions,
        },
      },
    });
  },

  saveThesisAudit(ticker: string, audit: ThesisAuditResult) {
    const clean = ticker.trim().toUpperCase();
    const current = readSnapshot();
    const existing = current.theses[clean];
    if (!existing) return;
    persist({
      ...current,
      theses: {
        ...current.theses,
        [clean]: {
          ...existing,
          lastAudit: audit,
        },
      },
    });
  },

  savePortfolioAudit(audit: PortfolioAuditResult) {
    const current = readSnapshot();
    persist({
      ...current,
      lastPortfolioAudit: audit,
    });
  },

  saveThesisConditions(
    ticker: string,
    conditions: ThesisCondition[],
    draft?: { summary?: string; redLines?: string },
  ) {
    const clean = ticker.trim().toUpperCase();
    const current = readSnapshot();
    const existing = current.theses[clean];
    const today = new Date().toISOString().slice(0, 10);
    if (!existing) {
      if (conditions.length === 0) return;
      persist({
        ...current,
        theses: {
          ...current.theses,
          [clean]: {
            ticker: clean,
            status: "watching",
            conviction: "medium",
            moatTrend: "stable",
            summary: draft?.summary ?? "",
            catalysts: "",
            risks: "",
            redLines: draft?.redLines ?? "",
            conditions,
            updatedAt: today,
            versions: [],
          },
        },
      });
      return;
    }
    persist({
      ...current,
      theses: {
        ...current.theses,
        [clean]: {
          ...existing,
          conditions,
          ...(conditions.length === 0 ? { lastHealthReport: undefined } : {}),
          updatedAt: today,
        },
      },
    });
  },

  saveThesisHealthReport(ticker: string, report: ThesisHealthReport) {
    const clean = ticker.trim().toUpperCase();
    const current = readSnapshot();
    const existing = current.theses[clean];
    if (!existing) return;
    const prevHistory = existing.healthHistory ?? [];
    const nextHistory = [
      ...prevHistory,
      {
        evaluatedAt: report.evaluatedAt,
        overallStatus: report.overallStatus,
        breachedCount: report.counts.incumplida,
        watchCount: report.counts.en_vigilancia,
      },
    ].slice(-20);
    persist({
      ...current,
      theses: {
        ...current.theses,
        [clean]: {
          ...existing,
          lastHealthReport: report,
          healthHistory: nextHistory,
        },
      },
    });
  },

  acknowledgeThesisAlert(ticker: string, alertId: string) {
    const clean = ticker.trim().toUpperCase();
    const current = readSnapshot();
    const existing = current.theses[clean];
    if (!existing?.lastHealthReport) return;
    persist({
      ...current,
      theses: {
        ...current.theses,
        [clean]: {
          ...existing,
          lastHealthReport: {
            ...existing.lastHealthReport,
            alerts: existing.lastHealthReport.alerts.map((a) =>
              a.id === alertId ? { ...a, acknowledged: true } : a,
            ),
          },
        },
      },
    });
  },

  exportWorkspaceJson(): string {
    return JSON.stringify(readSnapshot(), null, 2);
  },

  importWorkspaceJson(raw: string): boolean {
    try {
      const parsed = JSON.parse(raw) as Partial<UserWorkspace>;
      if (!parsed || typeof parsed !== "object") return false;
      const settings = mergeSettings(parsed.settings);
      persist({
        privacyMode: Boolean(parsed.privacyMode),
        settings,
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
        fairValues: parsed.fairValues ?? {},
        theses: parsed.theses ?? {},
        lastPortfolioAudit: parsed.lastPortfolioAudit,
      });
      return true;
    } catch {
      return false;
    }
  },

  clearWorkspace() {
    const current = readSnapshot();
    persist({
      privacyMode: current.privacyMode,
      settings: current.settings,
      transactions: [],
      fairValues: {},
      theses: {},
      lastPortfolioAudit: undefined,
    });
  },

  restoreSampleWorkspace() {
    const current = readSnapshot();
    persist({ ...SAMPLE_WORKSPACE, settings: current.settings, lastPortfolioAudit: undefined });
  },

  loadRealSamplePortfolio() {
    const current = readSnapshot();
    persist({
      privacyMode: current.privacyMode,
      settings: current.settings,
      transactions: REAL_SAMPLE_WORKSPACE.transactions,
      fairValues: REAL_SAMPLE_WORKSPACE.fairValues,
      theses: REAL_SAMPLE_WORKSPACE.theses,
      lastPortfolioAudit: undefined,
    });
  },
};
