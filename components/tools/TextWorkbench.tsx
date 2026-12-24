"use client";
import styles from "./ToolWorkspace.module.css";
import {copyToolResult} from "@/lib/tools/commerce/copy-result";
import {useEffect, useState} from "react";
import {transformText} from "@/lib/tools/shared/text";
import {textCounterLabels} from "@/lib/tools/shared/text-counter-labels";
import {FREE_DEV_BANNER} from "@/lib/tools/free-dev-tools";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import {toolUiText} from "@/lib/tool-ui-i18n";
import {workbenchCopy} from "@/lib/tools/workbench-i18n-v1473";

// Free, unlimited, browser-local text utilities. Conversion is live:
// typing updates the result immediately, no button, no quota, no upload.
export default function TextWorkbench({slug}: {slug: string}) {
 const {lang} = useLingxiLang();
 const t = (zh: string, en: string) => toolUiText(lang, zh, en);
 const [input, setInput] = useState("");
 const [output, setOutput] = useState("");
 const [reverse, setReverse] = useState(false);
 const [urlSafe, setUrlSafe] = useState(false);
 const [notice, setNotice] = useState("");
 const [fileInfo, setFileInfo] = useState("");
 const encoding = slug.endsWith("encode-decode");
 const isBase64 = slug === "base64-encode-decode";

 useEffect(() => {
  if (!input) { setOutput(""); setNotice(""); return; }
  try {
   setOutput(transformText(slug, input, reverse, textCounterLabels[lang], lang === "zh" ? "：" : ": ", urlSafe));
   setNotice("");
  } catch {
   setOutput("");
   setNotice(t("无法处理：请检查编码是否完整、Base64是否为UTF-8文本，以及输入是否超过50万字符。",
     "Could not process. Check that the encoding is complete, Base64 contains UTF-8 text, and input is under 500,000 characters."));
  }
 }, [slug, input, reverse, urlSafe, lang]);

 async function onFile(file: File | undefined) {
  if (!file) return;
  if (file.size > 10 * 1024 * 1024) {
   setNotice(t("文件超过10MB，Base64会膨胀约三分之一，请先压缩或分段处理。",
     "File is over 10MB; Base64 inflates size by about a third. Compress or split it first."));
   return;
  }
  const buffer = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let i = 0; i < buffer.length; i += 0x8000) {
   binary += String.fromCharCode(...buffer.subarray(i, i + 0x8000));
  }
  let encoded = btoa(binary);
  if (urlSafe) encoded = encoded.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const mime = file.type || "application/octet-stream";
  setInput("");
  setOutput(`data:${mime};base64,${encoded}`);
  setFileInfo(`${file.name} · ${(file.size / 1024).toFixed(1)} KB → Data URL ${Math.round(encoded.length / 1024)} KB`);
  setNotice(t("已生成 Data URL，可直接粘贴到 HTML/CSS 中使用。文件未上传。",
    "Data URL ready to paste into HTML/CSS. The file was not uploaded."));
 }

 return <div className="space-y-5">
  <p className="text-sm font-medium">{FREE_DEV_BANNER[lang]}</p>
  <p className="text-sm leading-7">{workbenchCopy(lang, "textIntro")} {encoding
   ? t("编码不等于加密；解码内容仅显示为文本，不会执行。", "Encoding is not encryption; decoded content is displayed as text and never executed.")
   : t("输入即实时转换，处理后先核对结果，再复制使用。", "Conversion is live as you type. Review the result before copying or using it.")}</p>
  <div className={styles.split}>
   <div className="space-y-3">
    <label className="block">{t("输入文本", "Input text")}
     <textarea className="mt-2 min-h-48 w-full rounded-xl border bg-transparent p-4" value={input} maxLength={500001}
      onChange={event => { setInput(event.target.value); setFileInfo(""); }} /></label>
    {encoding && <label className="block">{t("处理方向", "Direction")}
     <select className="ml-3 rounded-lg border bg-transparent p-2" value={reverse ? "decode" : "encode"}
      onChange={event => setReverse(event.target.value === "decode")}>
      <option value="encode">{t("编码", "Encode")}</option>
      <option value="decode">{t("解码", "Decode")}</option>
     </select></label>}
    {isBase64 && <>
     <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={urlSafe} onChange={event => setUrlSafe(event.target.checked)} />
      {t("URL 安全模式（- _ 代替 + /，去掉 = 填充）", "URL-safe mode (- _ instead of + /, no = padding)")}
     </label>
     <label className="block text-sm">{t("或选择文件转 Base64 / Data URL（本地处理，最大10MB）", "Or pick a file to convert to Base64 / Data URL (local, max 10MB)")}
      <input type="file" className="mt-2 block w-full text-sm"
       onChange={event => void onFile(event.target.files?.[0])} /></label>
     {fileInfo && <p className="text-xs">{fileInfo}</p>}
    </>}
   </div>
   <div className={`${styles.settings} space-y-3`}>
    <label className="block">{t("处理结果（实时）", "Result (live)")}
     <textarea className="mt-2 min-h-40 w-full rounded-xl border bg-transparent p-4" value={output} readOnly /></label>
    <button className="rounded-xl border px-5 py-3 disabled:opacity-50" disabled={!output}
     onClick={async () => {
      try { await copyToolResult(output); setNotice(t("已复制结果。", "Result copied.")); }
      catch { setNotice(t("浏览器未允许复制，可选中结果手动复制。", "The browser did not allow clipboard access. Select the result and copy it manually.")); }
     }}>{t("复制结果", "Copy result")}</button>
    <p role="status">{notice}</p>
   </div>
  </div>
 </div>;
}
