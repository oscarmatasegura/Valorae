import { describe, expect, it } from "vitest";
import { calculateTtm } from "@/lib/financial/ttm";
import { mockCompanies } from "@/lib/providers/mock/data";

describe("TTM", () => {
  const quarters = mockCompanies[0].quarterly.slice(-4);

  it("sums four complete flow periods", () => {
    const ttm = calculateTtm(quarters)!;
    const revenue = quarters.reduce((sum, quarter) => sum + (quarter.revenue ?? 0), 0);
    expect(ttm.revenue).toBeCloseTo(revenue);
    expect(ttm.freeCashFlow).toBeCloseTo(quarters.reduce((sum, q) => sum + (q.freeCashFlow ?? 0), 0));
  });

  it("uses latest-quarter balance values", () => {
    const ttm = calculateTtm(quarters)!;
    expect(ttm.cash).toBe(quarters.at(-1)!.cash);
    expect(ttm.totalDebt).toBe(quarters.at(-1)!.totalDebt);
  });

  it("returns null when a quarter is missing", () => {
    expect(calculateTtm(quarters.slice(1))).toBeNull();
  });
});
