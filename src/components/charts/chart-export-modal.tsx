"use client";

import { useTranslate } from "@/lib/i18n/language";
import { useRef, useState, type ReactNode } from "react";
import { Check, Copy, Download, LoaderCircle, Moon, Sun, X } from "lucide-react";
import {
  copyBlobToClipboard,
  downloadBlob,
  exportSvgElementToPng,
  type ExportTheme,
} from "@/lib/export/chart-png";
import { cn } from "@/lib/utils";

export type ChartHorizon = "3y" | "5y" | "10y" | "quarterly";

export function ChartExportModal({
  open,
  onClose,
  defaultTitle,
  defaultSubtitle,
  defaultHorizon,
  ticker,
  renderChart,
}: {
  open: boolean;
  onClose: () => void;
  defaultTitle: string;
  defaultSubtitle?: string;
  defaultHorizon: ChartHorizon;
  ticker?: string;
  renderChart: (horizon: ChartHorizon) => ReactNode;
}) {
  const tr = useTranslate();
  const previewRef = useRef<HTMLDivElement>(null);
  const [title, setTitle] = useState(defaultTitle);
  const [subtitle, setSubtitle] = useState(defaultSubtitle ?? "");
  const [horizon, setHorizon] = useState<ChartHorizon>(defaultHorizon);
  const [theme, setTheme] = useState<ExportTheme>("dark");
  const [watermark, setWatermark] = useState(true);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function buildBlob() {
    const svg = previewRef.current?.querySelector("svg");
    if (!svg) throw new Error("No se encontró el gráfico SVG para exportar");
    return await exportSvgElementToPng({
      svgElement: svg,
      title: title.trim() || defaultTitle,
      subtitle: subtitle.trim() || undefined,
      ticker,
      theme,
      showWatermark: watermark,
    });
  }

  async function handleDownload() {
    setBusy(true);
    setError(null);
    try {
      const blob = await buildBlob();
      const slug = (title || defaultTitle).toLowerCase().replace(/[^a-z0-9]+/gi, "-").slice(0, 40);
      downloadBlob(blob, `${ticker ? `${ticker.toLowerCase()}-` : ""}${slug}-${horizon}.png`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo exportar la imagen");
    } finally {
      setBusy(false);
    }
  }

  async function handleCopy() {
    setBusy(true);
    setError(null);
    try {
      const blob = await buildBlob();
      const ok = await copyBlobToClipboard(blob);
      if (ok) {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } else {
        setError("Tu navegador no permite copiar imágenes directamente. Usa Descargar PNG.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al copiar imagen");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl overflow-hidden rounded-2xl border border-[var(--line-strong)] bg-[var(--surface-raised)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-3.5">
          <div>
            <p className="eyebrow">{tr("Vista ampliada y captura PNG (2x)")}</p>
            <h3 className="text-sm font-bold">{tr("Personaliza el título, la leyenda y el horizonte")}</h3>
          </div>
          <button
            type="button"
            aria-label={tr("Cerrar modal")}
            onClick={onClose}
            className="grid size-8 place-items-center rounded-lg text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
          >
            <X size={16} />
          </button>
        </div>

        <div className="grid gap-5 p-5 lg:grid-cols-[260px_minmax(0,1fr)]">
          <div className="space-y-4">
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold text-[var(--muted)]">{tr("Título")}</span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-3 text-xs font-semibold"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-[11px] font-bold text-[var(--muted)]">{tr("Leyenda / subtítulo")}</span>
              <input
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder={tr("Ej. Crecimiento anual compuesto · USD (M)")}
                className="focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-3 text-xs"
              />
            </label>

            <div>
              <span className="mb-1.5 block text-[11px] font-bold text-[var(--muted)]">{tr("Rango de tiempo")}</span>
              <div className="grid grid-cols-4 gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] p-0.5">
                {([
                  ["3y", "3A"],
                  ["5y", "5A"],
                  ["10y", "10A"],
                  ["quarterly", "Trim."],
                ] as [ChartHorizon, string][]).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setHorizon(key)}
                    className={cn(
                      "rounded-md py-1.5 text-[11px] font-bold",
                      horizon === key ? "bg-[var(--brand)] text-white" : "text-[var(--muted)]",
                    )}
                  >
                    {tr(label)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-[11px] font-bold text-[var(--muted)]">{tr("Tema de la imagen")}</span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setTheme("dark")}
                  className={cn(
                    "inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border text-xs font-bold",
                    theme === "dark"
                      ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]"
                      : "border-[var(--line)] text-[var(--muted)]",
                  )}
                >
                  <Moon size={13} />
                  {tr("Oscuro")}
                </button>
                <button
                  type="button"
                  onClick={() => setTheme("light")}
                  className={cn(
                    "inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border text-xs font-bold",
                    theme === "light"
                      ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]"
                      : "border-[var(--line)] text-[var(--muted)]",
                  )}
                >
                  <Sun size={13} />
                  {tr("Claro")}
                </button>
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={watermark}
                onChange={(e) => setWatermark(e.target.checked)}
                className="accent-[var(--brand)]"
              />
              {tr("Mostrar marca «Valorae»")}
            </label>

            {error && <p className="rounded-lg bg-rose-500/10 p-2 text-[11px] text-[var(--negative)]">{tr(error)}</p>}

            <div className="space-y-2 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDownload()}
                className="focus-ring inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand)] text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {busy ? <LoaderCircle size={14} className="animate-spin" /> : <Download size={14} />}
                {tr("Descargar PNG")}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleCopy()}
                className="focus-ring inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] text-xs font-bold hover:border-[var(--brand)] disabled:opacity-60"
              >
                {copied ? <Check size={14} className="text-[var(--positive)]" /> : <Copy size={14} />}
                {tr(copied ? "¡Copiada!" : "Copiar imagen")}
              </button>
            </div>
          </div>

          <div
            className={cn(
              "rounded-2xl border p-5 transition-colors",
              theme === "dark"
                ? "border-[#25344f] bg-[#0b1120] text-[#f4f7fb]"
                : "border-[#d5dfec] bg-[#f4f7fb] text-[#0b1220]",
            )}
          >
            <div className="mb-3">
              <div className="flex items-center gap-2">
                {ticker && (
                  <span className="num rounded bg-blue-500/15 px-2 py-0.5 text-[10px] font-bold text-blue-400">
                    {ticker}
                  </span>
                )}
                <h4 className="text-base font-extrabold">{tr(title || defaultTitle)}</h4>
              </div>
              {subtitle && <p className="mt-1 text-xs opacity-70">{tr(subtitle)}</p>}
            </div>
            <div ref={previewRef} className="h-[310px] w-full">
              {renderChart(horizon)}
            </div>
            {watermark && (
              <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-2 text-[10px] opacity-60">
                <span>{new Date().toLocaleDateString(tr("es-ES"))}</span>
                <strong className="font-extrabold text-blue-400 opacity-100">Valorae</strong>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
