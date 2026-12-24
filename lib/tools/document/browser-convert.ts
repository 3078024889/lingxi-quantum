"use client";

/**
 * Browser-local document conversion (zero server cost, file never uploads).
 *
 * Modern Office formats (DOCX/XLSX/PPTX and macro/template variants, ODF,
 * CSV/TSV/TXT/RTF) are parsed on-device with dynamically imported open
 * source libraries (mammoth, jszip) and rendered to A4 PDF pages via
 * html2canvas + pdf-lib. Heavy libraries load only when the user actually
 * picks such a file, so normal PDF signing pays no bundle cost.
 *
 * Legacy binary formats (DOC/XLS/PPT) have no reliable browser parser;
 * those still use the server conversion provider when configured, and are
 * gated honestly in the UI when it is not.
 */
const BROWSER_EXT = new Set([
  "docx", "docm", "dotx", "dotm",
  "xlsx", "xlsm", "xltx",
  "pptx", "pptm", "potx",
  "odt", "ods", "odp",
  "csv", "tsv", "txt", "rtf",
]);

function extOf(name: string) {
  return (name.split(".").pop() || "").toLowerCase();
}

export function isBrowserConvertibleDocument(file: File) {
  return BROWSER_EXT.has(extOf(file.name));
}

const PAGE_W = 794; // A4 at 96dpi
const PAGE_H = 1123;
const PAGE_PAD = 56;

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch] as string));
}

/** Strip scripts/handlers from converter-produced HTML before inserting. */
function sanitizeHtml(html: string) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script,iframe,object,embed,link,meta,form").forEach((el) => el.remove());
  doc.querySelectorAll("*").forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith("on") || ((name === "href" || name === "src") && /^\s*(javascript|data:text\/html)/i.test(attr.value))) {
        el.removeAttribute(attr.name);
      }
    }
  });
  return doc.body.innerHTML;
}

async function docxToHtml(file: File) {
  const mammothModule = await import("mammoth");
  const mammoth = (mammothModule as { default?: typeof mammothModule }).default || mammothModule;
  const result = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
  return sanitizeHtml(result.value || "<p></p>");
}

function xmlText(xml: string, tag: string) {
  const out: string[] = [];
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "g");
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) out.push(m[1].replace(/<[^>]+>/g, ""));
  return out;
}

function decodeXml(value: string) {
  const el = document.createElement("textarea");
  el.innerHTML = value;
  return el.value;
}

async function unzip(file: File) {
  const JSZip = (await import("jszip")).default;
  return JSZip.loadAsync(await file.arrayBuffer());
}

async function xlsxToHtml(file: File) {
  const zip = await unzip(file);
  const shared: string[] = [];
  const sharedFile = zip.file("xl/sharedStrings.xml");
  if (sharedFile) {
    const xml = await sharedFile.async("string");
    for (const si of xml.match(/<si>[\s\S]*?<\/si>/g) || []) {
      shared.push(decodeXml(xmlText(si, "t").join("")));
    }
  }
  const sheets = Object.keys(zip.files)
    .filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name))
    .sort((a, b) => Number(a.match(/\d+/)?.[0] || 0) - Number(b.match(/\d+/)?.[0] || 0));
  if (!sheets.length) throw new Error("DOCUMENT_CONVERSION_FAILED");
  const sections: string[] = [];
  for (const sheetName of sheets.slice(0, 10)) {
    const xml = await zip.file(sheetName)!.async("string");
    const rows: string[] = [];
    for (const rowXml of xml.match(/<row[^>]*>[\s\S]*?<\/row>/g) || []) {
      const cells: string[] = [];
      for (const cell of rowXml.match(/<c[^>]*(?:\/>|>[\s\S]*?<\/c>)/g) || []) {
        const type = /t="([^"]+)"/.exec(cell)?.[1] || "";
        let value = "";
        if (type === "inlineStr") value = decodeXml(xmlText(cell, "t").join(""));
        else {
          const raw = /<v>([\s\S]*?)<\/v>/.exec(cell)?.[1] ?? "";
          value = type === "s" ? shared[Number(raw)] ?? "" : decodeXml(raw);
        }
        cells.push(`<td>${escapeHtml(value)}</td>`);
      }
      if (cells.length) rows.push(`<tr>${cells.join("")}</tr>`);
      if (rows.length >= 2000) break;
    }
    if (rows.length) sections.push(`<table>${rows.join("")}</table>`);
  }
  if (!sections.length) throw new Error("DOCUMENT_CONVERSION_FAILED");
  return sections.join("<hr/>");
}

