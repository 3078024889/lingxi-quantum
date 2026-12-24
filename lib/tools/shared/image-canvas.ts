import { replaceExt } from "./download";
import {validateStaticBatchImage} from './batch-image-client';

export async function loadImageBitmap(file: File): Promise<ImageBitmap> {
  return createImageBitmap(file);
}

export function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("toBlob failed"))),
      type,
      quality,
    );
  });
}

export async function drawFileToCanvas(
  file: File,
  opts?: { maxWidth?: number; maxHeight?: number; width?: number; height?: number; background?: "white" | "transparent" },
): Promise<{ canvas: HTMLCanvasElement; width: number; height: number;sourceWidth:number;sourceHeight:number }> {
  const bmp = await loadImageBitmap(file);
  const sourceWidth=bmp.width,sourceHeight=bmp.height;
  let w = opts?.width ?? bmp.width;
  let h = opts?.height ?? bmp.height;

  if (opts?.maxWidth || opts?.maxHeight) {
    const mw = opts.maxWidth ?? w;
    const mh = opts.maxHeight ?? h;
    const scale = Math.min(1, mw / w, mh / h);
    w = Math.max(1, Math.round(w * scale));
    h = Math.max(1, Math.round(h * scale));
  }

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2d context unavailable");
  // Document/JPEG callers retain white; alpha-capable outputs opt into transparency.
  if (opts?.background !== "transparent") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  return { canvas, width: w, height: h,sourceWidth,sourceHeight };
}

export async function convertImage(
  file: File,
  target: "image/jpeg" | "image/png" | "image/webp",
  quality = 0.92,
): Promise<{ blob: Blob; name: string; width: number; height: number }> {
  const { canvas, width, height } = await drawFileToCanvas(file,{background:target==="image/jpeg"?"white":"transparent"});
  const blob = await canvasToBlob(canvas, target, target === "image/png" ? undefined : quality);
  // Canvas falls back to PNG when an encoder is unavailable. Never attach a
  // different extension to those bytes or present it as the requested format.
  if (blob.type !== target) throw new Error("IMAGE_OUTPUT_FORMAT_UNSUPPORTED");
  const ext = target === "image/jpeg" ? "jpg" : target === "image/png" ? "png" : "webp";
  return { blob, name: replaceExt(file.name, ext), width, height };
}

export async function resizeImage(
  file: File,
  width: number,
  height: number,
  keepAspect: boolean,
  target: "image/jpeg" | "image/png" = "image/jpeg",
  quality = 0.92,
): Promise<{ blob: Blob; name: string; width: number; height: number }> {
  const bmp = await loadImageBitmap(file);
  let w = width;
  let h = height;
  if (keepAspect) {
    const scale = Math.min(width / bmp.width, height / bmp.height);
    w = Math.max(1, Math.round(bmp.width * scale));
    h = Math.max(1, Math.round(bmp.height * scale));
  }
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2d context unavailable");
  if (target === "image/jpeg") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  const blob = await canvasToBlob(canvas, target, target === "image/png" ? undefined : quality);
  const ext = target === "image/jpeg" ? "jpg" : "png";
  return { blob, name: replaceExt(file.name, ext), width: w, height: h };
}

export type CompressQualityMode = "smart" | "quality" | "size";
export type CompressFormat = "image/jpeg" | "image/png" | "image/webp";

/**
 * Iteratively approach targetBytes without exceeding it.
 * Options: output format (default JPEG), dimension cap via maxDimension,
 * an explicit output width cap (maxWidth) or relative scale (0-1), and a
 * quality mode trading fidelity against dimensions. PNG is lossless, so for
 * PNG the target is approached by shrinking dimensions only.
 */
