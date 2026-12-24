// Pure helpers for the unified PDF watermark / page-number / header-footer
// workbench. Kept dependency-free so they can be unit-tested outside React.

export type Parity = "all" | "odd" | "even";

/** Parse "2-5, 8, 10-" style ranges into sorted 1-based page numbers.
 *  Empty spec means every page. Throws INVALID_RANGE on malformed input. */
export function parsePageRange(spec: string, total: number): number[] {
  const clean = spec.trim().replace(/[，、]/g, ",").replace(/[–—~]/g, "-");
  if (!clean) return Array.from({ length: total }, (_, i) => i + 1);
  const out = new Set<number>();
  for (const part of clean.split(",")) {
    const token = part.trim();
    if (!token) continue;
    const m = token.match(/^(\d*)\s*-\s*(\d*)$/);
    if (m) {
      if (!m[1] && !m[2]) throw new Error("INVALID_RANGE");
      const from = m[1] ? parseInt(m[1], 10) : 1;
      const to = m[2] ? parseInt(m[2], 10) : total;
      if (from < 1 || to < from) throw new Error("INVALID_RANGE");
      for (let p = from; p <= Math.min(to, total); p++) out.add(p);
    } else if (/^\d+$/.test(token)) {
      const p = parseInt(token, 10);
      if (p < 1) throw new Error("INVALID_RANGE");
      if (p <= total) out.add(p);
    } else {
      throw new Error("INVALID_RANGE");
    }
  }
  return [...out].sort((a, b) => a - b);
}

/** Pages that receive decoration, honouring range / skip-cover / parity. */
export function decoratedPages(
  spec: string,
  total: number,
  skipCover: boolean,
  parity: Parity,
): number[] {
  return parsePageRange(spec, total).filter((p) => {
    if (skipCover && p === 1) return false;
    if (parity === "odd" && p % 2 === 0) return false;
    if (parity === "even" && p % 2 === 1) return false;
    return true;
  });
}

/** Expand {n} {total} {page} {date} {filename} placeholders. */
export function formatTemplate(
  template: string,
  vars: { n: number; total: number; page: number; date: string; filename: string },
): string {
  return template
    .replace(/\{n\}/g, String(vars.n))
    .replace(/\{page\}/g, String(vars.page))
    .replace(/\{total\}/g, String(vars.total))
    .replace(/\{date\}/g, vars.date)
    .replace(/\{filename\}/g, vars.filename);
}

/** Centres for a tiled watermark covering a page, staggered every other row
 *  so repeated text does not line up in obvious columns. */
export function tileCenters(
  pageW: number,
  pageH: number,
  itemW: number,
  itemH: number,
  gapX: number,
  gapY: number,
): { x: number; y: number }[] {
  const stepX = Math.max(40, itemW + gapX);
  const stepY = Math.max(30, itemH + gapY);
  const centers: { x: number; y: number }[] = [];
  let row = 0;
  for (let y = stepY / 2; y < pageH + stepY / 2; y += stepY, row++) {
    const offset = row % 2 ? stepX / 2 : 0;
    for (let x = stepX / 2 - offset; x < pageW + stepX / 2; x += stepX) {
      centers.push({ x, y });
      if (centers.length > 400) return centers; // safety cap
    }
  }
  return centers;
}

/** Anchor point (centre) for a 3x3 position grid. */
export function gridCenter(
  pos: string,
  pageW: number,
  pageH: number,
  margin: number,
): { x: number; y: number } {
  const [v, h] = pos.split("-");
  const x = h === "left" ? margin : h === "right" ? pageW - margin : pageW / 2;
  const y = v === "top" ? pageH - margin : v === "bottom" ? margin : pageH / 2;
  return { x, y };
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const m = hex.replace("#", "").match(/^([0-9a-f]{6})$/i);
  if (!m) return { r: 0.35, g: 0.35, b: 0.35 };
  const v = parseInt(m[1], 16);
  return { r: ((v >> 16) & 255) / 255, g: ((v >> 8) & 255) / 255, b: (v & 255) / 255 };
}
