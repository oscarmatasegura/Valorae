import { beforeEach, describe, expect, it } from "vitest";
import { checkAiRateLimit, resetAiRateLimiterForTests } from "@/lib/server/rate-limit";

describe("AI route rate limiter", () => {
  beforeEach(() => {
    resetAiRateLimiterForTests();
  });

  it("enforces per-IP hourly limit and resets after the window", () => {
    const t0 = Date.parse("2026-12-20T12:00:00Z");
    expect(checkAiRateLimit("1.2.3.4", { perHour: 2, dailyGlobal: 10, now: t0 }).allowed).toBe(true);
    expect(checkAiRateLimit("1.2.3.4", { perHour: 2, dailyGlobal: 10, now: t0 + 1000 }).allowed).toBe(true);

    const blocked = checkAiRateLimit("1.2.3.4", { perHour: 2, dailyGlobal: 10, now: t0 + 2000 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);

    // Different IP still allowed
    expect(checkAiRateLimit("5.6.7.8", { perHour: 2, dailyGlobal: 10, now: t0 + 2000 }).allowed).toBe(true);

    // After 1 hour window expires
    expect(checkAiRateLimit("1.2.3.4", { perHour: 2, dailyGlobal: 10, now: t0 + 3_600_001 }).allowed).toBe(true);
  });

  it("enforces global daily budget across IPs", () => {
    const t0 = Date.parse("2026-12-20T12:00:00Z");
    expect(checkAiRateLimit("1.1.1.1", { perHour: 10, dailyGlobal: 2, now: t0 }).allowed).toBe(true);
    expect(checkAiRateLimit("2.2.2.2", { perHour: 10, dailyGlobal: 2, now: t0 + 1000 }).allowed).toBe(true);

    const blocked = checkAiRateLimit("3.3.3.3", { perHour: 10, dailyGlobal: 2, now: t0 + 2000 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toContain("presupuesto diario");

    // Next UTC day resets budget
    const nextDay = Date.parse("2026-12-21T00:01:00Z");
    expect(checkAiRateLimit("3.3.3.3", { perHour: 10, dailyGlobal: 2, now: nextDay }).allowed).toBe(true);
  });
});
