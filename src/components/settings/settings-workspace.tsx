"use client";

import { useTranslate } from "@/lib/i18n/language";
import { useEffect, useRef, useState } from "react";
import {
  Check,
  Download,
  Moon,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import type { QualityWeights } from "@/lib/financial/portfolio";
import { useUserWorkspace, workspaceActions } from "@/lib/storage/user-workspace";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const WEIGHT_PRESETS: { label: string; weights: QualityWeights }[] = [
  { label: "GARP Equilibrado", weights: { profitability: 35, growth: 25, capital: 20, solvency: 20 } },
  { label: "Quality Compounder", weights: { profitability: 45, growth: 20, capital: 20, solvency: 15 } },
  { label: "Alto Crecimiento", weights: { profitability: 25, growth: 45, capital: 15, solvency: 15 } },
  { label: "Defensivo / Div.", weights: { profitability: 30, growth: 10, capital: 25, solvency: 35 } },
];

export function SettingsWorkspace() {
  const tr = useTranslate();
  const workspace = useUserWorkspace();
  const s = workspace.settings;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [aiStatus, setAiStatus] = useState<{
    configured: boolean;
    rateLimit?: { perHour: number; dailyGlobal: number };
  } | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch("/api/assistant/status");
        if (res.ok && active) setAiStatus(await res.json() as { configured: boolean; rateLimit?: { perHour: number; dailyGlobal: number } });
      } catch {}
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  function flashSaved() {
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1600);
  }

  function update(partial: Parameters<typeof workspaceActions.updateSettings>[0]) {
    workspaceActions.updateSettings(partial);
    flashSaved();
  }

  function setTheme(theme: "dark" | "light") {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
      root.classList.remove("light");
    } else {
      root.classList.remove("dark");
      root.classList.add("light");
    }
    try { localStorage.setItem("vericap-theme", theme); } catch {}
    flashSaved();
  }

  const weightSum = s.qualityWeights.profitability + s.qualityWeights.growth + s.qualityWeights.capital + s.qualityWeights.solvency;

  function exportJson() {
    const blob = new Blob([workspaceActions.exportWorkspaceJson()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `vericap-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        workspaceActions.importWorkspaceJson(reader.result);
        flashSaved();
      }
    };
    reader.readAsText(file);
  }

  return (
    <div className="page max-w-5xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">{tr("Personalización")}</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{tr("Configuración")}</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {tr("Ajusta VeriCap a tu estilo de inversión. Todos los cambios se aplican al instante.")}
          </p>
        </div>
        {savedNotice && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-[var(--positive)]">
            <Check size={13} />
            {tr("Guardado")}
          </span>
        )}
      </div>

      <div className="space-y-5">
        {/* 1. Profile & Investment Defaults */}
        <section className="panel p-5">
          <p className="eyebrow mb-3 flex items-center gap-1.5">
            <SlidersHorizontal size={12} className="text-[var(--brand)]" />
            {tr("Perfil y parámetros por defecto")}
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-[var(--muted)]">{tr("Nombre del perfil")}</span>
              <input
                value={s.profileName}
                onChange={(e) => update({ profileName: e.target.value })}
                className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-3 text-xs font-bold"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-[var(--muted)]">{tr("Divisa base")}</span>
              <select
                value={s.baseCurrency}
                onChange={(e) => update({ baseCurrency: e.target.value as "EUR" | "USD" })}
                className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-3 text-xs font-bold"
              >
                <option value="EUR">{tr("EUR (€)")}</option>
                <option value="USD">{tr("USD ($)")}</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-[var(--muted)]">{tr("Objetivo anual (Hurdle)")}</span>
              <div className="relative">
                <input
                  type="number"
                  step="1"
                  min="1"
                  max="50"
                  value={Math.round(s.targetAnnualReturn * 100)}
                  onChange={(e) => update({ targetAnnualReturn: Math.max(0.01, Number(e.target.value) / 100) })}
                  className="focus-ring num h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-3 pr-8 text-right text-xs font-bold"
                />
                <span className="pointer-events-none absolute right-3 top-2.5 text-[10px] font-bold text-[var(--muted)]">%</span>
              </div>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-[var(--muted)]">{tr("WACC por defecto")}</span>
              <div className="relative">
                <input
                  type="number"
                  step="0.5"
                  min="4"
                  max="20"
                  value={Number((s.defaultWacc * 100).toFixed(1))}
                  onChange={(e) => update({ defaultWacc: Math.max(0.04, Number(e.target.value) / 100) })}
                  className="focus-ring num h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-3 pr-8 text-right text-xs font-bold"
                />
                <span className="pointer-events-none absolute right-3 top-2.5 text-[10px] font-bold text-[var(--muted)]">%</span>
              </div>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-[var(--muted)]">{tr("Margen de seguridad (MoS)")}</span>
              <div className="relative">
                <input
                  type="number"
                  step="5"
                  min="0"
                  max="60"
                  value={Math.round(s.defaultMarginOfSafety * 100)}
                  onChange={(e) => update({ defaultMarginOfSafety: Math.max(0, Math.min(0.6, Number(e.target.value) / 100)) })}
                  className="focus-ring num h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-3 pr-8 text-right text-xs font-bold"
                />
                <span className="pointer-events-none absolute right-3 top-2.5 text-[10px] font-bold text-[var(--muted)]">%</span>
              </div>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-[var(--muted)]">{tr("Calculadoras al abrir")}</span>
              <select
                value={s.defaultCalculatorMode}
                onChange={(e) => update({ defaultCalculatorMode: e.target.value as "simple" | "advanced" })}
                className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-3 text-xs font-bold"
              >
                <option value="simple">{tr("Modo Simple")}</option>
                <option value="advanced">{tr("Modo Avanzado")}</option>
              </select>
            </label>
          </div>
        </section>

        {/* 2. Visual Preferences */}
        <section className="panel p-5">
          <p className="eyebrow mb-3">{tr("Preferencias visuales")}</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-[var(--muted)]">{tr("Tema")}</span>
              <div className="grid grid-cols-2 gap-1.5">
                <button type="button" onClick={() => setTheme("dark")} className="focus-ring inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[var(--line-strong)] bg-[var(--surface-muted)] text-xs font-bold hover:border-[var(--brand)]">
                  <Moon size={13} /> {tr("Oscuro")}
                </button>
                <button type="button" onClick={() => setTheme("light")} className="focus-ring inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[var(--line-strong)] bg-[var(--surface-muted)] text-xs font-bold hover:border-[var(--brand)]">
                  <Sun size={13} /> {tr("Claro")}
                </button>
              </div>
            </div>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[var(--muted)]">{tr("Horizonte por defecto")}</span>
              <select
                value={s.defaultChartHorizon}
                onChange={(e) => update({ defaultChartHorizon: e.target.value as "3y" | "5y" | "10y" | "quarterly" })}
                className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-3 text-xs font-bold"
              >
                <option value="3y">{tr("3 años")}</option>
                <option value="5y">{tr("5 años")}</option>
                <option value="10y">{tr("10 años")}</option>
                <option value="quarterly">{tr("Trimestral")}</option>
              </select>
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/60 px-3.5 py-2">
              <span className="text-xs font-semibold">{tr("Etiquetas sobre barras")}</span>
              <input
                type="checkbox"
                checked={s.showBarLabels}
                onChange={(e) => update({ showBarLabels: e.target.checked })}
                className="accent-[var(--brand)]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/60 px-3.5 py-2">
              <span className="text-xs font-semibold">{tr("Privacidad por defecto")}</span>
              <input
                type="checkbox"
                checked={s.privacyByDefault}
                onChange={(e) => update({ privacyByDefault: e.target.checked })}
                className="accent-[var(--brand)]"
              />
            </label>
          </div>
          <div className="mt-3">
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/40 px-3.5 py-2.5 sm:max-w-md">
              <div>
                <span className="block text-xs font-bold">{tr("Modo desarrollador (Laboratorio de IA)")}</span>
                <span className="text-[10.5px] text-[var(--muted)]">
                  {tr("Muestra /lab en el menú lateral con métricas de evaluación, RAG y observabilidad.")}
                </span>
              </div>
              <input
                type="checkbox"
                checked={Boolean(s.developerMode)}
                onChange={(e) => update({ developerMode: e.target.checked })}
                className="accent-[var(--brand)]"
              />
            </label>
          </div>
        </section>

        {/* 3. Custom Quality Scorecard Weights */}
        <section className="panel p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="eyebrow flex items-center gap-1.5">
                <ShieldCheck size={12} className="text-[var(--positive)]" />
                {tr("Pesos del Quality Scorecard")}
              </p>
              <p className="mt-0.5 text-xs text-[var(--muted)]">
                {tr("Suma actual:")} <strong className={cn("num", weightSum === 100 ? "positive" : "warning")}>{tr(weightSum)}%</strong> {tr("(se normaliza automáticamente al calcular).")}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {WEIGHT_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => update({ qualityWeights: preset.weights })}
                  className="rounded-full border border-[var(--line-strong)] bg-[var(--surface-muted)] px-2.5 py-1 text-[10.5px] font-bold hover:border-[var(--brand)] hover:text-[var(--brand)]"
                >
                  {tr(preset.label)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {([
              ["profitability", "Rentabilidad y Moat"],
              ["growth", "Crecimiento y Consistencia"],
              ["capital", "Asignación de Capital"],
              ["solvency", "Salud Financiera"],
            ] as [keyof QualityWeights, string][]).map(([key, label]) => (
              <div key={key} className="space-y-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/40 p-3">
                <div className="flex justify-between text-xs font-bold">
                  <span>{tr(label)}</span>
                  <span className="num text-[var(--brand)]">{tr(s.qualityWeights[key])}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={70}
                  step={5}
                  value={s.qualityWeights[key]}
                  onChange={(e) => update({
                    qualityWeights: {
                      ...s.qualityWeights,
                      [key]: Number(e.target.value),
                    },
                  })}
                  className="vericap-slider"
                />
              </div>
            ))}
          </div>
        </section>

        {/* 4. AI Thesis & Portfolio Auditor */}
        <section className="panel p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="eyebrow flex items-center gap-1.5 text-[var(--accent)]">
              <Sparkles size={12} />
              {tr("Auditor IA")}
            </p>
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-[10px] font-bold",
                aiStatus?.configured
                  ? "bg-emerald-500/15 text-[var(--positive)]"
                  : "bg-amber-500/15 text-[var(--warning)]",
              )}
            >
              {tr(aiStatus === null
                ? "Comprobando…"
                : aiStatus.configured
                  ? "Asistente IA activo"
                  : "Asistente IA inactivo")}
            </span>
          </div>

          <div className="max-w-sm">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-[var(--muted)]">{tr("Estilo del analista")}</span>
              <select
                value={s.aiTone}
                onChange={(e) => update({ aiTone: e.target.value as "critical" | "balanced" })}
                className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-3 text-xs font-bold"
              >
                <option value="critical">{tr("Abogado del diablo (más crítico)")}</option>
                <option value="balanced">{tr("Equilibrado (alcista y bajista)")}</option>
              </select>
            </label>
          </div>
          <p className="mt-2.5 text-[11px] leading-4 text-[var(--muted)]">
            {tr("La clave se lee exclusivamente en el servidor desde")} <code className="num text-[var(--foreground)]">{tr(".env")}</code> {tr("y nunca se envía al navegador.")}
            {aiStatus?.rateLimit && (
              <>
                {tr(" ")}{tr("Límite activo:")} <strong className="num text-[var(--foreground)]">{tr(aiStatus.rateLimit.perHour)}{tr("/h por IP")}</strong> ·{tr(" ")}
                <strong className="num text-[var(--foreground)]">{tr(aiStatus.rateLimit.dailyGlobal)}{tr("/día global")}</strong>.
              </>
            )}
          </p>
        </section>

        {/* 5. Data & Backup */}
        <section className="panel p-5">
          <p className="eyebrow mb-3">{tr("Datos y copias de seguridad")}</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={exportJson}>
              <Download size={13} /> {tr("Exportar Backup JSON")}
            </Button>
            <Button onClick={() => fileInputRef.current?.click()}>
              <Upload size={13} /> {tr("Importar Backup JSON")}
            </Button>
            <input ref={fileInputRef} type="file" accept="application/json" className="hidden" onChange={handleImport} />
            <Button onClick={() => { workspaceActions.loadRealSamplePortfolio(); flashSaved(); }}>
              <RotateCcw size={13} /> {tr("Cargar ejemplo real (6 cotizadas)")}
            </Button>
            <Button onClick={() => { workspaceActions.restoreSampleWorkspace(); flashSaved(); }}>
              <RotateCcw size={13} /> {tr("Restaurar demo offline")}
            </Button>
            <Button onClick={() => { workspaceActions.resetSettings(); flashSaved(); }}>
              {tr("Restablecer ajustes")}
            </Button>
            <Button onClick={() => { workspaceActions.clearWorkspace(); flashSaved(); }} className="text-[var(--negative)] hover:border-[var(--negative)]">
              <Trash2 size={13} /> {tr("Vaciar cartera y tesis")}
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
