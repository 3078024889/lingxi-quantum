"use client";

import ToolUiText from "@/components/tools/ToolUiText";
import {calendarToCsv,contactsToCsv} from "@/lib/tools/shared/calendar-contact";
import { useState } from "react";
import {useLingxiLang} from '@/lib/lingxi-i18n';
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

async function epubToText(file:File){
 return (await readEpub(file)).text;
}

async function odtToText(file:File){
 return readOdtText(file);
}


export default function LongtailDocumentWorkbench({mode}:{mode:LongtailMode}){
 const {lang}=useLingxiLang();
 const[files,setFiles]=useState<File[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(""),[results,setResults]=useState<ToolResultFile[]>([]);
 const accept=mode==="epub-txt"?".epub,application/epub+zip":mode==="odt-txt"?".odt,application/vnd.oasis.opendocument.text":mode==="ics-csv"?".ics,text/calendar":".vcf,text/vcard,text/x-vcard";
 async function run(){
  setBusy(true);setError("");setResults([]);
  try{
   const out:ToolResultFile[]=[];
   for(const file of files){
    if(mode==="epub-txt")out.push(textBlob(file.name.replace(/\.epub$/i,"")+".txt",await epubToText(file)));
    if(mode==="odt-txt")out.push(textBlob(file.name.replace(/\.odt$/i,"")+".txt",await odtToText(file)));
    if(mode==="ics-csv")out.push(textBlob(file.name.replace(/\.ics$/i,"")+".csv","\uFEFF"+calendarToCsv(await file.text()),"text/csv;charset=utf-8"));
    if(mode==="vcf-csv")out.push(textBlob(file.name.replace(/\.vcf$/i,"")+".csv","\uFEFF"+contactsToCsv(await file.text()),"text/csv;charset=utf-8"));
   }
   setResults(out);
  }catch{setError(plainText(lang,'fileError'))}
  finally{setBusy(false)}
 }
 return <div className="space-y-4">
  <FileDropzone accept={accept} multiple append authorize={mode!=="ics-csv"&&mode!=="vcf-csv"} normalizeDocuments={false} maxFiles={50} maxSizeMB={mode==="ics-csv"||mode==="vcf-csv"?10:50} files={files} onChange={f=>{setFiles(f);setResults([]);setError("")}} disabled={busy}/>
  {(mode==='ics-csv'||mode==='vcf-csv')&&<p className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] px-4 py-3 text-sm font-medium text-[var(--lx-ink)]">{lang==='zh'?'免费不限次 · 在浏览器本地处理，文件不上传。导出的 CSV 带 UTF-8 BOM 标记，Excel 打开不乱码。':'Free, unlimited · processed locally, nothing uploaded. CSV includes a UTF-8 BOM so Excel opens it cleanly.'}</p>}
  {(mode==='ics-csv'||mode==='vcf-csv')&&<p className="text-sm text-[var(--lx-muted)]">{lang==='zh'?'姓名、电话等按文字保存，避免表格软件把它们当成计算公式。导出的 CSV 用于表格查看，特殊内容前可能含有保护空白。':'Names and phone numbers are saved as text. CSVs are intended for spreadsheet viewing; formula-like fields may contain a protective leading tab.'}</p>}

  <button disabled={!files.length||busy} onClick={run} className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm text-[var(--lx-bg)] disabled:opacity-40"><ToolUiText text={busy?"处理中…":"开始处理"} /></button>
  {!!results.length&&<ResultPanel files={results} messageZh={`已处理 ${results.length} 个文件。`} messageEn={`Processed ${results.length} file(s).`}/>}
  {error&&<p className="text-sm text-[var(--lx-danger)]">{error}</p>}
 </div>
}
