import { formatCompact, formatCurrency, formatPercent } from "@/lib/formatting/numbers";
import type { CompanyDataset } from "@/types/financial";
import type { CompanyAnalysisSummary } from "@/lib/financial/insights";

export type ExportTheme = "dark" | "light";

const THEME_PALETTES = {
  dark: {
    bg: "#0b1120",
    surface: "#111a2b",
    border: "#25344f",
    fg: "#f4f7fb",
    muted: "#8ea0b8",
    line: "#1d283b",
    lineStrong: "#31415c",
    brand: "#4f8dff",
    positive: "#10b981",
    negative: "#fb7185",
    warning: "#fbbf24",
  },
  light: {
    bg: "#f4f7fb",
    surface: "#ffffff",
    border: "#d5dfec",
    fg: "#0b1220",
    muted: "#5c6b82",
    line: "#dfe6f0",
    lineStrong: "#c5d0e0",
    brand: "#2563eb",
    positive: "#059669",
    negative: "#e11d48",
    warning: "#d97706",
  },
};

function resolveCssVars(markup: string, theme: ExportTheme) {
  const p = THEME_PALETTES[theme];
  return markup
    .replaceAll("var(--foreground)", p.fg)
    .replaceAll("var(--muted)", p.muted)
    .replaceAll("var(--line-strong)", p.lineStrong)
    .replaceAll("var(--line)", p.line)
    .replaceAll("var(--surface-raised)", p.surface)
    .replaceAll("var(--surface-muted)", p.bg)
    .replaceAll("var(--surface)", p.surface)
    .replaceAll("var(--background)", p.bg)
    .replaceAll("var(--brand)", p.brand)
    .replaceAll("var(--positive)", p.positive)
    .replaceAll("var(--negative)", p.negative)
    .replaceAll("var(--warning)", p.warning)
    .replaceAll("var(--c-revenue)", theme === "dark" ? "#3b82f6" : "#2563eb")
    .replaceAll("var(--c-ebit)", theme === "dark" ? "#06b6d4" : "#0891b2")
    .replaceAll("var(--c-net)", theme === "dark" ? "#8b5cf6" : "#7c3aed")
    .replaceAll("var(--c-eps)", theme === "dark" ? "#c084fc" : "#9333ea")
    .replaceAll("var(--c-fcf)", theme === "dark" ? "#10b981" : "#059669")
    .replaceAll("var(--c-shares)", theme === "dark" ? "#f43f5e" : "#e11d48");
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function exportSvgElementToPng({
  svgElement,
  title,
  subtitle,
  ticker,
  theme = "dark",
  showWatermark = true,
}: {
  svgElement: SVGSVGElement;
  title: string;
  subtitle?: string;
  ticker?: string;
  theme?: ExportTheme;
  showWatermark?: boolean;
}): Promise<Blob> {
  const palette = THEME_PALETTES[theme];
  const rect = svgElement.getBoundingClientRect();
  const svgWidth = Math.max(480, Math.round(rect.width || 720));
  const svgHeight = Math.max(240, Math.round(rect.height || 320));

  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(svgWidth));
  clone.setAttribute("height", String(svgHeight));
  clone.style.fontFamily = "Inter, system-ui, Arial, sans-serif";

  const serializer = new XMLSerializer();
  const rawMarkup = serializer.serializeToString(clone);
  const resolvedMarkup = resolveCssVars(rawMarkup, theme);
  const svgBlob = new Blob([resolvedMarkup], { type: "image/svg+xml;charset=utf-8" });
  const svgUrl = URL.createObjectURL(svgBlob);

  const img = new Image();
  img.crossOrigin = "anonymous";
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("No se pudo renderizar el gráfico como imagen"));
    img.src = svgUrl;
  });
  URL.revokeObjectURL(svgUrl);

  const scale = 2;
  const padX = 40;
  const headerH = subtitle ? 92 : 70;
  const footerH = 44;
  const canvasW = svgWidth + padX * 2;
  const canvasH = headerH + svgHeight + footerH + 20;

  const canvas = document.createElement("canvas");
  canvas.width = canvasW * scale;
  canvas.height = canvasH * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas no disponible");
  ctx.scale(scale, scale);

  // Background card
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, canvasW, canvasH);

  drawRoundedRect(ctx, 14, 14, canvasW - 28, canvasH - 28, 18);
  ctx.fillStyle = palette.surface;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Accent bar top
  const grad = ctx.createLinearGradient(14, 14, canvasW - 14, 14);
  grad.addColorStop(0, palette.brand);
  grad.addColorStop(0.55, "#06b6d4");
  grad.addColorStop(1, palette.positive);
  ctx.fillStyle = grad;
  ctx.fillRect(32, 14, canvasW - 64, 3.5);

  // Header text
  let titleX = padX;
  if (ticker) {
    ctx.font = "700 12px Inter, system-ui, Arial, sans-serif";
    const badgeW = ctx.measureText(ticker).width + 20;
    drawRoundedRect(ctx, titleX, 34, badgeW, 24, 6);
    ctx.fillStyle = theme === "dark" ? "rgba(79,141,255,0.18)" : "rgba(37,99,235,0.12)";
    ctx.fill();
    ctx.fillStyle = palette.brand;
    ctx.textBaseline = "middle";
    ctx.fillText(ticker, titleX + 10, 46);
    titleX += badgeW + 12;
  }

  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = palette.fg;
  ctx.font = "800 22px Inter, system-ui, Arial, sans-serif";
  ctx.fillText(title, titleX, 53);

  if (subtitle) {
    ctx.fillStyle = palette.muted;
    ctx.font = "500 13px Inter, system-ui, Arial, sans-serif";
    ctx.fillText(subtitle, padX, 78);
  }

  // Chart image
  ctx.drawImage(img, padX, headerH, svgWidth, svgHeight);

  // Footer
  const dateStr = new Date().toLocaleDateString("es-ES");
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX, canvasH - footerH);
  ctx.lineTo(canvasW - padX, canvasH - footerH);
  ctx.stroke();

  ctx.fillStyle = palette.muted;
  ctx.font = "500 11px Inter, system-ui, Arial, sans-serif";
  ctx.fillText(dateStr, padX, canvasH - 22);

  if (showWatermark) {
    ctx.textAlign = "right";
    ctx.font = "800 13px Inter, system-ui, Arial, sans-serif";
    ctx.fillStyle = palette.brand;
    ctx.fillText("Valorae", canvasW - padX, canvasH - 22);
    ctx.textAlign = "left";
  }

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Error generando PNG"));
    }, "image/png");
  });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export async function copyBlobToClipboard(blob: Blob): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.clipboard || typeof ClipboardItem === "undefined") {
    return false;
  }
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    return true;
  } catch {
    return false;
  }
}

