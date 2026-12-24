/**
 * 表格转换核心（纯函数，浏览器本地，零服务器成本）。
 * 解决中文 CSV 三大痛点：编码乱码（默认 UTF-8 BOM，Excel 直接打开不乱码）、
 * 分隔符不明（自动嗅探 , ; \t |）、日期变序列号（按单元格格式还原）。
 */
export type CsvEncoding = "utf8-bom" | "utf8" | "gbk" | "utf16le-bom";
export type Delimiter = "," | ";" | "\t" | "|";

const utf8 = new TextEncoder();

/* ---------------- GBK 编码（浏览器只有 GBK 解码器，反查表实现编码） ---------------- */
let gbkEncodeTable: Map<string, number> | null = null;
function buildGbkTable(): Map<string, number> {
  if (gbkEncodeTable) return gbkEncodeTable;
  const table = new Map<string, number>();
  const decoder = new TextDecoder("gbk");
  // GBK 双字节区：首字节 0x81-0xFE，尾字节 0x40-0x7E / 0x80-0xFE
  for (let lead = 0x81; lead <= 0xfe; lead++) {
    for (let trail = 0x40; trail <= 0xfe; trail++) {
      if (trail === 0x7f) continue;
      const ch = decoder.decode(new Uint8Array([lead, trail]));
      if (ch.length === 1 && ch !== "�" && !table.has(ch)) {
        table.set(ch, (lead << 8) | trail);
      }
    }
  }
  gbkEncodeTable = table;
  return table;
}

export function encodeGbk(text: string): { bytes: Uint8Array; unmappable: number } {
  const table = buildGbkTable();
  const out: number[] = [];
  let unmappable = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    if (code < 0x80) { out.push(code); continue; }
    if (ch === "€") { out.push(0x80); continue; }
    const pair = table.get(ch);
    if (pair !== undefined) out.push(pair >> 8, pair & 0xff);
    else { out.push(0x3f); unmappable++; } // '?' 占位并计数，界面明示
  }
  return { bytes: new Uint8Array(out), unmappable };
}

/** 把 CSV 文本按所选编码变成字节。默认 utf8-bom：中文 Excel 双击打开不乱码。 */
export function encodeCsvText(
  text: string,
  encoding: CsvEncoding = "utf8-bom",
): { bytes: Uint8Array; unmappable: number } {
  if (encoding === "gbk") return encodeGbk(text);
  if (encoding === "utf16le-bom") {
    const bytes = new Uint8Array(2 + text.length * 2);
    bytes[0] = 0xff; bytes[1] = 0xfe;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      bytes[2 + i * 2] = c & 0xff;
      bytes[3 + i * 2] = c >> 8;
    }
    return { bytes, unmappable: 0 };
  }
  const body = utf8.encode(text);
  if (encoding === "utf8") return { bytes: body, unmappable: 0 };
  const bytes = new Uint8Array(3 + body.length);
  bytes.set([0xef, 0xbb, 0xbf], 0);
  bytes.set(body, 3);
  return { bytes, unmappable: 0 };
}

export type DetectedEncoding = "utf8-bom" | "utf8" | "utf16le" | "utf16be" | "gbk";

/** 读入 CSV 字节：先认 BOM，再严格 UTF-8，失败回退 GBK（国内旧系统导出常见）。 */
export function decodeTableBytes(
  bytes: Uint8Array,
  hint?: "auto" | "utf8" | "gbk",
): { text: string; encoding: DetectedEncoding } {
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return { text: new TextDecoder("utf-8").decode(bytes.subarray(3)), encoding: "utf8-bom" };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xfe) {
    return { text: new TextDecoder("utf-16le").decode(bytes.subarray(2)), encoding: "utf16le" };
  }
  if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    return { text: new TextDecoder("utf-16be").decode(bytes.subarray(2)), encoding: "utf16be" };
  }
  if (hint === "gbk") return { text: new TextDecoder("gbk").decode(bytes), encoding: "gbk" };
  try {
    return { text: new TextDecoder("utf-8", { fatal: true }).decode(bytes), encoding: "utf8" };
  } catch {
    return { text: new TextDecoder("gbk").decode(bytes), encoding: "gbk" };
  }
}

/* ---------------- 分隔符嗅探与 CSV 读写 ---------------- */
function countOutsideQuotes(line: string, delimiter: string): number {
  let n = 0, quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { if (quoted && line[i + 1] === '"') i++; else quoted = !quoted; }
    else if (!quoted && ch === delimiter) n++;
  }
  return n;
}

/** 按前 20 行各候选分隔符出现次数的一致性打分；欧洲 Excel 常用分号。 */
export function sniffDelimiter(text: string): Delimiter {
  const lines = text.replace(/^\uFEFF/, "").split(/\r\n|\r|\n/).filter((l) => l.length).slice(0, 20);
  if (!lines.length) return ",";
  let best: Delimiter = ",", bestScore = -1;
  for (const d of [",", ";", "\t", "|"] as Delimiter[]) {
    const counts = lines.map((l) => countOutsideQuotes(l, d));
    const mode = Math.max(...counts);
    if (mode === 0) continue;
    const consistent = counts.filter((c) => c === mode).length;
    const score = consistent * 100 + mode;
    if (score > bestScore) { bestScore = score; best = d; }
  }
  return best;
}