async function pptxToHtml(file: File) {
  const zip = await unzip(file);
  const slides = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((a, b) => Number(a.match(/\d+/)?.[0] || 0) - Number(b.match(/\d+/)?.[0] || 0));
  if (!slides.length) throw new Error("DOCUMENT_CONVERSION_FAILED");
  const pages: string[] = [];
  for (const slideName of slides.slice(0, 100)) {
    const xml = await zip.file(slideName)!.async("string");
    const paragraphs = (xml.match(/<a:p>[\s\S]*?<\/a:p>/g) || [])
      .map((p) => decodeXml(xmlText(p, "a:t").join("")).trim())
      .filter(Boolean);
    const [title, ...rest] = paragraphs;
    pages.push(
      `<div data-page-break="1">${title ? `<h2>${escapeHtml(title)}</h2>` : ""}${rest.map((line) => `<p>${escapeHtml(line)}</p>`).join("")}</div>`,
    );
  }
  return pages.join("");
}

async function odfToHtml(file: File) {
  const zip = await unzip(file);
  const content = zip.file("content.xml");
  if (!content) throw new Error("DOCUMENT_CONVERSION_FAILED");
  const xml = await content.async("string");
  const paragraphs = (xml.match(/<text:(?:p|h)[^>]*>[\s\S]*?<\/text:(?:p|h)>/g) || [])
    .map((p) => decodeXml(p.replace(/<[^>]+>/g, "")).trim())
    .filter(Boolean);
  const rows = (xml.match(/<table:table-row[^>]*>[\s\S]*?<\/table:table-row>/g) || []).map((row) => {
    const cells = (row.match(/<table:table-cell[^>]*>[\s\S]*?<\/table:table-cell>/g) || []).map(
      (cell) => `<td>${escapeHtml(decodeXml(cell.replace(/<[^>]+>/g, "")).trim())}</td>`,
    );
    return cells.length ? `<tr>${cells.join("")}</tr>` : "";
  }).filter(Boolean);
  const html = [
    ...paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`),
    rows.length ? `<table>${rows.join("")}</table>` : "",
  ].join("");
  if (!html) throw new Error("DOCUMENT_CONVERSION_FAILED");
  return html;
}

function parseDelimited(text: string, delimiter: string) {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delimiter) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((v) => v.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((v) => v.trim())) rows.push(row);
  return rows;
}

async function textLikeToHtml(file: File) {
  const ext = extOf(file.name);
  const text = await file.text();
  if (ext === "csv" || ext === "tsv") {
    const rows = parseDelimited(text, ext === "tsv" ? "\t" : ",").slice(0, 2000);
    if (!rows.length) throw new Error("DOCUMENT_CONVERSION_FAILED");
    return `<table>${rows.map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`).join("")}</table>`;
  }
  const plain = ext === "rtf"
    ? text.replace(/\\par[d]?/g, "\n").replace(/\{\\[^{}]*\}/g, "").replace(/\\[a-z]+-?\d* ?/g, "").replace(/[{}]/g, "")
    : text;
  return plain.split(/\n{2,}/).map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br/>")}</p>`).join("");
}

async function documentToHtml(file: File) {
  const ext = extOf(file.name);
  if (["docx", "docm", "dotx", "dotm"].includes(ext)) return docxToHtml(file);
  if (["xlsx", "xlsm", "xltx"].includes(ext)) return xlsxToHtml(file);
  if (["pptx", "pptm", "potx"].includes(ext)) return pptxToHtml(file);
  if (["odt", "ods", "odp"].includes(ext)) return odfToHtml(file);
  return textLikeToHtml(file);
}

/** Render HTML into A4 page elements, splitting top-level blocks by height. */
function paginate(html: string) {
  const host = document.createElement("div");
  host.style.cssText = `position:fixed;left:-10000px;top:0;width:${PAGE_W}px;background:#fff;color:#142033;`;
  host.innerHTML = `<style>
    .lx-doc-page{width:${PAGE_W}px;height:${PAGE_H}px;padding:${PAGE_PAD}px;box-sizing:border-box;overflow:hidden;background:#fff;
      font:15px/1.7 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;}
    .lx-doc-page h1{font-size:26px;line-height:1.35;margin:.4em 0}
    .lx-doc-page h2{font-size:21px;line-height:1.4;margin:.6em 0 .3em}
    .lx-doc-page h3{font-size:17px;margin:.6em 0 .3em}
    .lx-doc-page p{margin:.45em 0;word-break:break-word}
    .lx-doc-page table{border-collapse:collapse;width:100%;margin:.6em 0;font-size:13px}
    .lx-doc-page td,.lx-doc-page th{border:1px solid #cbd5e1;padding:5px 7px;word-break:break-word;vertical-align:top}
    .lx-doc-page img{max-width:100%;height:auto}
    .lx-doc-page ul,.lx-doc-page ol{padding-left:1.4em;margin:.45em 0}
    .lx-doc-page hr{border:0;border-top:1px solid #e2e8f0;margin:1em 0}
  </style><div class="lx-doc-page" id="lx-doc-measure">${html}</div>`;
  document.body.appendChild(host);
  try {
    const measure = host.querySelector<HTMLElement>("#lx-doc-measure")!;
    const usable = PAGE_H - PAGE_PAD * 2;
    const blocks = Array.from(measure.children) as HTMLElement[];
    const pages: HTMLElement[] = [];
    let page = document.createElement("div");
    page.className = "lx-doc-page";
    let used = 0;
    const pushPage = () => { if (page.children.length) pages.push(page); page = document.createElement("div"); page.className = "lx-doc-page"; used = 0; };
    if (!blocks.length) {
      page.innerHTML = measure.innerHTML;
      pages.push(page);
      return { host, pages };
    }
    for (const block of blocks) {
      const height = Math.max(1, block.offsetHeight);
      if (block.dataset.pageBreak === "1" && page.children.length) pushPage();
      if (used > 0 && used + height > usable) pushPage();
      page.appendChild(block);
      used += height;
      if (block.dataset.pageBreak === "1") pushPage();
    }
    pushPage();
    return { host, pages: pages.length ? pages : [page] };
  } catch (error) {
    host.remove();
    throw error;
  }
}

/** Convert a modern Office/text document to a PDF File entirely on-device. */
export async function convertDocumentInBrowser(file: File): Promise<File> {
  const html = await documentToHtml(file);
  const { host, pages } = paginate(html);
  try {
    const [{ default: html2canvas }, { PDFDocument }] = await Promise.all([
      import("html2canvas"),
      import("pdf-lib"),
    ]);
    const pdf = await PDFDocument.create();
    for (const pageEl of pages.slice(0, 200)) {
      host.appendChild(pageEl);
      // Let images/layout settle before rasterizing.
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const canvas = await html2canvas(pageEl, { scale: 2, backgroundColor: "#ffffff", logging: false });
      const jpeg = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("DOCUMENT_CONVERSION_FAILED"))), "image/jpeg", 0.92));
      const image = await pdf.embedJpg(new Uint8Array(await jpeg.arrayBuffer()));
      const page = pdf.addPage([595.28, 841.89]);
      page.drawImage(image, { x: 0, y: 0, width: 595.28, height: 841.89 });
      pageEl.remove();
    }
    const bytes = await pdf.save();
    const base = file.name.replace(/\.[^.]+$/, "") || "document";
    return new File([bytes.buffer as ArrayBuffer], `${base}.pdf`, { type: "application/pdf", lastModified: Date.now() });
  } finally {
    host.remove();
  }
}
