/* Unified image format conversion core (browser-local, zero upload).
   Input:  JPG/PNG/WebP/AVIF/BMP/GIF/TIFF/HEIC/HEIF/SVG/ICO/JFIF
   Output: JPG/PNG/WebP/AVIF(canvas permitting)/BMP(manual encoder)
   GIF/TIFF/HEIC are input-only: browsers ship no encoder for them. */

export type ImageFormatId =
  | "jpeg" | "png" | "webp" | "avif" | "bmp" | "gif"
  | "tiff" | "heic" | "heif" | "svg" | "ico" | "unknown";

export type OutputFormatId = "jpeg" | "png" | "webp" | "avif" | "bmp";

export const OUTPUT_FORMATS: { id: OutputFormatId; label: string; ext: string; mime: string; alpha: boolean; lossy: boolean }[] = [
  { id: "jpeg", label: "JPG", ext: "jpg", mime: "image/jpeg", alpha: false, lossy: true },
  { id: "png", label: "PNG", ext: "png", mime: "image/png", alpha: true, lossy: false },
  { id: "webp", label: "WebP", ext: "webp", mime: "image/webp", alpha: true, lossy: true },
  { id: "avif", label: "AVIF", ext: "avif", mime: "image/avif", alpha: true, lossy: true },
  { id: "bmp", label: "BMP", ext: "bmp", mime: "image/bmp", alpha: false, lossy: false },
];

export const FORMAT_LABEL: Record<ImageFormatId, string> = {
  jpeg: "JPG", png: "PNG", webp: "WebP", avif: "AVIF", bmp: "BMP", gif: "GIF",
  tiff: "TIFF", heic: "HEIC", heif: "HEIF", svg: "SVG", ico: "ICO", unknown: "?",
};

/** Detect the real format from magic bytes; extension is only a fallback.
 *  A renamed file (e.g. photo.png that is really JPEG) is reported honestly. */
export async function detectImageFormat(file: File): Promise<ImageFormatId> {
  const head = new Uint8Array(await file.slice(0, 32).arrayBuffer());
  const ascii = (from: number, len: number) => String.fromCharCode(...head.slice(from, from + len));
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "jpeg";
  if (head[0] === 0x89 && ascii(1, 3) === "PNG") return "png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") return "webp";
  if (ascii(0, 3) === "GIF") return "gif";
  if (ascii(0, 2) === "BM") return "bmp";
  if ((head[0] === 0x49 && head[1] === 0x49 && head[2] === 0x2a && head[3] === 0x00) ||
      (head[0] === 0x4d && head[1] === 0x4d && head[2] === 0x00 && head[3] === 0x2a)) return "tiff";
  if (head[0] === 0x00 && head[1] === 0x00 && (head[2] === 0x01 || head[2] === 0x02) && head[3] === 0x00) return "ico";
  if (ascii(4, 4) === "ftyp") {
    const brand = ascii(8, 4);
    if (brand.startsWith("avif") || brand.startsWith("avis")) return "avif";
    if (["heic", "heix", "hevc", "hevx", "heim", "heis"].includes(brand)) return "heic";
    if (["mif1", "mif2", "msf1", "heif"].includes(brand)) return "heif";
  }
  const text = new TextDecoder().decode(head).trimStart().toLowerCase();
  if (text.startsWith("<svg") || text.startsWith("<?xml")) return "svg";
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  const byExt: Record<string, ImageFormatId> = {
    jpg: "jpeg", jpeg: "jpeg", jfif: "jpeg", png: "png", webp: "webp", avif: "avif",
    bmp: "bmp", gif: "gif", tif: "tiff", tiff: "tiff", heic: "heic", heif: "heif",
    svg: "svg", ico: "ico",
  };
  return byExt[ext] ?? "unknown";
}

/* ---------- TIFF decoder (baseline: uncompressed / PackBits / LZW,
   8/16-bit gray, RGB, RGBA, palette; strips; horizontal predictor) ---------- */
function decodePackBits(data: Uint8Array): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < data.length;) {
    const n = (data[i++] << 24) >> 24;
    if (n >= 0) { for (let k = 0; k <= n && i < data.length; k++) out.push(data[i++]); }
    else if (n !== -128) { const b = data[i++]; for (let k = 0; k < 1 - n; k++) out.push(b); }
  }
  return new Uint8Array(out);
}

