"use client";
// Unified PDF finishing workbench: watermark (text / logo, single or tiled)
// + page numbers + header/footer in one place, with live preview.
// The three SEO pages (/tools/pdf-watermark, /tools/pdf-page-numbers,
// /tools/pdf-header-footer) all mount this with a different preset tab.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PDFDocument, degrees, rgb } from "pdf-lib";
import FileDropzone from "@/components/tools/FileDropzone";
import ResultPanel from "@/components/tools/ResultPanel";
import EditableNumberInput from "@/components/ui/EditableNumberInput";
import type { ToolResultFile } from "@/lib/tools/types";
import { openPdf, renderPdfPage } from "@/lib/tools/pdf-render-client";
import { preparePdfLabel } from "@/lib/tools/shared/pdf-label";
import { useLingxiLang } from "@/lib/lingxi-i18n";
import {
  decoratedPages, formatTemplate, gridCenter, hexToRgb, tileCenters,
  type Parity,
} from "@/lib/tools/pdf-watermark-core";

export type PdfWatermarkPreset = "watermark" | "page-numbers" | "header-footer";
type Tab = "watermark" | "numbers" | "header-footer";
type WmKind = "text" | "image";
type Layout = "single" | "tile";

const PRESETS_ZH = ["保密", "草稿", "样本", "内部使用", "仅供参考", "禁止外传"];
const PRESETS_EN = ["CONFIDENTIAL", "DRAFT", "SAMPLE", "INTERNAL USE", "DO NOT COPY"];
const NUMBER_FORMATS = ["{n}", "第 {n} 页", "第 {n} 页 / 共 {total} 页", "{n} / {total}", "- {n} -", "Page {n} of {total}"];
const FONTS: Record<string, string> = {
  sans: '-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif',
  serif: '"Songti SC","SimSun",Georgia,serif',
  mono: '"SF Mono",Consolas,"Courier New",monospace',
  bold: '-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif',
};

const inputCls = "mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-2 text-sm";
const labelCls = "block text-sm";

/** Render (possibly multi-line) watermark text to a transparent PNG at 3x. */
async function renderTextPng(text: string, size: number, color: string, fontKey: string) {
  const scale = 3, pad = 4;
  const lines = text.split("\n").filter((l) => l.length > 0);
  const weight = fontKey === "bold" ? "700 " : "";
  const font = `${weight}${size * scale}px ${FONTS[fontKey] || FONTS.sans}`;
  const measure = document.createElement("canvas").getContext("2d")!;
  measure.font = font;
  const lineH = size * 1.35;
  const w = Math.max(...lines.map((l) => measure.measureText(l).width / scale), 1) + pad * 2;
  const h = lineH * lines.length + pad * 2;
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(w * scale); canvas.height = Math.ceil(h * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.font = font; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  lines.forEach((l, i) => ctx.fillText(l, canvas.width / 2, (pad + lineH * (i + 0.5)) * scale));
  const blob = await new Promise<Blob>((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(new Error("TEXT_RENDER_FAILED"))), "image/png"));
  return { bytes: new Uint8Array(await blob.arrayBuffer()), width: w, height: h };
}

