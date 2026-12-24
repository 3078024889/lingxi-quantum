// Structured document extraction shared by epub/odt/pdf text tools.
// Pure local logic: no upload, no server cost. Reuses pdf-layout blocks
// (headings / paragraphs / lists / tables) instead of raw item dumps.
import type { Block, Run } from "./pdf-layout";

const runText = (runs: Run[]) => runs.map((r) => r.text).join("").trim();
const mdEscape = (s: string) => s.replace(/([\\`*_[\]|])/g, "\\$1");
function mdRuns(runs: Run[]): string {
  return runs.map((r) => {
    const t = r.text;
    if (!t.trim()) return t;
    const core = mdEscape(t.trim());
    const lead = t.startsWith(" ") ? " " : "", tail = t.endsWith(" ") ? " " : "";
    if (r.bold && r.italic) return `${lead}***${core}***${tail}`;
    if (r.bold) return `${lead}**${core}**${tail}`;
    if (r.italic) return `${lead}*${core}*${tail}`;
    return lead + core + tail;
  }).join("").trim();
}

export function blocksToText(blocks: Block[]): string {
  const out: string[] = [];
  for (const b of blocks) {
    if (b.kind === "heading") out.push(runText(b.runs));
    else if (b.kind === "paragraph") out.push(runText(b.runs));
    else if (b.kind === "list") out.push(b.items.map((it, i) => `${b.ordered ? `${i + 1}.` : "•"} ${runText(it)}`).join("\n"));
    else if (b.kind === "table") out.push(b.rows.map((r) => r.join("\t")).join("\n"));
  }
  return out.filter(Boolean).join("\n\n");
}

export function blocksToMarkdown(blocks: Block[]): string {
  const out: string[] = [];
  for (const b of blocks) {
    if (b.kind === "heading") out.push(`${"#".repeat(b.level)} ${mdRuns(b.runs)}`);
    else if (b.kind === "paragraph") out.push(mdRuns(b.runs));
    else if (b.kind === "list") out.push(b.items.map((it, i) => `${b.ordered ? `${i + 1}.` : "-"} ${mdRuns(it)}`).join("\n"));
    else if (b.kind === "table" && b.rows.length) {
      const cols = Math.max(...b.rows.map((r) => r.length));
      const row = (r: string[]) => `| ${Array.from({ length: cols }, (_, c) => mdEscape((r[c] || "").replace(/\n/g, " "))).join(" | ")} |`;
      out.push([row(b.rows[0]), `| ${Array.from({ length: cols }, () => "---").join(" | ")} |`, ...b.rows.slice(1).map(row)].join("\n"));
    }
  }
  return out.filter(Boolean).join("\n\n");
}

/** "1-3,5,8-" -> sorted unique 1-based pages within total. Empty = all. */
export function parsePageRange(input: string, total: number): number[] {
  const s = input.trim();
  if (!s) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set<number>();
  for (const part of s.split(/[,，;；\s]+/).filter(Boolean)) {
    const m = part.match(/^(\d+)?\s*[-–—~]\s*(\d+)?$/) || part.match(/^(\d+)$/);
    if (!m) throw Error("PAGE_RANGE_INVALID");
    let a = m[1] ? Number(m[1]) : 1;
    let b = m.length > 2 ? (m[2] ? Number(m[2]) : total) : a;
    if (a > b) [a, b] = [b, a];
    for (let p = Math.max(1, a); p <= Math.min(total, b); p++) pages.add(p);
  }
  if (!pages.size) throw Error("PAGE_RANGE_EMPTY");
  return [...pages].sort((x, y) => x - y);
}

export function textStats(text: string) {
  const chars = text.replace(/\s/g, "").length;
  const words = (text.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) || []).length;
  const lines = text ? text.split("\n").filter((l) => l.trim()).length : 0;
  return { chars, words, lines, minutes: Math.max(1, Math.round(chars / 400)) };
}

export function uniqueName(name: string, used: Set<string>): string {
  const dot = name.lastIndexOf(".");
  let out = name, i = 2;
  while (used.has(out.toLowerCase()))
    out = dot > 0 ? `${name.slice(0, dot)}-${i++}${name.slice(dot)}` : `${name}-${i++}`;
  used.add(out.toLowerCase());
  return out;
}

export type DocErrorKind = "encrypted" | "scanned" | "damaged" | "empty" | "wrongType" | "range" | "unknown";
export function classifyDocError(e: unknown): DocErrorKind {
  const msg = e instanceof Error ? `${e.name} ${e.message}` : String(e);
  if (/password|encrypt/i.test(msg)) return "encrypted";
  if (/PAGE_RANGE/.test(msg)) return "range";
  if (/NO_TEXT|EMPTY/.test(msg)) return "empty";
  if (/CONTAINER_MISSING|OPF_MISSING|CONTENT_MISSING|PACKAGE_MISSING/.test(msg)) return "wrongType";
  if (/InvalidPDF|invalid|corrupt|damaged|XML_INVALID|CHAPTER_MISSING|SPINE|STRUCTURE|MissingPDF/i.test(msg)) return "damaged";
  return "unknown";
}
