// Structured layout extraction for PDF -> Word (editable edition).
// Turns pdf.js text items into headings / paragraphs / lists / tables instead
// of raw line dumps, and cleans the classic CJK per-character spacing defect.

export type Run = { text: string; bold?: boolean; italic?: boolean; size?: number };
export type Block =
  | { kind: "heading"; level: 1 | 2 | 3; runs: Run[] }
  | { kind: "paragraph"; runs: Run[]; align?: "left" | "center" | "right" }
  | { kind: "list"; ordered: boolean; items: Run[][] }
  | { kind: "table"; rows: string[][] }
  | { kind: "image"; imageIndex: number; widthPt: number; heightPt: number };

const CJK = /[　-〿぀-ヿ㐀-䶿一-鿿가-힯＀-￯]/;

// Remove spaces injected between CJK characters / around CJK punctuation,
// keep meaningful spaces between latin words and numbers.
export function cleanCjkSpacing(s: string): string {
  let out = s.replace(/[ \t ]+/g, " ");
  out = out.replace(new RegExp(`(${CJK.source}) (?=${CJK.source})`, "g"), "$1");
  out = out.replace(new RegExp(`(${CJK.source}) (?=[，。、；：？！）】」』%])`, "g"), "$1");
  out = out.replace(new RegExp(`([（【「『]) (?=${CJK.source})`, "g"), "$1");
  out = out.replace(new RegExp(`([，。、；：？！]) (?=${CJK.source})`, "g"), "$1");
  // stray isolated latin/digit noise between CJK chars from broken glyph maps
  out = out.replace(new RegExp(`(${CJK.source}) [A-Za-z] (?=${CJK.source})`, "g"), "$1");
  return out.trim();
}

// OCR quality layer: same CJK cleanup + drop junk-only lines.
export function cleanOcrText(s: string): string {
  return s
    .split(/\n/)
    .map((l) => cleanCjkSpacing(l))
    .filter((l) => l && !/^[^一-鿿A-Za-z0-9]{1,3}$/.test(l))
    .join("\n");
}

type Item = { str: string; x: number; y: number; w: number; size: number; bold: boolean; italic: boolean; font: string };
type Line = { y: number; x0: number; x1: number; size: number; bold: boolean; segments: { x: number; text: string }[]; runs: Run[]; text: string };

function itemsOf(content: any): Item[] {
  const styles = content.styles || {};
  const out: Item[] = [];
  for (const it of content.items || []) {
    const str = String(it.str || "");
    if (!str.trim()) continue;
    const t = it.transform || [1, 0, 0, 1, 0, 0];
    const size = Math.hypot(t[2], t[3]) || Number(it.height) || 12;
    const font = String(styles[it.fontName]?.fontFamily || it.fontName || "");
    out.push({
      str, x: t[4], y: t[5], w: Number(it.width) || str.length * size * 0.5, size,
      bold: /bold|black|heavy|semibold|demi/i.test(font) || /bold/i.test(String(it.fontName || "")),
      italic: /italic|oblique/i.test(font), font,
    });
  }
  return out;
}

function joinItems(items: Item[]): { runs: Run[]; text: string; segments: { x: number; text: string }[] } {
  const runs: Run[] = []; const segments: { x: number; text: string }[] = [];
  let cur = "", curX = items[0]?.x ?? 0, prev: Item | null = null;
  const flushSeg = () => { if (cur.trim()) segments.push({ x: curX, text: cleanCjkSpacing(cur) }); cur = ""; };
  for (const it of items) {
    if (prev) {
      const gap = it.x - (prev.x + prev.w);
      if (gap > Math.max(18, it.size * 2.2)) { flushSeg(); curX = it.x; }
      else if (gap > it.size * 0.22 && !cur.endsWith(" ") && !it.str.startsWith(" ")) cur += " ";
    }
    cur += it.str;
    const last = runs[runs.length - 1];
    const piece = (prev && it.x - (prev.x + prev.w) > it.size * 0.22 && last && !last.text.endsWith(" ") ? " " : "") + it.str;
    if (last && last.bold === it.bold && last.italic === it.italic && Math.abs((last.size || 0) - it.size) < 0.6) last.text += piece;
    else runs.push({ text: piece, bold: it.bold, italic: it.italic, size: Math.round(it.size * 2) / 2 });
    prev = it;
  }
  flushSeg();
  for (const r of runs) r.text = cleanCjkSpacing(r.text);
  return { runs: runs.filter((r) => r.text), text: cleanCjkSpacing(runs.map((r) => r.text).join("")), segments };
}

function toLines(items: Item[]): Line[] {
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: Item[][] = [];
  for (const it of sorted) {
    const line = lines.find((l) => Math.abs(l[0].y - it.y) <= Math.max(2, it.size * 0.35));
    if (line) line.push(it); else lines.push([it]);
  }
  return lines
    .map((l) => {
      l.sort((a, b) => a.x - b.x);
      const { runs, text, segments } = joinItems(l);
      const size = Math.max(...l.map((i) => i.size));
      return { y: l[0].y, x0: l[0].x, x1: Math.max(...l.map((i) => i.x + i.w)), size, bold: l.every((i) => i.bold), segments, runs, text };
    })
    .filter((l) => l.text)
    .sort((a, b) => b.y - a.y);
}

const LIST_RE = /^\s*(?:([•·▪◦\-*])|(\d{1,3})[.、)]|([一二三四五六七八九十]+)[、.])\s+/;