export function csvEscapeCell(value: string, delimiter: string = ","): string {
  if (value.includes('"') || value.includes("\r") || value.includes("\n") || value.includes(delimiter)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function rowsToCsv(rows: string[][], delimiter: string = ","): string {
  return rows.map((row) => row.map((v) => csvEscapeCell(v, delimiter)).join(delimiter)).join("\r\n");
}

/* ---------------- Excel 日期序列号还原 ---------------- */
const BUILTIN_DATE_FORMATS = new Set([
  14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36,
  45, 46, 47, 50, 57,
]);
const BUILTIN_TIME_FORMATS = new Set([18, 19, 20, 21, 32, 33, 45, 46, 47]);

export function dateFormatKind(
  numFmtId: number,
  formatCode?: string,
): "date" | "time" | "datetime" | null {
  if (BUILTIN_DATE_FORMATS.has(numFmtId)) {
    return BUILTIN_TIME_FORMATS.has(numFmtId) ? (numFmtId === 22 ? "datetime" : "time") : "date";
  }
  if (!formatCode) return null;
  // 去掉引号字面量、[颜色]、转义字符后看是否含日期/时间标记
  const code = formatCode.replace(/"[^"]*"/g, "").replace(/\[[^\]]*\]/g, "").replace(/\\./g, "").toLowerCase();
  const hasDate = /[ymd]/.test(code) || code.includes("年") || code.includes("月") || code.includes("日");
  const hasTime = /[hs]/.test(code) || /m{1,2}\s*:/.test(code) || /:\s*m/.test(code);
  if (hasDate && hasTime) return "datetime";
  if (hasDate) return "date";
  if (hasTime) return "time";
  return null;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Excel 序列号 → 可读日期。1900 系统含假闰日（序列号 60 = 1900-02-29 不存在）。 */
export function excelSerialToText(
  serial: number,
  kind: "date" | "time" | "datetime",
  date1904 = false,
): string {
  if (!Number.isFinite(serial) || serial < 0) return String(serial);
  const days = Math.floor(serial);
  const frac = serial - days;
  let datePart = "";
  if (kind !== "time") {
    let ms: number;
    if (date1904) ms = Date.UTC(1904, 0, 1) + days * 86400000;
    else ms = Date.UTC(1899, 11, 31) + (days > 59 ? days - 1 : days) * 86400000;
    const d = new Date(ms);
    datePart = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  }
  if (kind === "date") return datePart;
  const totalSeconds = Math.round(frac * 86400);
  const h = Math.floor(totalSeconds / 3600), m = Math.floor((totalSeconds % 3600) / 60), s = totalSeconds % 60;
  const timePart = `${pad(h)}:${pad(m)}:${pad(s)}`;
  return kind === "time" ? timePart : `${datePart} ${timePart}`;
}

/* ---------------- CSV → Excel 单元格类型推断 ---------------- */
export type InferredCell =
  | { kind: "text"; value: string }
  | { kind: "number"; value: number }
  | { kind: "boolean"; value: boolean }
  | { kind: "date"; serial: number };

/**
 * 数字/日期/布尔还原为真类型，但护住编号：前导零、超过 15 位纯数字（身份证/银行卡）、
 * 含 + 号电话一律保持文本，避免 Excel 把编号吃掉。
 */
export function inferCell(raw: string): InferredCell {
  const value = raw.trim();
  if (!value) return { kind: "text", value: raw };
  if (/^(true|false)$/i.test(value)) return { kind: "boolean", value: value.toLowerCase() === "true" };
  const dateMatch = value.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (dateMatch) {
    const [, y, mo, d, h = "0", mi = "0", s = "0"] = dateMatch;
    const ms = Date.UTC(+y, +mo - 1, +d, +h, +mi, +s);
    const check = new Date(ms);
    if (check.getUTCFullYear() === +y && check.getUTCMonth() === +mo - 1 && check.getUTCDate() === +d) {
      const days = Math.floor(ms / 86400000) - Math.floor(Date.UTC(1899, 11, 31) / 86400000);
      const serial = days + (ms % 86400000) / 86400000 + (days > 59 ? 1 : 0);
      return { kind: "date", serial };
    }
  }
  if (/^\+\d{7,}$/.test(value)) return { kind: "text", value: raw }; // 国际电话保持文本
  if (/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(value)) {
    const digits = value.replace(/^[+-]/, "").replace(".", "").replace(/[eE].*$/, "");
    const leadingZero = /^0\d/.test(value.replace(/^[+-]/, ""));
    if (!leadingZero && digits.length <= 15) return { kind: "number", value: Number(value) };
  }
  if (/^[+-]?\d+(\.\d+)?%$/.test(value)) {
    return { kind: "number", value: Number(value.slice(0, -1)) / 100 };
  }
  return { kind: "text", value: raw };
}

export function sanitizeSheetName(name: string): string {
  const clean = name.replace(/[\\/?*[\]:]/g, " ").trim().slice(0, 31);
  return clean || "Sheet1";
}

export function safeFilePart(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, "_").trim() || "sheet";
}
