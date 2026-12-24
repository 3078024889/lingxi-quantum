"use client";

/**
 * Background removal segmentation, fully in-browser.
 *
 * Two engines, both served from the site's own CDN paths (long-cache,
 * zero per-use server cost):
 *  - Person: MediaPipe selfie multiclass segmentation, reusing the exact
 *    assets already proven by the AI ID photo tool
 *    (/media/id-photo-vision-0.10.32). Alpha = 1 - background class,
 *    smooth-stepped for clean hair edges.
 *  - General subject (product / pet / object): U2NetP ONNX (4.7MB,
 *    Apache-2.0) via onnxruntime-web, model at /models/u2netp/u2netp.onnx.
 *    RMBG was rejected: its license is non-commercial.
 * Auto mode runs the person engine first and falls back to the general
 * engine when no meaningful person coverage is found.
 */

export type AlphaMask = { width: number; height: number; data: Float32Array };
export type SegmentMode = "auto" | "person" | "general";
export type SegmentResult = { mask: AlphaMask; engine: "person" | "general"; coverage: number };

const VISION_ASSETS = "/media/id-photo-vision-0.10.32";
const U2NETP_MODEL = "/models/u2netp/u2netp.onnx";
const MODEL_TIMEOUT = 90_000;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const smooth = (v: number) => {
  const t = clamp((v - 0.2) / 0.65, 0, 1);
  return t * t * (3 - 2 * t);
};

function retryable<T>(init: () => Promise<T>) {
  let pending: Promise<T> | undefined;
  return () =>
    (pending ??= init().catch((error) => {
      pending = undefined;
      throw new Error("BG_MODEL_UNAVAILABLE", { cause: error });
    }));
}

function scaledCanvas(image: ImageBitmap, maximumSide: number): HTMLCanvasElement {
  const scale = Math.min(1, maximumSide / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("BG_MODEL_UNAVAILABLE");
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function maskCoverage(mask: AlphaMask): number {
  let sum = 0;
  for (let i = 0; i < mask.data.length; i++) sum += mask.data[i] > 0.5 ? 1 : 0;
  return mask.data.length ? sum / mask.data.length : 0;
}

/* ---------------- Person engine (MediaPipe, shared with ID photo) ---------------- */

type MpMask = { width: number; height: number; getAsFloat32Array(): Float32Array };
type MpVision = {
  FilesetResolver: { forVisionTasks(path: string): Promise<unknown> };
  ImageSegmenter: {
    createFromOptions(
      files: unknown,
      options: object,
    ): Promise<{ segment(image: HTMLCanvasElement, cb: (r: { confidenceMasks?: MpMask[] }) => void): void }>;
  };
};

const personSegmenter = retryable(async () => {
  const runtime = (await import(/* webpackIgnore: true */ `${VISION_ASSETS}/vision_bundle.mjs`)) as MpVision;
  const files = await runtime.FilesetResolver.forVisionTasks(`${VISION_ASSETS}/wasm`);
  const response = await fetch(`${VISION_ASSETS}/selfie_multiclass_256x256.tflite`, {
    signal: AbortSignal.timeout(MODEL_TIMEOUT),
  });
  if (!response.ok) throw new Error("BG_MODEL_UNAVAILABLE");
  return runtime.ImageSegmenter.createFromOptions(files, {
    baseOptions: { modelAssetBuffer: new Uint8Array(await response.arrayBuffer()), delegate: "CPU" },
    runningMode: "IMAGE",
    outputConfidenceMasks: true,
    outputCategoryMask: false,
  });
});

async function personAlpha(image: ImageBitmap): Promise<AlphaMask> {
  const engine = await personSegmenter();
  let mask: AlphaMask | undefined;
  engine.segment(scaledCanvas(image, 768), ({ confidenceMasks }) => {
    if (!confidenceMasks?.length) throw new Error("BG_MODEL_UNAVAILABLE");
    const { width, height } = confidenceMasks[0];
    const background = confidenceMasks[0].getAsFloat32Array();
    const data = new Float32Array(width * height);
    for (let i = 0; i < data.length; i++) data[i] = smooth(1 - background[i]);
    mask = { width, height, data };
  });
  if (!mask) throw new Error("BG_MODEL_UNAVAILABLE");
  return mask;
}

/* ---------------- General subject engine (U2NetP ONNX) ---------------- */

const u2netpSession = retryable(async () => {
  const ort = await import("onnxruntime-web");
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = {
    mjs: "/runtime/food-onnx/ort-wasm-simd-threaded.asyncify.mjs",
    wasm: "/runtime/food-onnx/ort-wasm-simd-threaded.asyncify.wasm",
  } as never;
  const response = await fetch(U2NETP_MODEL, { signal: AbortSignal.timeout(MODEL_TIMEOUT) });
  if (!response.ok) throw new Error("BG_MODEL_UNAVAILABLE");
  return { ort, session: await ort.InferenceSession.create(await response.arrayBuffer(), { executionProviders: ["wasm"] }) };
});

async function generalAlpha(image: ImageBitmap): Promise<AlphaMask> {
  const { ort, session } = await u2netpSession();
  const SIZE = 320;
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("BG_MODEL_UNAVAILABLE");
  ctx.drawImage(image, 0, 0, SIZE, SIZE);
  const pixels = ctx.getImageData(0, 0, SIZE, SIZE).data;
  // U2Net preprocessing: scale by max, then ImageNet mean/std per channel.
  const mean = [0.485, 0.456, 0.406];
  const std = [0.229, 0.224, 0.225];
  const input = new Float32Array(3 * SIZE * SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) {
    for (let c = 0; c < 3; c++) {
      input[c * SIZE * SIZE + i] = (pixels[i * 4 + c] / 255 - mean[c]) / std[c];
    }
  }
  const feeds: Record<string, unknown> = {};
  feeds[session.inputNames[0]] = new ort.Tensor("float32", input, [1, 3, SIZE, SIZE]);
  const output = await session.run(feeds as never);
  const first = output[session.outputNames[0]];
  const raw = first.data as Float32Array;
  // Min-max normalize the saliency map (standard U2Net post-processing).
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of raw) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const range = hi - lo || 1;
  const data = new Float32Array(SIZE * SIZE);
  for (let i = 0; i < data.length; i++) data[i] = smooth((raw[i] - lo) / range);
  return { width: SIZE, height: SIZE, data };
}

/* ---------------- Entry point ---------------- */

export async function segmentSubject(image: ImageBitmap, mode: SegmentMode): Promise<SegmentResult> {
  if (mode === "general") {
    const mask = await generalAlpha(image);
    return { mask, engine: "general", coverage: maskCoverage(mask) };
  }
  const person = await personAlpha(image);
  const coverage = maskCoverage(person);
  if (mode === "person" || (coverage >= 0.02 && coverage <= 0.95)) {
    return { mask: person, engine: "person", coverage };
  }
  // Auto: no meaningful person found — try the general subject engine.
  try {
    const general = await generalAlpha(image);
    return { mask: general, engine: "general", coverage: maskCoverage(general) };
  } catch {
    return { mask: person, engine: "person", coverage };
  }
}
