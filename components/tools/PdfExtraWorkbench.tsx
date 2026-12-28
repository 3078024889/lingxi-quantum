"use client";
import ToolUiText from "@/components/tools/ToolUiText";
import EditableNumberInput from "@/components/ui/EditableNumberInput";

import {useEffect,useRef,useState,type MouseEvent} from "react";
import Link from "next/link";
import {preparePdfLabel} from "@/lib/tools/shared/pdf-label";
import {PDFDocument,StandardFonts,rgb,degrees} from "pdf-lib";
import FileDropzone from "@/components/tools/FileDropzone";
import ResultPanel from "@/components/tools/ResultPanel";
import type {ToolResultFile} from "@/lib/tools/types";
import {openPdf} from "@/lib/tools/pdf-render-client";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import {createToolHandoff} from "@/lib/tools/workspace/handoff";
import {continuationText} from "@/lib/tools/platform/continuation-i18n";
type Mode="watermark"|"page-numbers"|"crop"|"flatten"|"compare"|"text"|"markdown";
async function extract(file:File){
 const pdf=await openPdf(file),pages:string[]=[];
 try{
  for(let index=1;index<=pdf.numPages;index++){
   const page=await pdf.getPage(index);
   const content=await page.getTextContent();
   const lines:string[]=[];
   let fragments:string[]=[];
   for(const item of content.items){
    if(!('str' in item))continue;
    if(item.str)fragments.push(item.str);
    if(item.hasEOL){lines.push(fragments.join(' ').trim());fragments=[];}
   }
   lines.push(fragments.join(' ').trim());
   pages.push(lines.join('\n').trim());
  }
  return pages;
 }finally{await pdf.destroy();}
}
const blob=(bytes:Uint8Array)=>new Blob([new Uint8Array(bytes)],{type:"application/pdf"});
export default function PdfExtraWorkbench({mode}:{mode:Mode}){
 const {lang}=useLingxiLang();
 const zh=lang==="zh";
 const[files,setFiles]=useState<File[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(""),[results,setResults]=useState<ToolResultFile[]>([]),[text,setText]=useState("CONFIDENTIAL"),[opacity,setOpacity]=useState(.35),[size,setSize]=useState(42),[margin,setMargin]=useState(20),[crop,setCrop]=useState(10);
 const [comparisonSummary,setComparisonSummary]=useState("");
 const [pagesWithoutText,setPagesWithoutText]=useState<number[]>([]);
 const [comparisonProgress,setComparisonProgress]=useState<{page:number;total:number}|null>(null);
 const [comparisonStopped,setComparisonStopped]=useState(false);
 const currentRun=useRef<AbortController|null>(null);
 const ocrHandoff=useRef(false);
 const [handoffFailed,setHandoffFailed]=useState(false);
 useEffect(()=>()=>currentRun.current?.abort(),[]);
 const multi=mode==="compare";
 async function continueToOcr(event:MouseEvent<HTMLAnchorElement>){
  const file=files[0];
  if(!file||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  if(ocrHandoff.current)return;
  ocrHandoff.current=true;
  setHandoffFailed(false);
  try{
   const handoff=await createToolHandoff(`pdf-to-${mode}`,[{name:file.name,blob:file,mime:"application/pdf",size:file.size}]);
   location.assign(`/tools/pdf-ocr?${new URLSearchParams({handoff,lang})}`);
  }catch{
   setHandoffFailed(true);
   ocrHandoff.current=false;
  }
 }
 async function run(){
  if(currentRun.current)return;
  const controller=new AbortController();currentRun.current=controller;
  setBusy(true);setError("");setResults([]);setComparisonSummary("");setPagesWithoutText([]);setComparisonStopped(false);try{
  if((mode==="compare"&&files.length<2)||(!multi&&!files[0]))throw new Error("FILE_REQUIRED");
  if(mode==="watermark"){const d=await PDFDocument.load(await files[0].arrayBuffer()),label=await preparePdfLabel(d,text,size,rgb(.35,.35,.35));for(const p of d.getPages()){const{width,height}=p.getSize();label.draw(p,{x:width*.18,y:height*.48,opacity,rotate:degrees(-30)})}const b=blob(await d.save());setResults([{name:"watermarked-"+files[0].name,blob:b,mime:"application/pdf",size:b.size}])}
  if(mode==="page-numbers"){const d=await PDFDocument.load(await files[0].arrayBuffer()),font=await d.embedFont(StandardFonts.Helvetica),ps=d.getPages();ps.forEach((p,i)=>{const{width}=p.getSize(),s=String(i+1),w=font.widthOfTextAtSize(s,10);p.drawText(s,{x:(width-w)/2,y:Math.max(8,margin),size:10,font,color:rgb(.2,.2,.2)})});const b=blob(await d.save());setResults([{name:"numbered-"+files[0].name,blob:b,mime:"application/pdf",size:b.size}])}
  if(mode==="crop"){const d=await PDFDocument.load(await files[0].arrayBuffer());for(const p of d.getPages()){const box=p.getCropBox(),m=crop;if(!Number.isFinite(m)||m<0||m*2>=box.width||m*2>=box.height)throw Error('CROP_MARGIN_EXCEEDS_PAGE');p.setCropBox(box.x+m,box.y+m,box.width-m*2,box.height-m*2)}const b=blob(await d.save());setResults([{name:"cropped-"+files[0].name,blob:b,mime:"application/pdf",size:b.size}])}
  if(mode==="flatten"){const d=await PDFDocument.load(await files[0].arrayBuffer());d.getForm().flatten();if(d.getForm().getFields().length)throw Error('PDF_FLATTEN_INCOMPLETE');const b=blob(await d.save({useObjectStreams:true}));setResults([{name:"flattened-"+files[0].name,blob:b,mime:"application/pdf",size:b.size}])}
  if(mode==="compare"){
   const {comparePdfFiles}=await import("@/lib/tools/pdf-compare-client");
   const {pages,changes}=await comparePdfFiles(files[0],files[1],{
    signal:controller.signal,onProgress:(page,total)=>setComparisonProgress({page,total}),
   });
   const summary=zh?`比较了 ${pages} 页，${changes.length} 页有差异。`:`Compared ${pages} pages. ${changes.length} pages differ.`;
   const lines=[summary,`A — ${files[0].name}\nB — ${files[1].name}`];
   for(const change of changes){
    lines.push(`## ${zh?"第":"Page "}${change.page}${zh?" 页":""}`);
    if(change.missingFrom){
     lines.push(zh?`文件 ${change.missingFrom} 没有此页。`:`This page is missing from file ${change.missingFrom}.`);
     continue;
    }
    if(change.appearanceChanged)lines.push(zh?"页面画面有差异。":"Page appearance differs.");
    if(change.textChanged)lines.push(zh?"文字有差异。":"Text differs.",`### A\n${change.textA}`,`### B\n${change.textB}`);
   }
   const report=new Blob([lines.join("\n\n")],{type:"text/markdown;charset=utf-8"});
   setResults([{name:"pdf-compare.md",blob:report,mime:"text/markdown",size:report.size}]);
   setComparisonSummary(summary);
  }
  if(mode==="text"||mode==="markdown"){
   const pages=await extract(files[0]);
   if(!pages.some(Boolean)){setError('PDF_NO_SELECTABLE_TEXT');return;}
   setPagesWithoutText(pages.flatMap((page,index)=>page?[]:[index+1]));
   const markdown=mode==='markdown';
   const content=pages.map((page,index)=>markdown?`# Page ${index+1}\n\n${page}`:`--- Page ${index+1} ---\n${page}`).join('\n\n');
   const ext=markdown?'md':'txt',mime=markdown?'text/markdown':'text/plain';
   const output=new Blob([content],{type:`${mime};charset=utf-8`});
   setResults([{name:`${files[0].name.replace(/\.pdf$/i,'')}.${ext}`,blob:output,mime,size:output.size}]);
  }
 }catch(e){
  if(controller.signal.aborted)setComparisonStopped(true);
  else setError(e instanceof Error?e.message:String(e));
 }finally{currentRun.current=null;setComparisonProgress(null);setBusy(false);}}
 const title={watermark:"PDF 加水印","page-numbers":"PDF 加页码",crop:"PDF 裁边",flatten:"PDF 扁平化",compare:"PDF 比较",text:"PDF 转 TXT",markdown:"PDF 转 Markdown"}[mode];
 return <div className="space-y-4"><FileDropzone accept="application/pdf,.pdf" multiple={multi} append={multi} maxFiles={multi?2:1} maxSizeMB={200} files={files} onChange={f=>{setFiles(multi?f.slice(0,2):f.slice(0,1));setResults([]);setError("");setComparisonSummary("");setPagesWithoutText([]);setHandoffFailed(false)}} disabled={busy} kind="pdf"/>
 {mode==="watermark"&&<div className="grid gap-3 sm:grid-cols-3"><label className="text-sm"><ToolUiText text="水印文字" /><input value={text} onChange={e=>setText(e.target.value)} className="mt-1 w-full rounded-xl border p-2"/></label><label className="text-sm"><ToolUiText text="字号" /><EditableNumberInput type="number" min={8} max={120} value={size} onChange={e=>setSize(Number(e.target.value))} className="mt-1 w-full rounded-xl border p-2"/></label><label className="text-sm"><ToolUiText text="透明度" /> {Math.round(opacity*100)}%<input type="range" min=".05" max=".8" step=".01" value={opacity} onChange={e=>setOpacity(Number(e.target.value))} className="mt-3 w-full"/></label></div>}
 {mode==="page-numbers"&&<label className="block text-sm"><ToolUiText text="距页面底部 pt" /><EditableNumberInput type="number" min={8} max={200} value={margin} onChange={e=>setMargin(Number(e.target.value))} className="ml-3 rounded-lg border p-2"/></label>}
 {mode==="crop"&&<label className="block text-sm"><ToolUiText text="四边裁掉 pt" /><EditableNumberInput type="number" min={0} max={300} value={crop} onChange={e=>setCrop(Number(e.target.value))} className="ml-3 rounded-lg border p-2"/></label>}
 {mode==="flatten"&&<p className="text-sm text-[var(--lx-muted)]"><ToolUiText text="将 PDF 表单字段写入页面内容，适合提交、归档或避免字段继续被修改；建议先保留原件。" /></p>}
 {mode==="compare"&&<p className="text-sm text-[var(--lx-muted)]"><ToolUiText text="按页比较文字和画面，扫描件也能比较画面。" /></p>}
 {(mode==="text"||mode==="markdown")&&<p className="text-sm text-[var(--lx-muted)]"><ToolUiText text="提取已有文本层；扫描 PDF 请先使用 PDF OCR 或 PDF 转 Word 的自动 OCR。" /></p>}
 {comparisonSummary&&<p role="status">{comparisonSummary}</p>}
 {comparisonProgress&&<p role="status">{zh?"正在比较":"Comparing"} · {comparisonProgress.page} / {comparisonProgress.total}</p>}
 {comparisonStopped&&<p role="status">{zh?"已停止比较，可用原文件重新开始。":"Comparison stopped. You can start again with the same files."}</p>}
 {multi&&busy&&<button type="button" className="rounded-xl border px-4 py-2.5" onClick={()=>currentRun.current?.abort()}><ToolUiText text="取消"/></button>}
 <button disabled={busy||files.length<(multi?2:1)} onClick={run} className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm text-[var(--lx-bg)] disabled:opacity-40"><ToolUiText text={busy?"处理中…":title} /></button>{results.length>0&&<ResultPanel files={results} messageZh={`${title}完成。`} messageEn="Done."/>}
 {pagesWithoutText.length>0&&<p role="status" className="text-sm text-[var(--lx-muted)]"><ToolUiText text="没有可选文字的页码"/> · {pagesWithoutText.join(', ')} · <Link href="/tools/pdf-ocr" onClick={continueToOcr} className="underline">PDF OCR</Link></p>}
 {error==='PDF_NO_SELECTABLE_TEXT'?<p role="alert" className="text-sm text-[var(--lx-danger)]"><ToolUiText text="此文件没有可选文字。请先识别扫描文字。"/> <Link href="/tools/pdf-ocr" onClick={continueToOcr} className="underline">PDF OCR</Link></p>:error&&<p role="alert" className="text-sm text-[var(--lx-danger)]"><ToolUiText text={error==='CROP_MARGIN_EXCEEDS_PAGE'?'裁边距必须小于每页宽度和高度的一半。':error}/></p>}
 {handoffFailed&&<p role="alert" className="text-sm text-[var(--lx-danger)]">{continuationText(lang,"error")} <Link href="/tools/pdf-ocr" className="underline"><ToolUiText text="选择文件"/> · PDF OCR</Link></p>}</div>
}
