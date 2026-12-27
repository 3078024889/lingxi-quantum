import {openPdf, renderPdfPage} from "./pdf-render-client";

type Pdf = Awaited<ReturnType<typeof openPdf>>;
const MAX_EDGE = 1600;

async function readPage(pdf: Pdf, pageNumber: number) {
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({scale: 1});
  const text = (await page.getTextContent()).items
    .map(item => "str" in item ? item.str : "")
    .join(" ").replace(/\s+/g, " ").trim();
  return {text, width: viewport.width, height: viewport.height};
}

async function sameAppearance(pdfA: Pdf, pdfB: Pdf, page: number, width: number, height: number, signal?:AbortSignal) {
  const scale = Math.min(2, MAX_EDGE / Math.max(width, height));
  const a = await renderPdfPage(pdfA, page, scale, signal);
  try {
    const b = await renderPdfPage(pdfB, page, scale, signal);
    try {
      const pixelsA = new Uint32Array(a.canvas.getContext("2d")!.getImageData(0, 0, a.width, a.height).data.buffer);
      const pixelsB = new Uint32Array(b.canvas.getContext("2d")!.getImageData(0, 0, b.width, b.height).data.buffer);
      return pixelsA.every((value, index) => value === pixelsB[index]);
    } finally {
      b.canvas.width = 0;
    }
  } finally {
    a.canvas.width = 0;
  }
}

export async function comparePdfFiles(fileA: File, fileB: File, options:{signal?:AbortSignal;onProgress?:(page:number,total:number)=>void}={}) {
  const {signal,onProgress}=options;
  const pdfA = await openPdf(fileA,signal);
  let pdfB: Pdf | undefined;
  try {
    pdfB = await openPdf(fileB,signal);
    const pages = Math.max(pdfA.numPages, pdfB.numPages);
    const changes = [];
    for (let page = 1; page <= pages; page++) {
      signal?.throwIfAborted();
      onProgress?.(page,pages);
      if (page > pdfA.numPages || page > pdfB.numPages) {
        changes.push({page, missingFrom: page > pdfA.numPages ? "A" as const : "B" as const});
        continue;
      }
      const [a, b] = await Promise.all([readPage(pdfA, page), readPage(pdfB, page)]);
      const textChanged = a.text !== b.text;
      const appearanceChanged = a.width !== b.width || a.height !== b.height ||
        !await sameAppearance(pdfA, pdfB, page, a.width, a.height, signal);
      if (textChanged || appearanceChanged) {
        changes.push({page, textChanged, appearanceChanged, textA: a.text, textB: b.text});
      }
    }
    signal?.throwIfAborted();
    return {pages, changes};
  } finally {
    await Promise.allSettled([pdfA.destroy(), pdfB?.destroy()]);
  }
}