function decodeTiffLzw(data: Uint8Array): Uint8Array {
  const out: number[] = [];
  let bitPos = 0;
  const read = (bits: number) => {
    let v = 0;
    for (let k = 0; k < bits; k++) {
      const byte = data[bitPos >> 3] ?? 0;
      v = (v << 1) | ((byte >> (7 - (bitPos & 7))) & 1);
      bitPos++;
    }
    return v;
  };
  let table: number[][] = [];
  const reset = () => { table = Array.from({ length: 258 }, (_, i) => [i]); };
  reset();
  let codeBits = 9, prev: number[] | null = null;
  while (bitPos + codeBits <= data.length * 8) {
    const code = read(codeBits);
    if (code === 256) { reset(); codeBits = 9; prev = null; continue; }
    if (code === 257) break;
    const entry = table[code] ?? (prev ? [...prev, prev[0]] : []);
    out.push(...entry);
    if (prev) {
      table.push([...prev, entry[0]]);
      if (table.length + 1 >= (1 << codeBits) && codeBits < 12) codeBits++;
    }
    prev = entry;
  }
  return new Uint8Array(out);
}

export async function decodeTiff(file: File): Promise<ImageData> {
  const buf = new DataView(await file.arrayBuffer());
  const bytes = new Uint8Array(buf.buffer);
  const le = bytes[0] === 0x49;
  const u16 = (o: number) => buf.getUint16(o, le);
  const u32 = (o: number) => buf.getUint32(o, le);
  const ifd = u32(4);
  const count = u16(ifd);
  const tags = new Map<number, number[]>();
  for (let i = 0; i < count; i++) {
    const o = ifd + 2 + i * 12;
    const tag = u16(o), type = u16(o + 2), n = u32(o + 4);
    const size = type === 3 ? 2 : type === 4 ? 4 : 1;
    const base = n * size <= 4 ? o + 8 : u32(o + 8);
    const vals: number[] = [];
    for (let k = 0; k < n; k++) vals.push(type === 3 ? u16(base + k * 2) : type === 4 ? u32(base + k * 4) : bytes[base + k]);
    tags.set(tag, vals);
  }
  const get = (tag: number, dflt: number) => tags.get(tag)?.[0] ?? dflt;
  const width = get(256, 0), height = get(257, 0);
  if (!width || !height || width * height > 200_000_000) throw new Error("TIFF_UNSUPPORTED");
  const bits = tags.get(258) ?? [8];
  const compression = get(259, 1);
  const photometric = get(262, 2);
  const stripOffsets = tags.get(273) ?? [];
  const samples = get(277, 3);
  const rowsPerStrip = get(278, height);
  const stripBytes = tags.get(279) ?? [];
  const predictor = get(317, 1);
  const palette = tags.get(320);
  if (![1, 5, 32773].includes(compression) || ![1, 8, 16].includes(bits[0])) throw new Error("TIFF_UNSUPPORTED");

  const raw = new Uint8Array(width * height * samples * (bits[0] === 16 ? 2 : 1));
  let written = 0;
  stripOffsets.forEach((off, idx) => {
    const slice = bytes.slice(off, off + (stripBytes[idx] ?? bytes.length - off));
    const decoded = compression === 32773 ? decodePackBits(slice) : compression === 5 ? decodeTiffLzw(slice) : slice;
    const rows = Math.min(rowsPerStrip, height - idx * rowsPerStrip);
    const need = Math.min(decoded.length, width * rows * samples * (bits[0] === 16 ? 2 : 1));
    raw.set(decoded.subarray(0, need), written);
    written += need;
  });

  const img = new ImageData(width, height);
  const px = img.data;
  const sampleAt = (i: number) => bits[0] === 16 ? (le ? raw[i * 2 + 1] : raw[i * 2]) : raw[i];
  for (let p = 0; p < width * height; p++) {
    const o = p * 4;
    if (photometric === 3 && palette) {
      const idx = sampleAt(p) * 3;
      px[o] = (palette[idx] ?? 0) >> 8; px[o + 1] = (palette[idx + 1] ?? 0) >> 8; px[o + 2] = (palette[idx + 2] ?? 0) >> 8; px[o + 3] = 255;
    } else if (samples === 1) {
      let v = sampleAt(p);
      if (photometric === 0) v = 255 - v;
      px[o] = px[o + 1] = px[o + 2] = v; px[o + 3] = 255;
    } else {
      px[o] = sampleAt(p * samples); px[o + 1] = sampleAt(p * samples + 1); px[o + 2] = sampleAt(p * samples + 2);
      px[o + 3] = samples >= 4 ? sampleAt(p * samples + 3) : 255;
    }
    if (predictor === 2 && p % width > 0 && samples >= 3) {
      px[o] = (px[o] + px[o - 4]) & 255; px[o + 1] = (px[o + 1] + px[o - 3]) & 255; px[o + 2] = (px[o + 2] + px[o - 2]) & 255;
    }
  }
  return img;
}

