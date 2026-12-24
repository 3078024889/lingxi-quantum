// Smart sensitive-info finder for PDF true-redaction.
// Pure local logic: scans the PDF text layer (pdf.js items) for phone numbers,
// Chinese ID cards (GB 11643 checksum), bank cards (Luhn), emails and
// licence plates, and returns normalized page boxes ready to black out.
// No network, no upload. Scanned/image PDFs have no text layer — callers
// must say so honestly and point to OCR / manual boxing instead.

export type SensitiveKind = "phone" | "id-card" | "bank-card" | "email" | "plate";

export interface PdfTextItemLike {
  str: string;
  // pdf.js text item transform: [a,b,c,d,e,f], e/f = origin in PDF points.
  transform: number[];
  width: number;
  height: number;
}

export interface PdfPageText {
  page: number; // 1-based
  width: number; // page width in PDF points (viewport scale 1)
  height: number; // page height in PDF points
  items: PdfTextItemLike[];
}

export interface SensitiveHit {
  kind: SensitiveKind;
  page: number;
  // Normalized 0..1 box, origin top-left, padded so glyphs are fully covered.
  box: { x: number; y: number; w: number; h: number };
  // Masked preview only (e.g. 138****8000) — never show the full secret back.
  masked: string;
}

const ID_WEIGHTS = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
const ID_CHECK = "10X98765432";

export function isValidChineseId(raw: string): boolean {
  const id = raw.toUpperCase();
  if (!/^\d{17}[\dX]$/.test(id)) return false;
  const birth = id.slice(6, 14);
  const y = Number(birth.slice(0, 4)), m = Number(birth.slice(4, 6)), d = Number(birth.slice(6, 8));
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  let sum = 0;
  for (let i = 0; i < 17; i++) sum += Number(id[i]) * ID_WEIGHTS[i];
  return ID_CHECK[sum % 11] === id[17];
}

export function luhnOk(digits: string): boolean {
  if (!/^\d{13,19}$/.test(digits)) return false;
  let sum = 0, alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = Number(digits[i]);
    if (alt) { n *= 2; if (n > 9) n -= 9; }
    sum += n; alt = !alt;
  }
  return sum % 10 === 0;
}

export function maskValue(kind: SensitiveKind, value: string): string {
  const v = value.replace(/[\s-]/g, "");
  if (kind === "email") {
    const at = v.indexOf("@");
    if (at <= 1) return "***" + v.slice(at);
    return v[0] + "***" + v.slice(at);
  }
  if (v.length <= 7) return v.slice(0, 2) + "***";
  return v.slice(0, 3) + "*".repeat(Math.min(8, v.length - 7)) + v.slice(-4);
}

interface RawMatch { kind: SensitiveKind; start: number; end: number; value: string }

// Order matters: ID card before bank card (18 digits), phone before generic digits.
const PATTERNS: { kind: SensitiveKind; re: RegExp; valid?: (v: string) => boolean }[] = [
  { kind: "email", re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g },
  { kind: "id-card", re: /(?<!\d)\d{17}[\dXx](?![\dXx])/g, valid: isValidChineseId },
  { kind: "phone", re: /(?<!\d)(?:\+?86[\s-]?)?1[3-9]\d(?:[\s-]?\d){8}(?!\d)/g },
  { kind: "bank-card", re: /(?<!\d)\d{4}(?:[\s-]\d{4}){2,3}(?:[\s-]\d{1,4})?(?!\d)|(?<!\d)\d{16,19}(?!\d)/g,
    valid: v => luhnOk(v.replace(/[\s-]/g, "")) },
  { kind: "plate", re: /[京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼使领][A-Z][A-Z0-9]{5,6}/g },
];

export function findSensitiveInText(text: string, kinds?: SensitiveKind[]): RawMatch[] {
  const taken: [number, number][] = [];
  const out: RawMatch[] = [];
  for (const { kind, re, valid } of PATTERNS) {
    if (kinds && !kinds.includes(kind)) continue;
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      const value = m[0], start = m.index, end = start + value.length;
      if (valid && !valid(value)) continue;
      if (taken.some(([s, e]) => start < e && end > s)) continue;
      taken.push([start, end]);
      out.push({ kind, start, end, value });
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

interface CharBox { x0: number; x1: number; yTop: number; yBottom: number }

// Rebuild visual lines from pdf.js items so a number split across several
// text items (very common in generated PDFs) is still found as one match.
function buildLines(page: PdfPageText): { text: string; chars: (CharBox | null)[] }[] {
  const items = page.items.filter(i => i.str && i.transform?.length >= 6);
  const rows = new Map<number, PdfTextItemLike[]>();
  for (const item of items) {
    const fontSize = Math.hypot(item.transform[2], item.transform[3]) || item.height || 10;
    const key = Math.round(item.transform[5] / Math.max(2, fontSize * 0.5));
    const row = rows.get(key) ?? [];
    row.push(item); rows.set(key, row);
  }
  const lines: { text: string; chars: (CharBox | null)[] }[] = [];
  for (const row of [...rows.values()].sort((a, b) => b[0].transform[5] - a[0].transform[5])) {
    row.sort((a, b) => a.transform[4] - b.transform[4]);
    let text = ""; const chars: (CharBox | null)[] = [];
    let prevEnd: number | null = null;
    for (const item of row) {
      const [a, , , d, e, f] = item.transform;
      const fontSize = Math.hypot(item.transform[2], item.transform[3]) || item.height || 10;
      const w = item.width || Math.abs(a) * item.str.length;
      if (prevEnd !== null && e - prevEnd > fontSize * 0.6) { text += " "; chars.push(null); }
      const per = item.str.length ? w / item.str.length : w;
      for (let i = 0; i < item.str.length; i++) {
        text += item.str[i];
        chars.push({
          x0: e + per * i, x1: e + per * (i + 1),
          yTop: page.height - (f + fontSize * 0.85),
          yBottom: page.height - (f - fontSize * 0.25),
        });
      }
      prevEnd = e + w;
      void d;
    }
    if (text.trim()) lines.push({ text, chars });
  }
  return lines;
}

export function detectSensitiveBoxes(pages: PdfPageText[], kinds?: SensitiveKind[]): SensitiveHit[] {
  const hits: SensitiveHit[] = [];
  for (const page of pages) {
    for (const line of buildLines(page)) {
      for (const match of findSensitiveInText(line.text, kinds)) {
        const boxes = line.chars.slice(match.start, match.end).filter(Boolean) as CharBox[];
        if (!boxes.length) continue;
        const padX = page.width * 0.004, padY = page.height * 0.003;
        const x0 = Math.max(0, Math.min(...boxes.map(b => b.x0)) - padX);
        const x1 = Math.min(page.width, Math.max(...boxes.map(b => b.x1)) + padX);
        const y0 = Math.max(0, Math.min(...boxes.map(b => b.yTop)) - padY);
        const y1 = Math.min(page.height, Math.max(...boxes.map(b => b.yBottom)) + padY);
        hits.push({
          kind: match.kind, page: page.page,
          box: { x: x0 / page.width, y: y0 / page.height, w: (x1 - x0) / page.width, h: (y1 - y0) / page.height },
          masked: maskValue(match.kind, match.value),
        });
      }
    }
  }
  return hits;
}

export function pageHasTextLayer(page: PdfPageText): boolean {
  return page.items.some(i => i.str && i.str.trim().length > 0);
}
