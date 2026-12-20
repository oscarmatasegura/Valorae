import { describe, expect, it } from "vitest";
import { formatCompact, formatMillions } from "@/lib/formatting/numbers";

describe("number formatting (no K, whole millions, T for trillions)", () => {
  it("formats billions as whole millions without K or B", () => {
    expect(formatMillions(7000, "USD")).toBe("$7,000 M");
    expect(formatMillions(7000)).toBe("7,000 M");
    expect(formatCompact(7_000_000_000, "USD")).toBe("$7,000 M");
    expect(formatCompact(13_689_600_000, "USD")).toBe("$13,690 M");
    expect(formatCompact(7000)).toBe("7,000");
    expect(formatCompact(7000)).not.toMatch(/K/i);
  });

  it("formats small millions cleanly", () => {
    expect(formatMillions(42.5, "USD")).toBe("$42.5 M");
    expect(formatMillions(850, "EUR")).toBe("€850 M");
  });

  it("formats trillions with T (e.g. Nvidia market cap)", () => {
    expect(formatCompact(3_420_000_000_000, "USD")).toBe("$3.42T");
    expect(formatMillions(1_250_000, "USD")).toBe("$1.25T");
    expect(formatCompact(1_500_000_000_000)).toBe("1.50T");
  });

  it("handles null and non-finite safely", () => {
    expect(formatCompact(null)).toBe("—");
    expect(formatMillions(undefined, "USD")).toBe("—");
    expect(formatCompact(Number.NaN)).toBe("—");
  });
});
