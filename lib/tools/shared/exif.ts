/**
 * EXIF 查看与无损清除（浏览器本地，零上传）。
 * 原理：只删除/重写元数据段（JPEG APP1/APP13/COM、PNG eXIf/文本块、WebP EXIF/XMP 块），
 * 像素数据原样复制，不重编码——画质与体积除元数据外不变。
 * 选择性清除通过重建 TIFF 目录实现；方向标记（Orientation）始终保留，避免照片被转歪。
 */
export type ExifGroup = "camera" | "capture" | "time" | "gps" | "software" | "other";
export interface ExifField { group: ExifGroup; labelZh: string; labelEn: string; value: string }
export interface ExifReport {
  format: "jpeg" | "png" | "webp" | "heic" | "unknown";
  hasExif: boolean;
  fields: ExifField[];
  gps?: { lat: number; lon: number };
  orientation?: number;
  /** 发现的元数据段，如 ["EXIF","XMP","IPTC"] */
  segments: string[];
  width?: number;
  height?: number;
}
export type StripMode = "all" | "gps" | "device";
export interface StripResult { bytes: Uint8Array; removed: string[]; keptOrientation: boolean }

const TYPE_SIZE: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8, 13: 4 };
interface TiffEntry { tag: number; type: number; count: number; raw: Uint8Array }
interface TiffData { ifd0: TiffEntry[]; exif: TiffEntry[]; gps: TiffEntry[] }

