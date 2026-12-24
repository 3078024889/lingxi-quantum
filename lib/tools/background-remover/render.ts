"use client";

import type { AlphaMask } from "./segment";

/**
 * Compositing for the background remover: mask upscale + feather, brush
 * restore/erase strokes, background fill (transparent / color / gradient /
 * image), soft shadow, subject-centered crop and output sizing.
 * Everything runs on canvas in the browser; the source file never uploads.
 */

export type BrushStroke = {
  mode: "restore" | "erase";
  size: number; // diameter as fraction of image width
  points: { x: number; y: number }[]; // normalized 0..1
};

export type BackgroundSpec =
  | { kind: "transparent" }
  | { kind: "color"; color: string }
  | { kind: "gradient"; from: string; to: string }
  | { kind: "image"; image: ImageBitmap };

export type RenderOptions = {
  background: BackgroundSpec;
  feather: number; // 0..10 px at output scale
  shadow: number; // 0 = off, 0..1 strength
  centerCrop: boolean;
  maxSide: number; // 0 = original size
  square: boolean; // pad/crop to 1:1 (product listings)
};

export const DEFAULT_RENDER: RenderOptions = {
  background: { kind: "transparent" },
  feather: 1,
  shadow: 0,
  centerCrop: false,
  maxSide: 0,
  square: false,
};

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

/** Upscale the low-res alpha mask to image size with bilinear smoothing. */
export function maskToCanvas(mask: AlphaMask, width: number, height: number, feather: number): HTMLCanvasElement {
  const small = makeCanvas(mask.width, mask.height);
  const sctx = small.getContext("2d");
  if (!sctx) throw new Error("BG_RENDER_FAILED");
  const img = sctx.createImageData(mask.width, mask.height);
  for (let i = 0; i < mask.data.length; i++) {
    const a = Math.round(Math.min(1, Math.max(0, mask.data[i])) * 255);
    img.data[i * 4] = 255;
    img.data[i * 4 + 1] = 255;
    img.data[i * 4 + 2] = 255;
    img.data[i * 4 + 3] = a;
  }
  sctx.putImageData(img, 0, 0);
  const out = makeCanvas(width, height);
  const ctx = out.getContext("2d");
  if (!ctx) throw new Error("BG_RENDER_FAILED");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  if (feather > 0) ctx.filter = `blur(${feather}px)`;
  ctx.drawImage(small, 0, 0, width, height);
  return out;
}

