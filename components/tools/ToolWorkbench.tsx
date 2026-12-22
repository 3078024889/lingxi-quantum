"use client";
import Link from "next/link";
import EditableNumberInput from "@/components/ui/EditableNumberInput";
import {formatJsonSource} from "@/lib/tools/shared/json-source-format";

import {plainText} from "@/lib/tools/plain-copy";
import ResultFileActions from './ResultFileActions';

import { useEffect, useMemo, useRef, useState } from "react";
import {claimToolStart,TOOL_PASS_ENFORCED,ToolAccessError,toolAccessMessage} from "@/lib/tools/commerce/tool-start-client";
import {shouldClaimToolRun} from "@/lib/tools/commerce/tool-repeat-meter";
import { useLingxiLang } from "@/lib/lingxi-i18n";
import { toolRuntimeText } from "@/lib/tool-runtime-i18n";
import {workbenchCopy} from "@/lib/tools/workbench-i18n-v1473";
import TextWorkbench from "./TextWorkbench";
import type { ToolMeta } from "@/lib/tools/types";
import type { ToolRunResult } from "@/lib/tools/types";
import { targetBytesForSlug } from "@/lib/tools/registry";
import styles from "./ToolWorkspace.module.css";
import LxText from "@/components/LxText";
import FileDropzone from "./FileDropzone";
import ResultPanel from "./ResultPanel";
import ErrorExplain from "./ErrorExplain";
import ResizeImageWorkbench from "./ResizeImageWorkbench";
import ImageToPdfWorkbench from "./ImageToPdfWorkbench";
import TimestampProWorkbench from "./TimestampProWorkbench";
import QrProWorkbench from "./QrProWorkbench";
import { convertImage, compressImageToTarget, stripImageMetadata } from "@/lib/tools/shared/image-canvas";
import { detectFileType, extensionMismatch } from "@/lib/tools/shared/magic-bytes";
import { md5Hex, sha256Hex, buffersEqual } from "@/lib/tools/shared/hash";
import { delimitedToXlsx, docxToText, xlsxToCsvFiles } from "@/lib/tools/shared/office-convert";
import {pdfToXlsx} from "@/lib/tools/shared/pdf-to-xlsx";
import { heicToJpgFiles, imagesToPdf, mergePdfFiles, pdfToJpgFiles, readQrCode, splitPdfFile } from "@/lib/tools/shared/practical-doc-tools";
import { rebuildCompressedPdf, type PdfCompressionPreset } from "@/lib/tools/shared/pdf-rebuild-compress";
import { pptxToText } from "@/lib/tools/shared/pptx-text";
import {consumeToolHandoff,createToolHandoff} from "@/lib/tools/workspace/handoff";

type Props = { tool: ToolMeta };

export default function ToolWorkbench({ tool }: Props) {
  const { lang } = useLingxiLang();
  const t = (zh: string, en: string) => toolRuntimeText(lang, zh, en);
  if (tool.status === "planned") {
    return (
      <div className="rounded-sm border border-white/15 bg-void-deep p-6 text-sm leading-7 text-bone-dim">
        {t("此功能暂未开放。","This feature is not available yet.")}
      </div>
    );
  }

  if (tool.slug === "json-formatter") return <JsonWorkbench />;
  if (["text-counter", "remove-duplicate-lines", "remove-empty-lines", "url-encode-decode", "base64-encode-decode"].includes(tool.slug)) return <TextWorkbench slug={tool.slug} />;
  if (tool.slug === "timestamp-converter") return <TimestampProWorkbench />;
  if (tool.slug === "qr-code-generator") return <QrProWorkbench />;
  if (tool.slug === "resize-image") return <ResizeImageWorkbench tool={tool} />;
  if (tool.slug === "image-to-pdf") return <ImageToPdfWorkbench />;

  return <FileToolWorkbench tool={tool} />;
}

