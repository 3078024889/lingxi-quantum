"use client";
import ToolUiText from "@/components/tools/ToolUiText";
import EditableNumberInput from "@/components/ui/EditableNumberInput";

import {useRef,useState} from "react";
import {preparePdfLabel} from "@/lib/tools/shared/pdf-label";
import {PDFDocument,StandardFonts,rgb,degrees} from "pdf-lib";
import FileDropzone from "@/components/tools/FileDropzone";
import ResultPanel from "@/components/tools/ResultPanel";
import type {ToolResultFile} from "@/lib/tools/types";
import {openPdf} from "@/lib/tools/pdf-render-client";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import Link from "next/link";
import DocExtractBanner from "@/components/tools/DocExtractBanner";
import {pageToBlocks,extractHeaderFooter} from "@/lib/tools/shared/pdf-layout";
import {blocksToText,blocksToMarkdown,parsePageRange,textStats,uniqueName,classifyDocError} from "@/lib/tools/shared/doc-extract";
import {claimToolStart,toolAccessMessage,ToolAccessError} from "@/lib/tools/commerce/tool-start-client";
import type {PdfPageChange} from "@/lib/tools/pdf-compare-client";
type Mode="watermark"|"page-numbers"|"crop"|"flatten"|"compare"|"text"|"markdown";
async function extract(file:File,range:string,markdown:boolean,markers:boolean,stripHF:boolean,onStage:(s:string)=>void){
 const pdf=await openPdf(file);
 try{
  const wanted=parsePageRange(range,pdf.numPages);
  const perPage:{page:number;blocks:any[];topLine:string;bottomLine:string}[]=[];
  for(const p of wanted){
   onStage(`${file.name} · ${p}/${pdf.numPages}`);
   const page=await pdf.getPage(p),c=await page.getTextContent(),vp=page.getViewport({scale:1});
   perPage.push({page:p,...pageToBlocks(c,vp.width)});
  }
  if(stripHF)extractHeaderFooter(perPage);
  const render=(blocks:any[])=>markdown?blocksToMarkdown(blocks):blocksToText(blocks);
  const body=perPage.map(({page,blocks})=>{
   const text=render(blocks);
   if(!markers)return text;
   return markdown?`<!-- page ${page} -->\n\n${text}`:`--- Page ${page} ---\n${text}`;
  }).filter(t=>t.trim()).join("\n\n");
  const chars=textStats(body).chars;
  return {body,chars,pages:wanted.length,totalPages:pdf.numPages,scanned:chars<Math.max(20,wanted.length*10)};
 }finally{pdf.destroy?.()}
}
const blob=(bytes:Uint8Array)=>new Blob([new Uint8Array(bytes)],{type:"application/pdf"});
export default function PdfExtraWorkbench({mode}:{mode:Mode}){
 const {lang}=useLingxiLang();
 const zh=lang==="zh";
 const[files,setFiles]=useState<File[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(""),[results,setResults]=useState<ToolResultFile[]>([]),[text,setText]=useState("CONFIDENTIAL"),[opacity,setOpacity]=useState(.35),[size,setSize]=useState(42),[margin,setMargin]=useState(20),[crop,setCrop]=useState(10);
 const [comparisonSummary,setComparisonSummary]=useState("");
 const[range,setRange]=useState(""),[markers,setMarkers]=useState(false),[stripHF,setStripHF]=useState(true),[preview,setPreview]=useState(""),[stats,setStats]=useState(""),[stage,setStage]=useState(""),[scanned,setScanned]=useState(false);
 const [changes,setChanges]=useState<PdfPageChange[]>([]),[progress,setProgress]=useState("");
 const claimRef=useRef<string|null>(null);
 const multi=mode==="compare"||mode==="text"||mode==="markdown";
 async function run(){setBusy(true);setError("");setResults([]);setComparisonSummary("");setPreview("");setStats("");setScanned(false);try{
  if((mode==="compare"&&files.length<2)||(!multi&&!files[0]))throw new Error("FILE_REQUIRED");
  if(mode==="watermark"){const d=await PDFDocument.load(await files[0].arrayBuffer()),label=await preparePdfLabel(d,text,size,rgb(.35,.35,.35));for(const p of d.getPages()){const{width,height}=p.getSize();label.draw(p,{x:width*.18,y:height*.48,opacity,rotate:degrees(-30)})}const b=blob(await d.save());setResults([{name:"watermarked-"+files[0].name,blob:b,mime:"application/pdf",size:b.size}])}
  if(mode==="page-numbers"){const d=await PDFDocument.load(await files[0].arrayBuffer()),font=await d.embedFont(StandardFonts.Helvetica),ps=d.getPages();ps.forEach((p,i)=>{const{width}=p.getSize(),s=String(i+1),w=font.widthOfTextAtSize(s,10);p.drawText(s,{x:(width-w)/2,y:Math.max(8,margin),size:10,font,color:rgb(.2,.2,.2)})});const b=blob(await d.save());setResults([{name:"numbered-"+files[0].name,blob:b,mime:"application/pdf",size:b.size}])}
  if(mode==="crop"){const d=await PDFDocument.load(await files[0].arrayBuffer());for(const p of d.getPages()){const box=p.getCropBox(),m=crop;if(!Number.isFinite(m)||m<0||m*2>=box.width||m*2>=box.height)throw Error('CROP_MARGIN_EXCEEDS_PAGE');p.setCropBox(box.x+m,box.y+m,box.width-m*2,box.height-m*2)}const b=blob(await d.save());setResults([{name:"cropped-"+files[0].name,blob:b,mime:"application/pdf",size:b.size}])}
  if(mode==="flatten"){const d=await PDFDocument.load(await files[0].arrayBuffer());d.getForm().flatten();if(d.getForm().getFields().length)throw Error('PDF_FLATTEN_INCOMPLETE');const b=blob(await d.save({useObjectStreams:true}));setResults([{name:"flattened-"+files[0].name,blob:b,mime:"application/pdf",size:b.size}])}
  if(mode==="compare"){
   // Two input files are one job: claim once here instead of letting the
   // dropzone charge per file (which exhausted the daily free use).
   claimRef.current??=crypto.randomUUID();
   await claimToolStart("pdf-compare",1,claimRef.current);
   const {comparePdfFiles}=await import("@/lib/tools/pdf-compare-client");
   const {pages,pagesA,pagesB,changes}=await comparePdfFiles(files[0],files[1],(done,total)=>setProgress(`${done} / ${total}`));
   setProgress("");setChanges(changes);claimRef.current=null;
   const summary=zh?`A 共 ${pagesA} 页，B 共 ${pagesB} 页；比较了 ${pages} 页，${changes.length} 页有差异${changes.length===0?"，两个文件内容一致":""}。`:`A has ${pagesA} pages, B has ${pagesB}. Compared ${pages} pages; ${changes.length} differ${changes.length===0?" — the files match":""}.`;
   const lines=[summary,`A — ${files[0].name}\nB — ${files[1].name}`];
   for(const change of changes){
    lines.push(`## ${zh?"第":"Page "}${change.page}${zh?" 页":""}`);
    if(change.missingFrom){
     lines.push(zh?`文件 ${change.missingFrom} 没有此页。`:`This page is missing from file ${change.missingFrom}.`);
     continue;
    }
    if(change.sizeChanged)lines.push(zh?"页面尺寸不同。":"Page size differs.");
    else if(change.appearanceChanged)lines.push(zh?`页面画面有差异（约 ${(change.diffRatio!*100).toFixed(2)}% 像素变化）。`:`Page appearance differs (about ${(change.diffRatio!*100).toFixed(2)}% of pixels changed).`);
    if(change.textChanged){
     lines.push(zh?`文字有差异（相似度 ${Math.round((change.similarity??0)*100)}%）。`:`Text differs (${Math.round((change.similarity??0)*100)}% similar).`);
     if(change.removedWords?.length)lines.push((zh?"删去：":"Removed: ")+change.removedWords.join(" "));
     if(change.addedWords?.length)lines.push((zh?"新增：":"Added: ")+change.addedWords.join(" "));
     lines.push(`### A\n${change.textA}`,`### B\n${change.textB}`);
    }
   }
   const report=new Blob([lines.join("\n\n")],{type:"text/markdown;charset=utf-8"});
   setResults([{name:"pdf-compare.md",blob:report,mime:"text/markdown",size:report.size}]);
   setComparisonSummary(summary);
  }
  if(mode==="text"||mode==="markdown"){
   const ext=mode==="markdown"?"md":"txt",mime=mode==="markdown"?"text/markdown":"text/plain";
   const out:ToolResultFile[]=[],failures:string[]=[],used=new Set<string>();let first="",anyScanned=false,totalChars=0,totalPages=0;
   for(const file of files){
    try{
     const r=await extract(file,range,mode==="markdown",markers,stripHF,setStage);
     if(r.scanned){anyScanned=true;failures.push(file.name+(zh?"：几乎没有可提取文字，像是扫描件，请用 PDF OCR 识别。":": almost no extractable text — looks scanned; use PDF OCR."));continue}
     if(!first)first=r.body;
     totalChars+=r.chars;totalPages+=r.pages;
     const bl=new Blob([r.body],{type:mime+";charset=utf-8"});
     out.push({name:uniqueName(file.name.replace(/\.pdf$/i,"")+"."+ext,used),blob:bl,mime,size:bl.size});
    }catch(e){
     const kind=classifyDocError(e);
     failures.push(file.name+"："+(kind==="encrypted"?(zh?"有打开密码，请先用「PDF 解锁」去掉密码再转换。":"password-protected; unlock it first with PDF Unlock."):kind==="range"?(zh?"页码范围看不懂，示例：1-3,5，留空为全部。":"page range not understood; try 1-3,5 or leave blank for all."):kind==="damaged"?(zh?"文件已损坏或不完整，请重新下载。":"damaged or incomplete; download it again."):(zh?"暂时处理不了，请换一个文件再试。":"could not be processed; try another file.")));
    }
   }
   setStage("");setResults(out);setPreview(first.slice(0,2000));setScanned(anyScanned);
   if(out.length)setStats(zh?`共 ${totalPages} 页 · ${totalChars} 字 · 标题/段落/列表/表格已按版面还原`:`${totalPages} pages · ${totalChars} chars · headings, paragraphs, lists and tables restored from layout`);
   if(failures.length)setError(failures.join("\n"));
  }
 }catch(e){setProgress("");setStage("");setError(prev=>prev||(e instanceof ToolAccessError?toolAccessMessage(lang,e.code):e instanceof Error&&e.message==="CROP_MARGIN_EXCEEDS_PAGE"?"CROP_MARGIN_EXCEEDS_PAGE":e instanceof Error?e.message:String(e)))}finally{setBusy(false);setStage("")}}
 const title={watermark:"PDF 加水印","page-numbers":"PDF 加页码",crop:"PDF 裁边",flatten:"PDF 扁平化",compare:"PDF 比较",text:"PDF 转 TXT",markdown:"PDF 转 Markdown"}[mode];
 const isExtract=mode==="text"||mode==="markdown";
 return <div className="space-y-4">{isExtract&&<DocExtractBanner slug={mode==="text"?"pdf-to-text":"pdf-to-markdown"}/>}<FileDropzone accept="application/pdf,.pdf" multiple={multi} append={multi} maxFiles={mode==="compare"?2:multi?20:1} maxSizeMB={200} files={files} onChange={f=>{setFiles(mode==="compare"?f.slice(0,2):multi?f.slice(0,20):f.slice(0,1));setResults([]);setError("");setComparisonSummary("");setPreview("");setStats("");setScanned(false);setChanges([]);claimRef.current=null}} disabled={busy} kind="pdf" authorize={mode!=="compare"}/>
 {mode==="watermark"&&<div className="grid gap-3 sm:grid-cols-3"><label className="text-sm"><ToolUiText text="水印文字" /><input value={text} onChange={e=>setText(e.target.value)} className="mt-1 w-full rounded-xl border p-2"/></label><label className="text-sm"><ToolUiText text="字号" /><EditableNumberInput type="number" min={8} max={120} value={size} onChange={e=>setSize(Number(e.target.value))} className="mt-1 w-full rounded-xl border p-2"/></label><label className="text-sm"><ToolUiText text="透明度" /> {Math.round(opacity*100)}%<input type="range" min=".05" max=".8" step=".01" value={opacity} onChange={e=>setOpacity(Number(e.target.value))} className="mt-3 w-full"/></label></div>}
 {mode==="page-numbers"&&<label className="block text-sm"><ToolUiText text="距页面底部 pt" /><EditableNumberInput type="number" min={8} max={200} value={margin} onChange={e=>setMargin(Number(e.target.value))} className="ml-3 rounded-lg border p-2"/></label>}
 {mode==="crop"&&<label className="block text-sm"><ToolUiText text="四边裁掉 pt" /><EditableNumberInput type="number" min={0} max={300} value={crop} onChange={e=>setCrop(Number(e.target.value))} className="ml-3 rounded-lg border p-2"/></label>}
 {mode==="flatten"&&<p className="text-sm text-[var(--lx-muted)]"><ToolUiText text="将 PDF 表单字段写入页面内容，适合提交、归档或避免字段继续被修改；建议先保留原件。" /></p>}
 {mode==="compare"&&<div className="space-y-2 text-sm text-[var(--lx-muted)]"><p><ToolUiText text="先选旧版（A），再选新版（B）；按页比较文字和画面，扫描件也能比较画面。两个文件只算 1 次。" /></p>{files.length>0&&<p className="flex flex-wrap items-center gap-2"><span className="rounded-lg border border-[var(--lx-line)] px-2 py-1">A · {files[0].name}</span>{files[1]&&<span className="rounded-lg border border-[var(--lx-line)] px-2 py-1">B · {files[1].name}</span>}{files.length===2&&<button type="button" disabled={busy} className="min-h-11 rounded-lg border border-[var(--lx-line)] px-3 disabled:opacity-40" onClick={()=>{setFiles([files[1],files[0]]);setResults([]);setChanges([]);setComparisonSummary("")}}>{zh?"交换 A / B":"Swap A / B"}</button>}</p>}{progress&&<p role="status">{zh?"正在比较":"Comparing"} {progress}</p>}{changes.length>0&&<ul className="space-y-1">{changes.map(change=><li key={change.page} className="rounded-lg border border-[var(--lx-line)] px-3 py-2">{zh?`第 ${change.page} 页`:`Page ${change.page}`} · {change.missingFrom?(zh?`文件 ${change.missingFrom} 没有此页`:`Missing from file ${change.missingFrom}`):[change.textChanged?(zh?`文字不同（相似度 ${Math.round((change.similarity??0)*100)}%）`:`Text differs (${Math.round((change.similarity??0)*100)}% similar)`):"",change.sizeChanged?(zh?"页面尺寸不同":"Page size differs"):change.appearanceChanged?(zh?`画面不同（约 ${(change.diffRatio!*100).toFixed(2)}%）`:`Appearance differs (about ${(change.diffRatio!*100).toFixed(2)}%)`):""].filter(Boolean).join(" · ")}</li>)}</ul>}</div>}
 {mode==="compare"&&<p className="text-sm text-[var(--lx-muted)]"><ToolUiText text="按页比较文字和画面，扫描件也能比较画面。" /></p>}
 {(mode==="text"||mode==="markdown")&&<div className="space-y-3">
  <p className="text-sm text-[var(--lx-muted)]"><ToolUiText text="按版面还原标题、段落、列表和表格；可一次选多个 PDF。扫描件没有文字层，会提示改用 PDF OCR。" /></p>
  <div className="flex flex-wrap items-center gap-4 text-sm">
   <label className="flex items-center gap-2"><ToolUiText text="页码范围（留空=全部）"/><input value={range} onChange={e=>setRange(e.target.value)} placeholder="1-3,5" className="w-28 rounded-lg border border-[var(--lx-line)] bg-[var(--lx-panel)] px-2 py-1.5"/></label>
   <label className="flex items-center gap-2"><input type="checkbox" checked={stripHF} onChange={e=>setStripHF(e.target.checked)}/><ToolUiText text="去掉重复页眉页脚"/></label>
   <label className="flex items-center gap-2"><input type="checkbox" checked={markers} onChange={e=>setMarkers(e.target.checked)}/><ToolUiText text="保留页码标记"/></label>
  </div>
 </div>}
 {comparisonSummary&&<p role="status">{comparisonSummary}</p>}
 {stage&&<p role="status" className="text-sm text-[var(--lx-muted)]">{stage}</p>}
 {stats&&<p className="text-sm text-[var(--lx-muted)]">{stats}</p>}
 {preview&&<div className="rounded-xl border border-[var(--lx-line)] p-4"><b className="text-sm"><ToolUiText text="预览（开头部分）"/></b><pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap text-sm leading-6 text-[var(--lx-muted)]">{preview}</pre></div>}
 {scanned&&<p className="text-sm"><Link href="/tools/pdf-ocr" className="underline underline-offset-2">PDF OCR</Link>{" · "}<Link href="/tools/pdf-to-word" className="underline underline-offset-2"><ToolUiText text="PDF 转 Word（自动 OCR）"/></Link></p>}
 <button disabled={busy||files.length<(mode==="compare"?2:1)} onClick={run} className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm text-[var(--lx-bg)] disabled:opacity-40"><ToolUiText text={busy?"处理中…":title} /></button>{results.length>0&&<ResultPanel sourceSlug={mode==="text"?"pdf-to-text":mode==="markdown"?"pdf-to-markdown":undefined} files={results} messageZh={`${title}完成${results.length>1?"，可打包 ZIP 一次下载":""}。`} messageEn={`Done${results.length>1?"; download all as one ZIP":""}.`}/>}{error&&<p role="alert" className="whitespace-pre-wrap text-sm text-[var(--lx-danger)]"><ToolUiText text={error==='CROP_MARGIN_EXCEEDS_PAGE'?'裁边距必须小于每页宽度和高度的一半。':error}/></p>}</div>
}