export async function compressImageToTarget(
  file: File,
  targetBytes: number,
  opts?: {
    minQuality?: number;
    maxDimension?: number;
    format?: CompressFormat;
    maxWidth?: number;
    scale?: number;
    qualityMode?: CompressQualityMode;
    nameSuffix?: string;
  },
): Promise<{ blob: Blob; name: string; width: number; height: number; sourceWidth: number; sourceHeight: number; quality: number; rounds: number }> {
  const mode = opts?.qualityMode ?? "smart";
  const minQ = opts?.minQuality ?? (mode === "quality" ? 0.55 : mode === "size" ? 0.25 : 0.35);
  const maxDim = opts?.maxDimension ?? 4096;
  const format: CompressFormat = opts?.format ?? "image/jpeg";
  const ext = format === "image/jpeg" ? "jpg" : format === "image/png" ? "png" : "webp";
  const suffix = opts?.nameSuffix ?? "";
  const outName = () => {
    const base = replaceExt(file.name, ext);
    if (!suffix) return base;
    const dot = base.lastIndexOf(".");
    return dot > 0 ? `${base.slice(0, dot)}${suffix}${base.slice(dot)}` : `${base}${suffix}`;
  };
  if(!Number.isSafeInteger(targetBytes)||targetBytes<1||!Number.isFinite(minQ)||minQ<=0||minQ>.95||!Number.isSafeInteger(maxDim)||maxDim<1||maxDim>16384)throw Error('IMAGE_TARGET_INVALID');
  if(opts?.scale!==undefined&&(!Number.isFinite(opts.scale)||opts.scale<=0||opts.scale>1))throw Error('IMAGE_TARGET_INVALID');
  if(opts?.maxWidth!==undefined&&(!Number.isSafeInteger(opts.maxWidth)||opts.maxWidth<1))throw Error('IMAGE_TARGET_INVALID');
  if(['image/png','image/jpeg','image/webp'].includes(file.type))await validateStaticBatchImage(file);
  const background = format === "image/jpeg" ? "white" : "transparent";
  let { canvas, width, height, sourceWidth, sourceHeight } = await drawFileToCanvas(file, { maxWidth: maxDim, maxHeight: maxDim, background });
  // Apply the user's explicit size choice before searching quality.
  const sizeCap = Math.min(
    opts?.maxWidth && width > opts.maxWidth ? opts.maxWidth / width : 1,
    opts?.scale ?? 1,
  );
  if (sizeCap < 1) {
    width = Math.max(1, Math.round(width * sizeCap));
    height = Math.max(1, Math.round(height * sizeCap));
    const next = document.createElement("canvas");
    next.width = width; next.height = height;
    const ctx = next.getContext("2d");
    if (!ctx) throw new Error("2d context unavailable");
    if (background === "white") { ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, width, height); }
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(canvas, 0, 0, width, height);
    canvas = next;
  }
  const untouched = sizeCap >= 1 && sourceWidth <= maxDim && sourceHeight <= maxDim;
  if (untouched && file.size <= targetBytes && file.type === format) {
    await validateStaticBatchImage(file);
    return { blob: file, name: outName(), width: sourceWidth, height: sourceHeight, sourceWidth, sourceHeight, quality: 1, rounds: 0 };
  }
  const sourceCanvas = canvas;
  const startWidth = width, startHeight = height;
  let rounds = 0;
  let best: Blob | null = null;
  let bestQ = minQ;
  let bestWidth = width, bestHeight = height;

  const encode = async (c: HTMLCanvasElement, q: number) => {
    const blob = await canvasToBlob(c, format, format === "image/png" ? undefined : q);
    // Canvas falls back to PNG when an encoder is unavailable; never label
    // those bytes as the requested format.
    if (blob.type !== format) throw new Error("IMAGE_OUTPUT_FORMAT_UNSUPPORTED");
    return blob;
  };
  const scaledCanvas = (w: number, h: number) => {
    const next = document.createElement("canvas");
    next.width = w; next.height = h;
    const ctx = next.getContext("2d");
    if (!ctx) return null;
    if (background === "white") { ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, w, h); }
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sourceCanvas, 0, 0, w, h);
    return next;
  };

  // Dimension ladder: quality mode shrinks sooner to protect fidelity,
  // size mode squeezes quality first and keeps dimensions longer.
  const ladder = mode === "quality"
    ? [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.42, 0.35, 0.28, 0.22, 0.16]
    : [1, 0.92, 0.85, 0.78, 0.7, 0.62, 0.55, 0.47, 0.4, 0.33, 0.26, 0.2, 0.15];
  for (const factor of ladder) {
    if (rounds >= 90) break;
    const w = Math.max(1, Math.round(startWidth * factor));
    const h = Math.max(1, Math.round(startHeight * factor));
    if (factor < 1 && Math.min(w, h) < 96) break;
    const c = factor === 1 ? sourceCanvas : scaledCanvas(w, h);
    if (!c) break;
    if (format === "image/png") {
      rounds++;
      const blob = await encode(c, 1);
      if (blob.size <= targetBytes) { best = blob; bestQ = 1; bestWidth = w; bestHeight = h; break; }
      continue;
    }
    let lo = minQ, hi = 0.95, found: Blob | null = null, foundQ = minQ;
    for (let i = 0; i < 7; i++) {
      rounds++;
      const q = i === 0 ? 0.92 : (lo + hi) / 2;
      const blob = await encode(c, q);
      if (blob.size <= targetBytes) { found = blob; foundQ = q; lo = q; } else { hi = q; }
    }
    if (found) { best = found; bestQ = foundQ; bestWidth = w; bestHeight = h; break; }
  }

  if (!best) throw Error('IMAGE_TARGET_UNREACHED');
  return {
    blob: best,
    name: outName(),
    width: bestWidth,
    height: bestHeight,
    sourceWidth,
    sourceHeight,
    quality: bestQ,
    rounds,
  };
}

/** Re-encode via canvas to strip EXIF/metadata. */
export async function stripImageMetadata(file: File): Promise<{ blob: Blob; name: string }> {
  const isPng = file.type === "image/png" || file.name.toLowerCase().endsWith(".png");
  const isWebp = file.type === "image/webp" || file.name.toLowerCase().endsWith(".webp");
  const target=isPng?"image/png":isWebp?"image/webp":"image/jpeg";
  const { canvas } = await drawFileToCanvas(file,{background:target==="image/jpeg"?"white":"transparent"});
  const blob = await canvasToBlob(canvas,target,isPng?undefined:isWebp?1:0.95);
  return { blob, name: replaceExt(file.name,isPng?"png":isWebp?"webp":"jpg") };
}