export function pageToBlocks(content: any, pageWidth: number): { blocks: Block[]; topLine: string; bottomLine: string } {
  const lines = toLines(itemsOf(content));
  if (!lines.length) return { blocks: [], topLine: "", bottomLine: "" };
  // body size = most common size weighted by text length
  const weight = new Map<number, number>();
  for (const l of lines) weight.set(Math.round(l.size), (weight.get(Math.round(l.size)) || 0) + l.text.length);
  const body = [...weight.entries()].sort((a, b) => b[1] - a[1])[0][0] || 12;

  const blocks: Block[] = [];
  let para: Line[] = [];
  let list: { ordered: boolean; items: Run[][] } | null = null;
  const flushPara = () => {
    if (!para.length) return;
    const runs: Run[] = [];
    para.forEach((l, i) => {
      if (i > 0) {
        const prevText = para[i - 1].text;
        // hyphenation / CJK line wrap: join without space; latin wrap: space
        if (/[A-Za-z]-$/.test(prevText) && runs.length) runs[runs.length - 1].text = runs[runs.length - 1].text.replace(/-$/, "");
        else if (!CJK.test(prevText.slice(-1)) && !CJK.test(l.text[0]) && runs.length) runs[runs.length - 1].text += " ";
      }
      runs.push(...l.runs.map((r) => ({ ...r })));
    });
    const cx = (para[0].x0 + para[0].x1) / 2;
    const align = para.length === 1 && Math.abs(cx - pageWidth / 2) < pageWidth * 0.08 && para[0].x0 > pageWidth * 0.18 ? "center" as const : undefined;
    blocks.push({ kind: "paragraph", runs, align });
    para = [];
  };
  const flushList = () => { if (list) { blocks.push({ kind: "list", ...list }); list = null; } };

  // table detection: consecutive lines with >=3 aligned segments
  const isTableLine = (l: Line) => l.segments.length >= 3;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (isTableLine(l)) {
      const group = [l];
      while (i + 1 < lines.length && isTableLine(lines[i + 1]) && Math.abs(lines[i + 1].segments.length - l.segments.length) <= 1) group.push(lines[++i]);
      if (group.length >= 2) {
        flushPara(); flushList();
        const cols = Math.max(...group.map((g) => g.segments.length));
        blocks.push({ kind: "table", rows: group.map((g) => Array.from({ length: cols }, (_, c) => g.segments[c]?.text || "")) });
        continue;
      }
    }
    const m = l.text.match(LIST_RE);
    if (m && l.text.length > 2) {
      flushPara();
      const ordered = Boolean(m[2] || m[3]);
      if (!list || list.ordered !== ordered) { flushList(); list = { ordered, items: [] }; }
      const runs = l.runs.map((r) => ({ ...r }));
      if (runs[0]) runs[0].text = runs[0].text.replace(LIST_RE, "");
      list.items.push(runs.filter((r) => r.text));
      continue;
    }
    flushList();
    const ratio = l.size / body;
    if ((ratio >= 1.25 || (l.bold && ratio >= 1.08)) && l.text.length <= 80) {
      flushPara();
      blocks.push({ kind: "heading", level: ratio >= 1.7 ? 1 : ratio >= 1.35 ? 2 : 3, runs: l.runs });
      continue;
    }
    const prev = para[para.length - 1];
    if (prev) {
      const gap = prev.y - l.y;
      const indentBreak = l.x0 > prev.x0 + body * 1.6 && /[。！？.!?：:]$/.test(prev.text);
      if (gap > body * 1.9 || indentBreak || Math.abs(l.size - prev.size) > 1.5) flushPara();
    }
    para.push(l);
  }
  flushPara(); flushList();
  return { blocks, topLine: lines[0].text, bottomLine: lines[lines.length - 1].text };
}

// Repeated first/last line across pages -> header/footer, removed from body.
export function extractHeaderFooter(pages: { blocks: Block[]; topLine: string; bottomLine: string }[]) {
  if (pages.length < 3) return { header: "", footer: "" };
  const count = (pick: (p: typeof pages[0]) => string) => {
    const m = new Map<string, number>();
    for (const p of pages) { const t = pick(p).replace(/\d+/g, "#"); if (t) m.set(t, (m.get(t) || 0) + 1); }
    return [...m.entries()].sort((a, b) => b[1] - a[1])[0];
  };
  const strip = (key: string | undefined, where: "top" | "bottom") => {
    if (!key || count((p) => where === "top" ? p.topLine : p.bottomLine)?.[1] < pages.length * 0.6) return "";
    let label = "";
    for (const p of pages) {
      const first = where === "top" ? p.blocks[0] : p.blocks[p.blocks.length - 1];
      if (first && (first.kind === "paragraph" || first.kind === "heading")) {
        const t = first.runs.map((r) => r.text).join("");
        if (t.replace(/\d+/g, "#") === key) { label = t.replace(/\d+$/, "").trim() || t; p.blocks.splice(where === "top" ? 0 : p.blocks.length - 1, 1); }
      }
    }
    return label;
  };
  const header = strip(count((p) => p.topLine)?.[0], "top");
  const footer = strip(count((p) => p.bottomLine)?.[0], "bottom");
  return { header, footer };
}

// OCR fallback text -> blocks with the same cleanup + heading guess.
export function ocrTextToBlocks(text: string): Block[] {
  const lines = cleanOcrText(text).split(/\n/).map((l) => l.trim()).filter(Boolean);
  const blocks: Block[] = []; let para: string[] = [];
  const flush = () => { if (para.length) { blocks.push({ kind: "paragraph", runs: [{ text: para.join("") }] }); para = []; } };
  for (const l of lines) {
    if (l.length <= 30 && !/[。！？.!?，,；;]$/.test(l) && para.length === 0) { blocks.push({ kind: "heading", level: 2, runs: [{ text: l, bold: true }] }); continue; }
    para.push(l);
    if (/[。！？.!?]$/.test(l)) flush();
  }
  flush();
  return blocks;
}
