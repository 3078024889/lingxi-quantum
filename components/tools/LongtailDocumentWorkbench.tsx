"use client";

import ToolUiText from "@/components/tools/ToolUiText";
import DocExtractBanner from "@/components/tools/DocExtractBanner";
import {calendarToCsv,contactsToCsv} from "@/lib/tools/shared/calendar-contact";
import {classifyDocError,textStats,uniqueName} from "@/lib/tools/shared/doc-extract";
import { useState } from "react";
import Link from "next/link";
import {useLingxiLang,type LingxiLang} from '@/lib/lingxi-i18n';
import {plainText} from '@/lib/tools/plain-copy';
import {readOdtText} from '@/lib/files/odt-reader';
import {readEpub} from '@/lib/files/epub-reader';

import FileDropzone from "@/components/tools/FileDropzone";
import ResultPanel from "@/components/tools/ResultPanel";
import type { ToolResultFile } from "@/lib/tools/types";

export type LongtailMode="epub-txt"|"odt-txt"|"ics-csv"|"vcf-csv";

function textBlob(name:string,text:string,type="text/plain;charset=utf-8"):ToolResultFile{
 const blob=new Blob([text],{type});
 return{name,blob,mime:type,size:blob.size};
}

// Human error + next step, never a raw code. (zh/en full, others concise.)
const ERR:Record<LingxiLang,Record<string,string>>={
 zh:{wrongType:"这个文件不是有效的电子书/文档格式（可能改过后缀）。请确认原文件，或先用文档翻译打开看看。",empty:"文件里没有可提取的文字（可能是纯图片版）。可先转成 PDF 再用 PDF OCR 识别。",damaged:"文件已损坏或不完整，无法读取。请重新下载原文件再试，其余文件不受影响。",unknown:"这个文件暂时处理不了。请换一个文件再试，其余文件不受影响。"},
 en:{wrongType:"This is not a valid ebook/document file (the extension may have been renamed). Check the original file.",empty:"No extractable text inside (it may be image-only). Convert to PDF and try PDF OCR.",damaged:"This file is damaged or incomplete. Download it again; other files are unaffected.",unknown:"This file could not be processed. Try another one; other files are unaffected."},
 ja:{wrongType:"有効な電子書籍/文書ファイルではありません。元のファイルを確認してください。",empty:"抽出できる文字がありません。PDF OCRをお試しください。",damaged:"ファイルが破損しています。再ダウンロードしてください。",unknown:"処理できませんでした。別のファイルをお試しください。"},
 ko:{wrongType:"유효한 전자책/문서 파일이 아닙니다. 원본을 확인하세요.",empty:"추출할 텍스트가 없습니다. PDF OCR을 시도하세요.",damaged:"파일이 손상되었습니다. 다시 다운로드하세요.",unknown:"처리할 수 없습니다. 다른 파일을 시도하세요."},
 fr:{wrongType:"Ce fichier n'est pas un ebook/document valide. Vérifiez l'original.",empty:"Aucun texte extractible. Essayez PDF OCR.",damaged:"Fichier endommagé. Téléchargez-le à nouveau.",unknown:"Traitement impossible. Essayez un autre fichier."},
 de:{wrongType:"Keine gültige E-Book-/Dokumentdatei. Original prüfen.",empty:"Kein Text extrahierbar. PDF OCR versuchen.",damaged:"Datei beschädigt. Erneut herunterladen.",unknown:"Verarbeitung fehlgeschlagen. Andere Datei versuchen."},
 es:{wrongType:"No es un ebook/documento válido. Revisa el original.",empty:"Sin texto extraíble. Prueba PDF OCR.",damaged:"Archivo dañado. Descárgalo de nuevo.",unknown:"No se pudo procesar. Prueba otro archivo."},
 pt:{wrongType:"Não é um ebook/documento válido. Verifique o original.",empty:"Sem texto extraível. Tente PDF OCR.",damaged:"Ficheiro danificado. Baixe novamente.",unknown:"Não foi possível processar. Tente outro ficheiro."},
 ar:{wrongType:"هذا ليس ملف كتاب/مستند صالحًا. تحقق من الأصل.",empty:"لا يوجد نص قابل للاستخراج. جرّب PDF OCR.",damaged:"الملف تالف. نزّله من جديد.",unknown:"تعذّرت المعالجة. جرّب ملفًا آخر."},
};

