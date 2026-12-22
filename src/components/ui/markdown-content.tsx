"use client";

import React from "react";
import { cn } from "@/lib/utils";

type ListItem = { text: string; depth: 0 | 1 };

type Block =
  | { type: "heading"; level: 1 | 2 | 3 | 4; text: string }
  | { type: "sectionLabel"; number: string; text: string }
  | { type: "hr" }
  | { type: "ul"; items: ListItem[] }
  | { type: "ol"; start: number; items: string[] }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "paragraph"; text: string };

function isTableSeparator(line: string): boolean {
  const t = line.trim();
  return t.includes("|") && /^\|?[\s:|-]+\|?$/.test(t) && t.includes("-");
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

/**
 * Removes unnecessary Markdown backslash escapes (e.g. \$358.04 -> $358.04, \~33% -> ~33%).
 */
export function unescapeMarkdown(text: string): string {
  return text.replace(/\\([\\`*_{}[\]()#+\-.!~$|])/g, "$1");
}

function nextNonEmptyLine(lines: string[], from: number): string | null {
  for (let j = from; j < lines.length; j += 1) {
    const t = lines[j].trim();
    if (t) return t;
  }
  return null;
}

export function parseMarkdownBlocks(content: string): Block[] {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (/^-{3,}$/.test(trimmed) || /^\*{3,}$/.test(trimmed)) {
      blocks.push({ type: "hr" });
      i += 1;
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4;
      blocks.push({ type: "heading", level, text: headingMatch[2].trim() });
      i += 1;
      continue;
    }

    if (trimmed.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length) {
        const rowLine = lines[i].trim();
        if (!rowLine || !rowLine.includes("|")) break;
        rows.push(splitTableRow(rowLine));
        i += 1;
      }
      blocks.push({ type: "table", headers, rows });
      continue;
    }

    if (/^\s*[-*•]\s+/.test(raw)) {
      const items: ListItem[] = [];
      while (i < lines.length) {
        const curRaw = lines[i];
        const m = curRaw.match(/^(\s*)[-*•]\s+(.+)$/);
        if (!m) break;
        const depth: 0 | 1 = m[1].length >= 2 ? 1 : 0;
        items.push({ text: m[2].trim(), depth });
        i += 1;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    const olMatch = trimmed.match(/^\*{0,2}(\d+)[.)]\s+(.+?)\*{0,2}$/);
    if (olMatch && !/^\d+[.)]\s+\*\*/.test(trimmed)) {
      const num = Number.parseInt(olMatch[1], 10);
      const next = nextNonEmptyLine(lines, i + 1);
      const nextIsOl = next !== null && /^\d+[.)]\s+/.test(next);
      // Treat standalone numbered section titles (e.g. "1. Hechos y cálculos verificados") as crisp section headings.
      if (!nextIsOl && olMatch[2].length <= 90) {
        blocks.push({ type: "sectionLabel", number: olMatch[1], text: olMatch[2].trim() });
        i += 1;
        continue;
      }
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        const m = cur.match(/^\d+[.)]\s+(.+)$/);
        if (!m) break;
        items.push(m[1].trim());
        i += 1;
      }
      blocks.push({ type: "ol", start: Number.isFinite(num) ? num : 1, items });
      continue;
    }

    if (/^\d+[.)]\s+/.test(trimmed)) {
      const firstMatch = trimmed.match(/^(\d+)[.)]\s+/);
      const start = firstMatch ? Number.parseInt(firstMatch[1], 10) : 1;
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        const m = cur.match(/^\d+[.)]\s+(.+)$/);
        if (!m) break;
        items.push(m[1].trim());
        i += 1;
      }
      blocks.push({ type: "ol", start: Number.isFinite(start) ? start : 1, items });
      continue;
    }

    const paraLines: string[] = [];
    while (i < lines.length) {
      const curRaw = lines[i];
      const cur = curRaw.trim();
      if (
        !cur
        || /^#{1,4}\s+/.test(cur)
        || /^\s*[-*•]\s+/.test(curRaw)
        || /^\d+[.)]\s+/.test(cur)
        || /^\*{2}\d+[.)]\s+/.test(cur)
        || /^-{3,}$/.test(cur)
        || (cur.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(cur);
      i += 1;
    }
    if (paraLines.length > 0) {
      // Join soft-wrapped lines so **bold spans** crossing line breaks still parse cleanly.
      blocks.push({ type: "paragraph", text: paraLines.join(" ") });
    } else {
      i += 1;
    }
  }

  return blocks;
}

function renderInline(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[\s\S]+?\*\*|`[^`]+`|\*[^*\n]+\*)/g);
  return tokens.map((tok, idx) => {
    if (tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
      return (
        <strong key={idx} className="font-bold text-[var(--foreground)]">
          {unescapeMarkdown(tok.slice(2, -2))}
        </strong>
      );
    }
    if (tok.startsWith("`") && tok.endsWith("`") && tok.length > 2) {
      return (
        <code key={idx} className="num rounded bg-[var(--surface)] px-1.5 py-0.5 text-[11.5px] font-semibold text-[var(--brand)] ring-1 ring-[var(--line)]">
          {tok.slice(1, -1)}
        </code>
      );
    }
    if (tok.startsWith("*") && tok.endsWith("*") && tok.length > 2) {
      return <em key={idx} className="italic text-[var(--foreground)]/90">{unescapeMarkdown(tok.slice(1, -1))}</em>;
    }
    return <React.Fragment key={idx}>{unescapeMarkdown(tok)}</React.Fragment>;
  });
}

/**
 * Lightweight XSS-safe Markdown renderer (pure JSX, zero dangerouslySetInnerHTML).
 */
export function MarkdownContent({
  content,
  className,
}: {
  content: string;
  className?: string;
}) {
  const blocks = parseMarkdownBlocks(content);
  return (
    <div className={cn("space-y-3 text-sm leading-6 text-[var(--foreground)]/92", className)}>
      {blocks.map((block, idx) => {
        if (block.type === "hr") {
          return <hr key={idx} className="my-2 border-[var(--line)]" />;
        }
        if (block.type === "sectionLabel") {
          return (
            <h4 key={idx} className="flex items-baseline gap-2 border-b border-[var(--line)]/60 pb-1 pt-2 text-[14.5px] font-extrabold tracking-tight text-[var(--foreground)]">
              <span className="num text-xs font-extrabold text-[var(--brand)]">{block.number}.</span>
              <span>{renderInline(block.text)}</span>
            </h4>
          );
        }
        if (block.type === "heading") {
          if (block.level === 1) {
            return <h3 key={idx} className="pt-1 text-base font-extrabold tracking-tight text-[var(--foreground)]">{renderInline(block.text)}</h3>;
          }
          if (block.level === 2) {
            return <h4 key={idx} className="pt-1.5 text-[14.5px] font-extrabold tracking-tight text-[var(--foreground)]">{renderInline(block.text)}</h4>;
          }
          if (block.level === 3) {
            return <h5 key={idx} className="pt-0.5 text-[13.5px] font-bold text-[var(--brand)]">{renderInline(block.text)}</h5>;
          }
          return <h6 key={idx} className="pt-0.5 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">{renderInline(block.text)}</h6>;
        }
        if (block.type === "ul") {
          return (
            <ul key={idx} className="space-y-1.5 pl-5">
              {block.items.map((item, i) => (
                <li
                  key={i}
                  className={cn(
                    "leading-6",
                    item.depth === 1 ? "ml-5 list-[circle] marker:text-[var(--muted)]" : "list-disc marker:text-[var(--brand)]",
                  )}
                >
                  {renderInline(item.text)}
                </li>
              ))}
            </ul>
          );
        }
        if (block.type === "ol") {
          return (
            <ol key={idx} start={block.start} className="list-decimal space-y-1.5 pl-5 marker:font-bold marker:text-[var(--brand)]">
              {block.items.map((item, i) => (
                <li key={i} className="leading-6">{renderInline(item)}</li>
              ))}
            </ol>
          );
        }
        if (block.type === "table") {
          return (
            <div key={idx} className="overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--surface)]/70">
              <table className="w-full min-w-[420px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--line)] bg-[var(--surface-muted)]/70 text-[10.5px] font-bold uppercase tracking-wider text-[var(--muted)]">
                    {block.headers.map((h, i) => (
                      <th key={i} className="px-3 py-2">{renderInline(h)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, ri) => (
                    <tr key={ri} className="border-b border-[var(--line)]/60 last:border-b-0">
                      {row.map((cell, ci) => (
                        <td key={ci} className="num px-3 py-2 align-top">{renderInline(cell)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        return (
          <p key={idx} className="leading-6">
            {renderInline(block.text)}
          </p>
        );
      })}
    </div>
  );
}
