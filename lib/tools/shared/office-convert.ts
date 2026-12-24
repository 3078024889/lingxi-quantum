"use client";

import {openBoundedArchive,readArchiveText} from '@/lib/files/bounded-archive';
import {decodeXmlEntities as decodeXml} from '@/lib/files/xml-entities';
import JSZip from "jszip";
import { parseGenericDocument } from "@/lib/files/document-intake";
import {
  dateFormatKind, decodeTableBytes, encodeCsvText, excelSerialToText, inferCell,
  rowsToCsv, safeFilePart, sanitizeSheetName, sniffDelimiter,
  type CsvEncoding, type Delimiter,
} from "@/lib/tools/shared/table-convert";

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function parseDelimited(text: string, delimiter: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
        continue;
      }
      if (ch === '"') {
        quoted = false;
        continue;
      }
      cell += ch;
      continue;
    }

    if (ch === '"') {
      quoted = true;
      continue;
    }
    if (ch === delimiter) {
      row.push(cell);
      cell = "";
      continue;
    }
    if (ch === "\n") {
      row.push(cell.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      cell = "";
      continue;
    }
    cell += ch;
  }

  row.push(cell.replace(/\r$/, ""));
  if (row.some((value) => value.length) || rows.length === 0) rows.push(row);
  return rows;
}

function columnName(index: number) {
  let n = index + 1;
  let out = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    out = String.fromCharCode(65 + r) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function worksheetXml(rows: string[][], inferTypes = true) {
  const columns = rows.reduce((max, row) => Math.max(max, row.length), 0);
  const widths = Array.from({ length: columns }, (_, c) => {
    const longest = rows.slice(0, 200).reduce((m, r) => Math.max(m, [...(r[c] ?? "")].length), 0);
    return Math.min(48, Math.max(10, longest + 2));
  });
  const body = rows
    .map(
      (row, r) =>
        `<row r="${r + 1}">${row
          .map((value, c) => {
            const ref = `${columnName(c)}${r + 1}`;
            if (!value) return "";
            const cell = inferTypes && r > 0 ? inferCell(value) : { kind: "text" as const, value };
            if (cell.kind === "number") return `<c r="${ref}"><v>${cell.value}</v></c>`;
            if (cell.kind === "boolean") return `<c r="${ref}" t="b"><v>${cell.value ? 1 : 0}</v></c>`;
            if (cell.kind === "date") return `<c r="${ref}" s="1"><v>${cell.serial}</v></c>`;
            return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
          })
          .join("")}</row>`,
    )
    .join("");
  const cols = widths.map((w, c) => `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`).join("");
  const filter = columns > 0 && rows.length > 1
    ? `<autoFilter ref="A1:${columnName(columns - 1)}${rows.length}"/>` : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${cols}</cols>
<sheetData>${body}</sheetData>
${filter}
</worksheet>`;
}

export type DelimitedOptions = {
  encoding?: "auto" | "utf8" | "gbk";
  delimiter?: "auto" | Delimiter;
  inferTypes?: boolean;
};

export type DelimitedInspect = {
  encoding: string; delimiter: Delimiter; rows: number; columns: number; preview: string[][];
};

/** 转换前先看清：识别到的编码、分隔符、行列数与前 10 行预览。 */
export async function inspectDelimited(file: File, opts: DelimitedOptions = {}): Promise<DelimitedInspect> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { text, encoding } = decodeTableBytes(bytes, opts.encoding ?? "auto");
  const delimiter = opts.delimiter && opts.delimiter !== "auto"
    ? opts.delimiter
    : /\.tsv$/i.test(file.name) ? "\t" : sniffDelimiter(text);
  const rows = parseDelimited(text.replace(/^\uFEFF/, ""), delimiter);
  return {
    encoding, delimiter,
    rows: rows.length,
    columns: rows.reduce((m, r) => Math.max(m, r.length), 0),
    preview: rows.slice(0, 10),
  };
}

export async function delimitedToXlsx(file: File, opts: DelimitedOptions = {}) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { text, encoding } = decodeTableBytes(bytes, opts.encoding ?? "auto");
  const delimiter = opts.delimiter && opts.delimiter !== "auto"
    ? opts.delimiter
    : /\.tsv$/i.test(file.name) || file.type === "text/tab-separated-values" ? "\t" : sniffDelimiter(text);
  const rows = parseDelimited(text.replace(/^\uFEFF/, ""), delimiter);
  const zip = new JSZip();
  const sheetName = sanitizeSheetName(file.name.replace(/\.(csv|tsv)$/i, ""));

  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`,
  );

  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
  );

  zip.file(
    "xl/workbook.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets><sheet name="${escapeXml(sheetName)}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`,
  );

  zip.file(
    "xl/_rels/workbook.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
  );

  zip.file(
    "xl/styles.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="1"><fill><patternFill patternType="none"/></fill></fills>
<borders count="1"><border/></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy-mm-dd hh:mm:ss"/></numFmts>
<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>
</styleSheet>`,
  );

  zip.file("xl/worksheets/sheet1.xml", worksheetXml(rows, opts.inferTypes ?? true));

  const blob = await zip.generateAsync({
    type: "blob",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    compression: "DEFLATE",
  });

  const base = file.name.replace(/\.(csv|tsv)$/i, "") || "table";
  return {
    name: `${base}.xlsx`,
    blob,
    rows: rows.length,
    columns: rows.reduce((max,row)=>Math.max(max,row.length),0),
    encoding,
    delimiter,
  };
}