/** Apply restore (paint alpha back) / erase (paint alpha away) strokes. */
export function applyStrokes(alphaCanvas: HTMLCanvasElement, strokes: BrushStroke[]): HTMLCanvasElement {
  if (!strokes.length) return alphaCanvas;
  const { width, height } = alphaCanvas;
  const ctx = alphaCanvas.getContext("2d");
  if (!ctx) return alphaCanvas;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const stroke of strokes) {
    if (!stroke.points.length) continue;
    ctx.globalCompositeOperation = stroke.mode === "restore" ? "source-over" : "destination-out";
    ctx.strokeStyle = "rgba(255,255,255,1)";
    ctx.fillStyle = "rgba(255,255,255,1)";
    ctx.lineWidth = Math.max(1, stroke.size * width);
    ctx.beginPath();
    stroke.points.forEach((p, i) => {
      const x = p.x * width;
      const y = p.y * height;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    if (stroke.points.length === 1) {
      const p = stroke.points[0];
      ctx.arc(p.x * width, p.y * height, ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.stroke();
    }
  }
  ctx.globalCompositeOperation = "source-over";
  return alphaCanvas;
}

/** Bounding box of pixels with alpha > 0.5, sampled for speed. */
export function subjectBounds(alphaCanvas: HTMLCanvasElement) {
  const { width, height } = alphaCanvas;
  const ctx = alphaCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { x: 0, y: 0, width, height };
  const step = Math.max(1, Math.floor(Math.max(width, height) / 512));
  const data = ctx.getImageData(0, 0, width, height).data;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      if (data[(y * width + x) * 4 + 3] > 128) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return { x: 0, y: 0, width, height };
  return { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

/**
 * Render the final image. Returns a canvas at export resolution.
 * Transparent background keeps alpha (export PNG); filled backgrounds can
 * export JPG. Shadow is drawn from the subject silhouette.
 */
export function renderCutout(
  image: ImageBitmap,
  mask: AlphaMask,
  strokes: BrushStroke[],
  options: RenderOptions,
): HTMLCanvasElement {
  const W = image.width;
  const H = image.height;
  const alpha = applyStrokes(maskToCanvas(mask, W, H, options.feather), strokes);

  // Subject layer: source pixels masked by alpha.
  const subject = makeCanvas(W, H);
  const sctx = subject.getContext("2d");
  if (!sctx) throw new Error("BG_RENDER_FAILED");
  sctx.drawImage(image, 0, 0);
  sctx.globalCompositeOperation = "destination-in";
  sctx.drawImage(alpha, 0, 0);
  sctx.globalCompositeOperation = "source-over";

  // Decide crop region.
  let region = { x: 0, y: 0, width: W, height: H };
  if (options.centerCrop || options.square) {
    const b = subjectBounds(alpha);
    const pad = Math.round(Math.max(b.width, b.height) * 0.06);
    let x = Math.max(0, b.x - pad);
    let y = Math.max(0, b.y - pad);
    let w = Math.min(W - x, b.width + pad * 2);
    let h = Math.min(H - y, b.height + pad * 2);
    if (options.square) {
      const side = Math.max(w, h);
      x = Math.round(Math.min(Math.max(0, b.x + b.width / 2 - side / 2), Math.max(0, W - side)));
      y = Math.round(Math.min(Math.max(0, b.y + b.height / 2 - side / 2), Math.max(0, H - side)));
      w = Math.min(side, W);
      h = Math.min(side, H);
    }
    region = { x, y, width: w, height: h };
  }

  const scale = options.maxSide > 0 ? Math.min(1, options.maxSide / Math.max(region.width, region.height)) : 1;
  const outW = Math.max(1, Math.round(region.width * scale));
  const outH = Math.max(1, Math.round(region.height * scale));
  const out = makeCanvas(outW, outH);
  const ctx = out.getContext("2d");
  if (!ctx) throw new Error("BG_RENDER_FAILED");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const bg = options.background;
  if (bg.kind === "color") {
    ctx.fillStyle = bg.color;
    ctx.fillRect(0, 0, outW, outH);
  } else if (bg.kind === "gradient") {
    const g = ctx.createLinearGradient(0, 0, outW, outH);
    g.addColorStop(0, bg.from);
    g.addColorStop(1, bg.to);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, outW, outH);
  } else if (bg.kind === "image") {
    // Cover-fit the background image.
    const s = Math.max(outW / bg.image.width, outH / bg.image.height);
    const bw = bg.image.width * s;
    const bh = bg.image.height * s;
    ctx.drawImage(bg.image, (outW - bw) / 2, (outH - bh) / 2, bw, bh);
  }

  if (options.shadow > 0) {
    const silhouette = makeCanvas(W, H);
    const silCtx = silhouette.getContext("2d");
    if (silCtx) {
      silCtx.drawImage(alpha, 0, 0);
      silCtx.globalCompositeOperation = "source-in";
      silCtx.fillStyle = `rgba(0,0,0,${0.45 * options.shadow})`;
      silCtx.fillRect(0, 0, W, H);
      ctx.filter = `blur(${Math.max(2, outW * 0.012)}px)`;
      ctx.drawImage(
        silhouette,
        region.x, region.y, region.width, region.height,
        outW * 0.012, outH * 0.02, outW, outH,
      );
      ctx.filter = "none";
    }
  }

  ctx.drawImage(subject, region.x, region.y, region.width, region.height, 0, 0, outW, outH);
  return out;
}

export function canvasToBlob(canvas: HTMLCanvasElement, type: "image/png" | "image/jpeg", quality = 0.92): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("BG_RENDER_FAILED"))), type, quality);
  });
}
