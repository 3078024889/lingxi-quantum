import jsQR from 'jsqr';

// 多码识别：优先浏览器原生 BarcodeDetector（一次返回全部码），
// 不支持时用 jsQR 迭代——识别到一个就把该区域涂白，再找下一个。
// 全部本地运行，不上传。

export interface DecodedQr { value: string; source: 'native' | 'jsqr' }

const MAX_CODES = 8;
const MAX_EDGE = 2048; // 大图先缩到 2048 边，识别率与速度平衡

type BarcodeDetectorLike = {
  detect: (source: CanvasImageSource) => Promise<Array<{ rawValue?: string }>>;
};

async function nativeDetect(canvas: HTMLCanvasElement): Promise<string[] | null> {
  const BD = (globalThis as unknown as { BarcodeDetector?: new (o?: object) => BarcodeDetectorLike }).BarcodeDetector;
  if (!BD) return null;
  try {
    const detector = new BD({ formats: ['qr_code'] });
    const found = await detector.detect(canvas);
    const values = found.map((f) => f.rawValue || '').filter(Boolean);
    return values.length ? values : null;
  } catch {
    return null;
  }
}

function jsqrAll(ctx: CanvasRenderingContext2D, width: number, height: number): string[] {
  const values: string[] = [];
  const seen = new Set<string>();
  for (let round = 0; round < MAX_CODES; round++) {
    const image = ctx.getImageData(0, 0, width, height);
    const code = jsQR(image.data, width, height, { inversionAttempts: 'attemptBoth' });
    if (!code?.data) break;
    if (!seen.has(code.data)) { seen.add(code.data); values.push(code.data); }
    // 涂白已识别区域（含少量边距），继续找下一个码
    const pts = [code.location.topLeftCorner, code.location.topRightCorner,
      code.location.bottomRightCorner, code.location.bottomLeftCorner];
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const pad = Math.max(8, (Math.max(...xs) - Math.min(...xs)) * 0.08);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(
      Math.max(0, Math.min(...xs) - pad), Math.max(0, Math.min(...ys) - pad),
      Math.min(...xs) + pad * 2 + (Math.max(...xs) - Math.min(...xs)),
      Math.min(...ys) + pad * 2 + (Math.max(...ys) - Math.min(...ys)),
    );
    if (seen.size !== values.length) break;
  }
  return values;
}

export async function decodeQrCanvas(canvas: HTMLCanvasElement): Promise<DecodedQr[]> {
  const native = await nativeDetect(canvas);
  if (native?.length) return [...new Set(native)].slice(0, MAX_CODES).map((value) => ({ value, source: 'native' as const }));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];
  // jsQR 会涂改画布，复制一份避免污染预览
  const copy = document.createElement('canvas');
  copy.width = canvas.width; copy.height = canvas.height;
  const copyCtx = copy.getContext('2d', { willReadFrequently: true });
  if (!copyCtx) return [];
  copyCtx.drawImage(canvas, 0, 0);
  return jsqrAll(copyCtx, copy.width, copy.height).map((value) => ({ value, source: 'jsqr' as const }));
}

export async function decodeQrFile(file: File): Promise<DecodedQr[]> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bmp.width * scale));
  canvas.height = Math.max(1, Math.round(bmp.height * scale));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) { bmp.close?.(); throw new Error('NO_CANVAS'); }
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close?.();
  const found = await decodeQrCanvas(canvas);
  if (found.length) return found;
  // 小码/模糊图兜底：放大 2 倍再试一次 jsQR
  if (Math.max(canvas.width, canvas.height) < 1200) {
    const big = document.createElement('canvas');
    big.width = canvas.width * 2; big.height = canvas.height * 2;
    const bigCtx = big.getContext('2d', { willReadFrequently: true });
    if (bigCtx) {
      bigCtx.imageSmoothingEnabled = false;
      bigCtx.drawImage(canvas, 0, 0, big.width, big.height);
      return jsqrAll(bigCtx, big.width, big.height).map((value) => ({ value, source: 'jsqr' as const }));
    }
  }
  return [];
}

/** 兼容旧调用：只返回第一个码 */
export async function readQr(file: File): Promise<string | null> {
  const found = await decodeQrFile(file);
  return found[0]?.value ?? null;
}