function FileToolWorkbench({ tool }: { tool: ToolMeta }) {
  const { lang } = useLingxiLang();
  const t = (zh: string, en: string) => toolRuntimeText(lang, zh, en);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [accessError,setAccessError]=useState("");
  const accessTicket=useRef("");
  // First process uses the upload receipt; each subsequent process is a NEW use.
  const processedFileSignature=useRef("");
  const fileSignature=(items:File[])=>items.map(f=>`${f.name}:${f.size}:${f.lastModified}`).join("|");
  // Shared FileDropzone claims usage before accepting the new file(s).
  function acceptUploadedFiles(next:File[]){
    setFiles(next);setResult(null);accessTicket.current=fileSignature(next);
    processedFileSignature.current="";
  }

  const [result, setResult] = useState<ToolRunResult | null>(null);
  const [webpTarget, setWebpTarget] = useState<"image/jpeg" | "image/png">("image/jpeg");



  const [customKb, setCustomKb] = useState(100);
  const [pdfCompression, setPdfCompression] = useState<PdfCompressionPreset>("balanced");
  const [recoveryBusy,setRecoveryBusy]=useState(false);

  // HANDOFF_APPLIED: one-shot local browser handoff from a previous tool.
  useEffect(()=>{
    let cancelled=false;
    const token=new URL(window.location.href).searchParams.get("handoff");
    if(!token)return;
    consumeToolHandoff(token).then(async payload=>{
      if(cancelled||!payload?.files?.length)return;
      const maxFiles=tool.multiple?(tool.maxFiles||payload.files.length):1;
      const accepted=payload.files.slice(0,maxFiles);
      const incoming=tool.multiple?accepted:accepted.slice(0,1);
      try { await claimToolStart(tool.slug,incoming.length); }
      catch(error){if(!cancelled)setAccessError(toolAccessMessage(lang,error instanceof ToolAccessError?error.code:"TOOL_ACCESS_UNAVAILABLE"));return;}
      if(cancelled)return;
      setFiles(incoming);
      accessTicket.current=fileSignature(incoming);
      processedFileSignature.current="";
      setResult(null);
      const clean=new URL(window.location.href);
      clean.searchParams.delete("handoff");
      history.replaceState(history.state,"",clean.pathname+clean.search+clean.hash);
    }).catch(()=>{});
    return()=>{cancelled=true};
  },[tool.slug,tool.multiple,tool.maxFiles]);

  const preciseTarget = useMemo(() => {
    const fromSlug = targetBytesForSlug(tool.slug);
    if (fromSlug) return fromSlug;
    if (tool.slug === "compress-image") return Math.round(customKb * 1024);
    return null;
  }, [tool.slug, customKb]);

  function moveFile(index:number,direction:-1|1){
    setResult(null);
    setFiles(current=>{
      const next=[...current];
      const target=index+direction;
      if(target<0||target>=next.length)return current;
      [next[index],next[target]]=[next[target],next[index]];
      return next;
    });
  }

  async function run() {
    setBusy(true);
    setResult(null);
    setAccessError("");
    try {
      if(TOOL_PASS_ENFORCED&&files.length){
        const signature=fileSignature(files);
        // Repeatedly clicking Process (e.g. changing the compression target) cannot
        // reuse an already consumed upload receipt. Count again even without reupload.
        if(shouldClaimToolRun(accessTicket.current,processedFileSignature.current,signature)){
          await claimToolStart(tool.slug,files.length);
          accessTicket.current=signature;
        }
        processedFileSignature.current=signature;
      }
      const out = await runFileTool(tool, files, {
        webpTarget,
        targetBytes: preciseTarget,
        pdfCompression,
      });
      setResult(out);
    } catch (error) {
      if(error instanceof ToolAccessError){
        setAccessError(toolAccessMessage(lang,error.code));return;
      }
      setResult({
        ok: false,
        reasonZh: "这次文件处理没有完成。",
        reasonEn: "The file could not be processed this time.",
        hintZh: workbenchCopy(lang,"genericFileHint"),
        hintEn: workbenchCopy("en","genericFileHint"),
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.split}>
      <div className="space-y-3">
      <FileDropzone
        accept={tool.accept || "*/*"}
        multiple={!!tool.multiple}
        append={!!tool.multiple}
        maxFiles={tool.maxFiles || 1}
        maxSizeMB={tool.maxSizeMB || 40}
        files={files}
        onChange={(f) => {void acceptUploadedFiles(f);}}
        disabled={busy}
        kind={tool.category === "image" ? "image" : tool.category === "pdf" ? "pdf" : "file"}
      />

      {files.length > 0 && <ul className="text-sm text-[var(--lx-muted)]">{files.map((file, index) => <li key={index} className="break-all">{file.name}</li>)}</ul>}
      </div>
      <div className={styles.settings}>
      <h2 className="font-semibold"><LxText zh="设置与输出" en="Settings and output" ja="設定と出力"
        ko="설정 및 출력" fr="Paramètres et sortie" de="Einstellungen und Ausgabe" es="Ajustes y salida"
        pt="Definições e saída" ar="الإعدادات والمخرجات" /></h2>
      {accessError&&<div role="alert" className="my-3 rounded-xl border border-red-400 p-3 text-sm">{accessError} <Link className="underline" href="/tools/pass">{toolRuntimeText(lang,"查看通用工具包","View all-tools pass")}</Link></div>}
      {tool.slug === "webp-to-jpg" && (
        <div className="mt-4 flex flex-wrap gap-3 text-sm text-bone-dim">
          <label className="flex items-center gap-2">
            <input type="radio" disabled={busy} checked={webpTarget === "image/jpeg"} onChange={() => {setWebpTarget("image/jpeg");setResult(null)}} />
            JPG
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" disabled={busy} checked={webpTarget === "image/png"} onChange={() => {setWebpTarget("image/png");setResult(null)}} />
            PNG
          </label>
        </div>
      )}

      {tool.slug === "compress-image" && (
        <div className="mt-4 space-y-3">
          <div role="group" aria-label={t("常用文件大小","Common file sizes")} className="flex flex-wrap gap-2">
            {[20, 50, 100, 200, 500].map(size => (
              <button
                key={size}
                type="button"
                disabled={busy}
                aria-pressed={customKb === size}
                onClick={() => {setCustomKb(size);setResult(null)}}
                className="min-h-11 rounded-full border border-[var(--lx-line)] px-4 text-sm text-[var(--lx-ink)] aria-pressed:bg-[var(--lx-soft)] aria-pressed:font-semibold"
              >
                {size} KB
              </button>
            ))}
          </div>
          <label className="text-sm text-bone-dim">
            {t("目标大小 (KB)","Target size (KB)")}
            <EditableNumberInput
              type="number"
              min={10}
              max={5000}
              disabled={busy}
              value={customKb}
              onChange={(e) => {setCustomKb(Number(e.target.value));setResult(null)}}
              className="bg-void mt-1 w-full rounded-sm border border-white/15 px-3 py-2 text-bone outline-none focus:border-lattice/50"
            />
          </label>
        </div>
      )}



      {files.length>0&&<div className="mt-4 flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={()=>{acceptUploadedFiles([]);setAccessError("")}} className="rounded-sm border border-white/15 px-3 py-2 text-xs text-bone-dim">{t("清空","Clear")}</button>
        {(tool.slug==="merge-pdf"||tool.slug==="image-to-pdf")&&files.length>1&&files.map((file,index)=><span key={`${file.name}-${file.lastModified}`} className="inline-flex items-center gap-1 rounded-sm border border-white/10 px-2 py-1 text-xs text-bone-dim">
          {index+1}. {file.name}
          <button type="button" disabled={index===0} onClick={()=>moveFile(index,-1)} aria-label={t("上移","Move up")}>↑</button>
          <button type="button" disabled={index===files.length-1} onClick={()=>moveFile(index,1)} aria-label={t("下移","Move down")}>↓</button>
        </span>)}
      </div>}

      {tool.slug==="compress-pdf"&&<div className="mt-4 rounded-sm border border-white/10 p-4 text-sm text-bone-dim">
        <label className="block">
          {t("压缩强度","Compression preset")}
          <select disabled={busy} value={pdfCompression} onChange={e=>{setPdfCompression(e.target.value as PdfCompressionPreset);setResult(null)}} className="bg-void mt-2 w-full rounded-sm border border-white/15 px-3 py-2 text-bone">
            <option value="high">{t("高清 · 文件较大","High quality · larger")}</option>
            <option value="balanced">{t("均衡","Balanced")}</option>
            <option value="small">{t("更小体积","Smaller file")}</option>
          </select>
        </label>
        <p className="mt-2 text-xs leading-5">{t("适合扫描件和图片型 PDF。文字和矢量内容会被重新渲染成图像页。","Best for scanned/image PDFs. Text and vectors are rasterized into image pages.")}</p>
      </div>}

      <button
        type="button"
        disabled={busy || files.length === 0}
        onClick={run}
        className="mt-4 min-h-11 rounded-lg bg-[#5143d6] px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
      >
        {busy ? t("处理中…","Working…") : t("立即处理","Process now")}
      </button>

      {result?.ok === true && (
        <ResultPanel sourceSlug={tool.slug} files={result.files} messageZh={tool.slug==="heic-to-jpg"?plainText(lang,"ready"):result.messageZh} messageEn={tool.slug==="heic-to-jpg"?plainText(lang,"ready"):result.messageEn} details={tool.slug==="heic-to-jpg"?{files:result.files?.length||0}:result.details} />
      )}
      {result?.ok === false && (
        <>
          <ErrorExplain reasonZh={tool.slug==="heic-to-jpg"?plainText(lang,"fileError"):result.reasonZh} reasonEn={tool.slug==="heic-to-jpg"?plainText(lang,"fileError"):result.reasonEn} hintZh={tool.slug==="heic-to-jpg"?"":result.hintZh} hintEn={tool.slug==="heic-to-jpg"?"":result.hintEn} />
          {tool.slug==="pdf-to-xlsx"&&result.reasonEn?.includes("no extractable text table")&&files[0]?<button type="button" disabled={recoveryBusy} onClick={async()=>{
            setRecoveryBusy(true);
            try{
              const source=files[0];
              const token=await createToolHandoff(tool.slug,[{name:source.name,blob:source,mime:source.type||"application/pdf",size:source.size}]);
              window.location.href=`/tools/pdf-ocr?handoff=${encodeURIComponent(token)}`;
            }finally{setRecoveryBusy(false)}
          }} className="mt-3 rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] px-4 py-2.5 text-sm text-[var(--lx-ink)] disabled:opacity-50">{recoveryBusy?t("正在继续…","Continuing…"):t("继续做 PDF OCR","Continue with PDF OCR")}</button>:null}
        </>
      )}
      </div>
    </div>
  );
}

async function runFileTool(
  tool: ToolMeta,
  files: File[],
  opts: {
    webpTarget: "image/jpeg" | "image/png";



    targetBytes: number | null;
    pdfCompression: PdfCompressionPreset;
  },
): Promise<ToolRunResult> {
  if (!files.length) {
    return {
      ok: false,
      reasonZh: "还没有选择文件。",
      reasonEn: "No file selected.",
      hintZh: "请先拖拽或点击上传区域选择文件。",
      hintEn: "Drop or choose a file first.",
    };
  }

  const file = files[0];

  if (tool.slug === "compress-pdf") {
    const out=await rebuildCompressedPdf(file,opts.pdfCompression);
    const delta=out.originalBytes>0?((out.resultBytes/out.originalBytes)-1)*100:0;
    return {
      ok:true,
      files:[{name:out.name,blob:out.blob,mime:"application/pdf",size:out.blob.size}],
      messageZh:out.resultBytes<out.originalBytes
        ? `重建完成，体积减少约 ${Math.abs(delta).toFixed(1)}%。`
        : "原文件已经较小，已保留原文件，内容和清晰度不变。",
      messageEn:out.resultBytes<out.originalBytes
        ? `Rebuilt; size reduced by about ${Math.abs(delta).toFixed(1)}%.`
        : "The original is already small. Kept the original file without changing its content or quality.",
      details:{pages:out.pages,originalKB:Number((out.originalBytes/1024).toFixed(1)),resultKB:Number((out.resultBytes/1024).toFixed(1))},
    };
  }

  if (tool.slug === "pptx-to-txt") {
    const outputs=[];
    let totalSlides=0,totalCharacters=0;
    for(const input of files){
      const out=await pptxToText(input);
      totalSlides+=out.slides;
      totalCharacters+=out.characters;
      outputs.push({name:out.name,blob:out.blob,mime:"text/plain",size:out.blob.size});
    }
    return {
      ok:true,
      files:outputs,
      messageZh:`已提取 ${files.length} 个 PPTX，共 ${totalSlides} 页幻灯片。`,
      messageEn:`Extracted ${files.length} PPTX file(s), ${totalSlides} slide(s) total.`,
      details:{files:files.length,slides:totalSlides,characters:totalCharacters},
    };
  }

  if (tool.slug === "heic-to-jpg") {
    const outputs=await heicToJpgFiles(files);
    return {
      ok:true,
      files:outputs,
      messageZh:`已转换 ${files.length} 个 HEIC / HEIF 文件。`,
      messageEn:`Converted ${files.length} HEIC / HEIF file(s).`,
      details:{inputFiles:files.length,outputFiles:outputs.length},
    };
  }

  if (tool.slug === "qr-code-reader") {
    try {
      const decoded=await readQrCode(file);
      return {
        ok:true,
        messageZh:"二维码已识别。",
        messageEn:"QR code decoded.",
        details:{content:decoded.text,width:decoded.width,height:decoded.height},
      };
    } catch(error) {
      if(error instanceof Error&&error.message==='QR_NOT_FOUND')return {
        ok:false,
        reasonZh:'没有识别到二维码。',
        reasonEn:'No QR code found.',
        hintZh:'请选择清晰、完整的二维码图片。',
        hintEn:'Choose a clear image that shows the whole QR code.',
      };
      throw error;
    }
  }

  if (tool.slug === "merge-pdf") {
    if(files.length<2){
      return {ok:false,reasonZh:"请至少选择两个 PDF。",reasonEn:"Select at least two PDFs."};
    }
    const output=await mergePdfFiles(files);
    return {
      ok:true,
      files:[output],
      messageZh:`已按当前顺序合并 ${files.length} 个 PDF。`,
      messageEn:`Merged ${files.length} PDFs in the current order.`,
      details:{inputFiles:files.length,resultKB:Number((output.size/1024).toFixed(1))},
    };
  }

  if (tool.slug === "split-pdf") {
    const outputs=await splitPdfFile(file);
    return {
      ok:true,
      files:outputs,
      messageZh:`已拆成 ${outputs.length} 个独立页面 PDF。`,
      messageEn:`Split into ${outputs.length} single-page PDFs.`,
      details:{pages:outputs.length},
    };
  }

  if (tool.slug === "image-to-pdf") {
    const output=await imagesToPdf(files);
    return {
      ok:true,
      files:[output],
      messageZh:`已把 ${files.length} 张图片生成一个 PDF。`,
      messageEn:`Created one PDF from ${files.length} image(s).`,
      details:{images:files.length,resultKB:Number((output.size/1024).toFixed(1))},
    };
  }

  if (tool.slug === "pdf-to-jpg") {
    const outputs=await pdfToJpgFiles(file);
    return {
      ok:true,
      files:outputs,
      messageZh:`已导出 ${outputs.length} 张 JPG。`,
      messageEn:`Exported ${outputs.length} JPG image(s).`,
      details:{pages:outputs.length},
    };
  }

  if (tool.slug === "pdf-to-xlsx") {
    try{
      const out=await pdfToXlsx(file);
      return {
        ok:true,
        files:[{name:out.name,blob:out.blob,mime:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",size:out.blob.size}],
        messageZh:out.hasTables
          ?`已整理 ${out.tableRows} 行表格内容，另附 ${out.textLines} 行原文供核对。`
          :`已将 ${out.textLines} 行原文保存到 Excel，未识别到可整理的表格。`,
        messageEn:out.hasTables
          ?`Excel includes ${out.tableRows} table rows and ${out.textLines} lines of source text for reference.`
          :`Saved ${out.textLines} lines of source text to Excel. No table was detected.`,
      };
    }catch(error){
      if(error instanceof Error&&error.message==="PDF_TABLE_TEXT_NOT_FOUND"){
        return {
          ok:false,
          reasonZh:"这个 PDF 没有可直接提取的文字表格，可能是扫描件或图片型 PDF。",
          reasonEn:"This PDF has no extractable text table. It may be a scanned or image-based PDF.",
          hintZh:"请先使用 PDF OCR，再把识别后的表格导出为 Excel。",
          hintEn:"Run PDF OCR first, then export the recognized table to Excel.",
        };
      }
      return {
        ok:false,
        reasonZh:"暂时无法从这个 PDF 生成 Excel。",
        reasonEn:"Excel could not be created from this PDF.",
        hintZh:"请确认文件可以正常打开，且表格不是加密、损坏或完全由图片组成。",
        hintEn:"Check that the PDF opens normally and is not encrypted, damaged, or entirely image-based.",
      };
    }
  }

  if (tool.slug === "xlsx-to-csv") {
    const outputs=[];
    for(const input of files){
      const converted=await xlsxToCsvFiles(input);
      for(const out of converted){
        outputs.push({name:out.name,blob:out.blob,mime:"text/csv",size:out.blob.size});
      }
    }
    return {
      ok:true,
      files:outputs,
      messageZh:`已处理 ${files.length} 个 Excel 文件，共生成 ${outputs.length} 个 CSV。`,
      messageEn:`Processed ${files.length} Excel file(s) and generated ${outputs.length} CSV file(s).`,
      details:{inputFiles:files.length,outputFiles:outputs.length},
    };
  }

  if (tool.slug === "csv-to-xlsx") {
    const outputs=[];
    let totalRows=0;
    for(const input of files){
      const out=await delimitedToXlsx(input);
      totalRows+=out.rows;
      outputs.push({
        name:out.name,
        blob:out.blob,
        mime:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        size:out.blob.size,
      });
    }
    return {
      ok:true,
      files:outputs,
      messageZh:`已把 ${files.length} 个 CSV / TSV 转成 Excel。`,
      messageEn:`Converted ${files.length} CSV / TSV file(s) to Excel.`,
      details:{inputFiles:files.length,outputFiles:outputs.length,totalRows},
    };
  }

  if (tool.slug === "docx-to-txt") {
    const outputs=[];
    let totalCharacters=0;
    for(const input of files){
      const out=await docxToText(input);
      totalCharacters+=out.characters;
      outputs.push({name:out.name,blob:out.blob,mime:"text/plain",size:out.blob.size});
    }
    return {
      ok:true,
      files:outputs,
      messageZh:`已提取 ${files.length} 个 DOCX 的正文。`,
      messageEn:`Extracted text from ${files.length} DOCX file(s).`,
      details:{inputFiles:files.length,outputFiles:outputs.length,totalCharacters},
    };
  }

  if (tool.slug === "png-to-jpg") {
    const r = await convertImage(file, "image/jpeg", 0.92);
    return {
      ok: true,
      files: [{ name: r.name, blob: r.blob, mime: "image/jpeg", size: r.blob.size }],
      messageZh: `已转换为 JPG（${r.width}×${r.height}）。透明区域会变成白底。`,
      messageEn: `Converted to JPG (${r.width}×${r.height}). Transparency becomes white.`,
      details: { width: r.width, height: r.height, bytes: r.blob.size },
    };
  }

  if (tool.slug === "jpg-to-png") {
    const r = await convertImage(file, "image/png");
    return {
      ok: true,
      files: [{ name: r.name, blob: r.blob, mime: "image/png", size: r.blob.size }],
      messageZh: `已转换为 PNG（${r.width}×${r.height}）。`,
      messageEn: `Converted to PNG (${r.width}×${r.height}).`,
      details: { width: r.width, height: r.height, bytes: r.blob.size },
    };
  }

  if (tool.slug === "webp-to-jpg") {
    const r = await convertImage(file, opts.webpTarget, 0.92);
    return {
      ok: true,
      files: [{ name: r.name, blob: r.blob, mime: opts.webpTarget, size: r.blob.size }],
      messageZh: `已转换（${r.width}×${r.height}）。`,
      messageEn: `Converted (${r.width}×${r.height}).`,
      details: { width: r.width, height: r.height, bytes: r.blob.size },
    };
  }

  if (tool.slug === "compress-image" || tool.slug.startsWith("compress-image-to-")) {
    const target = opts.targetBytes || 100 * 1024;
    let r:Awaited<ReturnType<typeof compressImageToTarget>>;
    try{r=await compressImageToTarget(file,target)}catch(error){if(error instanceof Error&&error.message==='IMAGE_TARGET_UNREACHED')return{ok:false,reasonZh:'这个大小暂时无法满足，请选择更大的文件大小后重试。',reasonEn:'This size could not be reached. Choose a larger file size and try again.',hintZh:'原图未修改，也没有生成超过目标大小的文件。',hintEn:'Your original is unchanged. No oversized result was exported.'};throw error}
    const exceeded = r.blob.size > target;
    return {
      ok: true,
      files: [{ name: r.name, blob: r.blob, mime:r.blob.type, size: r.blob.size }],
      messageZh: exceeded
        ? `已尽力压缩到 ${(r.blob.size / 1024).toFixed(1)} KB（目标 ${(target / 1024).toFixed(0)} KB）。源图信息量过大，无法在不严重糊化的前提下进一步缩小。`
        : r.rounds===0?'原图已经符合所选大小，已保留原图。':`已压缩到 ${(r.blob.size / 1024).toFixed(1)} KB（目标 ≤${(target / 1024).toFixed(0)} KB）。请检查清晰度后保存。`,
      messageEn: exceeded
        ? `Reached ${(r.blob.size / 1024).toFixed(1)} KB (target ${(target / 1024).toFixed(0)} KB). Source has too much detail to go lower without severe quality loss.`
        : r.rounds===0?'Your original already meets this size and has been preserved.':`Compressed to ${(r.blob.size / 1024).toFixed(1)} KB (target ≤${(target / 1024).toFixed(0)} KB). Review the image before saving.`,
      details: {
        width: r.width,
        height: r.height,
        quality: Number(r.quality.toFixed(3)),
        rounds: r.rounds,
        originalKB: Number((file.size / 1024).toFixed(1)),
        resultKB: Number((r.blob.size / 1024).toFixed(1)),
      },
    };
  }



  if (tool.slug === "remove-exif") {
    const r = await stripImageMetadata(file);
    return {
      ok: true,
      files: [{ name: r.name, blob: r.blob, mime: r.blob.type, size: r.blob.size }],
      messageZh: "图片中的 EXIF、GPS 等隐私信息已清除。",
      messageEn: "EXIF, GPS and other image metadata have been removed.",
      details: { originalKB: Number((file.size / 1024).toFixed(1)), resultKB: Number((r.blob.size / 1024).toFixed(1)) },
    };
  }

  if (tool.slug === "file-type-detector") {
    const detected = await detectFileType(file);
    const mismatch = extensionMismatch(file, detected);
    const unknown = detected.confidence === "low";
    return {
      ok: true,
      messageZh: unknown
        ? "暂时无法识别该文件的格式。请确认文件是否完整。"
        : mismatch
          ? `检测结果：${detected.label}。文件名与实际格式不一致，建议核对后再使用。`
          : `检测结果：${detected.label}。文件名与识别格式一致。`,
      messageEn: unknown
        ? "File format could not be identified. Please check that the file is complete."
        : mismatch
          ? `Detected: ${detected.label}. The filename does not match the file type.`
          : `Detected: ${detected.label}. The filename matches the file type.`,
    };
  }

  if (tool.slug === "md5-sha256") {
    const buf = await file.arrayBuffer();
    const [md5, sha] = await Promise.all([md5Hex(buf), sha256Hex(buf)]);
    return {
      ok: true,
      messageZh: "文件校验值已生成。",
      messageEn: "File verification hashes are ready.",
      details: { file: file.name, size: file.size, MD5: md5, SHA256: sha },
    };
  }

  if (tool.slug === "file-compare") {
    if (files.length < 2) {
      return {
        ok: false,
        reasonZh: "请选择两个文件再对比。",
        reasonEn: "Please select two files to compare.",
      };
    }
    const [a, b] = files;
    const [ba, bb] = await Promise.all([a.arrayBuffer(), b.arrayBuffer()]);
    const sameSize = ba.byteLength === bb.byteLength;
    const equal = await buffersEqual(ba, bb);
    const [ha, hb] = await Promise.all([sha256Hex(ba), sha256Hex(bb)]);
    return {
      ok: true,
      messageZh: equal ? "两个文件完全一致（内容相同）。" : "两个文件不一致。",
      messageEn: equal ? "The two files are identical." : "The two files differ.",
      details: {
        fileA: a.name,
        fileB: b.name,
        sizeA: a.size,
        sizeB: b.size,
        sameSize,
        identical: equal,
        sha256A: ha,
        sha256B: hb,
      },
    };
  }

  return {
    ok: false,
    reasonZh: "未知工具逻辑。",
    reasonEn: "Unknown tool handler.",
  };
}

function JsonWorkbench() {
  const { lang } = useLingxiLang();
  const t = (zh: string, en: string) => toolRuntimeText(lang, zh, en);
  const [text, setText] = useState('{\n  "hello": "lingxi"\n}');
  const [result, setResult] = useState<ToolRunResult | null>(null);

  function format(pretty: boolean) {
    try {
      const out = formatJsonSource(text,pretty);
      setText(out);
      setResult({
        ok: true,
        messageZh: pretty ? "已格式化。" : "已压缩为一行。",
        messageEn: pretty ? "Pretty-printed." : "Minified.",
      });
    } catch {
      setResult({
        ok: false,
        reasonZh: "这段内容的格式还不完整，请检查后再试。",
        reasonEn: "This content is not valid JSON yet. Check the format and try again.",
        hintZh: "检查是否漏了逗号、引号是否成对、是否使用了尾随逗号。",
        hintEn: "Check missing commas, unmatched quotes, or trailing commas.",
      });
    }
  }

  return (
    <div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={14}
        className="bg-void w-full rounded-sm border border-white/15 px-4 py-3 font-mono text-sm text-bone outline-none focus:border-lattice/50"
        spellCheck={false}
      />
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" onClick={() => format(true)} className="rounded-sm bg-lattice px-5 py-2.5 text-sm text-void-deep">
          {t("格式化","Pretty print")}
        </button>
        <button type="button" onClick={() => format(false)} className="rounded-sm border border-white/20 px-5 py-2.5 text-sm text-bone">
          {t("压缩","Minify")}
        </button>
      </div>
      {result?.ok === true && <ResultPanel messageZh={result.messageZh} messageEn={result.messageEn} />}
      {result?.ok === false && <ErrorExplain reasonZh={result.reasonZh} reasonEn={result.reasonEn} hintZh={result.hintZh} hintEn={result.hintEn} />}
    </div>
  );
}

function TimestampWorkbench() {
  const { lang } = useLingxiLang();
  const t = (zh: string, en: string) => toolRuntimeText(lang, zh, en);
  const [input, setInput] = useState(() => String(Math.floor(Date.now() / 1000)));
  const [mode, setMode] = useState<"sec" | "ms">("sec");

  const parsed = useMemo(() => {
    const n = Number(input.trim());
    if (!Number.isFinite(n)) return null;
    const ms = mode === "sec" ? n * 1000 : n;
    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) return null;
    return d;
  }, [input, mode]);

  return (
    <div>
      <div className="flex flex-wrap gap-3 text-sm text-bone-dim">
        <label className="flex items-center gap-2">
          <input type="radio" checked={mode === "sec"} onChange={() => setMode("sec")} />
          {t("秒","Seconds")}
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" checked={mode === "ms"} onChange={() => setMode("ms")} />
          {t("毫秒","Milliseconds")}
        </label>
      </div>
      <input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        className="bg-void mt-3 w-full rounded-sm border border-white/15 px-4 py-3 font-mono text-bone outline-none focus:border-lattice/50"
      />
      <div className="mt-3 flex flex-wrap gap-3">
        <button
          type="button"
          className="rounded-sm border border-white/20 px-4 py-2 text-sm text-bone"
          onClick={() => {
            setMode("sec");
            setInput(String(Math.floor(Date.now() / 1000)));
          }}
        >
          {t("填入当前时间","Use now")}
        </button>
      </div>
      {parsed ? (
        <ResultPanel
          messageZh="转换成功（按本机时区显示）。"
          messageEn="Converted (shown in your local timezone)."
          details={{
            ISO: parsed.toISOString(),
            local: parsed.toLocaleString(),
            unixSec: Math.floor(parsed.getTime() / 1000),
            unixMs: parsed.getTime(),
          }}
        />
      ) : (
        <ErrorExplain reasonZh="无法解析该时间戳。" reasonEn="Could not parse this timestamp." hintZh="请输入数字；注意秒与毫秒不要搞反。" hintEn="Enter a number; do not mix seconds and milliseconds." />
      )}
    </div>
  );
}

function QrWorkbench() {
  const { lang } = useLingxiLang();
  const t = (zh: string, en: string) => toolRuntimeText(lang, zh, en);
  const [text, setText] = useState("https://lingxifield.cn");
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const pngFile=useMemo(()=>dataUrl?new Blob([Uint8Array.from(atob(dataUrl.split(',')[1]),c=>c.charCodeAt(0))],{type:'image/png'}):null,[dataUrl]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const QR = (await import("qrcode")).default;
      const url = await QR.toDataURL(text || " ", { width: 512, margin: 2 });
      setDataUrl(url);
    } catch (e) {
      setDataUrl(null);
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={4}
        className="bg-void w-full rounded-sm border border-white/15 px-4 py-3 text-bone outline-none focus:border-lattice/50"
        placeholder="https://"
      />
      <button
        type="button"
        disabled={busy}
        onClick={generate}
        className="mt-4 rounded-sm bg-lattice px-6 py-3 text-sm text-void-deep disabled:opacity-40"
      >
        {busy ? t("生成中…","Generating…") : t("生成二维码","Generate QR")}
      </button>
      {error && <ErrorExplain reasonZh={error} reasonEn={error} />}
      {dataUrl && (
        <div className="mt-6 rounded-sm border border-white/10 bg-void-deep p-5 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={dataUrl} alt="QR code" className="mx-auto h-64 w-64 bg-white p-2" />
          {pngFile&&<ResultFileActions blob={pngFile} name="qrcode.png" saveLabel={t("下载 PNG","Download PNG")}/>}
        </div>
      )}
    </div>
  );
}
