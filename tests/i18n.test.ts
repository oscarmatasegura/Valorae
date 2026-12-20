import { describe, expect, it, vi } from "vitest";
import { translator } from "@/lib/i18n/translate";
import { planDeterministicToolCalls } from "@/lib/agent/orchestrator";

vi.mock("server-only", () => ({}));

describe("language selection", () => {
  it("keeps Spanish as written and translates labels in English", () => {
    expect(translator("es")("Mi Cartera")).toBe("Mi Cartera");
    expect(translator("en")("Mi Cartera")).toBe("My portfolio");
    expect(translator("en")("VeriCap")).toBe("VeriCap");
  });

  it("retains financial values and missing data", () => {
    const tr = translator("en");
    expect(tr("Margen FCF: 41.1%")).toBe("FCF margin: 41.1%");
    expect(tr("NVDA")).toBe("NVDA");
    expect(tr(null)).toBeNull();
    expect(tr(0)).toBe(0);
    expect(tr("—")).toBe("—");
  });

  it("selects the same valuation tools in either language", () => {
    expect(planDeterministicToolCalls("What growth is priced in for NVIDIA?"))
      .toEqual(planDeterministicToolCalls("¿Qué crecimiento descuenta NVIDIA?"));
  });
});