export default function LongtailDocumentWorkbench({mode}:{mode:LongtailMode}){
 const {lang}=useLingxiLang();
 const[files,setFiles]=useState<File[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(""),[results,setResults]=useState<ToolResultFile[]>([]),[preview,setPreview]=useState(""),[stats,setStats]=useState(""),[stage,setStage]=useState(""),[copied,setCopied]=useState(false);
 const isDoc=mode==="epub-txt"||mode==="odt-txt";
 const accept=mode==="epub-txt"?".epub,application/epub+zip":mode==="odt-txt"?".odt,application/vnd.oasis.opendocument.text":mode==="ics-csv"?".ics,text/calendar":".vcf,text/vcard,text/x-vcard";
 async function run(){
  setBusy(true);setError("");setResults([]);setPreview("");setStats("");setCopied(false);
  const out:ToolResultFile[]=[],failures:string[]=[],used=new Set<string>();
  let firstText="",totalChars=0;
  // Per-file isolation: one bad book never kills the batch.
  for(let i=0;i<files.length;i++){
   const file=files[i];setStage(`${i+1}/${files.length} · ${file.name}`);
   try{
    let text="",ext="txt",mime="text/plain;charset=utf-8";
    if(mode==="epub-txt"){const r=await readEpub(file);text=r.text;if(!firstText)setStats(`${r.title||file.name}${r.author?` · ${r.author}`:""} · ${r.chapters} ${lang==="zh"?"章":"chapters"}`)}
    else if(mode==="odt-txt")text=await readOdtText(file);
    else if(mode==="ics-csv"){text="\uFEFF"+calendarToCsv(await file.text());ext="csv";mime="text/csv;charset=utf-8"}
    else{text="\uFEFF"+contactsToCsv(await file.text());ext="csv";mime="text/csv;charset=utf-8"}
    if(!text.trim())throw Error("EMPTY");
    if(!firstText)firstText=text;
    totalChars+=textStats(text).chars;
    out.push(textBlob(uniqueName(file.name.replace(/\.[^.]+$/,"")+"."+ext,used),text,mime));
   }catch(e){
    const kind=isDoc?classifyDocError(e):"unknown";
    failures.push(`${file.name}：${(ERR[lang]||ERR.en)[kind]||(ERR[lang]||ERR.en).unknown}`);
   }
  }
  setStage("");setBusy(false);setResults(out);
  if(firstText&&isDoc){
   const s=textStats(firstText);
   setPreview(firstText.slice(0,2000));
   setStats(prev=>`${prev?prev+" · ":""}${s.chars} ${lang==="zh"?"字":"chars"} · ${s.lines} ${lang==="zh"?"行":"lines"}${out.length>1?` · ${lang==="zh"?"全批共":"batch"} ${totalChars} ${lang==="zh"?"字":"chars"}`:""}`);
  }
  if(failures.length)setError(failures.join("\n"));
  else if(!out.length)setError(plainText(lang,'fileError'));
 }
 return <div className="space-y-4">
  {isDoc&&<DocExtractBanner slug={mode==="epub-txt"?"epub-to-txt":"odt-to-txt"}/>}
  <FileDropzone accept={accept} multiple append authorize={isDoc} normalizeDocuments={false} maxFiles={50} maxSizeMB={isDoc?50:10} files={files} onChange={f=>{setFiles(f);setResults([]);setError("");setPreview("");setStats("")}} disabled={busy}/>
  {(mode==='ics-csv'||mode==='vcf-csv')&&<p className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] px-4 py-3 text-sm font-medium text-[var(--lx-ink)]">{lang==='zh'?'免费不限次 · 在浏览器本地处理，文件不上传。导出的 CSV 带 UTF-8 BOM 标记，Excel 打开不乱码。':'Free, unlimited · processed locally, nothing uploaded. CSV includes a UTF-8 BOM so Excel opens it cleanly.'}</p>}
  {(mode==='ics-csv'||mode==='vcf-csv')&&<p className="text-sm text-[var(--lx-muted)]">{lang==='zh'?'姓名、电话等按文字保存，避免表格软件把它们当成计算公式。导出的 CSV 用于表格查看，特殊内容前可能含有保护空白。':'Names and phone numbers are saved as text. CSVs are intended for spreadsheet viewing; formula-like fields may contain a protective leading tab.'}</p>}
  <button disabled={!files.length||busy} onClick={run} className="min-h-11 rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm text-[var(--lx-bg)] disabled:opacity-40"><ToolUiText text={busy?"处理中…":isDoc?"转换成 TXT":"开始处理"} /></button>
  {stage&&<p role="status" className="text-sm text-[var(--lx-muted)]">{stage}</p>}
  {stats&&<p className="text-sm text-[var(--lx-muted)]">{stats}</p>}
  {preview&&<div className="rounded-xl border border-[var(--lx-line)] p-4">
   <div className="mb-2 flex items-center justify-between gap-3">
    <b className="text-sm"><ToolUiText text="预览（开头部分）"/></b>
    <button type="button" className="min-h-11 rounded-lg border border-[var(--lx-line)] px-3 py-1.5 text-sm" onClick={async()=>{try{await navigator.clipboard.writeText(preview);setCopied(true)}catch{setCopied(false)}}}><ToolUiText text={copied?"已复制":"复制预览"}/></button>
   </div>
   <pre className="max-h-64 overflow-auto whitespace-pre-wrap text-sm leading-6 text-[var(--lx-muted)]">{preview}</pre>
  </div>}
  {!!results.length&&<ResultPanel sourceSlug={mode==="epub-txt"?"epub-to-txt":mode==="odt-txt"?"odt-to-txt":undefined} files={results} messageZh={`已转换 ${results.length} 个文件${results.length>1?"，可打包 ZIP 一次下载":""}。`} messageEn={`Converted ${results.length} file(s)${results.length>1?"; download all as one ZIP":""}.`}/>}
  {error&&<div role="alert" className="space-y-2 text-sm text-[var(--lx-danger)]">
   <p className="whitespace-pre-wrap">{error}</p>
   {isDoc&&<p><Link href="/tools/pdf-ocr" className="underline underline-offset-2">PDF OCR</Link>{" · "}<Link href="/tools/document-translate" className="underline underline-offset-2"><ToolUiText text="文档翻译"/></Link></p>}
  </div>}
 </div>
}
