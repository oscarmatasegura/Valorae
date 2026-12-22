import { describe, expect, it } from "vitest";
import { parseMarkdownBlocks, unescapeMarkdown } from "@/components/ui/markdown-content";

describe("MarkdownContent parser", () => {
  it("parses headings, lists, paragraphs, horizontal rules, and markdown tables cleanly", () => {
    const sample = [
      "## Resumen ejecutivo",
      "",
      "Google y NVIDIA presentan **alto ROIC**.",
      "",
      "| Empresa | ROIC | Reverse DCF |",
      "| --- | --- | --- |",
      "| GOOGL | 28.4% | 11.2% |",
      "| NVDA | 66.4% | 13.8% |",
      "",
      "- **Fortaleza:** generación de caja",
      "- Riesgo regulatorio",
      "",
      "1. Primero",
      "2. Segundo",
      "",
      "---",
    ].join("\n");

    const blocks = parseMarkdownBlocks(sample);
    expect(blocks.map((b) => b.type)).toEqual(["heading", "paragraph", "table", "ul", "ol", "hr"]);
    const table = blocks[2];
    expect(table.type).toBe("table");
    if (table.type === "table") {
      expect(table.headers).toEqual(["Empresa", "ROIC", "Reverse DCF"]);
      expect(table.rows).toHaveLength(2);
    }
  });

  it("unescapes backslash punctuation, joins wrapped bold lines, indents nested bullets, and styles standalone section numbers", () => {
    expect(unescapeMarkdown("Precio: \\$358.04 (\\~\\$1.86B, \\~33.8%)")).toBe("Precio: $358.04 (~$1.86B, ~33.8%)");

    const sample = [
      "Para valorar **Taiwan Semiconductor",
      "Company (TSM)** miramos DCF y EPS.",
      "",
      "1. Hechos y cálculos verificados",
      "- Consenso:",
      "  - FY1: \\$17.50",
      "  - FY2: \\$23.42",
    ].join("\n");

    const blocks = parseMarkdownBlocks(sample);
    expect(blocks[0]).toEqual({
      type: "paragraph",
      text: "Para valorar **Taiwan Semiconductor Company (TSM)** miramos DCF y EPS.",
    });
    expect(blocks[1]).toEqual({
      type: "sectionLabel",
      number: "1",
      text: "Hechos y cálculos verificados",
    });
    expect(blocks[2].type).toBe("ul");
    if (blocks[2].type === "ul") {
      expect(blocks[2].items.map((i) => i.depth)).toEqual([0, 1, 1]);
    }
  });
});
