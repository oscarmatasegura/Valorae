import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { planDeterministicToolCalls, runFinancialResearchAgent } from "@/lib/agent/orchestrator";
import { AGENT_TOOL_LIST, executeAgentTool, getGeminiFunctionDeclarations } from "@/lib/agent/tools";

describe("AI Financial Research Agent & deterministic tools", () => {
  it("exposes 14 read-only tools and blocks unknown tools via allowlist", async () => {
    expect(AGENT_TOOL_LIST).toHaveLength(14);
    for (const tool of AGENT_TOOL_LIST) {
      expect(tool.readOnly).toBe(true);
    }

    const blocked = await executeAgentTool("executeTradeOrder", { ticker: "AAPL", shares: 100 });
    expect(blocked.ok).toBe(false);
    expect(blocked.summary).toContain("no permitida");
  });

  it("validates tool arguments with Zod and executes deterministic DCF/Reverse DCF on demo ticker", async () => {
    const invalid = await executeAgentTool("calculateDCF", { ticker: "NOVA", wacc: 0.9 });
    expect(invalid.ok).toBe(false);

    const rev = await executeAgentTool("calculateReverseDCF", {
      ticker: "NOVA",
      wacc: 0.1,
      terminalGrowth: 0.03,
      years: 5,
    });
    expect(rev.ok).toBe(true);
    const out = rev.result as { impliedFcfCagr: number | null; reachable: boolean; cashFlowBasisUsed: string };
    expect(out.reachable).toBe(true);
    expect(out.impliedFcfCagr).not.toBeNull();
    expect(["reported", "owner_earnings", "normalized_fcf"]).toContain(out.cashFlowBasisUsed);

    const dcf = await executeAgentTool("calculateDCF", {
      ticker: "NOVA",
      wacc: 0.1,
      terminalGrowth: 0.03,
      growthRate: 0.12,
      years: 5,
      cashFlowBasis: "auto",
    });
    expect(dcf.ok).toBe(true);
    const dcfOut = dcf.result as { fairValuePerShare: number; cashFlowBasisUsed: string };
    expect(dcfOut.fairValuePerShare).toBeGreaterThan(0);
    expect(["reported", "owner_earnings", "normalized_fcf"]).toContain(dcfOut.cashFlowBasisUsed);
  });

  it("plans deterministic tool calls and runs offline agent cleanly", async () => {
    const cmpPlan = planDeterministicToolCalls("Compara Microsoft, Google y Meta en ROIC y valoración");
    expect(cmpPlan[0].tool).toBe("compareCompanies");
    expect(cmpPlan[0].args.tickers).toEqual(["GOOGL", "META", "MSFT"]);

    const run = await runFinancialResearchAgent({
      question: "¿Qué crecimiento necesita NOVA para justificar su valoración al 10%?",
      ticker: "NOVA",
      useLlm: false,
    });
    expect(run.mode).toBe("deterministic_planner");
    expect(run.steps.length).toBeGreaterThanOrEqual(2);
    expect(run.answer).toContain("Reverse DCF (NOVA)");
  });

  it("exports valid Gemini native functionDeclarations with typed array items", () => {
    const declarations = getGeminiFunctionDeclarations();
    expect(declarations).toHaveLength(14);
    const portfolioDecl = declarations.find((d) => d.name === "analyzePortfolioExposure");
    expect(portfolioDecl?.parameters.properties.positions.items?.properties?.ticker?.type).toBe("STRING");
    expect(portfolioDecl?.parameters.properties.positions.items?.required).toEqual(["ticker", "weight"]);
  });
});
