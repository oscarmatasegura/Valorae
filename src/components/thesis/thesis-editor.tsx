"use client";

import { useState } from "react";
import { Check, History, Save, Sparkles } from "lucide-react";
import type { Conviction, MoatTrend, ThesisStatus } from "@/lib/financial/portfolio";
import { useUserWorkspace, workspaceActions } from "@/lib/storage/user-workspace";
import { cn } from "@/lib/utils";

const STATUS_OPTIONS: { key: ThesisStatus; label: string }[] = [
  { key: "watching", label: "Observando" },
  { key: "buying", label: "Comprando" },
  { key: "holding", label: "Manteniendo" },
  { key: "trimming", label: "Reduciendo" },
  { key: "sold", label: "Vendida" },
];

const MOAT_OPTIONS: { key: MoatTrend; label: string; tone: string }[] = [
  { key: "widening", label: "Fortaleciéndose", tone: "text-[var(--positive)]" },
  { key: "stable", label: "Estable", tone: "text-[var(--brand)]" },
  { key: "narrowing", label: "Deteriorándose", tone: "text-[var(--negative)]" },
];

const CONVICTION_OPTIONS: { key: Conviction; label: string }[] = [
  { key: "high", label: "Alta" },
  { key: "medium", label: "Media" },
  { key: "low", label: "Baja" },
];

