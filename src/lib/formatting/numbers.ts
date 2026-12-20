export function formatCompact(value: number | null | undefined, currency?: string) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const formatter = new Intl.NumberFormat("en-US", {
    notation: Math.abs(value) >= 1_000 ? "compact" : "standard",
    maximumFractionDigits: Math.abs(value) >= 1_000 ? 1 : 2,
    ...(currency ? { style: "currency", currency } : {}),
  });
  return formatter.format(value);
}

export function formatCurrency(value: number | null | undefined, currency = "USD", digits = 2) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatMillions(value: number | null | undefined, currency?: string) {
  return formatCompact(value === null || value === undefined ? null : value * 1_000_000, currency);
}

export function formatPercent(value: number | null | undefined, digits = 1) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "percent",
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(value);
}

export function formatSignedPercent(value: number | null | undefined, digits = 1) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const formatted = formatPercent(value, digits);
  return value > 0 ? `+${formatted}` : formatted;
}

export function formatMultiple(value: number | null | undefined) {
  if (value === null || value === undefined || !Number.isFinite(value) || value <= 0) return "N/M";
  return `${value.toFixed(1)}x`;
}
