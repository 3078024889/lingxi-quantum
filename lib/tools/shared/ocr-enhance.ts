"use client";

/**
 * OCR quality layer on top of the pinned Tesseract.js runtime.
 * Everything runs in the browser: image pre-processing, CJK text cleanup,
 * line/confidence extraction, table reconstruction and scene field parsing.
 * (PaddleOCR ONNX was evaluated: det+rec models add ~15MB+ of downloads and
 * a second WASM runtime; with the free-quota/CDN budget the better trade-off
 * is strong pre-processing + post-processing around the existing engine,
 * whose language data is already cached on device.)
 */

export type OcrScene = "general" | "scan" | "id" | "invoice" | "plate" | "handwriting";

export type OcrLine = {
  text: string;
  confidence: number;
  bbox: { x0: number; y0: number; x1: number; y1: number } | null;
  page: number;
  lowWords: string[];
};

export type OcrWordToken = { text: string; x: number; y: number; width: number; height: number };

/** Tesseract page-segmentation mode per scene. */
export function scenePsm(scene: OcrScene): string {
  switch (scene) {
    case "scan": return "6";        // uniform block of text (scanned page)
    case "id": return "11";         // sparse text (card fields scattered)
    case "invoice": return "6";     // dense block, keeps table rows together
    case "plate": return "7";       // single text line
    case "handwriting": return "6";
    default: return "3";            // fully automatic
  }
}

const CJK = "\\u4e00-\\u9fff\\u3400-\\u4dbf\\uf900-\\ufaff\\u3040-\\u30ff\\uac00-\\ud7af";

/**
 * Clean raw OCR output: Tesseract inserts a space between most CJK glyphs
 * ("灵 犀 场"), uses half-width punctuation inside Chinese sentences and
 * breaks numbers/URLs. Fix those without touching Latin word spacing.
 */
