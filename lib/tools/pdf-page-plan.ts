// Pure split-plan logic for the unified PDF page tools workbench.
// A plan is a list of output files; each output is a list of 0-based page
// indices in the order they should appear. No I/O here so it stays testable.

export type PdfPageMode = "extract" | "each" | "every" | "oddEven" | "bookmark" | "delete";

export type PdfSplitGroup = { pages: number[]; label?: string };

/** Parse "1-3,5,8-10" into sorted unique 0-based indices. Null when invalid. */
export function parsePageRange(value: string, max: number): number[] | null {
  if (!Number.isSafeInteger(max) || max < 1 || !value.trim()) return null;
  const selected = new Set<number>();
  for (const part of value.split(/[,，;；]/)) {
    const match = /^([1-9]\d*)(?:\s*[-–—]\s*([1-9]\d*))?$/.exec(part.trim());
    if (!match) return null;
    const first = Number(match[1]);
    const last = match[2] ? Number(match[2]) : first;
    if (first > last || last > max) return null;
    for (let i = first; i <= last; i++) selected.add(i - 1);
  }
  return [...selected].sort((a, b) => a - b);
}

/** Parse multi-segment ranges "1-3;5-8" keeping each segment as its own file. */
export function parsePageSegments(value: string, max: number): PdfSplitGroup[] | null {
  if (!value.trim()) return null;
  const groups: PdfSplitGroup[] = [];
  for (const segment of value.split(/[;；\n]/)) {
    if (!segment.trim()) continue;
    const pages = parsePageRange(segment, max);
    if (!pages || !pages.length) return null;
    groups.push({ pages });
  }
  return groups.length ? groups : null;
}

export function planExtract(pages: number[], separate: boolean): PdfSplitGroup[] {
  if (!pages.length) return [];
  return separate ? pages.map((p) => ({ pages: [p] })) : [{ pages: [...pages] }];
}

export function planEach(total: number): PdfSplitGroup[] {
  return Array.from({ length: total }, (_, i) => ({ pages: [i] }));
}

export function planEvery(total: number, n: number): PdfSplitGroup[] {
  if (!Number.isSafeInteger(n) || n < 1) return [];
  const groups: PdfSplitGroup[] = [];
  for (let start = 0; start < total; start += n) {
    groups.push({ pages: Array.from({ length: Math.min(n, total - start) }, (_, i) => start + i) });
  }
  return groups;
}

export function planOddEven(total: number): PdfSplitGroup[] {
  const odd: number[] = [], even: number[] = [];
  for (let i = 0; i < total; i++) (i % 2 === 0 ? odd : even).push(i);
  const groups: PdfSplitGroup[] = [];
  if (odd.length) groups.push({ pages: odd, label: "odd" });
  if (even.length) groups.push({ pages: even, label: "even" });
  return groups;
}

/** Split at bookmark start pages. Pages before the first bookmark form a front group. */
export function planBookmarks(
  total: number,
  marks: { title: string; page: number }[],
): PdfSplitGroup[] {
  const sorted = [...marks]
    .filter((m) => Number.isSafeInteger(m.page) && m.page >= 0 && m.page < total)
    .sort((a, b) => a.page - b.page)
    .filter((m, i, arr) => i === 0 || m.page !== arr[i - 1].page);
  if (!sorted.length) return [];
  const groups: PdfSplitGroup[] = [];
  if (sorted[0].page > 0) {
    groups.push({ pages: Array.from({ length: sorted[0].page }, (_, i) => i), label: "front" });
  }
  sorted.forEach((mark, i) => {
    const end = i + 1 < sorted.length ? sorted[i + 1].page : total;
    groups.push({
      pages: Array.from({ length: end - mark.page }, (_, k) => mark.page + k),
      label: mark.title,
    });
  });
  return groups;
}

export function planDelete(total: number, remove: number[]): PdfSplitGroup[] {
  const drop = new Set(remove);
  const keep = Array.from({ length: total }, (_, i) => i).filter((i) => !drop.has(i));
  return keep.length ? [{ pages: keep }] : [];
}

/** "1-3,5" style summary of 0-based indices for preview and file names. */
export function summarizePages(pages: number[]): string {
  if (!pages.length) return "";
  const parts: string[] = [];
  let start = pages[0], prev = pages[0];
  for (let i = 1; i <= pages.length; i++) {
    if (i === pages.length || pages[i] !== prev + 1) {
      parts.push(start === prev ? `${start + 1}` : `${start + 1}-${prev + 1}`);
      if (i < pages.length) { start = pages[i]; prev = pages[i]; }
    } else prev = pages[i];
  }
  return parts.join(",");
}

function safeName(value: string): string {
  return value.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").replace(/\s+/g, " ").trim().slice(0, 80) || "document";
}

/**
 * Naming template variables: {name} original base name, {pages} page summary,
 * {index} 1-based output number, {total} output count, {label} group label
 * (bookmark title / odd / even). Falls back to a sensible default and always
 * de-duplicates within one batch.
 */
export function outputNames(
  template: string,
  baseName: string,
  groups: PdfSplitGroup[],
): string[] {
  const base = safeName(baseName.replace(/\.pdf$/i, ""));
  const used = new Map<string, number>();
  return groups.map((group, i) => {
    let name = (template || "{name}-p{pages}")
      .replaceAll("{name}", base)
      .replaceAll("{pages}", summarizePages(group.pages).replaceAll(",", "_"))
      .replaceAll("{index}", String(i + 1))
      .replaceAll("{total}", String(groups.length))
      .replaceAll("{label}", group.label ? safeName(group.label) : String(i + 1));
    name = safeName(name.replace(/\.pdf$/i, ""));
    const seen = used.get(name) || 0;
    used.set(name, seen + 1);
    return `${seen ? `${name}-${seen + 1}` : name}.pdf`;
  });
}
