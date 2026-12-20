function currencySymbol(currency?: string) {
  if (!currency) return "";
  const code = currency.toUpperCase();
  if (code === "USD") return "$";
  if (code === "EUR") return "€";
  if (code === "GBP") return "£";
  try {
    const parts = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
      currencyDisplay: "narrowSymbol",
    }).formatToParts(0);
    return parts.find((p) => p.type === "currency")?.value ?? `${code} `;
  } catch {
    return `${code} `;
  }
}

export function formatCompact(value: number | null | undefined, currency?: string) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  const symbol = currencySymbol(currency);

  if (abs >= 1_000_000_000_000) {
    const trillions = abs / 1_000_000_000_000;
    const formatted = new Intl.NumberFormat("en-US", {
      maximumFractionDigits: 2,
      minimumFractionDigits: trillions < 10 ? 2 : 1,
    }).format(trillions);
    return `${sign}${symbol}${formatted}T`;
  }

  if (abs >= 1_000_000) {
    const millions = abs / 1_000_000;
    const formatted = new Intl.NumberFormat("en-US", {
      maximumFractionDigits: millions >= 100 ? 0 : 1,
    }).format(millions);
    return `${sign}${symbol}${formatted} M`;
  }

  // Raw values (including statement figures already scaled to millions):
  // never abbreviate with "K" — show full numbers with grouping.
  const formatted = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: abs >= 100 ? 0 : abs >= 10 ? 1 : 2,
  }).format(abs);
  return `${sign}${symbol}${formatted}`;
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

export function formatMillions(valueInMillions: number | null | undefined, currency?: string) {
  if (valueInMillions === null || valueInMillions === undefined || !Number.isFinite(valueInMillions)) {
    return "—";
  }
  const scaled = valueInMillions * 1_000_000;
  if (Math.abs(scaled) >= 1_000_000) {
    return formatCompact(scaled, currency);
  }
  return `${formatCompact(valueInMillions, currency)} M`;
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
