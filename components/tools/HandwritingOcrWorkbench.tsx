"use client";
import {configureBundledOnnxRuntime} from "@/lib/tools/autonomous/bundled-onnx-runtime";
import {extractHandwritingPixels} from "@/lib/tools/document/signature-ink";
import {createOcrWorker} from '@/lib/tools/shared/ocr-runtime';

import ToolUiText from "@/components/tools/ToolUiText";
import { useEffect, useMemo, useRef, useState } from "react";
import FileDropzone from "@/components/tools/FileDropzone";
import ResultPanel from "@/components/tools/ResultPanel";
import {downloadBlob} from "@/lib/tools/shared/download";
import ResultFileActions from './ResultFileActions';
import PaidActionButton from "@/components/tools/PaidActionButton";
import {isFreeLocalAcceptanceTool} from "@/lib/tools/commerce/free-acceptance";
import {TOOL_PASS_ENFORCED} from "@/lib/tools/commerce/tool-start-client";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import type { ToolResultFile } from "@/lib/tools/types";
import { buildEditableDocx } from "@/lib/tools/shared/docx-builder";

type Mode = "english-handwriting" | "multilingual";

async function canvasToPng(canvas: HTMLCanvasElement) {
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (value) => value ? resolve(value) : reject(new Error("LINE_EXPORT_FAILED")),
      "image/png",
    );
  });
}

async function segmentLines(file: File, enhanceSingleLine: boolean) {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("HANDWRITING_CANVAS_UNAVAILABLE");

    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);

    const pixels = context.getImageData(0, 0, width, height).data;
    if (enhanceSingleLine) {
      const ink = extractHandwritingPixels(pixels, width, height, 75);
      canvas.width=ink.width;
      canvas.height=ink.height;
      const normalized=context.createImageData(ink.width,ink.height);
      for(let index=0;index<ink.pixels.length;index+=4){
        const alpha=ink.pixels[index+3]/255;
        const gray=255-Math.round(255*alpha);
        normalized.data[index]=normalized.data[index+1]=normalized.data[index+2]=gray;
        normalized.data[index+3]=255;
      }
      context.putImageData(normalized,0,0);
      return [await canvasToPng(canvas)];
    }
    const darkPixelsPerRow = new Array<number>(height).fill(0);
    const inkLeft = new Int32Array(height).fill(width);
    const inkRight = new Int32Array(height);

    for (let y = 0; y < height; y++) {
      let dark = 0;
      for (let x = 0; x < width; x += 2) {
        const index = (y * width + x) * 4;
        const luminance =
          0.2126 * pixels[index] +
          0.7152 * pixels[index + 1] +
          0.0722 * pixels[index + 2];
        if (luminance < 190) {
          dark++;
          inkLeft[y] = Math.min(inkLeft[y], x);
          inkRight[y] = x + 2;
        }
      }
      darkPixelsPerRow[y] = dark;
    }

    const rowThreshold = Math.max(2, width / 120);
    const bands: Array<[number, number]> = [];
    let start = -1;

    for (let y = 0; y < height; y++) {
      if (darkPixelsPerRow[y] > rowThreshold && start < 0) start = y;

      const lineEnded = darkPixelsPerRow[y] <= rowThreshold || y === height - 1;
      if (lineEnded && start >= 0) {
        const end = y;
        if (end - start > 4) {
          bands.push([
            Math.max(0, start - 6),
            Math.min(height, end + 6),
          ]);
        }
        start = -1;
      }
    }

    if(bands.length>120)throw Error("HANDWRITING_TOO_MANY_LINES");
    const blobs: Blob[] = [];
    for (const [index, [bandTop, bandBottom]] of bands.entries()) {
      const linePadding = Math.max(6, Math.round((bandBottom - bandTop) * 0.35));
      const prevBand = bands[index - 1];
      const nextBand = bands[index + 1];
      const top = Math.max(0, bandTop - linePadding, prevBand ? Math.floor((prevBand[1] + bandTop) / 2) : 0);
      const bottom = Math.min(height, bandBottom + linePadding, nextBand ? Math.floor((bandBottom + nextBand[0]) / 2) : height);
      let left = width;
      let right = 0;
      for (let y = top; y < bottom; y++) {
        left = Math.min(left, inkLeft[y]);
        right = Math.max(right, inkRight[y]);
      }
      if (right <= left) continue;
      const padding = Math.max(6, Math.round((bandBottom - bandTop) * 0.18));
      left = Math.max(0, left - padding);
      right = Math.min(width, right + padding);
      const line = document.createElement("canvas");
      line.width = right - left;
      line.height = bottom - top;

      const lineContext = line.getContext("2d");
      if (!lineContext) continue;

      lineContext.filter = "grayscale(1)";
      lineContext.drawImage(
        canvas,
        left,
        top,
        line.width,
        bottom - top,
        0,
        0,
        line.width,
        bottom - top,
      );
      blobs.push(await canvasToPng(line));
      line.width = 1;
      line.height = 1;
    }

    canvas.width = 1;
    canvas.height = 1;
    return blobs.length ? blobs : [file];
  } finally {
    bitmap.close?.();
  }
}