export function ThesisEditor({ ticker }: { ticker: string }) {
  const cleanTicker = ticker.trim().toUpperCase();
  const workspace = useUserWorkspace();
  const existing = workspace.theses[cleanTicker];

  const [status, setStatus] = useState<ThesisStatus>(existing?.status ?? "watching");
  const [conviction, setConviction] = useState<Conviction>(existing?.conviction ?? "medium");
  const [moatTrend, setMoatTrend] = useState<MoatTrend>(existing?.moatTrend ?? "stable");
  const [summary, setSummary] = useState(existing?.summary ?? "");
  const [catalysts, setCatalysts] = useState(existing?.catalysts ?? "");
  const [risks, setRisks] = useState(existing?.risks ?? "");
  const [redLines, setRedLines] = useState(existing?.redLines ?? "");
  const [preEarnings, setPreEarnings] = useState(existing?.preEarnings ?? "");
  const [postEarnings, setPostEarnings] = useState(existing?.postEarnings ?? "");
  const [postMortem, setPostMortem] = useState(existing?.postMortem ?? "");
  const [versionNote, setVersionNote] = useState("");
  const [saved, setSaved] = useState(false);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    workspaceActions.saveThesis(
      {
        ticker: cleanTicker,
        status,
        conviction,
        moatTrend,
        summary,
        catalysts,
        risks,
        redLines,
        preEarnings,
        postEarnings,
        postMortem,
      },
      versionNote,
    );
    setVersionNote("");
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2200);
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      <form onSubmit={handleSave} className="panel space-y-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow">Diario de inversión · {cleanTicker}</p>
            <h2 className="mt-0.5 text-base font-extrabold">Tesis, Moat y seguimiento</h2>
          </div>

          <button
            type="submit"
            className={cn(
              "focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-bold text-white transition-all",
              saved ? "bg-[var(--positive)]" : "bg-[var(--brand)] hover:opacity-90",
            )}
          >
            {saved ? <Check size={14} /> : <Save size={14} />}
            {saved ? "Versión guardada" : "Guardar tesis"}
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">Estado</span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ThesisStatus)}
              className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-2.5 text-xs font-bold"
            >
              {STATUS_OPTIONS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">Convicción</span>
            <select
              value={conviction}
              onChange={(e) => setConviction(e.target.value as Conviction)}
              className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-2.5 text-xs font-bold"
            >
              {CONVICTION_OPTIONS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">Dirección del Moat</span>
            <select
              value={moatTrend}
              onChange={(e) => setMoatTrend(e.target.value as MoatTrend)}
              className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-2.5 text-xs font-bold"
            >
              {MOAT_OPTIONS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
            </select>
          </label>
        </div>

        <label className="block">
          <span className="mb-1 block text-xs font-bold">Por qué invierto (Tesis principal)</span>
          <textarea
            rows={3}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe el modelo de negocio, ventaja competitiva y por qué el precio actual tiene sentido…"
            className="focus-ring w-full rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-xs leading-5"
          />
        </label>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[var(--positive)]">Catalizadores</span>
            <textarea
              rows={3}
              value={catalysts}
              onChange={(e) => setCatalysts(e.target.value)}
              placeholder="Qué puede desbloquear valor en los próximos 1–3 años…"
              className="focus-ring w-full rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-xs leading-5"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[var(--negative)]">Riesgos clave</span>
            <textarea
              rows={3}
              value={risks}
              onChange={(e) => setRisks(e.target.value)}
              placeholder="Disrupción, competencia, deuda, ciclo o sobreinversión…"
              className="focus-ring w-full rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-xs leading-5"
            />
          </label>
        </div>

        <label className="block">
          <span className="mb-1 block text-xs font-bold text-[var(--warning)]">Líneas rojas (qué invalidaría mi tesis)</span>
          <textarea
            rows={2}
            value={redLines}
            onChange={(e) => setRedLines(e.target.value)}
            placeholder="Ej. Margen FCF < 20% dos trimestres seguidos o dilución > 3% anual…"
            className="focus-ring w-full rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-xs leading-5"
          />
        </label>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-bold">Checklist Pre-Earnings</span>
            <textarea
              rows={2}
              value={preEarnings}
              onChange={(e) => setPreEarnings(e.target.value)}
              placeholder="KPIs y guidance clave a vigilar en los próximos resultados…"
              className="focus-ring w-full rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-xs leading-5"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold">Notas Post-Earnings</span>
            <textarea
              rows={2}
              value={postEarnings}
              onChange={(e) => setPostEarnings(e.target.value)}
              placeholder="¿Beat/miss en lo importante? ¿Cambió el discurso del management?"
              className="focus-ring w-full rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-xs leading-5"
            />
          </label>
        </div>

        {status === "sold" && (
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[var(--accent)]">Post-Mortem / aprendizaje</span>
            <textarea
              rows={2}
              value={postMortem}
              onChange={(e) => setPostMortem(e.target.value)}
              placeholder="Qué acertaste y qué cambiarías en tu próximo análisis…"
              className="focus-ring w-full rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-xs leading-5"
            />
          </label>
        )}

        <label className="block">
          <span className="mb-1 block text-[10.5px] font-semibold text-[var(--muted)]">Nota para el historial de versiones (opcional)</span>
          <input
            value={versionNote}
            onChange={(e) => setVersionNote(e.target.value)}
            placeholder="Ej. Revisión tras resultados Q4 2026"
            className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-3 text-xs"
          />
        </label>
      </form>

      {/* Right Rail: Version History + Future AI Review Slot */}
      <div className="space-y-4">
        <section className="panel p-4">
          <p className="eyebrow flex items-center gap-1.5">
            <History size={12} className="text-[var(--brand)]" />
            Historial de versiones
          </p>
          <h3 className="mt-0.5 mb-3 text-sm font-bold">Evolución de tu tesis</h3>

          {!existing || existing.versions.length === 0 ? (
            <p className="text-xs text-[var(--muted)]">
              Al guardar tu tesis se creará una instantánea fechada para comparar tu visión con el tiempo.
            </p>
          ) : (
            <ol className="space-y-2.5">
              {[...existing.versions].reverse().map((v) => (
                <li key={v.id} className="rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]/60 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="num text-[10px] font-bold text-[var(--brand)]">{v.date}</span>
                    <span className="rounded bg-[var(--surface)] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[var(--muted)]">
                      {STATUS_OPTIONS.find((s) => s.key === v.status)?.label ?? v.status}
                    </span>
                  </div>
                  <strong className="mt-1 block text-[11px]">{v.note}</strong>
                  <p className="mt-1 line-clamp-3 text-[11px] leading-4 text-[var(--muted)]">{v.summary}</p>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="panel border-[var(--accent)]/25 p-4">
          <p className="eyebrow flex items-center gap-1.5 text-[var(--accent)]">
            <Sparkles size={12} />
            Revisión crítica (próximamente)
          </p>
          <p className="mt-2 text-xs leading-5 text-[var(--muted)]">
            Espacio reservado para contrastar automáticamente cada afirmación de tu tesis contra los estados financieros y detectar sesgos de confirmación o riesgos subestimados.
          </p>
        </section>
      </div>
    </div>
  );
}
