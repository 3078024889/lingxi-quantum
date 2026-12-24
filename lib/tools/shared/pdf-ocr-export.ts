"use client";

/**
 * Searchable (double-layer) PDF export for PDF OCR.
 *
 * The original pages are kept untouched; an invisible text layer
 * (rendering mode 3) is appended per page at the OCR line positions, so the
 * scan looks identical but can be searched, selected and copied — including
 * Chinese/Japanese/Korean. No CJK font needs to be embedded (which would
 * cost megabytes of free CDN quota): the layer uses a glyphless Identity-H
 * CID font whose ToUnicode CMap maps every code back to the real character,
 * the same approach OCRmyPDF uses. Extraction/search rely on ToUnicode;
 * nothing is ever painted.
 */

export type OcrTextLine = {
  text: string;
  /** PDF points, origin top-left of the (unrotated) crop box. */
  x: number;
  y: number;
  width: number;
  height: number;
};

export type OcrPageText = { page: number; lines: OcrTextLine[] };

const hex4 = (n: number) => n.toString(16).padStart(4, "0").toUpperCase();

/** UTF-16 code units of a string (surrogates kept as separate codes). */
export function textCodes(text: string): number[] {
  const codes: number[] = [];
  for (let i = 0; i < text.length; i++) codes.push(text.charCodeAt(i));
  return codes;
}

/** Hex string operand for a Tj operator under Identity-H (2-byte codes). */
export function encodeTextHex(text: string): string {
  return textCodes(text).map(hex4).join("");
}

/** ToUnicode CMap mapping every used code back to itself (UTF-16BE). */
export function buildToUnicodeCMap(texts: string[]): string {
  const used = new Set<number>();
  for (const text of texts) for (const code of textCodes(text)) used.add(code);
  const codes = [...used].sort((a, b) => a - b);
  const chunks: string[] = [];
  for (let i = 0; i < codes.length; i += 100) {
    const slice = codes.slice(i, i + 100);
    chunks.push(
      `${slice.length} beginbfchar\n` +
        slice.map((c) => `<${hex4(c)}> <${hex4(c)}>`).join("\n") +
        `\nendbfchar`,
    );
  }
  return [
    "/CIDInit /ProcSet findresource begin",
    "12 dict begin",
    "begincmap",
    "/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def",
    "/CMapName /Adobe-Identity-UCS def",
    "/CMapType 2 def",
    "1 begincodespacerange",
    "<0000> <FFFF>",
    "endcodespacerange",
    ...chunks,
    "endcmap",
    "CMapName currentdict /CMap defineresource pop",
    "end",
    "end",
  ].join("\n");
}

const num = (n: number) => {
  const v = Math.round(n * 100) / 100;
  return Number.isFinite(v) ? String(v) : "0";
};

/**
 * Content-stream fragment painting one page's invisible text layer.
 * Coordinates arrive top-left-origin in points; PDF text space is
 * bottom-left, so y is flipped against the crop-box height and offset by
 * the crop-box origin. Horizontal scaling (Tz) stretches each line to its
 * OCR bounding-box width so selection geometry tracks the scan.
 */
export function pageTextLayerStream(
  lines: OcrTextLine[],
  crop: { x: number; y: number; width: number; height: number },
): string {
  const ops: string[] = ["q"];
  for (const line of lines) {
    const text = line.text.trim();
    if (!text) continue;
    const fontSize = Math.max(4, Math.min(72, line.height || 12));
    const glyphs = Math.max(1, textCodes(text).length);
    // DW is 1000, so unscaled advance = glyphs * fontSize.
    const tz = Math.max(5, Math.min(1000, ((line.width || glyphs * fontSize) / (glyphs * fontSize)) * 100));
    const x = crop.x + line.x;
    // Baseline sits ~80% down the line box.
    const y = crop.y + crop.height - line.y - fontSize * 0.8;
    ops.push(
      `BT /LXOCR ${num(fontSize)} Tf 3 Tr ${num(tz)} Tz 1 0 0 1 ${num(x)} ${num(y)} Tm <${encodeTextHex(text)}> Tj ET`,
    );
  }
  ops.push("Q");
  return ops.join("\n");
}

