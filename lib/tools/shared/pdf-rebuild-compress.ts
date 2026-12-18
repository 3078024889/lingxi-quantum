"use client";

import { jsPDF } from "jspdf";
import { openPdf, renderPdfPage } from "@/lib/tools/pdf-render-client";
import { smallerFileResult } from "./compression-result";

export type PdfCompressionPreset = "balanced" | "small" | "high";

const PRESET = {
  balanced: { scale: 1.35, quality: 0.74 },
  small: { scale: 1.05, quality: 0.58 },
  high: { scale: 1.65, quality: 0.86 },
} as const;

export async function rebuildCompressedPdf(
  file: File,
  preset: PdfCompressionPreset,
  {signal,onProgress}: {signal?:AbortSignal;onProgress?:(page:number,total:number)=>void} = {},
) {
  const config = PRESET[preset];
  const pdf = await openPdf(file);
  let doc: jsPDF | null = null;

  try {
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      signal?.throwIfAborted();
      onProgress?.(pageNumber,pdf.numPages);
      const source = await pdf.getPage(pageNumber);
      const { width, height } = source.getViewport({ scale: 1 });
      const { canvas } = await renderPdfPage(pdf, pageNumber, config.scale);
      const orientation = width >= height ? "landscape" : "portrait";

      if (!doc) {
        doc = new jsPDF({
          orientation,
          unit: "pt",
          format: [width, height],
          compress: true,
        });
      } else {
        doc.addPage([width, height], orientation);
      }

      try {
        signal?.throwIfAborted();
        const data = canvas.toDataURL("image/jpeg", config.quality);
        doc.addImage(data, "JPEG", 0, 0, width, height, undefined, "FAST");
      } finally {
        canvas.width = 1;
        canvas.height = 1;
      }
    }
  } finally {
    await pdf.destroy?.();
  }

  signal?.throwIfAborted();
  if (!doc) throw new Error("PDF_REBUILD_NO_PAGES");
  const result = smallerFileResult(file, doc.output("blob"), `${file.name.replace(/\.pdf$/i, "") || "document"}-compressed.pdf`);

  return {
    ...result,
    pages: pdf.numPages,
    originalBytes: file.size,
    resultBytes: result.blob.size,
    preset,
  };
}
