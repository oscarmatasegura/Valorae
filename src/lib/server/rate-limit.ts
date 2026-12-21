export type RateLimitResult = {
  allowed: boolean;
  retryAfterSec?: number;
  remaining?: number;
  reason?: string;
};

export type RateLimitConfig = {
  perHour: number;
  dailyGlobal: number;
  now: number;
};

export interface RateLimitStore {
  checkAndConsume(ip: string, config: RateLimitConfig): RateLimitResult;
  reset(): void;
}

class InMemoryRateLimitStore implements RateLimitStore {
  private readonly ipHits = new Map<string, number[]>();
  private globalDayKey = "";
  private globalDayCount = 0;

  reset() {
    this.ipHits.clear();
    this.globalDayKey = "";
    this.globalDayCount = 0;
  }

  checkAndConsume(ip: string, config: RateLimitConfig): RateLimitResult {
    const { perHour, dailyGlobal, now } = config;
    const dayKey = new Date(now).toISOString().slice(0, 10);
    if (this.globalDayKey !== dayKey) {
      this.globalDayKey = dayKey;
      this.globalDayCount = 0;
    }

    if (this.globalDayCount >= dailyGlobal) {
      return {
        allowed: false,
        retryAfterSec: 3600,
        remaining: 0,
        reason: "Se ha alcanzado el presupuesto diario de análisis IA en este servidor. Vuelve mañana o ejecuta la app localmente con tu propia clave.",
      };
    }

    const windowMs = 3_600_000;
    const cutoff = now - windowMs;
    const existing = (this.ipHits.get(ip) ?? []).filter((ts) => ts > cutoff);

    if (existing.length >= perHour) {
      const oldest = existing[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      this.ipHits.set(ip, existing);
      return {
        allowed: false,
        retryAfterSec,
        remaining: 0,
        reason: `Has alcanzado el límite de ${perHour} análisis IA por hora. Espera ${Math.ceil(retryAfterSec / 60)} min e inténtalo de nuevo.`,
      };
    }

    existing.push(now);
    this.ipHits.set(ip, existing);
    this.globalDayCount += 1;

    return {
      allowed: true,
      remaining: Math.max(0, perHour - existing.length),
    };
  }
}

const defaultStore = new InMemoryRateLimitStore();
let activeStore: RateLimitStore = defaultStore;

export function setRateLimitStore(store: RateLimitStore) {
  activeStore = store;
}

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
  activeStore.reset();
}

export function checkAiRateLimit(
  ip: string,
  options?: { perHour?: number; dailyGlobal?: number; now?: number },
): RateLimitResult {
  const isProd = process.env.NODE_ENV === "production";
  return activeStore.checkAndConsume(ip, {
    now: options?.now ?? Date.now(),
    perHour: options?.perHour ?? getEnvInt("AI_RATE_LIMIT_PER_HOUR", isProd ? 20 : 100),
    dailyGlobal: options?.dailyGlobal ?? getEnvInt("AI_DAILY_GLOBAL_LIMIT", isProd ? 150 : 500),
  });
}