export async function exportCompanySnapshotPng({
  company,
  analysis,
  fairValue,
  theme = "dark",
}: {
  company: CompanyDataset;
  analysis: CompanyAnalysisSummary;
  fairValue?: number | null;
  theme?: ExportTheme;
}): Promise<Blob> {
  const p = THEME_PALETTES[theme];
  const W = 1200;
  const H = 675;
  const scale = 2;

  const canvas = document.createElement("canvas");
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas no disponible");
  ctx.scale(scale, scale);

  // Base background
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);

  drawRoundedRect(ctx, 24, 24, W - 48, H - 48, 22);
  ctx.fillStyle = p.surface;
  ctx.fill();
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top gradient line
  const topGrad = ctx.createLinearGradient(40, 24, W - 40, 24);
  topGrad.addColorStop(0, company.profile.accent);
  topGrad.addColorStop(0.6, "#06b6d4");
  topGrad.addColorStop(1, p.positive);
  ctx.fillStyle = topGrad;
  ctx.fillRect(48, 24, W - 96, 5);

  // Logo avatar
  drawRoundedRect(ctx, 56, 56, 68, 68, 16);
  ctx.fillStyle = company.profile.accent;
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 24px Inter, system-ui, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(company.profile.ticker.slice(0, 2), 90, 90);

  // Name & meta
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = p.fg;
  ctx.font = "800 32px Inter, system-ui, Arial, sans-serif";
  ctx.fillText(`${company.profile.name}`, 142, 84);
  ctx.fillStyle = p.muted;
  ctx.font = "600 15px Inter, system-ui, Arial, sans-serif";
  ctx.fillText(
    `${company.profile.ticker} · ${company.profile.exchange} · ${company.profile.sector} · ${analysis.archetype.label}`,
    142,
    112,
  );

  // Price right
  ctx.textAlign = "right";
  ctx.fillStyle = p.fg;
  ctx.font = "800 38px Inter, system-ui, Arial, sans-serif";
  ctx.fillText(formatCurrency(company.profile.price, company.profile.currency), W - 56, 86);
  const daily = company.profile.dailyChange;
  ctx.fillStyle = daily !== null && daily < 0 ? p.negative : p.positive;
  ctx.font = "700 16px Inter, system-ui, Arial, sans-serif";
  ctx.fillText(
    daily !== null ? `${daily >= 0 ? "+" : ""}${formatPercent(daily)} hoy` : formatCompact(company.profile.marketCap, company.profile.currency),
    W - 56,
    114,
  );
  ctx.textAlign = "left";

  // 4 KPI Cards + Fair Value
  const kpis = [
    { label: "QUALITY SCORE", value: analysis.healthScore.total !== null ? `${analysis.healthScore.total} / 100` : "—", color: p.positive },
    { label: "ROIC", value: formatPercent(analysis.metrics.roic), color: p.brand },
    { label: "FCF YIELD", value: formatPercent(analysis.metrics.fcfYieldVal), color: "#06b6d4" },
    { label: fairValue ? "TU FAIR VALUE" : "REV. DCF (5A)", value: fairValue ? formatCurrency(fairValue, company.profile.currency) : formatPercent(analysis.reverseDcfImpliedGrowth), color: "#8b5cf6" },
  ];
  const cardW = 252;
  const gap = 22;
  kpis.forEach((k, i) => {
    const cx = 56 + i * (cardW + gap);
    const cy = 158;
    drawRoundedRect(ctx, cx, cy, cardW, 102, 14);
    ctx.fillStyle = p.bg;
    ctx.fill();
    ctx.strokeStyle = p.line;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = k.color;
    ctx.fillRect(cx + 18, cy, 48, 3);
    ctx.fillStyle = p.muted;
    ctx.font = "700 12px Inter, system-ui, Arial, sans-serif";
    ctx.fillText(k.label, cx + 18, cy + 32);
    ctx.fillStyle = p.fg;
    ctx.font = "800 30px Inter, system-ui, Arial, sans-serif";
    ctx.fillText(k.value, cx + 18, cy + 74);
  });

  // Mini 5Y charts: Revenue & Free Cash Flow
  const recent5 = company.annual.slice(-5);
  const chartBoxes = [
    { title: "Ingresos (últimos 5 años, M)", x: 56, color: "#3b82f6", values: recent5.map((y) => ({ label: String(y.fiscalYear), v: y.revenue ?? 0 })) },
    { title: "Free Cash Flow (últimos 5 años, M)", x: 612, color: "#10b981", values: recent5.map((y) => ({ label: String(y.fiscalYear), v: y.freeCashFlow ?? 0 })) },
  ];

  chartBoxes.forEach((box) => {
    const boxW = 532;
    const boxY = 292;
    const boxH = 296;
    drawRoundedRect(ctx, box.x, boxY, boxW, boxH, 16);
    ctx.fillStyle = p.bg;
    ctx.fill();
    ctx.strokeStyle = p.line;
    ctx.stroke();

    ctx.fillStyle = p.fg;
    ctx.font = "700 16px Inter, system-ui, Arial, sans-serif";
    ctx.fillText(box.title, box.x + 24, boxY + 34);

    const maxV = Math.max(...box.values.map((v) => Math.abs(v.v)), 1);
    const barW = 62;
    const step = 92;
    const baseY = boxY + 252;
    const maxH = 166;

    box.values.forEach((item, idx) => {
      const h = Math.max(8, (Math.max(0, item.v) / maxV) * maxH);
      const bx = box.x + 42 + idx * step;
      const by = baseY - h;

      drawRoundedRect(ctx, bx, by, barW, h, 8);
      ctx.fillStyle = box.color;
      ctx.fill();

      ctx.textAlign = "center";
      ctx.fillStyle = p.fg;
      ctx.font = "700 12px Inter, system-ui, Arial, sans-serif";
      ctx.fillText(formatCompact(item.v), bx + barW / 2, by - 8);

      ctx.fillStyle = p.muted;
      ctx.font = "600 12px Inter, system-ui, Arial, sans-serif";
      ctx.fillText(item.label, bx + barW / 2, baseY + 22);
    });
    ctx.textAlign = "left";
  });

  // Footer
  ctx.fillStyle = p.muted;
  ctx.font = "600 13px Inter, system-ui, Arial, sans-serif";
  ctx.fillText(`Instantánea generada el ${new Date().toLocaleDateString("es-ES")}`, 56, H - 46);
  ctx.textAlign = "right";
  ctx.fillStyle = p.brand;
  ctx.font = "800 18px Inter, system-ui, Arial, sans-serif";
  ctx.fillText("Valorae", W - 56, H - 46);

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Error generando snapshot PNG"));
    }, "image/png");
  });
}
