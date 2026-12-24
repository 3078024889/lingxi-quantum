"use client";
/* Office 转 PDF：全部在浏览器本地完成，文件不上传。
   复用电子签名二轮的浏览器端 Office 解析思路：DOCX(mammoth) / XLSX·PPTX·ODF(JSZip+XML)
   / CSV·TXT·RTF 解析为 HTML 块，再按 A4 分页渲染为 PDF。
   重库（mammoth / jszip / html2canvas / pdf-lib）全部动态加载，只在用户选文件后下载，
   省 Vercel/Cloudflare 免费额度；2GB 服务器不参与转换。 */
export type OfficeKind = "docx" | "xlsx" | "pptx" | "odf" | "csv" | "txt" | "rtf" | "legacy" | "unknown";
export interface ConvertedPdf { name: string; blob: Blob; pages: number; warning?: string }
export const OFFICE_ACCEPT =
  ".docx,.xlsx,.pptx,.odt,.ods,.odp,.csv,.tsv,.txt,.md,.rtf,.doc,.xls,.ppt," +
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document," +
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet," +
  "application/vnd.openxmlformats-officedocument.presentationml.presentation";
export function officeKind(name: string): OfficeKind {
  const ext = name.toLowerCase().split(".").pop() || "";
  if (ext === "docx") return "docx";
  if (ext === "xlsx") return "xlsx";
  if (ext === "pptx") return "pptx";
  if (["odt", "ods", "odp"].includes(ext)) return "odf";
  if (["csv", "tsv"].includes(ext)) return "csv";
  if (["txt", "md", "log"].includes(ext)) return "txt";
  if (ext === "rtf") return "rtf";
  if (["doc", "xls", "ppt"].includes(ext)) return "legacy";
  return "unknown";
}
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const BASE_CSS =
  "font-family:'Noto Sans SC','PingFang SC','Microsoft YaHei',sans-serif;color:#111;line-height:1.65;font-size:14px;" +
  "word-break:break-word;overflow-wrap:anywhere";
