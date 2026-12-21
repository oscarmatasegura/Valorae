export type DocumentMetadataInput = {
  ticker: string;
  documentId: string;
  accessionNumber: string;
  formType: string;
  filingDate: string;
  fiscalYear: number | null;
  sourceUrl: string;
};

export type ChunkedDocumentPiece = DocumentMetadataInput & {
  id: string;
  section: string;
  subsection: string | null;
  chunkIndex: number;
  content: string;
  isTable: boolean;
  parserVersion: string;
};

export const PARSER_VERSION = "v2.1";

const SECTION_PATTERNS: { section: string; regex: RegExp }[] = [
  { section: "Risk Factors", regex: /(?:^|\s)(?:item\s+1a\.?\s*)?risk\s+factors\b/i },
  { section: "MD&A", regex: /(?:item\s+7\.?\s*)?(?:management['’]s\s+discussion\s+and\s+analysis|operating\s+and\s+financial\s+review)/i },
  { section: "Liquidity and Capital Resources", regex: /\bliquidity\s+and\s+capital\s+resources\b/i },
  { section: "Segment Information", regex: /\bsegment\s+(?:information|reporting|results)\b/i },
  { section: "Revenue Recognition", regex: /\brevenue\s+recognition\b/i },
  { section: "Share-Based Compensation", regex: /\b(?:stock|share)[- ]based\s+compensation\b/i },
  { section: "Debt", regex: /\b(?:long[- ]term\s+)?debt\s+and\s+(?:credit|financing|leases)\b|\bindebtedness\b/i },
  { section: "Financial Statements", regex: /(?:item\s+8\.?\s*)?(?:consolidated\s+statements?\s+of\s+(?:income|operations|cash\s+flows)|consolidated\s+balance\s+sheets?)/i },
  { section: "Notes to Financial Statements", regex: /\bnotes?\s+to\s+(?:consolidated\s+)?financial\s+statements\b/i },
  { section: "Business", regex: /(?:^|\s)item\s+1\.?\s+business\b/i },
];

export function detectSecSection(line: string): string | null {
  const trimmed = line.trim();
  if (trimmed.length < 4 || trimmed.length > 140) return null;
  for (const rule of SECTION_PATTERNS) {
    if (rule.regex.test(trimmed)) return rule.section;
  }
  return null;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : " ";
    });
}

function convertTableToMarkdown(tableHtml: string): string {
  const rows: string[] = [];
  const rowMatches = tableHtml.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) ?? [];
  for (const rowHtml of rowMatches) {
    const cellMatches = rowHtml.match(/<(?:td|th)\b[^>]*>[\s\S]*?<\/(?:td|th)>/gi) ?? [];
    const cells = cellMatches
      .map((cell) => decodeHtmlEntities(cell.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim())
      .filter((c) => c.length > 0);
    if (cells.length >= 2) {
      rows.push(`| ${cells.join(" | ")} |`);
    }
  }
  if (rows.length === 0) return "";
  return `\n[TABLE]\n${rows.join("\n")}\n[/TABLE]\n`;
}

export function htmlToStructuredText(html: string): string {
  let text = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");

  text = text.replace(/<table\b[^>]*>[\s\S]*?<\/table>/gi, (m) => convertTableToMarkdown(m));
  text = text
    .replace(/<(?:br|\/p|\/div|\/li|\/h[1-6]|\/tr)\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ");

  text = decodeHtmlEntities(text);

  return text
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line.length > 0)
    .join("\n");
}

function slugSection(section: string): string {
  return section.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "general";
}

export function chunkSecDocument(
  meta: DocumentMetadataInput,
  rawHtml: string,
  options?: { targetChars?: number; overlapChars?: number; maxChunks?: number },
): ChunkedDocumentPiece[] {
  const targetChars = options?.targetChars ?? 1400;
  const overlapChars = options?.overlapChars ?? 180;
  const maxChunks = options?.maxChunks ?? 120;

  const structured = htmlToStructuredText(rawHtml);
  const lines = structured.split("\n");

  const blocks: { section: string; content: string; isTable: boolean }[] = [];
  let currentSection = "Overview";
  let inTable = false;
  let tableBuffer: string[] = [];

  for (const line of lines) {
    if (line === "[TABLE]") {
      inTable = true;
      tableBuffer = [];
      continue;
    }
    if (line === "[/TABLE]") {
      inTable = false;
      if (tableBuffer.length > 0) {
        blocks.push({
          section: currentSection,
          content: tableBuffer.join("\n"),
          isTable: true,
        });
      }
      tableBuffer = [];
      continue;
    }
    if (inTable) {
      tableBuffer.push(line);
      continue;
    }
    const detected = detectSecSection(line);
    if (detected) {
      currentSection = detected;
    }
    blocks.push({
      section: currentSection,
      content: line,
      isTable: false,
    });
  }

  const pieces: ChunkedDocumentPiece[] = [];
  let buffer = "";
  let bufferSection = "Overview";
  let chunkIndex = 0;

  const flushBuffer = () => {
    const trimmed = buffer.trim();
    if (trimmed.length < 40 || pieces.length >= maxChunks) return;
    pieces.push({
      ...meta,
      id: `chunk:${meta.ticker}:${meta.accessionNumber}:${slugSection(bufferSection)}:${chunkIndex}`,
      section: bufferSection,
      subsection: null,
      chunkIndex,
      content: trimmed,
      isTable: false,
      parserVersion: PARSER_VERSION,
    });
    chunkIndex += 1;
  };

  for (const block of blocks) {
    if (pieces.length >= maxChunks) break;

    if (block.isTable) {
      if (buffer.length > 0) {
        flushBuffer();
        buffer = "";
      }
      // Keep tables intact (splitting only by whole rows if unusually large)
      const tableLines = block.content.split("\n");
      const header = tableLines[0] ?? "";
      let tChunk = header;
      for (let i = 1; i < tableLines.length; i++) {
        if (tChunk.length + tableLines[i].length > targetChars * 1.4 && pieces.length < maxChunks) {
          pieces.push({
            ...meta,
            id: `chunk:${meta.ticker}:${meta.accessionNumber}:${slugSection(block.section)}:${chunkIndex}`,
            section: block.section,
            subsection: "Table",
            chunkIndex,
            content: tChunk.trim(),
            isTable: true,
            parserVersion: PARSER_VERSION,
          });
          chunkIndex += 1;
          tChunk = `${header}\n${tableLines[i]}`;
        } else {
          tChunk += `\n${tableLines[i]}`;
        }
      }
      if (tChunk.trim().length >= 30 && pieces.length < maxChunks) {
        pieces.push({
          ...meta,
          id: `chunk:${meta.ticker}:${meta.accessionNumber}:${slugSection(block.section)}:${chunkIndex}`,
          section: block.section,
          subsection: "Table",
          chunkIndex,
          content: tChunk.trim(),
          isTable: true,
          parserVersion: PARSER_VERSION,
        });
        chunkIndex += 1;
      }
      continue;
    }

    if (block.section !== bufferSection && buffer.length > 0) {
      flushBuffer();
      buffer = "";
      bufferSection = block.section;
    } else if (buffer.length === 0) {
      bufferSection = block.section;
    }

    if (buffer.length + block.content.length + 1 > targetChars && buffer.length > 0) {
      const carry = buffer.slice(Math.max(0, buffer.length - overlapChars));
      flushBuffer();
      buffer = `${carry}\n${block.content}`;
    } else {
      buffer = buffer.length > 0 ? `${buffer}\n${block.content}` : block.content;
    }
  }

  flushBuffer();
  return pieces;
}