export default function PdfWatermarkWorkbench({ preset = "watermark" }: { preset?: PdfWatermarkPreset }) {
  const { lang } = useLingxiLang();
  const zh = lang === "zh";
  const t = (z: string, e: string) => (zh ? z : e);

  const [tab, setTab] = useState<Tab>(preset === "page-numbers" ? "numbers" : preset);
  const [files, setFiles] = useState<File[]>([]);
  const [pageCount, setPageCount] = useState(0);
  const [previewPage, setPreviewPage] = useState(1);
  const [previewUrl, setPreviewUrl] = useState("");
  const [pageSize, setPageSize] = useState({ w: 595, h: 842 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState<ToolResultFile[]>([]);

  // watermark
  const [wmOn, setWmOn] = useState(preset === "watermark");
  const [wmKind, setWmKind] = useState<WmKind>("text");
  const [wmText, setWmText] = useState(zh ? "保密" : "CONFIDENTIAL");
  const [wmImage, setWmImage] = useState<File | null>(null);
  const [wmImageUrl, setWmImageUrl] = useState("");
  const [layout, setLayout] = useState<Layout>("tile");
  const [position, setPosition] = useState("middle-center");
  const [rotation, setRotation] = useState(-30);
  const [wmSize, setWmSize] = useState(42);
  const [wmOpacity, setWmOpacity] = useState(0.18);
  const [wmColor, setWmColor] = useState("#8a8a8a");
  const [wmFont, setWmFont] = useState("bold");
  const [gapX, setGapX] = useState(90);
  const [gapY, setGapY] = useState(110);
  const [logoScale, setLogoScale] = useState(30); // % of page width

  // page numbers
  const [numOn, setNumOn] = useState(preset === "page-numbers");
  const [numPos, setNumPos] = useState("bottom-center");
  const [numFormat, setNumFormat] = useState(zh ? "第 {n} 页 / 共 {total} 页" : "{n} / {total}");
  const [numStart, setNumStart] = useState(1);
  const [numFromPage, setNumFromPage] = useState(1);
  const [numSize, setNumSize] = useState(10);
  const [numColor, setNumColor] = useState("#444444");
  const [numMargin, setNumMargin] = useState(24);

  // header / footer
  const [hfOn, setHfOn] = useState(preset === "header-footer");
  const [headerText, setHeaderText] = useState("");
  const [footerText, setFooterText] = useState("");
  const [hfAlign, setHfAlign] = useState("center");
  const [hfSize, setHfSize] = useState(9);
  const [hfColor, setHfColor] = useState("#666666");
  const [hfMargin, setHfMargin] = useState(28);

  // scope
  const [range, setRange] = useState("");
  const [skipCover, setSkipCover] = useState(false);
  const [parity, setParity] = useState<Parity>("all");

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);

  const scopePages = useMemo(() => {
    if (!pageCount) return [] as number[];
    try { return decoratedPages(range, pageCount, skipCover, parity); } catch { return []; }
  }, [range, pageCount, skipCover, parity]);
  const rangeError = useMemo(() => {
    if (!pageCount || !range.trim()) return false;
    try { decoratedPages(range, pageCount, skipCover, parity); return false; } catch { return true; }
  }, [range, pageCount, skipCover, parity]);

  // ---- preview page raster ----
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!files[0]) { setPageCount(0); setPreviewUrl(""); return; }
      try {
        const pdf = await openPdf(files[0]);
        if (cancelled) return;
        setPageCount(pdf.numPages);
        const page = Math.min(previewPage, pdf.numPages);
        const rendered = await renderPdfPage(pdf, page, 1.4);
        const vp = (await pdf.getPage(page)).getViewport({ scale: 1 });
        if (cancelled) return;
        setPageSize({ w: vp.width, h: vp.height });
        setPreviewUrl(rendered.canvas.toDataURL("image/jpeg", 0.85));
        pdf.destroy?.();
      } catch { if (!cancelled) setError(t("这个 PDF 打不开，请换一个文件试试。", "Could not open this PDF.")); }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files, previewPage]);

  useEffect(() => {
    if (!previewUrl) { imgRef.current = null; return; }
    const img = new Image();
    img.onload = () => { imgRef.current = img; drawPreview(); };
    img.src = previewUrl;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewUrl]);

  useEffect(() => {
    if (!wmImage) { setWmImageUrl(""); logoImgRef.current = null; return; }
    const url = URL.createObjectURL(wmImage);
    setWmImageUrl(url);
    const img = new Image();
    img.onload = () => { logoImgRef.current = img; drawPreview(); };
    img.src = url;
    return () => URL.revokeObjectURL(url);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wmImage]);

  const numberFor = useCallback((physical: number) => {
    if (!numOn || physical < numFromPage) return "";
    const n = numStart + (physical - numFromPage);
    const total = numStart + Math.max(0, pageCount - numFromPage);
    return formatTemplate(numFormat, {
      n, total, page: physical,
      date: new Date().toISOString().slice(0, 10),
      filename: files[0]?.name.replace(/\.pdf$/i, "") || "",
    });
  }, [numOn, numFromPage, numStart, numFormat, pageCount, files]);

  const hfFor = useCallback((template: string, physical: number) =>
    formatTemplate(template, {
      n: physical, total: pageCount, page: physical,
      date: new Date().toISOString().slice(0, 10),
      filename: files[0]?.name.replace(/\.pdf$/i, "") || "",
    }), [pageCount, files]);

  // ---- live preview overlay ----
  const drawPreview = useCallback(() => {
    const canvas = canvasRef.current, img = imgRef.current;
    if (!canvas || !img) return;
    const W = 640, H = Math.round((W * pageSize.h) / pageSize.w);
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d")!;
    const s = W / pageSize.w; // pt -> px
    ctx.drawImage(img, 0, 0, W, H);
    const inScope = scopePages.includes(previewPage);

    if (wmOn && inScope) {
      ctx.save();
      ctx.globalAlpha = wmOpacity;
      const drawOne = (cxPt: number, cyPtFromBottom: number) => {
        ctx.save();
        ctx.translate(cxPt * s, H - cyPtFromBottom * s);
        ctx.rotate((-rotation * Math.PI) / 180); // canvas y-axis is flipped vs PDF
        if (wmKind === "image" && logoImgRef.current) {
          const w = (pageSize.w * logoScale) / 100;
          const h = (w * logoImgRef.current.height) / logoImgRef.current.width;
          ctx.drawImage(logoImgRef.current, (-w / 2) * s, (-h / 2) * s, w * s, h * s);
        } else if (wmKind === "text" && wmText.trim()) {
          const lines = wmText.split("\n").filter(Boolean);
          ctx.font = `${wmFont === "bold" ? "700 " : ""}${wmSize * s}px ${FONTS[wmFont]}`;
          ctx.fillStyle = wmColor; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          lines.forEach((l, i) => ctx.fillText(l, 0, (i - (lines.length - 1) / 2) * wmSize * 1.35 * s));
        }
        ctx.restore();
      };
      if (layout === "tile") {
        const itemW = wmKind === "image" ? (pageSize.w * logoScale) / 100 : wmSize * Math.max(2, wmText.split("\n")[0]?.length || 2) * 0.9;
        const itemH = wmKind === "image" ? itemW * 0.6 : wmSize * 1.35 * Math.max(1, wmText.split("\n").length);
        for (const c of tileCenters(pageSize.w, pageSize.h, itemW, itemH, gapX, gapY)) drawOne(c.x, c.y);
      } else {
        const c = gridCenter(position, pageSize.w, pageSize.h, 90);
        drawOne(c.x, c.y);
      }
      ctx.restore();
    }

    const drawLabel = (text: string, xPt: number, yPtFromBottom: number, size: number, color: string, align: CanvasTextAlign) => {
      if (!text) return;
      ctx.save();
      ctx.font = `${size * s}px ${FONTS.sans}`;
      ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = "middle";
      ctx.fillText(text, xPt * s, H - yPtFromBottom * s);
      ctx.restore();
    };
    if (inScope) {
      const num = numberFor(previewPage);
      if (num) {
        const [v, h] = numPos.split("-");
        const x = h === "left" ? numMargin : h === "right" ? pageSize.w - numMargin : pageSize.w / 2;
        const y = v === "top" ? pageSize.h - numMargin : numMargin;
        drawLabel(num, x, y, numSize, numColor, h === "left" ? "left" : h === "right" ? "right" : "center");
      }
      if (hfOn) {
        const x = hfAlign === "left" ? 36 : hfAlign === "right" ? pageSize.w - 36 : pageSize.w / 2;
        const align = (hfAlign === "left" ? "left" : hfAlign === "right" ? "right" : "center") as CanvasTextAlign;
        drawLabel(hfFor(headerText, previewPage), x, pageSize.h - hfMargin, hfSize, hfColor, align);
        drawLabel(hfFor(footerText, previewPage), x, hfMargin, hfSize, hfColor, align);
      }
    }
  }, [pageSize, scopePages, previewPage, wmOn, wmOpacity, wmKind, wmText, wmSize, wmColor, wmFont,
      layout, position, rotation, gapX, gapY, logoScale, numberFor, numPos, numMargin, numSize, numColor,
      hfOn, headerText, footerText, hfAlign, hfMargin, hfSize, hfColor, hfFor]);

  useEffect(() => { drawPreview(); }, [drawPreview]);

  // ---- export ----
  async function run() {
    setBusy(true); setError(""); setResults([]);
    try {
      if (!files.length) throw new Error(t("请先选择 PDF 文件。", "Choose a PDF first."));
      if (!wmOn && !numOn && !hfOn) throw new Error(t("至少打开水印、页码、页眉页脚中的一项。", "Turn on at least one of watermark, page numbers, header/footer."));
      if (wmOn && wmKind === "text" && !wmText.trim()) throw new Error(t("水印文字不能为空。", "Watermark text is empty."));
      if (wmOn && wmKind === "image" && !wmImage) throw new Error(t("请先选择 Logo 图片。", "Choose a logo image first."));
      if (rangeError) throw new Error(t("页范围格式不对，例如：2-5, 8", "Invalid page range, e.g. 2-5, 8"));

      const out: ToolResultFile[] = [];
      for (const file of files) {
        const doc = await PDFDocument.load(await file.arrayBuffer());
        const total = doc.getPageCount();
        const pages = new Set(decoratedPages(range, total, skipCover, parity));
        const base = file.name.replace(/\.pdf$/i, "");

        // watermark asset, embedded once per document
        let wmAsset: { img: Awaited<ReturnType<typeof doc.embedPng>>; w: number; h: number } | null = null;
        if (wmOn) {
          if (wmKind === "text") {
            const png = await renderTextPng(wmText.trim(), wmSize, wmColor, wmFont);
            wmAsset = { img: await doc.embedPng(png.bytes), w: png.width, h: png.height };
          } else if (wmImage) {
            const bytes = new Uint8Array(await wmImage.arrayBuffer());
            const isPng = wmImage.type.includes("png") || /\.png$/i.test(wmImage.name);
            const img = isPng ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
            wmAsset = { img, w: 0, h: img.height / img.width }; // w set per page below
          }
        }
        const labelCache = new Map<string, Awaited<ReturnType<typeof preparePdfLabel>>>();
        const label = async (text: string, size: number, hex: string) => {
          const key = `${size}|${hex}|${text}`;
          if (!labelCache.has(key)) {
            const { r, g, b } = hexToRgb(hex);
            labelCache.set(key, await preparePdfLabel(doc, text, size, rgb(r, g, b)));
          }
          return labelCache.get(key)!;
        };

        for (let i = 0; i < total; i++) {
          const physical = i + 1;
          if (!pages.has(physical)) continue;
          const page = doc.getPage(i);
          const { width: pw, height: ph } = page.getSize();

          if (wmAsset) {
            const w = wmKind === "image" ? (pw * logoScale) / 100 : wmAsset.w;
            const h = wmKind === "image" ? w * wmAsset.h : wmAsset.h;
            const centers = layout === "tile"
              ? tileCenters(pw, ph, w, h, gapX, gapY)
              : [gridCenter(position, pw, ph, 90)];
            const rad = (rotation * Math.PI) / 180;
            for (const c of centers) {
              // pdf-lib rotates around the draw origin (bottom-left corner)
              const ox = c.x - (w / 2) * Math.cos(rad) + (h / 2) * Math.sin(rad);
              const oy = c.y - (w / 2) * Math.sin(rad) - (h / 2) * Math.cos(rad);
              page.drawImage(wmAsset.img, { x: ox, y: oy, width: w, height: h, opacity: wmOpacity, rotate: degrees(rotation) });
            }
          }

          const num = numberFor(physical);
          if (num) {
            const l = await label(num, numSize, numColor);
            const [v, hpos] = numPos.split("-");
            const x = hpos === "left" ? numMargin : hpos === "right" ? pw - numMargin - l.width : (pw - l.width) / 2;
            const y = v === "top" ? ph - numMargin - numSize : numMargin;
            l.draw(page, { x, y });
          }

          if (hfOn) {
            for (const [template, isHeader] of [[headerText, true], [footerText, false]] as const) {
              const text = hfFor(template, physical).trim();
              if (!text) continue;
              const l = await label(text, hfSize, hfColor);
              const x = hfAlign === "left" ? 36 : hfAlign === "right" ? pw - 36 - l.width : (pw - l.width) / 2;
              const y = isHeader ? ph - hfMargin - hfSize : hfMargin;
              l.draw(page, { x, y });
            }
          }
        }
        const bytes = await doc.save({ useObjectStreams: true });
        const blob = new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
        out.push({ name: `${base}-finished.pdf`, blob, mime: "application/pdf", size: blob.size });
      }
      setResults(out);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); }
  }

  const posOptions = [
    ["top-left", t("左上", "Top left")], ["top-center", t("上中", "Top centre")], ["top-right", t("右上", "Top right")],
    ["middle-left", t("左中", "Middle left")], ["middle-center", t("正中", "Centre")], ["middle-right", t("右中", "Middle right")],
    ["bottom-left", t("左下", "Bottom left")], ["bottom-center", t("下中", "Bottom centre")], ["bottom-right", t("右下", "Bottom right")],
  ] as const;

  const tabBtn = (key: Tab, label: string, on: boolean) => (
    <button type="button" onClick={() => setTab(key)}
      className={`rounded-full px-4 py-2 text-sm ${tab === key ? "bg-[var(--lx-ink)] text-[var(--lx-bg)]" : "border border-[var(--lx-line)]"}`}>
      {label}{on ? " ✓" : ""}
    </button>
  );

  return (
    <div className="space-y-4">
      <p className="rounded-xl bg-[var(--lx-soft)] px-4 py-3 text-sm text-[var(--lx-muted)]">
        {t("文件只在你的浏览器里处理，不上传。每日免费限额内可用，超出开通工具包，有效期内无限使用全场100+实用工具，超级划算。",
           "Files are processed in your browser only. One free run a day; the ToolPass removes the limit.")}
      </p>
      <FileDropzone accept="application/pdf,.pdf" multiple maxFiles={10} maxSizeMB={200} files={files}
        onChange={(f) => { setFiles(f.slice(0, 10)); setResults([]); setError(""); setPreviewPage(1); }}
        disabled={busy} kind="pdf" />

      <div className="flex flex-wrap gap-2">
        {tabBtn("watermark", t("水印", "Watermark"), wmOn)}
        {tabBtn("numbers", t("页码", "Page numbers"), numOn)}
        {tabBtn("header-footer", t("页眉页脚", "Header / footer"), hfOn)}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          {tab === "watermark" && (
            <div className="space-y-3">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={wmOn} onChange={(e) => setWmOn(e.target.checked)} />
                {t("添加水印", "Add watermark")}
              </label>
              <div className="flex gap-2">
                {(["text", "image"] as WmKind[]).map((k) => (
                  <button key={k} type="button" onClick={() => setWmKind(k)}
                    className={`rounded-full px-3 py-1.5 text-sm ${wmKind === k ? "bg-[var(--lx-ink)] text-[var(--lx-bg)]" : "border border-[var(--lx-line)]"}`}>
                    {k === "text" ? t("文字水印", "Text") : t("图片 / Logo 水印", "Image / logo")}
                  </button>
                ))}
              </div>
              {wmKind === "text" ? (
                <>
                  <div className="flex flex-wrap gap-2">
                    {(zh ? PRESETS_ZH : PRESETS_EN).map((p) => (
                      <button key={p} type="button" onClick={() => setWmText(p)}
                        className="rounded-full border border-[var(--lx-line)] px-3 py-1 text-sm">{p}</button>
                    ))}
                  </div>
                  <label className={labelCls}>{t("水印文字（可多行）", "Watermark text (multi-line)")}
                    <textarea value={wmText} onChange={(e) => setWmText(e.target.value)} rows={2} maxLength={200} className={inputCls} />
                  </label>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <label className={labelCls}>{t("字体", "Font")}
                      <select value={wmFont} onChange={(e) => setWmFont(e.target.value)} className={inputCls}>
                        <option value="bold">{t("粗体", "Bold")}</option>
                        <option value="sans">{t("黑体", "Sans")}</option>
                        <option value="serif">{t("宋体", "Serif")}</option>
                        <option value="mono">{t("等宽", "Mono")}</option>
                      </select></label>
                    <label className={labelCls}>{t("字号", "Size")}
                      <EditableNumberInput type="number" min={10} max={160} value={wmSize} onChange={(e) => setWmSize(Number(e.target.value))} className={inputCls} /></label>
                    <label className={labelCls}>{t("颜色", "Colour")}
                      <input type="color" value={wmColor} onChange={(e) => setWmColor(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[var(--lx-line)]" /></label>
                  </div>
                </>
              ) : (
                <div className="space-y-2">
                  <input type="file" accept="image/png,image/jpeg" className="text-sm"
                    onChange={(e) => setWmImage(e.target.files?.[0] || null)} />
                  {wmImageUrl && <p className="text-xs text-[var(--lx-muted)]">{wmImage?.name} · {t("建议用透明底 PNG", "Transparent PNG works best")}</p>}
                  <label className={labelCls}>{t("Logo 宽度（占页宽 %）", "Logo width (% of page)")} {logoScale}%
                    <input type="range" min={5} max={90} value={logoScale} onChange={(e) => setLogoScale(Number(e.target.value))} className="mt-2 w-full" /></label>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <label className={labelCls}>{t("排布", "Layout")}
                  <select value={layout} onChange={(e) => setLayout(e.target.value as Layout)} className={inputCls}>
                    <option value="tile">{t("平铺满页", "Tiled")}</option>
                    <option value="single">{t("单个", "Single")}</option>
                  </select></label>
                {layout === "single" && (
                  <label className={labelCls}>{t("位置", "Position")}
                    <select value={position} onChange={(e) => setPosition(e.target.value)} className={inputCls}>
                      {posOptions.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select></label>
                )}
                <label className={labelCls}>{t("旋转角度", "Rotation")} {rotation}°
                  <input type="range" min={-60} max={60} step={1} value={rotation} onChange={(e) => setRotation(Number(e.target.value))} className="mt-3 w-full" /></label>
                <label className={labelCls}>{t("透明度", "Opacity")} {Math.round(wmOpacity * 100)}%
                  <input type="range" min={0.03} max={0.9} step={0.01} value={wmOpacity} onChange={(e) => setWmOpacity(Number(e.target.value))} className="mt-3 w-full" /></label>
              </div>
              {layout === "tile" && (
                <div className="grid grid-cols-2 gap-3">
                  <label className={labelCls}>{t("横向间距", "Horizontal gap")}
                    <EditableNumberInput type="number" min={0} max={400} value={gapX} onChange={(e) => setGapX(Number(e.target.value))} className={inputCls} /></label>
                  <label className={labelCls}>{t("纵向间距", "Vertical gap")}
                    <EditableNumberInput type="number" min={0} max={400} value={gapY} onChange={(e) => setGapY(Number(e.target.value))} className={inputCls} /></label>
                </div>
              )}
            </div>
          )}

          {tab === "numbers" && (
            <div className="space-y-3">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={numOn} onChange={(e) => setNumOn(e.target.checked)} />
                {t("添加页码", "Add page numbers")}
              </label>
              <div className="flex flex-wrap gap-2">
                {NUMBER_FORMATS.map((f) => (
                  <button key={f} type="button" onClick={() => setNumFormat(f)}
                    className={`rounded-full px-3 py-1 text-sm ${numFormat === f ? "bg-[var(--lx-ink)] text-[var(--lx-bg)]" : "border border-[var(--lx-line)]"}`}>{f}</button>
                ))}
              </div>
              <label className={labelCls}>{t("格式（{n} 是页码，{total} 是总页数）", "Format ({n} = number, {total} = total)")}
                <input value={numFormat} onChange={(e) => setNumFormat(e.target.value)} maxLength={60} className={inputCls} /></label>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <label className={labelCls}>{t("位置", "Position")}
                  <select value={numPos} onChange={(e) => setNumPos(e.target.value)} className={inputCls}>
                    {posOptions.filter(([v]) => !v.startsWith("middle")).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select></label>
                <label className={labelCls}>{t("起始页码", "Start number")}
                  <EditableNumberInput type="number" min={0} max={9999} value={numStart} onChange={(e) => setNumStart(Number(e.target.value))} className={inputCls} /></label>
                <label className={labelCls}>{t("从第几页开始加", "First numbered page")}
                  <EditableNumberInput type="number" min={1} max={9999} value={numFromPage} onChange={(e) => setNumFromPage(Math.max(1, Number(e.target.value)))} className={inputCls} /></label>
                <label className={labelCls}>{t("字号", "Size")}
                  <EditableNumberInput type="number" min={6} max={36} value={numSize} onChange={(e) => setNumSize(Number(e.target.value))} className={inputCls} /></label>
                <label className={labelCls}>{t("颜色", "Colour")}
                  <input type="color" value={numColor} onChange={(e) => setNumColor(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[var(--lx-line)]" /></label>
                <label className={labelCls}>{t("距页边", "Margin")}
                  <EditableNumberInput type="number" min={6} max={120} value={numMargin} onChange={(e) => setNumMargin(Number(e.target.value))} className={inputCls} /></label>
              </div>
            </div>
          )}

          {tab === "header-footer" && (
            <div className="space-y-3">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={hfOn} onChange={(e) => setHfOn(e.target.checked)} />
                {t("添加页眉页脚", "Add header / footer")}
              </label>
              <label className={labelCls}>{t("页眉文字", "Header text")}
                <input value={headerText} onChange={(e) => setHeaderText(e.target.value)} maxLength={120} className={inputCls}
                  placeholder={t("如：灵犀场 · 内部资料", "e.g. Company internal")} /></label>
              <label className={labelCls}>{t("页脚文字", "Footer text")}
                <input value={footerText} onChange={(e) => setFooterText(e.target.value)} maxLength={120} className={inputCls}
                  placeholder="{filename} · {date}" /></label>
              <p className="text-xs text-[var(--lx-muted)]">
                {t("可用占位：{page} 当前页、{total} 总页数、{date} 日期、{filename} 文件名。",
                   "Placeholders: {page}, {total}, {date}, {filename}.")}
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <label className={labelCls}>{t("对齐", "Align")}
                  <select value={hfAlign} onChange={(e) => setHfAlign(e.target.value)} className={inputCls}>
                    <option value="left">{t("左", "Left")}</option>
                    <option value="center">{t("中", "Centre")}</option>
                    <option value="right">{t("右", "Right")}</option>
                  </select></label>
                <label className={labelCls}>{t("字号", "Size")}
                  <EditableNumberInput type="number" min={6} max={28} value={hfSize} onChange={(e) => setHfSize(Number(e.target.value))} className={inputCls} /></label>
                <label className={labelCls}>{t("颜色", "Colour")}
                  <input type="color" value={hfColor} onChange={(e) => setHfColor(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[var(--lx-line)]" /></label>
                <label className={labelCls}>{t("距页边", "Margin")}
                  <EditableNumberInput type="number" min={8} max={120} value={hfMargin} onChange={(e) => setHfMargin(Number(e.target.value))} className={inputCls} /></label>
              </div>
            </div>
          )}

          <div className="space-y-3 rounded-2xl border border-[var(--lx-line)] p-4">
            <p className="text-sm font-medium">{t("应用到哪些页", "Which pages")}</p>
            <div className="grid grid-cols-2 gap-3">
              <label className={labelCls}>{t("页范围（留空 = 全部）", "Page range (blank = all)")}
                <input value={range} onChange={(e) => setRange(e.target.value)} placeholder="2-5, 8" className={inputCls} /></label>
              <label className={labelCls}>{t("奇偶页", "Odd / even")}
                <select value={parity} onChange={(e) => setParity(e.target.value as Parity)} className={inputCls}>
                  <option value="all">{t("全部页", "All pages")}</option>
                  <option value="odd">{t("只奇数页", "Odd only")}</option>
                  <option value="even">{t("只偶数页", "Even only")}</option>
                </select></label>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={skipCover} onChange={(e) => setSkipCover(e.target.checked)} />
              {t("跳过封面（第 1 页不加）", "Skip cover page")}
            </label>
            {rangeError && <p role="alert" className="text-sm text-[var(--lx-danger)]">{t("页范围格式不对，例如：2-5, 8", "Invalid page range, e.g. 2-5, 8")}</p>}
            {pageCount > 0 && !rangeError && (
              <p className="text-xs text-[var(--lx-muted)]">
                {t(`共 ${pageCount} 页，将处理 ${scopePages.length} 页。`, `${pageCount} pages, ${scopePages.length} will be decorated.`)}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium">{t("实时预览", "Live preview")}</p>
          {previewUrl ? (
            <>
              <canvas ref={canvasRef} className="w-full rounded-xl border border-[var(--lx-line)] shadow-sm" />
              <div className="flex items-center justify-between text-sm">
                <button type="button" disabled={previewPage <= 1} onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-[var(--lx-line)] px-3 py-1 disabled:opacity-40">{t("上一页", "Prev")}</button>
                <span className="text-[var(--lx-muted)]">{previewPage} / {pageCount}</span>
                <button type="button" disabled={previewPage >= pageCount} onClick={() => setPreviewPage((p) => Math.min(pageCount, p + 1))}
                  className="rounded-lg border border-[var(--lx-line)] px-3 py-1 disabled:opacity-40">{t("下一页", "Next")}</button>
              </div>
              {!scopePages.includes(previewPage) && (
                <p className="text-xs text-[var(--lx-muted)]">{t("这一页不在处理范围内，预览不显示效果。", "This page is outside the selected range.")}</p>
              )}
            </>
          ) : (
            <div className="flex aspect-[3/4] items-center justify-center rounded-xl border border-dashed border-[var(--lx-line)] text-sm text-[var(--lx-muted)]">
              {t("上传 PDF 后在这里预览效果", "Upload a PDF to preview")}
            </div>
          )}
        </div>
      </div>

      <button type="button" disabled={busy || !files.length} onClick={run}
        className="rounded-xl bg-[var(--lx-ink)] px-6 py-3 text-sm font-medium text-[var(--lx-bg)] disabled:opacity-40">
        {busy ? t("正在处理…", "Working…") : t(`生成 PDF${files.length > 1 ? `（${files.length} 个）` : ""}`, "Create PDF")}
      </button>
      {error && <p role="alert" className="text-sm text-[var(--lx-danger)]">{error}</p>}
      {results.length > 0 && (
        <ResultPanel sourceSlug={`pdf-${preset}`} files={results}
          messageZh="处理完成，可直接下载。多个文件可打包 ZIP 保存。"
          messageEn="Done. Download your PDF, or save all as ZIP." />
      )}
    </div>
  );
}