function sharedStrings(xml: string) {
  return [...xml.matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map((hit) =>
    decodeXml([...(hit[1]??'').matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((x) => x[1]).join("")),
  );
}

type SheetStyleInfo = { dateKinds: ("date" | "time" | "datetime" | null)[]; date1904: boolean };

function parseStyles(xml: string | null, date1904: boolean): SheetStyleInfo {
  if (!xml) return { dateKinds: [], date1904 };
  const custom = new Map<number, string>();
  for (const hit of xml.matchAll(/<numFmt\b[^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]*)"/g)) {
    custom.set(Number(hit[1]), decodeXml(hit[2]));
  }
  const xfsBlock = xml.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/)?.[1] ?? "";
  const dateKinds = [...xfsBlock.matchAll(/<xf\b([^>]*?)(?:\/>|>)/g)].map((hit) => {
    const id = Number(hit[1].match(/numFmtId="(\d+)"/)?.[1] ?? 0);
    return dateFormatKind(id, custom.get(id));
  });
  return { dateKinds, date1904 };
}

function sheetToRows(xml: string, shared: string[], styles?: SheetStyleInfo) {
  const rows: string[][] = [];
  let cells=0;
  for (const rowHit of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const rowBody=rowHit[2]??'';
    const declaredRow=rowHit[1].match(/\br="(\d+)"/)?.[1];
    const firstCellRow=rowBody.match(/<c\b[^>]*\br="[A-Z]+(\d+)"/i)?.[1];
    const rowIndex=Number(declaredRow||firstCellRow||rows.length+1)-1;
    if(!Number.isSafeInteger(rowIndex)||rowIndex<0||rowIndex>=1048576||rows[rowIndex])throw Error('XLSX_ROW_INVALID');
    const row: string[] = [];
    const seen=new Set<number>();
    for (const cellHit of rowBody.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cellHit[1];
      const body = cellHit[2]??'';
      const reference=attrs.match(/\br="([^"]+)"/)?.[1];
      const ref=reference?.match(/^([A-Z]+)(\d+)$/i);
      if(reference&&(!ref||Number(ref[2])!==rowIndex+1))throw Error('XLSX_CELL_REFERENCE_INVALID');
      let index=row.length;
      if(ref){index=0;for(const ch of ref[1].toUpperCase())index=index*26+(ch.charCodeAt(0)-64);index--;}
      if(!Number.isSafeInteger(index)||index<0||index>=16384)throw Error('XLSX_COLUMN_INVALID');
      if(seen.has(index))throw Error('XLSX_CELL_DUPLICATE');seen.add(index);
      cells+=Math.max(0,index+1-row.length);if(cells>2000000)throw Error('XLSX_GRID_TOO_LARGE');

      const type = (attrs.match(/\bt="([^"]+)"/) || [])[1] || "";
      const raw = (body.match(/<v>([\s\S]*?)<\/v>/) || [])[1] ?? "";
      const inline = (body.match(/<is>([\s\S]*?)<\/is>/) || [])[1] || "";

      let value = "";
      if (type === "s") value = shared[Number(raw)] ?? raw;
      else if (type === "inlineStr") {
        value = decodeXml(
          [...inline.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((x) => x[1]).join(""),
        );
      } else if (type === "b") value = raw === "1" ? "TRUE" : "FALSE";
      else if (type === "e" || type === "str") value = decodeXml(raw);
      else {
        value = decodeXml(raw);
        // 日期单元格在文件里只是序列号，按单元格格式还原成可读日期
        const styleIndex = Number(attrs.match(/\bs="(\d+)"/)?.[1] ?? -1);
        const kind = styles?.dateKinds[styleIndex];
        if (kind && value !== "" && Number.isFinite(Number(value))) {
          value = excelSerialToText(Number(value), kind, styles?.date1904);
        }
      }

      while (row.length <= index) row.push("");
      row[index] = value;
    }
    rows[rowIndex]=row;
  }
  return rows;
}

export type XlsxSheetInfo = {
  name: string; state: string; rows: number; columns: number; preview: string[][];
};
export type XlsxToCsvOptions = {
  /** 只导出这些工作表（按名称）；不传 = 全部可见表 */
  sheets?: string[];
  delimiter?: Delimiter;
  encoding?: CsvEncoding;
  skipEmptyRows?: boolean;
};

async function readWorkbook(file: File) {
  const zip = await openBoundedArchive(file);
  const sharedXml = await readArchiveText(zip, "xl/sharedStrings.xml");
  const shared = sharedXml ? sharedStrings(sharedXml) : [];
  const workbookXml = (await readArchiveText(zip, "xl/workbook.xml")) ?? "";
  const date1904 = /<workbookPr\b[^>]*date1904="(?:1|true)"/i.test(workbookXml);
  const styles = parseStyles(await readArchiveText(zip, "xl/styles.xml"), date1904);
  const relsXml = (await readArchiveText(zip, "xl/_rels/workbook.xml.rels")) ?? "";
  const relTargets = new Map<string, string>();
  for (const hit of relsXml.matchAll(/<Relationship\b([^>]*?)\/>/g)) {
    const id = hit[1].match(/\bId="([^"]+)"/)?.[1];
    const target = hit[1].match(/\bTarget="([^"]+)"/)?.[1];
    if (id && target) relTargets.set(id, target.replace(/^\/?xl\//, "").replace(/^\//, ""));
  }
  const sheets: { name: string; state: string; path: string }[] = [];
  for (const hit of workbookXml.matchAll(/<sheet\b([^>]*?)\/>/g)) {
    const name = decodeXml(hit[1].match(/\bname="([^"]*)"/)?.[1] ?? "");
    const state = hit[1].match(/\bstate="([^"]+)"/)?.[1] ?? "visible";
    const rid = hit[1].match(/\br:id="([^"]+)"/)?.[1] ?? "";
    const target = relTargets.get(rid);
    if (name && target) sheets.push({ name, state, path: `xl/${target}` });
  }
  if (!sheets.length) {
    // 兜底：按文件顺序（旧文件可能缺 workbook 关系）
    const paths = Object.keys(zip.files)
      .filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(n))
      .sort((a, b) => Number(a.match(/sheet(\d+)/i)?.[1] || 0) - Number(b.match(/sheet(\d+)/i)?.[1] || 0));
    paths.forEach((path, i) => sheets.push({ name: `Sheet${i + 1}`, state: "visible", path }));
  }
  if (!sheets.length) throw new Error("XLSX_WORKSHEET_MISSING");
  const loaded = [];
  for (const sheet of sheets) {
    const xml = await readArchiveText(zip, sheet.path);
    if (!xml) continue;
    const rows = sheetToRows(xml, shared, styles);
    loaded.push({ ...sheet, rows });
  }
  return loaded;
}