export default function HandwritingOcrWorkbench() {
  const {lang:uiLanguage}=useLingxiLang();
  const [files, setFiles] = useState<File[]>([]);
  const approvedFiles=useRef(new WeakSet<File>());
  const processAuthorizedInput=isFreeLocalAcceptanceTool("handwriting-ocr")||
    (TOOL_PASS_ENFORCED&&files.length>0&&files.every(file=>approvedFiles.current.has(file)));
  const [mode, setMode] = useState<Mode>("english-handwriting");
  const [enhanceSingleLine,setEnhanceSingleLine] = useState(false);
  const [lang, setLang] = useState("chi_sim+eng");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [texts, setTexts] = useState<Array<{ name: string; text: string }>>([]);
  const [docx,setDocx]=useState<ToolResultFile|null>(null);
  const [preparingDocx,setPreparingDocx]=useState(false);
  useEffect(()=>setDocx(null),[texts]);

  const exports = useMemo<ToolResultFile[]>(
    () =>
      texts.filter(result=>result.text.trim()).map((result) => {
        const blob = new Blob([result.text], {
          type: "text/plain;charset=utf-8",
        });
        return {
          name: result.name.replace(/\.[^.]+$/, "") + ".txt",
          blob,
          mime: "text/plain",
          size: blob.size,
        };
      }),
    [texts],
  );

  async function run() {
    if (!files.length) throw Error('PROCESSING_INPUT_MISSING');

    setBusy(true);
    setTexts([]);
    setError("");

    try {
      const output: Array<{ name: string; text: string }> = [];

      if (mode === "english-handwriting") {
        const transformers: any = await import("@huggingface/transformers");
        transformers.env.allowRemoteModels = true;
        transformers.env.useBrowserCache = true;
        transformers.env.allowLocalModels = true;
        transformers.env.localModelPath = "/models/";
        configureBundledOnnxRuntime(transformers.env.backends?.onnx?.wasm);

        setStage("首次使用正在加载手写识别模型…");
        const pipeline = await transformers.pipeline(
          "image-to-text",
          "Xenova/trocr-small-handwritten",
          { dtype: "q8", device: "wasm", revision:"02bea33ca09a70e2e2d91140a7e6e1a729606a5b" },
        );

        try {
          for (let fileIndex = 0; fileIndex < files.length; fileIndex++) {
            const lines = await segmentLines(files[fileIndex],enhanceSingleLine);
            const parts: string[] = [];

            for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
              setStage(
                `${fileIndex + 1}/${files.length} · line ${lineIndex + 1}/${lines.length}`,
              );

              const url = URL.createObjectURL(lines[lineIndex]);
              try {
                const result: any = await pipeline(url);
                const text = String(
                  Array.isArray(result)
                    ? result[0]?.generated_text
                    : result?.generated_text || "",
                ).trim();

                if (text) parts.push(text);
              } finally {
                URL.revokeObjectURL(url);
              }
            }

            output.push({
              name: files[fileIndex].name,
              text: parts.join("\n"),
            });
          }
        } finally {
          await pipeline.dispose?.();
        }
      } else {
        const worker = await createOcrWorker(lang, {
          logger(message) {
            if (!message.status) return;
            setStage(
              `${message.status}${
                typeof message.progress === "number"
                  ? ` · ${Math.round(message.progress * 100)}%`
                  : ""
              }`,
            );
          },
        });

        try {
          for (let index = 0; index < files.length; index++) {
            setStage(`${index + 1}/${files.length} · ${files[index].name}`);
            const result = await worker.recognize(files[index]);
            output.push({
              name: files[index].name,
              text: String(result.data.text || "").trim(),
            });
          }
        } finally {
          await worker.terminate();
        }
      }

      if(output.every(item=>!item.text.trim())){
        setStage("");
        setError(uiLanguage==="zh"?"没有识别到清晰文字。请换一张清晰的图片或调整识别模式后重试。":"No clear text found. Try a sharper image or a different recognition mode.");
        return false;
      }
      setTexts(output);
      setStage("识别完成");
    } catch (cause) {
      if(cause instanceof Error&&cause.message==="HANDWRITING_TOO_MANY_LINES"){
        setError(uiLanguage==="zh"?"这一页文字太多。请按段落分成几张图片再识别。":"This page has too many lines. Split it into smaller images and retry.");
        setStage("");
        return false;
      }
      if(cause instanceof Error&&cause.message==="SIGNATURE_INK_NOT_FOUND"){
        setError(uiLanguage==="zh"?"没有找到足够清晰的笔迹。请裁剪到文字附近，或关闭单行增强后重试。":"Could not find clear pen strokes. Crop closer to the text or switch off single-line enhancement and retry.");
        setStage("");
        return false;
      }
      setError(uiLanguage==="zh"
        ?"识别暂时未完成。请检查网络后重试，或切换到多语言模式。已选图片可以继续使用。"
        :"Recognition could not finish. Check your connection, retry, or switch to multilingual mode. Your selected files are still available.");
      setStage("");
      throw cause;
    } finally {
      setBusy(false);
    }
  }

  async function downloadDocx() {
    if (!texts.some(item=>item.text.trim())||preparingDocx) return;
    setPreparingDocx(true);
    try{
      const docxResult = docx||await buildEditableDocx(texts.map((item) => `${item.name}\n${item.text}`),"handwriting-ocr.docx");
      setDocx(docxResult);
      await downloadBlob(docxResult.blob,docxResult.name);
    }catch{setError("Unable to save the Word document. Please retry.")}
    finally{setPreparingDocx(false)}
  }

  return (
    <div className="space-y-4">
      <FileDropzone
        accept="image/*"
        multiple
        append
        maxFiles={20}
        maxSizeMB={30}
        files={files}
        onChange={(next) => {
          for(const file of next){if(!files.includes(file))approvedFiles.current.add(file)}
          setFiles(next);
          setTexts([]);
          setError("");
        }}
        disabled={busy}
        kind="image"
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          <ToolUiText text="识别模式" />
          <select
            value={mode}
            disabled={busy}
            onChange={(event) => {setMode(event.target.value as Mode);setTexts([]);setStage("");setError("");}}
            className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-2"
          >
            <option value="english-handwriting"><ToolUiText text="英文手写" /></option>
            <option value="multilingual"><ToolUiText text="多语言文字与工整手写" /></option>
          </select>
        </label>

        {mode === "multilingual" && (
          <label className="text-sm">
            <ToolUiText text="语言" />
            <select
              value={lang}
              disabled={busy}
              onChange={(event) => {setLang(event.target.value);setTexts([]);setStage("");setError("");}}
              className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-2"
            >
              <option value="chi_sim+eng"><ToolUiText text="简体中文 + English" /></option>
              <option value="chi_tra+eng"><ToolUiText text="繁體中文 + English" /></option>
              <option value="eng">English</option>
              <option value="jpn+eng"><ToolUiText text="日本語 + English" /></option>
              <option value="kor+eng">한국어 + English</option>
              <option value="fra+eng">Français + English</option>
              <option value="deu+eng">Deutsch + English</option>
              <option value="spa+eng">Español + English</option>
            </select>
          </label>
        )}
      </div>

      {mode==="english-handwriting"&&<label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={enhanceSingleLine} disabled={busy} onChange={event=>{
          setEnhanceSingleLine(event.target.checked);setTexts([]);setStage("");setError("");
        }}/>
        {uiLanguage==="zh"?"增强单行照片上的淡笔迹":"Enhance faint ink in a single line"}
      </label>}

      <div className="rounded-xl bg-[var(--lx-soft)] p-3 text-xs leading-5 text-[var(--lx-muted)]">
        <ToolUiText text={mode === "english-handwriting"
          ? "请上传清晰、行距分明的英文手写图片。首次使用准备时间较长，请保持页面打开。"
          : "多语言模式适合印刷体和较工整手写。潦草手写尤其中文/日文仍可能误识别，重要内容请核对；这一模式不冒充专业多语言手写模型。"} />
      </div>

      {files.length > 0 && (processAuthorizedInput
        ? <button type="button" data-testid="acceptance-read-handwriting" disabled={busy} onClick={()=>void run().catch(()=>{})} className="min-h-11 rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-[var(--lx-bg)] disabled:opacity-40"><ToolUiText text="开始识别" /></button>
        : <PaidActionButton toolId="handwriting-ocr" quantity={files.length} draftReady={!busy} metadata={{pages:files.length,mode}} onPaid={run} label="查看本次手写识别价格" />)}

      {stage && <p className="text-sm text-[var(--lx-muted)]">{stage}</p>}

      {texts.map((result, index) => (
        <section
          key={`${result.name}-${index}`}
          className="rounded-xl border border-[var(--lx-line)] p-4"
        >
          <b className="text-sm">{result.name}</b>
          <textarea
            value={result.text}
            onChange={(event) =>
              setTexts((current) =>
                current.map((item, itemIndex) =>
                  itemIndex === index
                    ? { ...item, text: event.target.value }
                    : item,
                ),
              )
            }
            rows={10}
            className="mt-3 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] p-3 text-sm"
          />
        </section>
      ))}

      {exports.length > 0 && (
        <>
          <ResultPanel
            sourceSlug="handwriting-ocr"
            files={exports}
            messageZh="识别完成；可以修改文字后复制或导出。"
            messageEn="Recognition complete. Review/edit before export."
          />
          <button
            onClick={downloadDocx}
            disabled={preparingDocx}
            className="rounded-xl border border-[var(--lx-line)] px-4 py-2 text-sm"
          >
            <ToolUiText text="导出 Word DOCX" />
          </button>
          {docx&&<ResultFileActions blob={docx.blob} name={docx.name}/>}
        </>
      )}

      {error && (
        <p role="alert" className="text-sm text-[var(--lx-danger)]">{error}</p>
      )}
    </div>
  );
}
