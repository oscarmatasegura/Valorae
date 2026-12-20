export type RateLimitResult = {
  allowed: boolean;
  retryAfterSec?: number;
  remaining?: number;
  reason?: string;
};

const ipHits = new Map<string, number[]>();
let globalDayKey = "";
let globalDayCount = 0;

function getEnvInt(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip")?.trim() || "local";
}

export function resetAiRateLimiterForTests() {
  ipHits.clear();
  globalDayKey = "";
  globalDayCount = 0;
}

export function checkAiRateLimit(
  ip: string,
  options?: { perHour?: number; dailyGlobal?: number; now?: number },
): RateLimitResult {
  const now = options?.now ?? Date.now();
  const perHour = options?.perHour ?? getEnvInt("AI_RATE_LIMIT_PER_HOUR", 20);
  const dailyGlobal = options?.dailyGlobal ?? getEnvInt("AI_DAILY_GLOBAL_LIMIT", 150);

  const dayKey = new Date(now).toISOString().slice(0, 10);
  if (globalDayKey !== dayKey) {
    globalDayKey = dayKey;
    globalDayCount = 0;
  }

  if (globalDayCount >= dailyGlobal) {
    return {
      allowed: false,
      retryAfterSec: 3600,
      remaining: 0,
      reason: "Se ha alcanzado el presupuesto diario de auditorías IA en este servidor. Vuelve mañana o ejecuta la app localmente con tu propia clave.",
    };
  }

  const windowMs = 3_600_000;
  const cutoff = now - windowMs;
  const existing = (ipHits.get(ip) ?? []).filter((ts) => ts > cutoff);

  if (existing.length >= perHour) {
    const oldest = existing[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    ipHits.set(ip, existing);
    return {
      allowed: false,
      retryAfterSec,
      remaining: 0,
      reason: `Has alcanzado el límite de ${perHour} auditorías IA por hora. Espera ${Math.ceil(retryAfterSec / 60)} min e inténtalo de nuevo.`,
    };
  }

  existing.push(now);
  ipHits.set(ip, existing);
  globalDayCount += 1;

  return {
    allowed: true,
    remaining: Math.max(0, perHour - existing.length),
  };
}
