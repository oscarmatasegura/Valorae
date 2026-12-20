"use client";

export function Sparkline({
  values,
  color,
  width = 84,
  height = 26,
}: {
  values: (number | null | undefined)[];
  color?: string;
  width?: number;
  height?: number;
}) {
  const clean = values.filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v));
  if (clean.length < 2) {
    return <span className="inline-block text-[10px] text-[var(--muted)]">—</span>;
  }

  const min = Math.min(...clean);
  const max = Math.max(...clean);
  const range = max - min || 1;
  const pad = 2;

  const points = clean.map((val, idx) => {
    const x = pad + (idx / (clean.length - 1)) * (width - pad * 2);
    const y = height - pad - ((val - min) / range) * (height - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const trendPositive = clean[clean.length - 1] >= clean[0];
  const stroke = color ?? (trendPositive ? "var(--positive)" : "var(--negative)");
  const areaPoints = `${pad},${height - pad} ${points.join(" ")} ${width - pad},${height - pad}`;
  const gradId = `sp-${Math.round(clean[0] * 100)}-${Math.round(clean[clean.length - 1] * 100)}-${clean.length}`;

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={areaPoints} fill={`url(#${gradId})`} />
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points.join(" ")}
      />
    </svg>
  );
}
