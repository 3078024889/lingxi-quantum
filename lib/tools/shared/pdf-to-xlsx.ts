"use client";

/**
 * PDF -> Excel core.
 *
 * Diagnosis first, conversion second: a PDF with no text layer (scanned /
 * image-only) and a PDF that has text but no table structure are different
 * problems with different next steps, and must never be reported as one.
 *  - "no-text-layer":  route to PDF OCR (the workbench hands the file over
 *    automatically; PdfOcrWorkbench then calls back into this module).
 *  - "text-no-table":  readable text exists, no stable columns were found.
 *    The text is still saved to Excel for reference; OCR would not help.
 *  - "table-found":    at least one page produced a structured table.
 *
 * Everything runs locally in the browser (pdf.js + ExcelJS, both lazily
 * imported) so the 2GB .cn server and the free Vercel/Cloudflare quotas
 * are never involved.
 */

type PdfTextItem = { str?: string; transform?: number[]; width?: number; height?: number };
export type PositionedTextToken = { text: string; x: number; y: number; width: number; height: number };
type RowToken = { text: string; x: number; right: number; height: number };

export type PdfTableDiagnosis = "no-text-layer" | "text-no-table" | "table-found";
export type PdfSheetMode = "per-page" | "merged";
export type PdfTableOutput = "xlsx" | "csv" | "both";

export type PdfToXlsxOptions = {
  /** 1-based page numbers, or a range string like "1-3,5". Empty = all pages. */
  pages?: number[] | string;
  /** One worksheet per page (default) or one merged sheet for the whole table. */
  sheetMode?: PdfSheetMode;
  /** In merged mode, prepend a "Page" column so rows stay traceable. Default true. */
  mergedPageColumn?: boolean;
  /** Output file format(s). Default "xlsx". CSV is UTF-8 with BOM for Excel. */
  output?: PdfTableOutput;
  /** Keep the readable source text on its own sheet for checking. Default true. */
  includeSourceText?: boolean;
  /** Convert numbers / money / percents / dates to real Excel values. Default true. */
  detectNumbers?: boolean;
  /** Re-create wide title / merged cells as merged Excel cells. Default true. */
  mergeSpans?: boolean;
  /** Progress callback: (stage, currentPage, totalPages). */
  onProgress?: (stage: "read" | "build", current: number, total: number) => void;
};

export type PdfPageReport = {
  page: number;
  tokens: number;
  textLines: number;
  hasTable: boolean;
  columns: number;
  tableRows: number;
  confidence: number;
};

export type PdfTableFile = { name: string; blob: Blob; mime: string; size: number };

export type PdfToXlsxResult = {
  /** Primary file (XLSX when requested, otherwise the first CSV). */
  name: string;
  blob: Blob;
  /** All produced files (XLSX and/or one CSV per sheet). */
  files: PdfTableFile[];
  diagnosis: PdfTableDiagnosis;
  /** Number of table worksheets produced. */
  pages: number;
  /** Total rows written, table rows + source-text lines (legacy field). */
  rows: number;
  tableRows: number;
  columns: number;
  tokens: number;
  confidence: number;
  textLines: number;
  hasTables: boolean;
  pageReports: PdfPageReport[];
  /** First rows of each table sheet, for an on-page preview before download. */
  preview: Array<{ sheet: string; rows: string[][] }>;
};

/** Typed failure so the UI can give the right next step instead of guessing. */
export class PdfTableError extends Error {
  code: "NO_TEXT_LAYER" | "INVALID_PAGE_RANGE" | "ENCRYPTED_OR_DAMAGED";
  constructor(code: PdfTableError["code"]) {
    super(code);
    this.name = "PdfTableError";
    this.code = code;
  }
}

function clean(value: string) { return value.replace(/\s+/g, " ").trim(); }
function baseName(name: string) { return name.replace(/\.(pdf|txt)$/i, "") || "table"; }

/** Parse "1-3,5,8-10" into sorted unique 1-based pages. Empty input = all pages. */
export function parsePageRange(raw: string, total: number): number[] {
  if (!raw.trim()) return Array.from({ length: total }, (_, i) => i + 1);
  const out = new Set<number>();
  for (const token of raw.split(/[,，]/)) {
    const part = token.trim();
    if (!part) continue;
    if (!/^\d+(?:\s*[-–~]\s*\d+)?$/.test(part)) return [];
    const [a, b = a] = part.split(/[-–~]/).map(Number);
    if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || a < 1 || b > total || b < a) return [];
    for (let i = a; i <= b; i++) out.add(i);
  }
  return [...out].sort((x, y) => x - y);
}