function wrapHtml(inner: string) {
  return `<div style="${BASE_CSS}"><style>
    h1{font-size:24px;margin:.6em 0 .4em}h2{font-size:20px;margin:.6em 0 .35em}h3{font-size:16px;margin:.5em 0 .3em}
    p{margin:.35em 0}table{border-collapse:collapse;width:100%;margin:.6em 0;font-size:12.5px}
    td,th{border:1px solid #bbb;padding:4px 7px;vertical-align:top}img{max-width:100%;height:auto}
    ul,ol{margin:.35em 0;padding-left:1.6em}pre{white-space:pre-wrap;font-family:inherit}
    .lx-slide{border:1px solid #ddd;border-radius:8px;padding:18px;margin:0 0 14px}
    .lx-slide h2{margin-top:0}.lx-sheet{font-weight:700;margin:14px 0 4px}
  </style>${inner}</div>`;
}
async function docxHtml(file: File): Promise<string> {
  const mammoth = (await import("mammoth")).default as any;
  const { value } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
  return wrapHtml(value || "<p>（文档为空）</p>");
}
function xmlText(xml: string, tag: string): string[] {
  const out: string[] = []; const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "g");
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) out.push(m[1].replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'"));
  return out;
}
async function zipOf(file: File) { const JSZip = (await import("jszip")).default as any; return JSZip.loadAsync(await file.arrayBuffer()); }
async function xlsxHtml(file: File): Promise<string> {
  const zip = await zipOf(file);
  const shared: string[] = [];
  const ss = zip.file("xl/sharedStrings.xml");
  if (ss) for (const si of (await ss.async("string")).split(/<si[ >]/).slice(1)) shared.push(xmlText(si, "t").join(""));
  const wb = zip.file("xl/workbook.xml"); const names = wb ? xmlText(await wb.async("string"), "sheet").length : 0;
  const sheetNames: string[] = [];
  if (wb) { const x = await wb.async("string"); const re = /<sheet[^>]*name="([^"]*)"/g; let m; while ((m = re.exec(x))) sheetNames.push(m[1]); }
  const paths = Object.keys(zip.files).filter(p => /^xl\/worksheets\/sheet\d+\.xml$/.test(p)).sort();
  let html = "";
  for (let i = 0; i < paths.length; i++) {
    const xml = await zip.file(paths[i]).async("string");
    const rows: string[][] = [];
    for (const rowXml of xml.split(/<row[ >]/).slice(1)) {
      const cells: string[] = [];
      const re = /<c[^>]*(?:\st="(\w+)")?[^>]*>([\s\S]*?)<\/c>/g; let m;
      while ((m = re.exec(rowXml))) {
        const v = xmlText(m[2], "v")[0] ?? xmlText(m[2], "t").join("");
        cells.push(m[1] === "s" ? (shared[Number(v)] ?? "") : v);
      }
      if (cells.some(c => c !== "")) rows.push(cells);
    }
    html += `<div class="lx-sheet">${esc(sheetNames[i] || `工作表 ${i + 1}`)}</div><table>` +
      rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("") + "</table>";
  }
  void names;
  return wrapHtml(html || "<p>（表格为空）</p>");
}
async function pptxHtml(file: File): Promise<string> {
  const zip = await zipOf(file);
  const paths = Object.keys(zip.files).filter(p => /^ppt\/slides\/slide\d+\.xml$/.test(p))
    .sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]));
  let html = "";
  for (let i = 0; i < paths.length; i++) {
    const xml = await zip.file(paths[i]).async("string");
    const paras = xml.split(/<a:p[ >]/).slice(1).map(p => xmlText(p, "a:t").join("")).filter(Boolean);
    html += `<div class="lx-slide"><h2>${esc(paras[0] || `第 ${i + 1} 页`)}</h2>` +
      paras.slice(1).map(p => `<p>${esc(p)}</p>`).join("") + "</div>";
  }
  return wrapHtml(html || "<p>（演示文稿为空）</p>");
}
async function odfHtml(file: File): Promise<string> {
  const zip = await zipOf(file); const f = zip.file("content.xml");
  if (!f) throw new Error("无法读取这个 ODF 文件，请确认文件完整后重试。");
  const xml = await f.async("string");
  const paras = xml.split(/<text:(?:p|h)[ >]/).slice(1)
    .map(p => p.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim()).filter(Boolean);
  return wrapHtml(paras.map(p => `<p>${esc(p)}</p>`).join("") || "<p>（文档为空）</p>");
}
function csvHtml(text: string, tsv: boolean): string {
  const rows = text.split(/\r?\n/).filter(r => r.length).map(r => r.split(tsv ? "\t" : ","));
  return wrapHtml("<table>" + rows.map((r, i) => `<tr>${r.map(c => i === 0 ? `<th>${esc(c)}</th>` : `<td>${esc(c)}</td>`).join("")}</tr>`).join("") + "</table>");
}
function rtfText(rtf: string): string {
  return rtf.replace(/\\par[d]?\b/g, "\n").replace(/\\'([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\u(-?\d+)\??/g, (_, n) => String.fromCharCode(Number(n) < 0 ? Number(n) + 65536 : Number(n)))
    .replace(/\{\\[^{}]*\}/g, "").replace(/\\[a-z]+-?\d* ?/gi, "").replace(/[{}]/g, "");
}
/* 旧版 DOC/PPT/XLS 是二进制格式，浏览器端无可靠排版解析：
   提取可读文字生成纯文本 PDF 并明确标注，引导另存为新版格式获得完整版式。 */
async function legacyHtml(file: File): Promise<{ html: string; warning: string }> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const chunks: string[] = []; let cur = "";
  for (let i = 0; i + 1 < buf.length; i += 2) {
    const code = buf[i] | (buf[i + 1] << 8);
    if ((code >= 0x20 && code < 0xd800) || code === 0x0a) cur += String.fromCharCode(code);
    else { if (cur.trim().length >= 8) chunks.push(cur.trim()); cur = ""; }
  }
  if (cur.trim().length >= 8) chunks.push(cur.trim());
  const text = chunks.filter(c => /[一-鿿A-Za-z]{4,}/.test(c)).join("\n").slice(0, 200000);
  return {
    html: wrapHtml(`<p><b>旧版格式提示：</b>这是 .doc/.ppt/.xls 旧版文件，浏览器只能提取文字排版，图片和原版式无法保留。建议先在 Word/WPS 里另存为 .docx/.pptx/.xlsx 再转换，版式更完整。</p><pre>${esc(text || "（未能提取到文字）")}</pre>`),
    warning: "旧版格式仅提取文字，版式未保留；另存为新版格式后转换更完整。",
  };
}
export async function officeToHtml(file: File): Promise<{ html: string; warning?: string }> {
  switch (officeKind(file.name)) {
    case "docx": return { html: await docxHtml(file) };
    case "xlsx": return { html: await xlsxHtml(file) };
    case "pptx": return { html: await pptxHtml(file) };
    case "odf": return { html: await odfHtml(file) };
    case "csv": return { html: csvHtml(await file.text(), /\.tsv$/i.test(file.name)) };
    case "txt": return { html: wrapHtml(`<pre>${esc(await file.text())}</pre>`) };
    case "rtf": return { html: wrapHtml(`<pre>${esc(rtfText(await file.text()))}</pre>`) };
    case "legacy": return legacyHtml(file);
    default: throw new Error("不支持这个格式。支持 DOCX、PPTX、XLSX、ODT/ODS/ODP、CSV、TXT、RTF，旧版 DOC/PPT/XLS 可提取文字。");
  }
}
/* HTML 按 A4 分页渲染为 PDF。页面预览与导出共用同一渲染，保证所见即所得。 */
export async function htmlToPdf(html: string, landscape = false, onPage?: (done: number, total: number) => void): Promise<{ blob: Blob; pages: number; previewUrls: string[] }> {
  const [{ default: html2canvas }, { PDFDocument }] = await Promise.all([import("html2canvas"), import("pdf-lib")]) as any[];
  const W = landscape ? 1123 : 794, H = landscape ? 794 : 1123, PAD = 56;
  const host = document.createElement("div");
  host.style.cssText = `position:fixed;left:-10000px;top:0;width:${W - PAD * 2}px;background:#fff`;
  host.innerHTML = html; document.body.appendChild(host);
  try {
    const root = host.firstElementChild as HTMLElement;
    const blocks = Array.from(root.children).filter(el => el.tagName !== "STYLE") as HTMLElement[];
    const pagesHtml: string[] = []; let cur: HTMLElement[] = [], curH = 0;
    for (const b of blocks.length ? blocks : [root]) {
      const h = b.offsetHeight || 20;
      if (cur.length && curH + h > H - PAD * 2) { pagesHtml.push(cur.map(e => e.outerHTML).join("")); cur = []; curH = 0; }
      cur.push(b); curH += h;
    }
    if (cur.length || !pagesHtml.length) pagesHtml.push(cur.map(e => e.outerHTML).join(""));
    const pdf = await PDFDocument.create(); const previewUrls: string[] = [];
    for (let i = 0; i < pagesHtml.length; i++) {
      onPage?.(i + 1, pagesHtml.length);
      const page = document.createElement("div");
      page.style.cssText = `width:${W}px;height:${H}px;padding:${PAD}px;box-sizing:border-box;background:#fff;overflow:hidden`;
      page.innerHTML = wrapHtml(pagesHtml[i]);
      host.replaceChildren(page);
      const canvas = await html2canvas(page, { scale: 2, backgroundColor: "#ffffff", logging: false });
      const jpg = canvas.toDataURL("image/jpeg", 0.92);
      if (i < 6) previewUrls.push(canvas.toDataURL("image/jpeg", 0.6));
      const img = await pdf.embedJpg(await (await fetch(jpg)).arrayBuffer());
      const p = pdf.addPage([landscape ? 841.89 : 595.28, landscape ? 595.28 : 841.89]);
      p.drawImage(img, { x: 0, y: 0, width: p.getWidth(), height: p.getHeight() });
    }
    const bytes = await pdf.save();
    return { blob: new Blob([bytes as BlobPart], { type: "application/pdf" }), pages: pagesHtml.length, previewUrls };
  } finally { host.remove(); }
}
export async function convertOfficeFile(file: File, landscape: boolean, onStage?: (s: string) => void): Promise<ConvertedPdf & { previewUrls: string[] }> {
  onStage?.(`正在解析 ${file.name}…`);
  const { html, warning } = await officeToHtml(file);
  const wide = landscape || officeKind(file.name) === "pptx";
  const { blob, pages, previewUrls } = await htmlToPdf(html, wide, (d, t) => onStage?.(`${file.name}：生成第 ${d}/${t} 页…`));
  return { name: file.name.replace(/\.[^.]+$/, "") + ".pdf", blob, pages, warning, previewUrls };
}