/** 转换前先看清：每张工作表的真实名称、行列数与前 10 行预览，勾选要导出的表。 */
export async function inspectXlsx(file: File): Promise<XlsxSheetInfo[]> {
  const sheets = await readWorkbook(file);
  return sheets.map((sheet) => ({
    name: sheet.name,
    state: sheet.state,
    rows: sheet.rows.length,
    columns: sheet.rows.reduce((m, r) => Math.max(m, r.length), 0),
    preview: sheet.rows.slice(0, 10),
  }));
}

export async function xlsxToCsvFiles(file: File, opts: XlsxToCsvOptions = {}) {
  const sheets = await readWorkbook(file);
  const selected = opts.sheets?.length
    ? sheets.filter((sheet) => opts.sheets!.includes(sheet.name))
    : sheets.filter((sheet) => sheet.state === "visible");
  const delimiter = opts.delimiter ?? ",";
  const encoding = opts.encoding ?? "utf8-bom";
  const base = file.name.replace(/\.xlsx$/i, "") || "workbook";
  const usedNames = new Set<string>();
  const outputs: { name: string; blob: Blob; rows: number; columns: number; sheet: string; unmappable: number }[] = [];

  for (const sheet of selected) {
    let rows = sheet.rows;
    if (opts.skipEmptyRows) rows = rows.filter((row) => row.some((v) => v !== ""));
    const csv = rowsToCsv(rows, delimiter);
    const { bytes, unmappable } = encodeCsvText(csv, encoding);
    const blob = new Blob([bytes.buffer as ArrayBuffer], { type: "text/csv;charset=utf-8" });
    let name = selected.length === 1 && sheets.length === 1
      ? `${base}.csv`
      : `${base}-${safeFilePart(sheet.name)}.csv`;
    if (usedNames.has(name)) name = `${base}-${safeFilePart(sheet.name)}-${outputs.length + 1}.csv`;
    usedNames.add(name);
    outputs.push({
      name, blob,
      rows: rows.length,
      columns: rows.reduce((max, row) => Math.max(max, row.length), 0),
      sheet: sheet.name,
      unmappable,
    });
  }
  return outputs;
}

export async function docxToText(file: File) {
  const parsed = await parseGenericDocument(file);
  if (!parsed || parsed.kind !== "docx") throw new Error("DOCX_PARSE_FAILED");

  const blob = new Blob([parsed.text], { type: "text/plain;charset=utf-8" });
  return {
    name: `${file.name.replace(/\.docx$/i, "") || "document"}.txt`,
    blob,
    characters: parsed.text.length,
  };
}