/* ------------------------------------------------------------------ */
/* Cell typing: keep money / percent / date / number formats usable    */
/* ------------------------------------------------------------------ */

export type TypedCell = { value: string | number | Date; numFmt?: string };

const CURRENCY: Record<string, string> = {
  "¥": '"¥"#,##0.00', "￥": '"¥"#,##0.00', "$": '"$"#,##0.00',
  "€": '"€"#,##0.00', "£": '"£"#,##0.00', "HK$": '"HK$"#,##0.00',
};

/**
 * Turn a text cell into a real Excel value when it unambiguously is one.
 * Codes with leading zeros (00123), phone-like strings and mixed text stay
 * text so nothing is silently corrupted.
 */
export function parseCellValue(raw: string): TypedCell {
  const text = clean(raw);
  if (!text) return { value: "" };

  // Dates: 2026-12-24 / 2026/12/24 / 2026.12.24 (optionally with time dropped).
  const date = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (date) {
    const [, y, m, d] = date.map(Number) as unknown as number[];
    const value = new Date(Date.UTC(y, m - 1, d));
    if (value.getUTCFullYear() === y && value.getUTCMonth() === m - 1 && value.getUTCDate() === d) {
      return { value, numFmt: "yyyy-mm-dd" };
    }
    return { value: text };
  }

  let body = text;
  let negative = false;
  // Accounting negatives: (1,234.56)
  if (/^\(.+\)$/.test(body)) { negative = true; body = body.slice(1, -1).trim(); }

  let numFmt: string | undefined;
  for (const symbol of Object.keys(CURRENCY).sort((a, b) => b.length - a.length)) {
    if (body.startsWith(symbol)) { numFmt = CURRENCY[symbol]; body = body.slice(symbol.length).trim(); break; }
    if (body.endsWith(symbol)) { numFmt = CURRENCY[symbol]; body = body.slice(0, -symbol.length).trim(); break; }
  }
  if (body.endsWith("元")) { numFmt = numFmt || '"¥"#,##0.00'; body = body.slice(0, -1).trim(); }

  let percent = false;
  if (body.endsWith("%") || body.endsWith("％")) { percent = true; body = body.slice(0, -1).trim(); }

  if (body.startsWith("+")) body = body.slice(1);
  if (body.startsWith("-") || body.startsWith("−")) { negative = !negative; body = body.slice(1); }

  // Plain or thousands-grouped number only; leading-zero codes stay text.
  if (!/^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/.test(body)) return { value: text };
  const intPart = body.split(".")[0].replace(/,/g, "");
  if (intPart.length > 1 && intPart.startsWith("0")) return { value: text };
  if (intPart.length > 15) return { value: text }; // beyond Excel precision: keep exact text

  let value = Number(body.replace(/,/g, ""));
  if (!Number.isFinite(value)) return { value: text };
  if (negative) value = -value;
  if (percent) return { value: value / 100, numFmt: "0.00%" };
  const decimals = body.includes(".") ? body.split(".")[1].length : 0;
  return { value, numFmt: numFmt || (decimals ? `#,##0.${"0".repeat(Math.min(decimals, 4))}` : "#,##0") };
}

