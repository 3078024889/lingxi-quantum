import {openPdf, renderPdfPage} from "./pdf-render-client";

type Pdf = Awaited<ReturnType<typeof openPdf>>;
const MAX_EDGE = 1600;
// A pixel only counts as changed when a channel moves by more than this.
// Exact equality flagged every re-saved PDF (anti-aliasing / re-encoding
// noise) as "appearance changed" on every page.
const CHANNEL_TOLERANCE = 24;
// Below this share of changed pixels a page is visually the same
// (a moved cursor, a timestamp, compression shimmer).
const PAGE_DIFF_RATIO = 0.0005;

export type PdfPageChange = {
  page: number;
  missingFrom?: "A" | "B";
  textChanged?: boolean;
  appearanceChanged?: boolean;
  sizeChanged?: boolean;
  /** Share of pixels that visibly changed, 0..1. */
  diffRatio?: number;
  /** Word-level text similarity, 0..1 (1 = identical wording). */
  similarity?: number;
  addedWords?: string[];
  removedWords?: string[];
  textA?: string;
  textB?: string;
};

async function readPage(pdf: Pdf, pageNumber: number) {
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({scale: 1});
  const text = (await page.getTextContent()).items
    .map(item => "str" in item ? item.str : "")
    .join(" ").replace(/\s+/g, " ").trim();
  return {text, width: viewport.width, height: viewport.height};
}

async function appearanceDiffRatio(pdfA: Pdf, pdfB: Pdf, page: number, width: number, height: number) {
  const scale = Math.min(2, MAX_EDGE / Math.max(width, height));
  const a = await renderPdfPage(pdfA, page, scale);
  try {
    const b = await renderPdfPage(pdfB, page, scale);
    try {
      const dataA = a.canvas.getContext("2d")!.getImageData(0, 0, a.width, a.height).data;
      const dataB = b.canvas.getContext("2d")!.getImageData(0, 0, b.width, b.height).data;
      const pixels = Math.min(dataA.length, dataB.length) / 4;
      if (!pixels) return 0;
      let changed = 0;
      for (let i = 0; i < pixels * 4; i += 4) {
        if (Math.abs(dataA[i] - dataB[i]) > CHANNEL_TOLERANCE ||
            Math.abs(dataA[i + 1] - dataB[i + 1]) > CHANNEL_TOLERANCE ||
            Math.abs(dataA[i + 2] - dataB[i + 2]) > CHANNEL_TOLERANCE) changed++;
      }
      return changed / pixels;
    } finally {
      b.canvas.width = 0;
    }
  } finally {
    a.canvas.width = 0;
  }
}

function wordDiff(textA: string, textB: string) {
  const words = (text: string) => text.split(/\s+/).filter(Boolean);
  const a = words(textA), b = words(textB);
  const counts = new Map<string, number>();
  for (const word of a) counts.set(word, (counts.get(word) || 0) + 1);
  const added: string[] = [];
  for (const word of b) {
    const left = counts.get(word) || 0;
    if (left > 0) counts.set(word, left - 1);
    else if (added.length < 40) added.push(word);
  }
  const removed: string[] = [];
  for (const [word, left] of counts) {
    for (let i = 0; i < left && removed.length < 40; i++) removed.push(word);
  }
  const total = Math.max(a.length, b.length);
  const similarity = total === 0 ? 1 : Math.max(0, 1 - (added.length + removed.length) / (2 * total));
  return {added, removed, similarity};
}

export async function comparePdfFiles(
  fileA: File,
  fileB: File,
  onProgress?: (done: number, total: number) => void,
) {
  const pdfA = await openPdf(fileA);
  let pdfB: Pdf | undefined;
  try {
    pdfB = await openPdf(fileB);
    const pages = Math.max(pdfA.numPages, pdfB.numPages);
    const changes: PdfPageChange[] = [];
    for (let page = 1; page <= pages; page++) {
      if (page > pdfA.numPages || page > pdfB.numPages) {
        changes.push({page, missingFrom: page > pdfA.numPages ? "A" : "B"});
      } else {
        const [a, b] = await Promise.all([readPage(pdfA, page), readPage(pdfB, page)]);
        const textChanged = a.text !== b.text;
        const sizeChanged = Math.abs(a.width - b.width) > 1 || Math.abs(a.height - b.height) > 1;
        const diffRatio = sizeChanged ? 1 : await appearanceDiffRatio(pdfA, pdfB, page, a.width, a.height);
        const appearanceChanged = diffRatio > PAGE_DIFF_RATIO;
        if (textChanged || appearanceChanged) {
          const diff = textChanged ? wordDiff(a.text, b.text) : {added: [], removed: [], similarity: 1};
          changes.push({
            page, textChanged, appearanceChanged, sizeChanged, diffRatio,
            similarity: diff.similarity, addedWords: diff.added, removedWords: diff.removed,
            textA: a.text, textB: b.text,
          });
        }
      }
      onProgress?.(page, pages);
    }
    return {pages, pagesA: pdfA.numPages, pagesB: pdfB.numPages, changes};
  } finally {
    await Promise.allSettled([pdfA.destroy(), pdfB?.destroy()]);
  }
}