export function cleanOcrText(raw: string): string {
  let text = String(raw || "").replace(/\r\n?/g, "\n");
  // Remove spaces between CJK characters and around CJK punctuation.
  text = text.replace(new RegExp(`([${CJK}])[ \\t]+(?=[${CJK}])`, "g"), "$1");
  text = text.replace(new RegExp(`([${CJK}])\\s+([，。；：！？、）】》」』])`, "g"), "$1$2");
  text = text.replace(new RegExp(`([（【《「『])\\s+([${CJK}])`, "g"), "$1$2");
  // Half-width punctuation inside a CJK sentence -> full-width.
  text = text.replace(new RegExp(`([${CJK}]),`, "g"), "$1，");
  text = text.replace(new RegExp(`([${CJK}]);`, "g"), "$1；");
  text = text.replace(new RegExp(`([${CJK}]):(?!\\d)`, "g"), "$1：");
  text = text.replace(new RegExp(`([${CJK}])\\?`, "g"), "$1？");
  text = text.replace(new RegExp(`([${CJK}])!`, "g"), "$1！");
  text = text.replace(new RegExp(`([${CJK}])\\.([${CJK}])`, "g"), "$1。$2");
  text = text.replace(new RegExp(`([${CJK}])\\(`, "g"), "$1（");
  text = text.replace(new RegExp(`\\)([${CJK}])`, "g"), "）$1");
  // Numbers, money, dates, phone-like strings: drop OCR-inserted spaces.
  text = text.replace(/(\d)[ \t]*([.,])[ \t]+(\d)/g, "$1$2$3");
  text = text.replace(/(\d)[ \t]+([.,])(\d)/g, "$1$2$3");
  text = text.replace(/([¥￥$€£])\s+(\d)/g, "$1$2");
  text = text.replace(/(\d)\s+(%|％)/g, "$1$2");
  text = text.replace(/([：，。；！？])[ \t]+/g, "$1");
  text = text.replace(/(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/g, "$1年$2月$3日");
  text = text.replace(/(\d)\s*[-–]\s*(\d)/g, "$1-$2");
  // URLs / emails.
  text = text.replace(/(https?:\/\/|www\.)\s+/gi, "$1");
  text = text.replace(/([\w.+-])\s*@\s*([\w-]+\.)/g, "$1@$2");
  // CJK next to Latin/digits reads better without the OCR space.
  text = text.replace(new RegExp(`([${CJK}])[ \\t]+([A-Za-z0-9])`, "g"), "$1$2");
  text = text.replace(new RegExp(`([A-Za-z0-9])[ \\t]+([${CJK}])`, "g"), "$1$2");
  // Collapse runs of spaces/tabs and excess blank lines.
  text = text.replace(/[ \t]{2,}/g, " ").replace(/[ \t]+$/gm, "");
  text = text.replace(/\n{3,}/g, "\n\n");
  return text.trim();
}

type RawWord = { text?: string; confidence?: number; bbox?: { x0: number; y0: number; x1: number; y1: number } };
type RawLine = { text?: string; confidence?: number; bbox?: RawWord["bbox"]; words?: RawWord[] };
type RawBlock = { paragraphs?: Array<{ lines?: RawLine[] }> };

/** Flatten Tesseract blocks into cleaned lines with confidence + bbox. */
export function extractOcrLines(blocks: RawBlock[] | null | undefined, page: number, scaleBack = 1): OcrLine[] {
  const out: OcrLine[] = [];
  for (const block of blocks || []) {
    for (const paragraph of block.paragraphs || []) {
      for (const line of paragraph.lines || []) {
        const text = cleanOcrText(line.text || "");
        if (!text) continue;
        const words = line.words || [];
        const confidence = typeof line.confidence === "number"
          ? line.confidence
          : words.length ? words.reduce((s, w) => s + (w.confidence || 0), 0) / words.length : 0;
        const lowWords = words.filter(w => (w.confidence ?? 100) < 55 && (w.text || "").trim())
          .map(w => cleanOcrText(w.text || "")).filter(Boolean);
        const b = line.bbox;
        out.push({
          text,
          confidence: Math.round(confidence),
          bbox: b ? { x0: b.x0 * scaleBack, y0: b.y0 * scaleBack, x1: b.x1 * scaleBack, y1: b.y1 * scaleBack } : null,
          page,
          lowWords,
        });
      }
    }
  }
  return out;
}

/** Word tokens in PDF-style coordinates (y up) for the shared XLSX builder. */
export function extractWordTokens(blocks: RawBlock[] | null | undefined, scaleBack = 1): OcrWordToken[] {
  const out: OcrWordToken[] = [];
  for (const block of blocks || []) for (const paragraph of block.paragraphs || [])
    for (const line of paragraph.lines || []) for (const word of line.words || []) {
      const text = cleanOcrText(word.text || "");
      const b = word.bbox;
      if (!text || !b) continue;
      out.push({
        text,
        x: b.x0 * scaleBack,
        y: -b.y0 * scaleBack,
        width: Math.max(1, (b.x1 - b.x0) * scaleBack),
        height: Math.max(6, (b.y1 - b.y0) * scaleBack),
      });
    }
  return out;
}

/**
 * Reconstruct a Markdown table when lines form a stable multi-column grid.
 * Returns null when the structure is not convincing (never fabricate).
 */
export function linesToMarkdownTable(lines: OcrLine[]): string | null {
  const rows = lines.filter(l => l.bbox).map(l => ({
    y: (l.bbox!.y0 + l.bbox!.y1) / 2,
    height: Math.max(8, l.bbox!.y1 - l.bbox!.y0),
    cells: l.text.split(/\s{2,}|\t|\|/).map(s => s.trim()).filter(Boolean),
  })).filter(r => r.cells.length >= 2);
  if (rows.length < 2) return null;
  const counts = new Map<number, number>();
  for (const r of rows) counts.set(r.cells.length, (counts.get(r.cells.length) || 0) + 1);
  const [cols, hits] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  if (cols < 2 || hits < 2 || hits < rows.length * 0.6) return null;
  const good = rows.filter(r => r.cells.length === cols);
  const esc = (s: string) => s.replace(/\|/g, "\\|");
  const head = `| ${good[0].cells.map(esc).join(" | ")} |`;
  const sep = `| ${Array(cols).fill("---").join(" | ")} |`;
  const body = good.slice(1).map(r => `| ${r.cells.map(esc).join(" | ")} |`);
  return [head, sep, ...body].join("\n");
}

/** Scene field extraction (best-effort, labelled as such in the UI). */
export function extractSceneFields(scene: OcrScene, text: string): Array<[string, string]> {
  const fields: Array<[string, string]> = [];
  const grab = (label: string, re: RegExp) => {
    const m = text.match(re);
    if (m) fields.push([label, (m[1] || m[0]).trim()]);
  };
  if (scene === "id") {
    grab("姓名", /姓名[:：]?\s*([^\s，。]{2,8})/);
    grab("性别", /性别[:：]?\s*([男女])/);
    grab("民族", /民族[:：]?\s*([^\s，。]{1,6}族)/);
    grab("出生", /出生[:：]?\s*(\d{4}年\d{1,2}月\d{1,2}日)/);
    grab("公民身份号码", /(\d{17}[\dXx])/);
    grab("住址", /住址[:：]?\s*(.+)/);
  } else if (scene === "invoice") {
    grab("发票号码", /发票号码[:：]?\s*(\d{8,20})/);
    grab("开票日期", /开票日期[:：]?\s*(\d{4}年\d{1,2}月\d{1,2}日|\d{4}[-/]\d{1,2}[-/]\d{1,2})/);
    grab("价税合计", /价税合计[^¥￥\d]*[¥￥]?\s*([\d,]+\.\d{2})/);
    grab("税额", /税额[^¥￥\d]*[¥￥]?\s*([\d,]+\.\d{2})/);
    grab("销售方", /销售方(?:名称)?[:：]?\s*(.+)/);
    grab("购买方", /购买方(?:名称)?[:：]?\s*(.+)/);
  } else if (scene === "plate") {
    grab("车牌号", /([京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼使领][A-Z][A-Z0-9]{4,6})/);
  }
  return fields;
}

export type PreparedImage = { blob: Blob; width: number; height: number; scaleBack: number };

/**
 * Pre-process for Tesseract: upscale small images (biggest accuracy win for
 * screenshots/titles), grayscale + percentile contrast stretch, mild
 * sharpening; Otsu binarization only for scan mode. Large photos are capped
 * so a 30MB image cannot blow up memory.
 */
export async function prepareOcrImage(source: Blob, scene: OcrScene): Promise<PreparedImage> {
  const bitmap = await createImageBitmap(source);
  try {
    const maxSide = 3200;
    let scale = 1;
    if (bitmap.width < 1600) scale = Math.min(3, 2000 / Math.max(1, bitmap.width));
    if (Math.max(bitmap.width, bitmap.height) * scale > maxSide) {
      scale = maxSide / Math.max(bitmap.width, bitmap.height);
    }
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("OCR_CANVAS");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);

    const img = ctx.getImageData(0, 0, width, height);
    const d = img.data;
    const hist = new Uint32Array(256);
    const gray = new Uint8ClampedArray(width * height);
    for (let i = 0, p = 0; i < d.length; i += 4, p++) {
      const g = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
      gray[p] = g; hist[g]++;
    }
    // Percentile contrast stretch (ignore darkest/brightest 0.5%).
    const total = width * height, cut = total * 0.005;
    let lo = 0, hi = 255, acc = 0;
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > cut) { lo = v; break; } }
    acc = 0;
    for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > cut) { hi = v; break; } }
    const range = Math.max(1, hi - lo);

    let threshold = -1;
    if (scene === "scan" || scene === "plate") {
      // Otsu threshold for clean binarization of scans / plates.
      let sum = 0;
      for (let v = 0; v < 256; v++) sum += v * hist[v];
      let sumB = 0, wB = 0, best = -1;
      for (let v = 0; v < 256; v++) {
        wB += hist[v];
        if (!wB) continue;
        const wF = total - wB;
        if (!wF) break;
        sumB += v * hist[v];
        const mB = sumB / wB, mF = (sum - sumB) / wF;
        const between = wB * wF * (mB - mF) * (mB - mF);
        if (between > best) { best = between; threshold = v; }
      }
    }

    for (let i = 0, p = 0; i < d.length; i += 4, p++) {
      let g = Math.min(255, Math.max(0, ((gray[p] - lo) / range) * 255));
      if (threshold >= 0) g = gray[p] > threshold ? 255 : 0;
      d[i] = d[i + 1] = d[i + 2] = g;
      d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);

    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(b => (b ? resolve(b) : reject(new Error("OCR_CANVAS"))), "image/png"));
    canvas.width = canvas.height = 1;
    return { blob, width: bitmap.width, height: bitmap.height, scaleBack: 1 / scale };
  } finally {
    bitmap.close?.();
  }
}
