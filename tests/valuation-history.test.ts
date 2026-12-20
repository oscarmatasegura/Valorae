import { describe, expect, it } from "vitest";
import {
  buildValuationHistory,
  getConservativeAvailableDate,
} from "@/lib/financial/valuation-history";
import { mockCompanies } from "@/lib/providers/mock/data";
import type { CompanyDataset } from "@/types/financial";

describe("valuation history strict point-in-time", () => {
  const base = mockCompanies[0];

  it("omits price points before the first filing is conservatively available (zero look-ahead bias)", () => {
    const dataset: CompanyDataset = {
      ...base,
      annual: [
        {
          ...base.annual[0],
          fiscalYear: 2024,
          label: "FY 2024",
          periodEnd: "2024-12-31",
          filingDate: "2025-02-26",
          eps: 5,
        },
      ],
      priceHistory: [
        { date: "2025-01-15", price: 100 }, // before filing -> must omit!
        { date: "2025-02-26", price: 105 }, // same day as filing -> conservative +1d omits!
        { date: "2025-02-27", price: 110 }, // day after filing -> valid!
      ],
    };

    const result = buildValuationHistory(dataset);
    expect(result.points).toHaveLength(1);
    expect(result.points[0].date).toBe("2025-02-27");
    expect(result.points[0].pe).toBe(22);
    expect(result.metadata.omittedPoints).toBe(2);
    expect(result.metadata.mode).toBe("strict_point_in_time");
  });

  it("applies a conservative +60d lag and marks approximate when filingDate is missing", () => {
    const period = {
      ...base.annual[0],
      periodEnd: "2024-12-31",
      filingDate: null,
    };
    const avail = getConservativeAvailableDate(period);
    expect(avail.isApproximate).toBe(true);
    expect(avail.date).toBe("2025-03-01");

    const dataset: CompanyDataset = {
      ...base,
      annual: [period],
      priceHistory: [
        { date: "2025-01-31", price: 90 },
        { date: "2025-03-10", price: 100 },
      ],
    };
    const result = buildValuationHistory(dataset);
    expect(result.points).toHaveLength(1);
    expect(result.points[0].date).toBe("2025-03-10");
    expect(result.metadata.mode).toBe("approximate");
  });
});