function u16(b: Uint8Array, o: number, le: boolean) { return le ? b[o] | (b[o + 1] << 8) : (b[o] << 8) | b[o + 1]; }
function u32(b: Uint8Array, o: number, le: boolean) { return (le ? b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24) : (b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0; }

function parseIfd(b: Uint8Array, base: number, off: number, le: boolean): TiffEntry[] {
  const out: TiffEntry[] = [];
  if (off <= 0 || base + off + 2 > b.length) return out;
  const n = u16(b, base + off, le);
  for (let i = 0; i < n; i++) {
    const p = base + off + 2 + i * 12;
    if (p + 12 > b.length) break;
    const tag = u16(b, p, le), type = u16(b, p + 2, le), count = u32(b, p + 4, le);
    const size = (TYPE_SIZE[type] || 1) * count;
    if (size > b.length) continue;
    const src = size <= 4 ? p + 8 : base + u32(b, p + 8, le);
    if (src + size > b.length) continue;
    out.push({ tag, type, count, raw: b.slice(src, src + size) });
  }
  return out;
}

function parseTiff(b: Uint8Array, base: number): TiffData | null {
  if (base + 8 > b.length) return null;
  const le = b[base] === 0x49 && b[base + 1] === 0x49;
  const be = b[base] === 0x4d && b[base + 1] === 0x4d;
  if (!le && !be) return null;
  if (u16(b, base + 2, le) !== 42) return null;
  const ifd0 = parseIfd(b, base, u32(b, base + 4, le), le);
  const ptr = (entries: TiffEntry[], tag: number) => {
    const e = entries.find((x) => x.tag === tag);
    return e && e.raw.length >= 4 ? u32(e.raw, 0, le) : 0;
  };
  return { ifd0, exif: parseIfd(b, base, ptr(ifd0, 0x8769), le), gps: parseIfd(b, base, ptr(ifd0, 0x8825), le) };
}

/** 重建 TIFF（小端），entries 的 raw 按小端原样写入——调用方须保证 raw 已是小端或仅用于同端复制。 */
function buildTiff(data: TiffData): Uint8Array {
  const stripPtr = (list: TiffEntry[]) => list.filter((e) => e.tag !== 0x8769 && e.tag !== 0x8825);
  const ifd0 = stripPtr(data.ifd0), exif = stripPtr(data.exif), gps = stripPtr(data.gps);
  const ifd0Count = ifd0.length + (exif.length ? 1 : 0) + (gps.length ? 1 : 0);
  const ifdSize = (n: number) => 2 + n * 12 + 4;
  const extSize = (list: TiffEntry[]) => list.reduce((s, e) => s + (e.raw.length > 4 ? e.raw.length + (e.raw.length % 2) : 0), 0);
  const ifd0Off = 8;
  const exifOff = ifd0Off + ifdSize(ifd0Count) + extSize(ifd0);
  const gpsOff = exifOff + (exif.length ? ifdSize(exif.length) + extSize(exif) : 0);
  const total = gpsOff + (gps.length ? ifdSize(gps.length) + extSize(gps) : 0);
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  out[0] = 0x49; out[1] = 0x49; dv.setUint16(2, 42, true); dv.setUint32(4, ifd0Off, true);
  const writeIfd = (list: TiffEntry[], off: number, extra: { tag: number; value: number }[]) => {
    const all = [...list.map((e) => ({ e })), ...extra.map((x) => ({ ptr: x }))].sort((a, b) =>
      ("e" in a ? a.e!.tag : a.ptr!.tag) - ("e" in b ? b.e!.tag : b.ptr!.tag));
    dv.setUint16(off, all.length, true);
    let ext = off + ifdSize(all.length);
    all.forEach((item, i) => {
      const p = off + 2 + i * 12;
      if ("ptr" in item && item.ptr) {
        dv.setUint16(p, item.ptr.tag, true); dv.setUint16(p + 2, 4, true);
        dv.setUint32(p + 4, 1, true); dv.setUint32(p + 8, item.ptr.value, true);
      } else if (item.e) {
        const e = item.e;
        dv.setUint16(p, e.tag, true); dv.setUint16(p + 2, e.type, true); dv.setUint32(p + 4, e.count, true);
        if (e.raw.length <= 4) out.set(e.raw, p + 8);
        else { dv.setUint32(p + 8, ext, true); out.set(e.raw, ext); ext += e.raw.length + (e.raw.length % 2); }
      }
    });
    dv.setUint32(off + 2 + all.length * 12, 0, true);
  };
  const extra: { tag: number; value: number }[] = [];
  if (exif.length) extra.push({ tag: 0x8769, value: exifOff });
  if (gps.length) extra.push({ tag: 0x8825, value: gpsOff });
  writeIfd(ifd0, ifd0Off, extra);
  if (exif.length) writeIfd(exif, exifOff, []);
  if (gps.length) writeIfd(gps, gpsOff, []);
  return out;
}

/** 把大端 TIFF 的 entry raw 转小端，保证重建后数值正确。 */
function toLittleEndian(data: TiffData, srcLe: boolean): TiffData {
  if (srcLe) return data;
  const conv = (list: TiffEntry[]) => list.map((e) => {
    const size = TYPE_SIZE[e.type] || 1;
    if (size === 1) return e;
    const raw = new Uint8Array(e.raw.length);
    for (let i = 0; i + size <= e.raw.length; i += size)
      for (let j = 0; j < size; j++) raw[i + j] = e.raw[i + size - 1 - j];
    return { ...e, raw };
  });
  return { ifd0: conv(data.ifd0), exif: conv(data.exif), gps: conv(data.gps) };
}

const DEVICE_TAGS = new Set([0x010f, 0x0110, 0x013b, 0xa431, 0xa432, 0xa433, 0xa434, 0xa435]);
function filterTiff(data: TiffData, mode: StripMode): TiffData {
  if (mode === "all") {
    const ori = data.ifd0.find((e) => e.tag === 0x0112);
    return { ifd0: ori ? [ori] : [], exif: [], gps: [] };
  }
  if (mode === "gps") return { ifd0: data.ifd0, exif: data.exif, gps: [] };
  const drop = (list: TiffEntry[]) => list.filter((e) => !DEVICE_TAGS.has(e.tag));
  return { ifd0: drop(data.ifd0), exif: drop(data.exif), gps: data.gps };
}

function entryText(e: TiffEntry, le: boolean): string {
  if (e.type === 2) return new TextDecoder().decode(e.raw).replace(/\0.*$/, "").trim();
  const nums: number[] = [];
  const size = TYPE_SIZE[e.type] || 1;
  for (let i = 0; i + size <= e.raw.length && nums.length < 8; i += size) {
    if (e.type === 3 || e.type === 8) nums.push(u16(e.raw, i, le));
    else if (e.type === 4 || e.type === 9 || e.type === 13) nums.push(u32(e.raw, i, le));
    else if (e.type === 5 || e.type === 10) { const d = u32(e.raw, i + 4, le); nums.push(d ? u32(e.raw, i, le) / d : 0); }
    else nums.push(e.raw[i]);
  }
  return nums.map((n) => (Number.isInteger(n) ? String(n) : n.toFixed(4).replace(/0+$/, "").replace(/\.$/, ""))).join(", ");
}
function entryNum(e: TiffEntry | undefined, le: boolean): number | undefined {
  if (!e) return undefined;
  const v = parseFloat(entryText(e, le));
  return Number.isFinite(v) ? v : undefined;
}
function rationals(e: TiffEntry | undefined, le: boolean): number[] {
  if (!e) return [];
  const out: number[] = [];
  for (let i = 0; i + 8 <= e.raw.length; i += 8) { const d = u32(e.raw, i + 4, le); out.push(d ? u32(e.raw, i, le) / d : 0); }
  return out;
}

const FIELD_DEFS: { tag: number; where: "ifd0" | "exif"; group: ExifGroup; zh: string; en: string; fmt?: (v: string, n?: number) => string }[] = [
  { tag: 0x010f, where: "ifd0", group: "camera", zh: "相机品牌", en: "Camera make" },
  { tag: 0x0110, where: "ifd0", group: "camera", zh: "相机型号", en: "Camera model" },
  { tag: 0xa433, where: "exif", group: "camera", zh: "镜头品牌", en: "Lens make" },
  { tag: 0xa434, where: "exif", group: "camera", zh: "镜头型号", en: "Lens model" },
  { tag: 0xa431, where: "exif", group: "camera", zh: "机身序列号", en: "Body serial number" },
  { tag: 0x0112, where: "ifd0", group: "capture", zh: "方向标记", en: "Orientation" },
  { tag: 0x829a, where: "exif", group: "capture", zh: "快门速度", en: "Exposure time", fmt: (_v, n) => (n && n < 1 ? `1/${Math.round(1 / n)} s` : `${n} s`) },
  { tag: 0x829d, where: "exif", group: "capture", zh: "光圈", en: "Aperture", fmt: (_v, n) => `f/${n}` },
  { tag: 0x8827, where: "exif", group: "capture", zh: "感光度 ISO", en: "ISO" },
  { tag: 0x920a, where: "exif", group: "capture", zh: "焦距", en: "Focal length", fmt: (_v, n) => `${n} mm` },
  { tag: 0xa405, where: "exif", group: "capture", zh: "等效焦距", en: "35mm equivalent", fmt: (_v, n) => `${n} mm` },
  { tag: 0x9209, where: "exif", group: "capture", zh: "闪光灯", en: "Flash", fmt: (_v, n) => (n && n & 1 ? "已闪光 / Fired" : "未闪光 / Not fired") },
  { tag: 0xa002, where: "exif", group: "capture", zh: "像素宽度", en: "Pixel width" },
  { tag: 0xa003, where: "exif", group: "capture", zh: "像素高度", en: "Pixel height" },
  { tag: 0x9003, where: "exif", group: "time", zh: "拍摄时间", en: "Date taken" },
  { tag: 0x9004, where: "exif", group: "time", zh: "数字化时间", en: "Date digitized" },
  { tag: 0x0132, where: "ifd0", group: "time", zh: "修改时间", en: "Modified" },
  { tag: 0x0131, where: "ifd0", group: "software", zh: "处理软件", en: "Software" },
  { tag: 0x013b, where: "ifd0", group: "software", zh: "作者", en: "Artist" },
  { tag: 0x010e, where: "ifd0", group: "other", zh: "图片说明", en: "Description" },
  { tag: 0x9286, where: "exif", group: "other", zh: "用户备注", en: "User comment" },
];

function fieldsFromTiff(data: TiffData, le: boolean): { fields: ExifField[]; gps?: { lat: number; lon: number }; orientation?: number } {
  const fields: ExifField[] = [];
  for (const def of FIELD_DEFS) {
    const e = data[def.where].find((x) => x.tag === def.tag);
    if (!e) continue;
    const text = entryText(e, le);
    if (!text) continue;
    fields.push({ group: def.group, labelZh: def.zh, labelEn: def.en, value: def.fmt ? def.fmt(text, entryNum(e, le)) : text });
  }
  let gps: { lat: number; lon: number } | undefined;
  const latRef = data.gps.find((e) => e.tag === 1), lat = rationals(data.gps.find((e) => e.tag === 2), le);
  const lonRef = data.gps.find((e) => e.tag === 3), lon = rationals(data.gps.find((e) => e.tag === 4), le);
  if (lat.length >= 3 && lon.length >= 3) {
    const la = (lat[0] + lat[1] / 60 + lat[2] / 3600) * (latRef && entryText(latRef, le) === "S" ? -1 : 1);
    const lo = (lon[0] + lon[1] / 60 + lon[2] / 3600) * (lonRef && entryText(lonRef, le) === "W" ? -1 : 1);
    if (la !== 0 || lo !== 0) {
      gps = { lat: la, lon: lo };
      fields.push({ group: "gps", labelZh: "拍摄位置 GPS", labelEn: "GPS location", value: `${la.toFixed(6)}, ${lo.toFixed(6)}` });
      const alt = entryNum(data.gps.find((e) => e.tag === 6), le);
      if (alt !== undefined) fields.push({ group: "gps", labelZh: "海拔", labelEn: "Altitude", value: `${alt.toFixed(1)} m` });
    }
  }
  return { fields, gps, orientation: entryNum(data.ifd0.find((e) => e.tag === 0x0112), le) };
}

const startsWith = (b: Uint8Array, o: number, s: string) => [...s].every((c, i) => b[o + i] === c.charCodeAt(0));
export function detectFormat(b: Uint8Array): ExifReport["format"] {
  if (b[0] === 0xff && b[1] === 0xd8) return "jpeg";
  if (startsWith(b, 0, "\x89PNG")) return "png";
  if (startsWith(b, 0, "RIFF") && startsWith(b, 8, "WEBP")) return "webp";
  const brand = new TextDecoder().decode(b.slice(8, 12));
  if (startsWith(b, 4, "ftyp") && /heic|heix|hevc|mif1|mif2|heim|heis|avif/.test(brand)) return "heic";
  return "unknown";
}

interface JpegSeg { marker: number; start: number; end: number; kind?: string; tiffBase?: number }
function jpegSegments(b: Uint8Array): JpegSeg[] {
  const segs: JpegSeg[] = [];
  let o = 2;
  while (o + 4 <= b.length) {
    if (b[o] !== 0xff) break;
    const marker = b[o + 1];
    if (marker === 0xda || marker === 0xd9) break; // SOS / EOI：之后是像素数据，原样保留
    const len = (b[o + 2] << 8) | b[o + 3];
    if (len < 2 || o + 2 + len > b.length) break;
    const seg: JpegSeg = { marker, start: o, end: o + 2 + len };
    const data = o + 4;
    if (marker === 0xe1 && startsWith(b, data, "Exif\0\0")) { seg.kind = "EXIF"; seg.tiffBase = data + 6; }
    else if (marker === 0xe1 && startsWith(b, data, "http://ns.adobe.com/xap/1.0/")) seg.kind = "XMP";
    else if (marker === 0xed) seg.kind = "IPTC";
    else if (marker === 0xfe) seg.kind = "注释";
    segs.push(seg);
    o = seg.end;
  }
  return segs;
}

export function inspectExif(b: Uint8Array): ExifReport {
  const format = detectFormat(b);
  const report: ExifReport = { format, hasExif: false, fields: [], segments: [] };
  const applyTiff = (base: number) => {
    const data = parseTiff(b, base);
    if (!data) return;
    const le = b[base] === 0x49;
    const r = fieldsFromTiff(data, le);
    report.fields = r.fields; report.gps = r.gps; report.orientation = r.orientation;
    report.hasExif = data.ifd0.length + data.exif.length + data.gps.length > 0;
  };
  if (format === "jpeg") {
    for (const seg of jpegSegments(b)) {
      if (seg.kind) report.segments.push(seg.kind);
      if (seg.tiffBase !== undefined) applyTiff(seg.tiffBase);
      if (seg.marker >= 0xc0 && seg.marker <= 0xcf && seg.marker !== 0xc4 && seg.marker !== 0xc8 && seg.marker !== 0xcc) {
        report.height = (b[seg.start + 5] << 8) | b[seg.start + 6];
        report.width = (b[seg.start + 7] << 8) | b[seg.start + 8];
      }
    }
  } else if (format === "png") {
    let o = 8;
    while (o + 8 <= b.length) {
      const len = u32(b, o, false), type = new TextDecoder().decode(b.slice(o + 4, o + 8));
      if (type === "IHDR") { report.width = u32(b, o + 8, false); report.height = u32(b, o + 12, false); }
      if (type === "eXIf") { report.segments.push("EXIF"); applyTiff(o + 8); }
      if (type === "tEXt" || type === "iTXt" || type === "zTXt") report.segments.push("文本信息");
      if (type === "tIME") report.segments.push("修改时间");
      o += 12 + len;
      if (type === "IEND") break;
    }
  } else if (format === "webp") {
    let o = 12;
    while (o + 8 <= b.length) {
      const type = new TextDecoder().decode(b.slice(o, o + 4)), len = u32(b, o + 4, true);
      if (type === "EXIF") { report.segments.push("EXIF"); applyTiff(o + 8); }
      if (type === "XMP ") report.segments.push("XMP");
      if (type === "VP8X") { report.width = 1 + (b[o + 12] | (b[o + 13] << 8) | (b[o + 14] << 16)); report.height = 1 + (b[o + 15] | (b[o + 16] << 8) | (b[o + 17] << 16)); }
      o += 8 + len + (len % 2);
    }
  } else if (format === "heic") {
    // HEIC 的 EXIF 存在 meta 盒的 Exif 条目里；扫描 TIFF 头定位用于查看（不做无损改写）。
    for (let i = 0; i + 8 < b.length; i++) {
      const isTiff = (b[i] === 0x49 && b[i + 1] === 0x49 && b[i + 2] === 42 && b[i + 3] === 0)
        || (b[i] === 0x4d && b[i + 1] === 0x4d && b[i + 2] === 0 && b[i + 3] === 42);
      if (!isTiff) continue;
      const before = report.fields.length;
      applyTiff(i);
      if (report.hasExif && report.fields.length > before) { report.segments.push("EXIF"); break; }
      report.fields = []; report.hasExif = false; report.gps = undefined;
    }
  }
  report.segments = [...new Set(report.segments)];
  return report;
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

/** 按模式重写一段 TIFF；返回 null 表示整段可删除。 */
function rewriteTiff(b: Uint8Array, base: number, mode: StripMode): { tiff: Uint8Array | null; keptOrientation: boolean } {
  const data = parseTiff(b, base);
  if (!data) return { tiff: null, keptOrientation: false };
  const le = b[base] === 0x49;
  const filtered = filterTiff(toLittleEndian(data, le), mode);
  const keptOrientation = mode === "all" && filtered.ifd0.length === 1;
  if (!filtered.ifd0.length && !filtered.exif.length && !filtered.gps.length) return { tiff: null, keptOrientation: false };
  return { tiff: buildTiff(filtered), keptOrientation };
}

export function stripExif(b: Uint8Array, mode: StripMode): StripResult {
  const format = detectFormat(b);
  const removed: string[] = [];
  let keptOrientation = false;
  if (format === "jpeg") {
    const parts: Uint8Array[] = [b.slice(0, 2)];
    let cursor = 2;
    for (const seg of jpegSegments(b)) {
      if (!seg.kind) continue;
      parts.push(b.slice(cursor, seg.start));
      if (seg.kind === "EXIF" && seg.tiffBase !== undefined) {
        const r = rewriteTiff(b, seg.tiffBase, mode);
        keptOrientation = r.keptOrientation;
        removed.push(mode === "all" ? "EXIF" : mode === "gps" ? "GPS 位置" : "设备信息");
        if (r.tiff) {
          const head = new Uint8Array(4 + 6);
          head[0] = 0xff; head[1] = 0xe1;
          const len = r.tiff.length + 8;
          head[2] = len >> 8; head[3] = len & 0xff;
          head.set(new TextEncoder().encode("Exif\0\0"), 4);
          parts.push(head, r.tiff);
        }
      } else removed.push(seg.kind);
      cursor = seg.end;
    }
    parts.push(b.slice(cursor));
    return { bytes: concat(parts), removed: [...new Set(removed)], keptOrientation };
  }
  if (format === "png") {
    const parts: Uint8Array[] = [b.slice(0, 8)];
    let o = 8;
    while (o + 8 <= b.length) {
      const len = u32(b, o, false), type = new TextDecoder().decode(b.slice(o + 4, o + 8));
      const chunk = b.slice(o, o + 12 + len);
      if (type === "eXIf") {
        const r = rewriteTiff(b, o + 8, mode);
        keptOrientation = r.keptOrientation;
        removed.push(mode === "all" ? "EXIF" : mode === "gps" ? "GPS 位置" : "设备信息");
        if (r.tiff) parts.push(pngChunk("eXIf", r.tiff));
      } else if (type === "tEXt" || type === "iTXt" || type === "zTXt" || type === "tIME") {
        removed.push(type === "tIME" ? "修改时间" : "文本信息");
      } else parts.push(chunk);
      o += 12 + len;
      if (type === "IEND") break;
    }
    return { bytes: concat(parts), removed: [...new Set(removed)], keptOrientation };
  }
  if (format === "webp") {
    const chunks: Uint8Array[] = [];
    let o = 12, hasExifChunk = false;
    while (o + 8 <= b.length) {
      const type = new TextDecoder().decode(b.slice(o, o + 4)), len = u32(b, o + 4, true);
      const chunk = b.slice(o, o + 8 + len + (len % 2));
      if (type === "EXIF") {
        const r = rewriteTiff(b, o + 8, mode);
        keptOrientation = r.keptOrientation;
        removed.push(mode === "all" ? "EXIF" : mode === "gps" ? "GPS 位置" : "设备信息");
        if (r.tiff) { chunks.push(webpChunk("EXIF", r.tiff)); hasExifChunk = true; }
      } else if (type === "XMP ") removed.push("XMP");
      else chunks.push(chunk);
      o += 8 + len + (len % 2);
    }
    const body = concat(chunks);
    // 修正 VP8X 标志位：清掉已删除的 EXIF(0x08)/XMP(0x04) 标记
    if (body.length > 20 && startsWith(body, 0, "VP8X")) {
      if (!hasExifChunk) body[8] &= ~0x08;
      body[8] &= ~0x04;
    }
    const head = new Uint8Array(12);
    head.set(new TextEncoder().encode("RIFF"), 0);
    new DataView(head.buffer).setUint32(4, body.length + 4, true);
    head.set(new TextEncoder().encode("WEBP"), 8);
    return { bytes: concat([head, body]), removed: [...new Set(removed)], keptOrientation };
  }
  throw new Error(format === "heic" ? "HEIC_LOSSLESS_UNSUPPORTED" : "UNSUPPORTED_FORMAT");
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length, false);
  out.set(new TextEncoder().encode(type), 4);
  out.set(data, 8);
  let crc = 0xffffffff;
  for (let i = 4; i < 8 + data.length; i++) crc = CRC_TABLE[(crc ^ out[i]) & 0xff] ^ (crc >>> 8);
  dv.setUint32(8 + data.length, (crc ^ 0xffffffff) >>> 0, false);
  return out;
}
function webpChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(8 + data.length + (data.length % 2));
  out.set(new TextEncoder().encode(type), 0);
  new DataView(out.buffer).setUint32(4, data.length, true);
  out.set(data, 8);
  return out;
}
