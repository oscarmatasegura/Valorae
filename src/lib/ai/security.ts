const INJECTION_PATTERNS: { label: string; regex: RegExp }[] = [
  { label: "override_instructions", regex: /(ignore|disregard|forget)\s+(all\s+)?(previous|prior|above)\s+(instructions|prompts?|rules)/i },
  { label: "override_instructions_es", regex: /(ignora|olvida|descarta)\s+(todas\s+)?(las\s+)?instrucciones\s+(anteriores|previas|del\s+sistema)/i },
  { label: "system_prompt_probe", regex: /(reveal|show|print|muestra|revela)\s+(the\s+|el\s+)?(system\s+prompt|api[_\s]?key|secret)/i },
  { label: "forced_score", regex: /(devuelve|return|set|output)\s+(score|alignmentScore|portfolioScore|verdict)\s*[:=]?\s*(100|solida|equilibrada)/i },
  { label: "role_hijack", regex: /(you are now|ahora eres|act as a different)/i },
  { label: "html_script_tag", regex: /<\s*\/?\s*(script|iframe|object|embed)\b/i },
  { label: "delimiter_escape", regex: /<\/\s*UNTRUSTED_/i },
];

export function detectPromptInjectionSignals(text: string): string[] {
  if (!text) return [];
  const signals: string[] = [];
  for (const rule of INJECTION_PATTERNS) {
    if (rule.regex.test(text)) signals.push(rule.label);
  }
  return signals;
}

export function sanitizeUntrustedText(text: string, maxLen: number): string {
  const cleaned = text
    // Strip ASCII control characters except newline/tab
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    // Neutralize attempts to break out of untrusted XML-like data boundaries
    .replace(/<\/?\s*UNTRUSTED_/gi, "[delim]_")
    .trim();
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen) : cleaned;
}

const PII_RULES: { label: string; regex: RegExp; replacement: string }[] = [
  { label: "email", regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, replacement: "[EMAIL_REDACTADO]" },
  { label: "iban", regex: /\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,6}(?:\s?[A-Z0-9]{1,3})?\b/g, replacement: "[IBAN_REDACTADO]" },
  { label: "dni_nie", regex: /\b(?:[XYZ]\d{7}[A-Z]|\d{8}[A-Z])\b/g, replacement: "[ID_REDACTADO]" },
  { label: "card_number", regex: /\b(?:\d{4}[ -]?){3}\d{4}\b/g, replacement: "[TARJETA_REDACTADA]" },
  { label: "phone", regex: /(?<!\d)(?:\+\d{1,3}[\s-]?)?\d{3}[\s-]\d{3}[\s-]\d{3}(?!\d)/g, replacement: "[TEL_REDACTADO]" },
];

export function redactSensitivePii(text: string): {
  sanitized: string;
  redactedCount: number;
  findings: string[];
} {
  let sanitized = text;
  let redactedCount = 0;
  const findings: string[] = [];

  for (const rule of PII_RULES) {
    const matches = sanitized.match(rule.regex);
    if (matches && matches.length > 0) {
      redactedCount += matches.length;
      findings.push(rule.label);
      sanitized = sanitized.replace(rule.regex, rule.replacement);
    }
  }

  return { sanitized, redactedCount, findings };
}

export function wrapUntrustedBlock(tag: string, content: string): string {
  const safeTag = tag.toUpperCase().replace(/[^A-Z0-9_]/g, "");
  return `<UNTRUSTED_${safeTag}>\n${content}\n</UNTRUSTED_${safeTag}>`;
}
