import { describe, expect, it } from "vitest";
import { parseMarkdownBlocks } from "@/components/ui/markdown-content";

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
});
