// Document edge detection + perspective correction, pure pixel math (no deps).
// Input is RGBA pixels; everything runs locally in the browser.
export type Pt = { x: number; y: number };

function toGray(rgba: Uint8ClampedArray, w: number, h: number): Float32Array {
  const g = new Float32Array(w * h);
  for (let i = 0, p = 0; i < w * h; i++, p += 4) g[i] = 0.2126 * rgba[p] + 0.7152 * rgba[p + 1] + 0.0722 * rgba[p + 2];
  return g;
}
function blur3(g: Float32Array, w: number, h: number): Float32Array {
  const o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && xx < w && yy >= 0 && yy < h) { s += g[yy * w + xx]; n++; }
    }
    o[y * w + x] = s / n;
  }
  return o;
}
function convexHull(pts: Pt[]): Pt[] {
  const p = [...pts].sort((a, b) => a.x - b.x || a.y - b.y);
  if (p.length < 4) return p;
  const cross = (o: Pt, a: Pt, b: Pt) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: Pt[] = [], upper: Pt[] = [];
  for (const q of p) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
  lower.pop(); upper.pop();
  return lower.concat(upper);
}
export function orderQuad(pts: Pt[]): Pt[] {
  const c = pts.reduce((s, p) => ({ x: s.x + p.x / pts.length, y: s.y + p.y / pts.length }), { x: 0, y: 0 });
  const sorted = [...pts].sort((a, b) => Math.atan2(a.y - c.y, a.x - c.x) - Math.atan2(b.y - c.y, b.x - c.x));
  // rotate so first point is top-left (min x+y)
  let start = 0, best = Infinity;
  sorted.forEach((p, i) => { const s = p.x + p.y; if (s < best) { best = s; start = i; } });
  return [0, 1, 2, 3].map(i => sorted[(start + i) % 4]);
}
function quadArea(q: Pt[]): number {
  let a = 0;
  for (let i = 0; i < 4; i++) { const p = q[i], n = q[(i + 1) % 4]; a += p.x * n.y - n.x * p.y; }
  return Math.abs(a / 2);
}
// Returns corners normalized to 0..1 in TL,TR,BR,BL order, or null when no
// confident document outline is found (caller then uses the original photo).
export function detectDocumentQuad(rgba: Uint8ClampedArray, w: number, h: number): Pt[] | null {
  if (w < 40 || h < 40) return null;
  const scale = Math.min(1, 480 / Math.max(w, h));
  const sw = Math.max(2, Math.round(w * scale)), sh = Math.max(2, Math.round(h * scale));
  const small = new Uint8ClampedArray(sw * sh * 4);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    const sx = Math.min(w - 1, Math.floor(x / scale)), sy = Math.min(h - 1, Math.floor(y / scale));
    const si = (sy * w + sx) * 4, di = (y * sw + x) * 4;
    small[di] = rgba[si]; small[di + 1] = rgba[si + 1]; small[di + 2] = rgba[si + 2]; small[di + 3] = 255;
  }
  const g = blur3(blur3(toGray(small, sw, sh), sw, sh), sw, sh);
  const mag = new Float32Array(sw * sh);
  const hist: number[] = [];
  for (let y = 1; y < sh - 1; y++) for (let x = 1; x < sw - 1; x++) {
    const i = y * sw + x;
    const gx = -g[i - sw - 1] - 2 * g[i - 1] - g[i + sw - 1] + g[i - sw + 1] + 2 * g[i + 1] + g[i + sw + 1];
    const gy = -g[i - sw - 1] - 2 * g[i - sw] - g[i - sw + 1] + g[i + sw - 1] + 2 * g[i + sw] + g[i + sw + 1];
    mag[i] = Math.hypot(gx, gy);
    if ((x + y) % 3 === 0) hist.push(mag[i]);
  }
  hist.sort((a, b) => a - b);
  const thr = Math.max(60, hist[Math.floor(hist.length * 0.94)] || 60);
  const pts: Pt[] = [];
  for (let y = 2; y < sh - 2; y += 2) for (let x = 2; x < sw - 2; x += 2) {
    if (mag[y * sw + x] >= thr) pts.push({ x: x / sw, y: y / sh });
  }
  if (pts.length < 60) return null;
  let hull = convexHull(pts);
  if (hull.length < 4) return null;
  if (hull.length > 36) { const step = hull.length / 36; hull = Array.from({ length: 36 }, (_, i) => hull[Math.floor(i * step)]); }
  // Largest-area quadrilateral inscribed in the hull.
  let bestQ: Pt[] | null = null, bestA = 0;
  const n = hull.length;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c2 = b + 1; c2 < n; c2++) for (let d = c2 + 1; d < n; d++) {
    const q = orderQuad([hull[a], hull[b], hull[c2], hull[d]]);
    const area = quadArea(q);
    if (area > bestA) { bestA = area; bestQ = q; }
  }
  if (!bestQ || bestA < 0.1 || bestA > 0.985) return null;
  // Plausibility: side lengths and corner angles.
  for (let i = 0; i < 4; i++) {
    const p = bestQ[i], prev = bestQ[(i + 3) % 4], next = bestQ[(i + 1) % 4];
    const side = Math.hypot(next.x - p.x, next.y - p.y);
    if (side < 0.14) return null;
    const v1 = { x: prev.x - p.x, y: prev.y - p.y }, v2 = { x: next.x - p.x, y: next.y - p.y };
    const cos = (v1.x * v2.x + v1.y * v2.y) / (Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y) || 1);
    if (cos < -0.75 || cos > 0.75) return null; // angle outside ~41°..139°
  }
  return bestQ;
}
// Homography warp: quad (normalized, TL TR BR BL) -> outW x outH RGBA.
export function warpQuad(rgba: Uint8ClampedArray, w: number, h: number, quad: Pt[], outW: number, outH: number): Uint8ClampedArray {
  const src = quad.map(p => ({ x: p.x * (w - 1), y: p.y * (h - 1) }));
  const dst: Pt[] = [{ x: 0, y: 0 }, { x: outW - 1, y: 0 }, { x: outW - 1, y: outH - 1 }, { x: 0, y: outH - 1 }];
  // Solve H mapping dst -> src (8 unknowns).
  const A: number[][] = [], b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = dst[i], { x: u, y: v } = src[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  for (let col = 0; col < 8; col++) {
    let piv = col;
    for (let r = col + 1; r < 8; r++) if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
    [A[col], A[piv]] = [A[piv], A[col]]; [b[col], b[piv]] = [b[piv], b[col]];
    const d = A[col][col] || 1e-9;
    for (let r = 0; r < 8; r++) {
      if (r === col) continue;
      const f = A[r][col] / d;
      for (let c2 = col; c2 < 8; c2++) A[r][c2] -= f * A[col][c2];
      b[r] -= f * b[col];
    }
  }
  const H = A.map((row, i) => b[i] / (row[i] || 1e-9));
  const out = new Uint8ClampedArray(outW * outH * 4);
  for (let y = 0; y < outH; y++) for (let x = 0; x < outW; x++) {
    const den = H[6] * x + H[7] * y + 1;
    const sx = (H[0] * x + H[1] * y + H[2]) / den, sy = (H[3] * x + H[4] * y + H[5]) / den;
    const x0 = Math.max(0, Math.min(w - 2, Math.floor(sx))), y0 = Math.max(0, Math.min(h - 2, Math.floor(sy)));
    const fx = Math.max(0, Math.min(1, sx - x0)), fy = Math.max(0, Math.min(1, sy - y0));
    const di = (y * outW + x) * 4;
    for (let ch = 0; ch < 4; ch++) {
      const p00 = rgba[(y0 * w + x0) * 4 + ch], p10 = rgba[(y0 * w + x0 + 1) * 4 + ch];
      const p01 = rgba[((y0 + 1) * w + x0) * 4 + ch], p11 = rgba[((y0 + 1) * w + x0 + 1) * 4 + ch];
      out[di + ch] = p00 * (1 - fx) * (1 - fy) + p10 * fx * (1 - fy) + p01 * (1 - fx) * fy + p11 * fx * fy;
    }
    out[di + 3] = 255;
  }
  return out;
}