/**
 * Return a copy of `source` with an invisible, searchable text layer added
 * to every page present in `pages` (1-based). Pages without OCR lines are
 * left as-is. Throws if the PDF cannot be parsed (e.g. encrypted) so the
 * caller can fall back to TXT/Word honestly instead of faking a result.
 */
export async function buildSearchablePdf(
  source: File | Blob,
  pages: OcrPageText[],
): Promise<{ blob: Blob; layeredPages: number }> {
  const { PDFDocument, PDFName, PDFDict, PDFArray } = await import("pdf-lib");
  const bytes = new Uint8Array(await source.arrayBuffer());
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
  const ctx = doc.context;
  const byPage = new Map(pages.map((p) => [p.page, p.lines.filter((l) => l.text.trim())]));
  const allTexts = pages.flatMap((p) => p.lines.map((l) => l.text));
  if (!allTexts.some((t) => t.trim())) throw new Error("OCR_EMPTY");

  const toUnicodeRef = ctx.register(ctx.flateStream(buildToUnicodeCMap(allTexts)));
  const descriptorRef = ctx.register(
    ctx.obj({
      Type: "FontDescriptor",
      FontName: "LXOcrInvisible",
      Flags: 4,
      FontBBox: [0, -200, 1000, 900],
      Ascent: 800,
      Descent: -200,
      CapHeight: 700,
      StemV: 80,
      ItalicAngle: 0,
    }),
  );
  const cidFontRef = ctx.register(
    ctx.obj({
      Type: "Font",
      Subtype: "CIDFontType2",
      BaseFont: "LXOcrInvisible",
      CIDSystemInfo: { Registry: "Adobe", Ordering: "Identity", Supplement: 0 },
      FontDescriptor: descriptorRef,
      DW: 1000,
    }),
  );
  const fontRef = ctx.register(
    ctx.obj({
      Type: "Font",
      Subtype: "Type0",
      BaseFont: "LXOcrInvisible",
      Encoding: "Identity-H",
      DescendantFonts: [cidFontRef],
      ToUnicode: toUnicodeRef,
    }),
  );

  let layeredPages = 0;
  const pdfPages = doc.getPages();
  for (let i = 0; i < pdfPages.length; i++) {
    const lines = byPage.get(i + 1);
    if (!lines?.length) continue;
    const page = pdfPages[i];
    const crop = page.getCropBox();
    const streamRef = ctx.register(ctx.flateStream(pageTextLayerStream(lines, crop)));

    // Append to Contents (single stream or array), never replace artwork.
    const contents = page.node.get(PDFName.of("Contents"));
    const resolved = contents ? ctx.lookup(contents) : undefined;
    if (resolved instanceof PDFArray) {
      resolved.push(streamRef);
    } else if (resolved && contents) {
      const array = ctx.obj([]);
      array.push(contents);
      array.push(streamRef);
      page.node.set(PDFName.of("Contents"), ctx.register(array));
    } else {
      page.node.set(PDFName.of("Contents"), streamRef);
    }

    // Register the font in the page resources (inherited dicts are shared;
    // adding one extra font entry is harmless for sibling pages).
    let resources = page.node.Resources();
    if (!resources) {
      resources = ctx.obj({});
      page.node.set(PDFName.of("Resources"), resources);
    }
    let fonts = resources.lookupMaybe(PDFName.of("Font"), PDFDict);
    if (!fonts) {
      fonts = ctx.obj({});
      resources.set(PDFName.of("Font"), fonts);
    }
    fonts.set(PDFName.of("LXOCR"), fontRef);
    layeredPages++;
  }
  if (!layeredPages) throw new Error("OCR_EMPTY");
  const out = await doc.save();
  return {
    blob: new Blob([out.buffer as ArrayBuffer], { type: "application/pdf" }),
    layeredPages,
  };
}