/* ---------- BMP encoder (24-bit, bottom-up) ---------- */
export function encodeBmp(img: ImageData): Blob {
  const { width, height, data } = img;
  const rowSize = Math.ceil((width * 3) / 4) * 4;
  const fileSize = 54 + rowSize * height;
  const buf = new ArrayBuffer(fileSize);
  const v = new DataView(buf);
  const u8 = new Uint8Array(buf);
  u8[0] = 0x42; u8[1] = 0x4d;
  v.setUint32(2, fileSize, true); v.setUint32(10, 54, true); v.setUint32(14, 40, true);
  v.setInt32(18, width, true); v.setInt32(22, height, true);
  v.setUint16(26, 1, true); v.setUint16(28, 24, true);
  v.setUint32(34, rowSize * height, true);
  for (let y = 0; y < height; y++) {
    const srcRow = (height - 1 - y) * width * 4;
    let dst = 54 + y * rowSize;
    for (let x = 0; x < width; x++) {
      const s = srcRow + x * 4;
      u8[dst++] = data[s + 2]; u8[dst++] = data[s + 1]; u8[dst++] = data[s];
    }
  }
  return new Blob([buf], { type: "image/bmp" });
}

/* ---------- decode any input to a canvas ---------- */
export async function decodeToCanvas(file: File, format: ImageFormatId): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  if (format === "tiff") {
    const img = await decodeTiff(file);
    canvas.width = img.width; canvas.height = img.height;
    canvas.getContext("2d")!.putImageData(img, 0, 0);
    return canvas;
  }
  let blob: Blob = file;
  if (format === "heic" || format === "heif") {
    const heic2any = (await import("heic2any")).default;
    const r = await heic2any({ blob: file, toType: "image/png" });
    blob = (Array.isArray(r) ? r[0] : r) as Blob;
  }
  try {
    const bmp = await createImageBitmap(blob);
    canvas.width = bmp.width; canvas.height = bmp.height;
    canvas.getContext("2d")!.drawImage(bmp, 0, 0);
    bmp.close?.();
    return canvas;
  } catch {
    const url = URL.createObjectURL(blob);
    try {
      const image = new Image();
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error("IMAGE_DECODE_UNSUPPORTED"));
        image.src = url;
      });
      canvas.width = image.naturalWidth || 1024;
      canvas.height = image.naturalHeight || 1024;
      canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas;
    } finally { URL.revokeObjectURL(url); }
  }
}

export type ConvertOptions = {
  output: OutputFormatId;
  quality: number;          // 0.4–1, lossy formats only
  scalePercent: number;     // 10–200
  maxWidth: number;         // 0 = no limit
  background: string;       // "transparent" or a CSS color for alpha flattening
};

export type ConvertResult = {
  blob: Blob; width: number; height: number;
  sourceWidth: number; sourceHeight: number;
};

export async function convertImageFormat(file: File, format: ImageFormatId, opts: ConvertOptions): Promise<ConvertResult> {
  const src = await decodeToCanvas(file, format);
  const sourceWidth = src.width, sourceHeight = src.height;
  let w = Math.max(1, Math.round(sourceWidth * opts.scalePercent / 100));
  let h = Math.max(1, Math.round(sourceHeight * opts.scalePercent / 100));
  if (opts.maxWidth > 0 && w > opts.maxWidth) {
    h = Math.max(1, Math.round(h * opts.maxWidth / w));
    w = opts.maxWidth;
  }
  const meta = OUTPUT_FORMATS.find(f => f.id === opts.output)!;
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  const flatten = !meta.alpha || opts.background !== "transparent";
  if (flatten) {
    ctx.fillStyle = opts.background === "transparent" ? "#ffffff" : opts.background;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(src, 0, 0, w, h);

  if (opts.output === "bmp") {
    return { blob: encodeBmp(ctx.getImageData(0, 0, w, h)), width: w, height: h, sourceWidth, sourceHeight };
  }
  const blob = await new Promise<Blob | null>(resolve =>
    canvas.toBlob(resolve, meta.mime, meta.lossy ? opts.quality : undefined));
  // Canvas silently falls back to PNG when an encoder is missing (e.g. AVIF
  // outside Chromium). Never ship bytes whose extension lies about the format.
  if (!blob || blob.type !== meta.mime) throw new Error("IMAGE_OUTPUT_FORMAT_UNSUPPORTED");
  return { blob, width: w, height: h, sourceWidth, sourceHeight };
}

/** Sensible default output: photos to JPG, transparency-capable to PNG,
 *  everything else keeps a widely-supported target. */
export function suggestOutput(format: ImageFormatId): OutputFormatId {
  if (format === "png" || format === "gif" || format === "svg" || format === "ico") return "png";
  if (format === "webp" || format === "avif") return "jpeg";
  return "jpeg";
}