export function rowsToCsv(rows: string[][]): string {
  const quote = (cell: string) => (/[",\n\r]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell);
  // BOM so Excel on Windows opens Chinese CSVs correctly.
  return "﻿" + rows.map((row) => row.map(quote).join(",")).join("\r\n") + "\r\n";
}

/* ------------------------------------------------------------------ */
/* Table structure inference from positioned text                      */
/* ------------------------------------------------------------------ */

function groupPageRows(tokens: PositionedTextToken[]) {
  const sorted = [...tokens].sort((a, b) => Math.abs(b.y - a.y) > 2 ? b.y - a.y : a.x - b.x);
  const rows: Array<{ y: number; height: number; tokens: PositionedTextToken[] }> = [];
  for (const token of sorted) {
    const tolerance = Math.max(2.5, Math.min(8, token.height * 0.65));
    let row = rows.find((r) => Math.abs(r.y - token.y) <= Math.max(tolerance, r.height * 0.55));
    if (!row) { row = { y: token.y, height: token.height, tokens: [] }; rows.push(row); }
    row.tokens.push(token);
    row.y = (row.y * (row.tokens.length - 1) + token.y) / row.tokens.length;
    row.height = Math.max(row.height, token.height);
  }
  rows.sort((a, b) => b.y - a.y);
  return rows.map((row) => {
    const items = [...row.tokens].sort((a, b) => a.x - b.x);
    const cells: RowToken[] = [];
    for (const item of items) {
      const text = clean(item.text); if (!text) continue;
      const right = item.x + Math.max(item.width, text.length * Math.max(2, item.height * 0.28));
      const previous = cells[cells.length - 1];
      const gap = previous ? item.x - previous.right : Number.POSITIVE_INFINITY;
      const joinThreshold = Math.max(3, Math.min(11, item.height * 0.7));
      if (previous && gap <= joinThreshold) {
        previous.text = clean(previous.text + " " + text);
        previous.right = Math.max(previous.right, right);
        previous.height = Math.max(previous.height, item.height);
      } else cells.push({ text, x: item.x, right, height: item.height });
    }
    return cells;
  }).filter((row) => row.length);
}

function modeColumnCount(rows: RowToken[][]) {
  const frequency = new Map<number, number>();
  for (const row of rows) if (row.length >= 2 && row.length <= 24) frequency.set(row.length, (frequency.get(row.length) || 0) + 1);
  let columns = 0, count = 0;
  for (const [value, hits] of frequency) if (hits > count || (hits === count && value > columns)) { columns = value; count = hits; }
  return { columns, count };
}

function inferColumns(rows: RowToken[][], expected: number) {
  const basis = rows.filter((row) => row.length === expected);
  const anchors: number[] = [];
  const tolerance = 16;
  for (const row of basis) for (const cell of row) {
    let best = -1, bestDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < anchors.length; i++) { const d = Math.abs(anchors[i] - cell.x); if (d < bestDist) { bestDist = d; best = i; } }
    if (best >= 0 && bestDist <= tolerance) anchors[best] = (anchors[best] + cell.x) / 2; else anchors.push(cell.x);
  }
  const sorted = anchors.sort((a, b) => a - b);
  if (sorted.length <= expected) return sorted;
  return sorted.map((x) => ({ x, hits: rows.reduce((n, row) => n + (row.some((cell) => Math.abs(cell.x - x) <= tolerance) ? 1 : 0), 0) }))
    .sort((a, b) => b.hits - a.hits || a.x - b.x).slice(0, expected).sort((a, b) => a.x - b.x).map((x) => x.x);
}

export type AlignedCell = { text: string; span: number };
export type AlignedRow = { cells: AlignedCell[]; title: boolean };

function alignRows(rows: RowToken[][]): { rows: AlignedRow[]; columns: number; confidence: number } {
  const mode = modeColumnCount(rows);
  if (mode.columns < 2 || mode.count < 2) return { rows: [], columns: 0, confidence: 0 };
  const columns = inferColumns(rows, mode.columns);
  if (columns.length < 2) return { rows: [], columns: 0, confidence: 0 };
  const tolerance = 20;
  const tableLeft = columns[0];
  const tableRight = Math.max(...rows.flatMap((row) => row.map((cell) => cell.right)));
  const tableWidth = Math.max(1, tableRight - tableLeft);

  const aligned: AlignedRow[] = [];
  for (const row of rows) {
    // A lone wide cell (report title / merged header) becomes a merged row
    // instead of being dropped, when it clearly spans the table width.
    if (row.length === 1 && row[0].right - row[0].x >= tableWidth * 0.55 && row[0].x <= tableLeft + tolerance * 2) {
      aligned.push({ cells: [{ text: row[0].text, span: columns.length }], title: true });
      continue;
    }
    const cells: AlignedCell[] = Array.from({ length: columns.length }, () => ({ text: "", span: 1 }));
    let matched = 0;
    for (const cell of row) {
      let index = 0, best = Number.POSITIVE_INFINITY;
      for (let i = 0; i < columns.length; i++) { const d = Math.abs(columns[i] - cell.x); if (d < best) { best = d; index = i; } }
      if (best > tolerance * 2.5) continue;
      matched++;
      // Span = how many further column anchors this cell's right edge covers.
      let span = 1;
      while (index + span < columns.length && cell.right > columns[index + span] + tolerance) span++;
      const target = cells[index];
      target.text = target.text ? clean(target.text + " " + cell.text) : cell.text;
      target.span = Math.max(target.span, span);
    }
    if (matched >= 2) aligned.push({ cells, title: false });
  }
  const structural = aligned.filter((row) => !row.title && row.cells.filter((c) => c.text).length >= 2);
  const confidence = Math.min(1, structural.length / Math.max(3, rows.length) * Math.min(1, mode.count / 3));
  if (structural.length < 2 || confidence < 0.34) return { rows: [], columns: columns.length, confidence };
  // Keep title rows only when they sit above/among real table rows.
  const firstStructural = aligned.findIndex((row) => !row.title);
  const kept = aligned.filter((row, i) => !row.title || i >= firstStructural - 1);
  return { rows: kept, columns: columns.length, confidence };
}

/* ------------------------------------------------------------------ */
/* Workbook / CSV assembly                                             */
/* ------------------------------------------------------------------ */

type SheetData = { name: string; rows: AlignedRow[]; columns: number; confidence: number };

function sheetRowsToText(rows: AlignedRow[]): string[][] {
  return rows.map((row) => {
    const out: string[] = [];
    for (const cell of row.cells) { out.push(cell.text); for (let i = 1; i < cell.span; i++) out.push(""); }
    while (out.length && out[out.length - 1] === "") out.pop();
    return out;
  });
}

function displayWidth(text: string) {
  let width = 0;
  for (const ch of text) width += /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/.test(ch) ? 2 : 1;
  return width;
}

function sanitizeSheetName(name: string, used: Set<string>) {
  let base = name.replace(/[\\/?*[\]:]/g, " ").trim().slice(0, 31) || "Sheet";
  let candidate = base, n = 2;
  while (used.has(candidate.toLowerCase())) {
    const suffix = ` (${n++})`;
    candidate = base.slice(0, 31 - suffix.length) + suffix;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

function looksLikeHeader(rows: AlignedRow[]): boolean {
  const first = rows.find((row) => !row.title);
  if (!first) return false;
  const cells = first.cells.filter((c) => c.text);
  if (cells.length < 2) return false;
  const numeric = cells.filter((c) => typeof parseCellValue(c.text).value !== "string").length;
  return numeric <= cells.length / 3;
}

async function buildXlsx(
  fileName: string,
  sheets: SheetData[],
  textRows: Array<{ page: number; lines: string[] }>,
  options: Required<Pick<PdfToXlsxOptions, "includeSourceText" | "detectNumbers" | "mergeSpans">>,
): Promise<Blob> {
  const ExcelJSImport = await import("exceljs");
  const ExcelJS = (ExcelJSImport as any).default || ExcelJSImport;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "LINGXIFIELD";
  workbook.created = new Date();
  const usedNames = new Set<string>();

  const writeSheet = (sheet: SheetData) => {
    const ws = workbook.addWorksheet(sanitizeSheetName(sheet.name, usedNames));
    const header = looksLikeHeader(sheet.rows);
    let headerWritten = false;
    sheet.rows.forEach((row, rowIndex) => {
      const excelRow = ws.getRow(rowIndex + 1);
      let col = 1;
      for (const cell of row.cells) {
        const target = excelRow.getCell(col);
        if (cell.text) {
          if (options.detectNumbers && !row.title) {
            const typed = parseCellValue(cell.text);
            target.value = typed.value;
            if (typed.numFmt) target.numFmt = typed.numFmt;
          } else target.value = cell.text;
        }
        if (options.mergeSpans && cell.span > 1) {
          try { ws.mergeCells(rowIndex + 1, col, rowIndex + 1, col + cell.span - 1); } catch { /* overlap: keep unmerged */ }
        }
        col += cell.span;
      }
      if (row.title) {
        excelRow.font = { bold: true, size: 13 };
        excelRow.alignment = { horizontal: "center", vertical: "middle" };
      } else if (header && !headerWritten) {
        headerWritten = true;
        excelRow.font = { bold: true };
        excelRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8EAF6" } };
        ws.views = [{ state: "frozen", ySplit: rowIndex + 1 }];
        ws.autoFilter = { from: { row: rowIndex + 1, column: 1 }, to: { row: rowIndex + 1, column: Math.max(1, sheet.columns) } };
      }
    });
    for (let col = 1; col <= Math.max(1, sheet.columns); col++) {
      let max = 8;
      for (const row of sheet.rows) {
        let at = 1;
        for (const cell of row.cells) {
          if (at === col && cell.span === 1) max = Math.max(max, displayWidth(cell.text) + 2);
          at += cell.span;
        }
      }
      ws.getColumn(col).width = Math.min(50, max);
    }
    if (!ws.views?.length) ws.views = [{ state: "frozen", ySplit: sheet.rows.length > 1 ? 1 : 0 }];
  };

  for (const sheet of sheets) writeSheet(sheet);

  if (options.includeSourceText && textRows.some((p) => p.lines.length)) {
    const ws = workbook.addWorksheet(sanitizeSheetName("Extracted Text", usedNames));
    ws.addRow(["Page", "Text"]);
    ws.getRow(1).font = { bold: true };
    for (const page of textRows) for (const line of page.lines) ws.addRow([page.page, line]);
    ws.getColumn(1).width = 10;
    ws.getColumn(2).width = 100;
    ws.views = [{ state: "frozen", ySplit: 1 }];
  }
  if (!workbook.worksheets.length) workbook.addWorksheet("Sheet1");

  const bytes = await workbook.xlsx.writeBuffer();
  return new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

/* ------------------------------------------------------------------ */
/* Public entry points (backward compatible)                           */
/* ------------------------------------------------------------------ */

export async function positionedTextPagesToXlsx(
  fileName: string,
  inputPages: Array<{ name?: string; page?: number; tokens: PositionedTextToken[] }>,
  options: PdfToXlsxOptions = {},
): Promise<PdfToXlsxResult> {
  const sheetMode = options.sheetMode || "per-page";
  const output = options.output || "xlsx";
  const includeSourceText = options.includeSourceText !== false;
  const detectNumbers = options.detectNumbers !== false;
  const mergeSpans = options.mergeSpans !== false;

  const pageReports: PdfPageReport[] = [];
  const textRows: Array<{ page: number; lines: string[] }> = [];
  const perPageSheets: SheetData[] = [];
  let totalTokens = 0, tableRows = 0, maxColumns = 0, textLines = 0;

  inputPages.forEach((input, i) => {
    const pageNo = input.page || i + 1;
    totalTokens += input.tokens.length;
    const rows = groupPageRows(input.tokens);
    const lines = rows.map((row) => row.map((cell) => cell.text).join(" "));
    textRows.push({ page: pageNo, lines });
    textLines += lines.length;
    const table = alignRows(rows);
    const structural = table.rows.filter((row) => !row.title).length;
    pageReports.push({
      page: pageNo, tokens: input.tokens.length, textLines: lines.length,
      hasTable: table.rows.length > 0, columns: table.columns,
      tableRows: structural, confidence: table.confidence,
    });
    if (!table.rows.length) return;
    tableRows += structural;
    maxColumns = Math.max(maxColumns, table.columns);
    perPageSheets.push({
      name: input.name || `Page ${pageNo}`,
      rows: table.rows, columns: table.columns, confidence: table.confidence,
    });
  });

  const hasText = textLines > 0;
  const hasTables = perPageSheets.length > 0;
  const diagnosis: PdfTableDiagnosis = !hasText ? "no-text-layer" : hasTables ? "table-found" : "text-no-table";
  if (!hasText) throw new PdfTableError("NO_TEXT_LAYER");

  // Sheet assembly: per page, or one merged sheet (repeated page headers and
  // repeated titles dropped, optional Page column keeps rows traceable).
  let sheets: SheetData[] = perPageSheets;
  if (sheetMode === "merged" && perPageSheets.length) {
    const withPageColumn = options.mergedPageColumn !== false;
    const mergedRows: AlignedRow[] = [];
    let headerSignature = "";
    perPageSheets.forEach((sheet, sheetIndex) => {
      const pageNo = pageReports.filter((r) => r.hasTable)[sheetIndex]?.page || sheetIndex + 1;
      for (const row of sheet.rows) {
        const signature = row.cells.map((c) => c.text).join("");
        if (!row.title && looksLikeHeader([row])) {
          if (headerSignature && signature === headerSignature) continue; // repeated header
          headerSignature = signature;
        }
        if (row.title && sheetIndex > 0) continue; // keep only the first title
        mergedRows.push(withPageColumn && !row.title
          ? { title: false, cells: [{ text: String(pageNo), span: 1 }, ...row.cells] }
          : row);
      }
    });
    if (withPageColumn && mergedRows.length) {
      const headerIndex = mergedRows.findIndex((row) => !row.title);
      if (headerIndex >= 0 && looksLikeHeader([mergedRows[headerIndex]])) {
        mergedRows[headerIndex].cells[0] = { text: "Page", span: 1 };
      }
    }
    sheets = [{
      name: "Table",
      rows: mergedRows,
      columns: maxColumns + (withPageColumn ? 1 : 0),
      confidence: perPageSheets.reduce((n, s) => n + s.confidence, 0) / perPageSheets.length,
    }];
  }

  options.onProgress?.("build", 1, 1);
  const files: PdfTableFile[] = [];
  const base = baseName(fileName);
  if (output === "xlsx" || output === "both") {
    const blob = await buildXlsx(fileName, sheets, textRows, { includeSourceText, detectNumbers, mergeSpans });
    files.push({
      name: `${base}.xlsx`, blob, size: blob.size,
      mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
  }
  if (output === "csv" || output === "both") {
    const csvSheets = sheets.length ? sheets : [{
      name: "Extracted Text", columns: 2, confidence: 0,
      rows: textRows.flatMap((p) => p.lines.map((line): AlignedRow => ({
        title: false, cells: [{ text: String(p.page), span: 1 }, { text: line, span: 1 }],
      }))),
    }];
    for (const sheet of csvSheets) {
      const blob = new Blob([rowsToCsv(sheetRowsToText(sheet.rows))], { type: "text/csv;charset=utf-8" });
      const suffix = csvSheets.length > 1 ? `-${sheet.name.replace(/[^\w-]+/g, "-")}` : "";
      files.push({ name: `${base}${suffix}.csv`, blob, size: blob.size, mime: "text/csv;charset=utf-8" });
    }
  }

  const confidence = perPageSheets.length
    ? perPageSheets.reduce((n, s) => n + s.confidence, 0) / perPageSheets.length : 0;
  return {
    name: files[0].name,
    blob: files[0].blob,
    files,
    diagnosis,
    pages: sheets.length,
    rows: tableRows + textLines,
    tableRows,
    columns: Math.max(maxColumns, hasTables ? 0 : 2),
    tokens: totalTokens,
    confidence,
    textLines,
    hasTables,
    pageReports,
    preview: sheets.map((sheet) => ({ sheet: sheet.name, rows: sheetRowsToText(sheet.rows).slice(0, 21) })),
  };
}

export async function pdfToXlsx(file: File, options: PdfToXlsxOptions = {}): Promise<PdfToXlsxResult> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
  let pdf: any;
  try {
    pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  } catch {
    throw new PdfTableError("ENCRYPTED_OR_DAMAGED");
  }
  try {
    const selected = Array.isArray(options.pages)
      ? [...new Set(options.pages)].filter((p) => p >= 1 && p <= pdf.numPages).sort((a, b) => a - b)
      : parsePageRange(options.pages || "", pdf.numPages);
    if (!selected.length) throw new PdfTableError("INVALID_PAGE_RANGE");

    const pages: Array<{ name: string; page: number; tokens: PositionedTextToken[] }> = [];
    for (let i = 0; i < selected.length; i++) {
      const pageNo = selected[i];
      options.onProgress?.("read", i + 1, selected.length);
      const page = await pdf.getPage(pageNo);
      const content = await page.getTextContent();
      const tokens: PositionedTextToken[] = [];
      for (const raw of content.items as PdfTextItem[]) {
        const text = clean(String(raw.str || ""));
        const m = raw.transform;
        if (!text || !Array.isArray(m) || m.length < 6) continue;
        const height = Math.max(6, Number(raw.height) || Math.hypot(Number(m[2]) || 0, Number(m[3]) || 0) || 10);
        tokens.push({ text, x: Number(m[4]) || 0, y: Number(m[5]) || 0, width: Math.max(0, Number(raw.width) || 0), height });
      }
      pages.push({ name: `Page ${pageNo}`, page: pageNo, tokens });
    }
    return await positionedTextPagesToXlsx(file.name, pages, options);
  } finally {
    try { await pdf.destroy(); } catch { /* already closed */ }
  }
}
