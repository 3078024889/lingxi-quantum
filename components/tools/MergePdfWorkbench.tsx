"use client";
import Link from "next/link";
import {useEffect,useMemo,useRef,useState} from "react";
import FileDropzone from "./FileDropzone";
import ResultPanel from "./ResultPanel";
import ToolPassUpgradeLink from "./ToolPassUpgradeLink";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import {toolRuntimeText} from "@/lib/tool-runtime-i18n";
import {claimToolStart,TOOL_PASS_ENFORCED,ToolAccessError,toolAccessMessage} from "@/lib/tools/commerce/tool-start-client";
import {trackToolEvent} from "@/lib/tools/analytics-client";
import type {ToolResultFile} from "@/lib/tools/types";

/**
 * Ultimate merge workbench shared by /tools/merge-pdf (main entry) and
 * /tools/pdf-merge-split (SEO entry). Everything runs in the browser:
 * pdf-lib merges, pdf.js renders thumbnails, qpdf decrypts/compresses.
 * Same-name files are kept and numbered, never silently dropped.
 */
type PageItem={id:string;index:number;selected:boolean;rotation:number;thumb?:string};
type FileItem={
 id:string;file:File;status:"loading"|"ready"|"encrypted"|"error";
 pageCount:number;pages:PageItem[];error?:string;expanded:boolean;password:string;unlocking:boolean;
};
let seq=0;
const uid=()=>`m${++seq}-${Date.now().toString(36)}`;
const fmtSize=(n:number)=>n>=1024*1024?`${(n/1024/1024).toFixed(2)} MB`:`${Math.max(1,Math.round(n/1024))} KB`;

export default function MergePdfWorkbench({toolId="merge-pdf"}:{toolId?:string}){
 const{lang}=useLingxiLang();
 const t=(zh:string,en:string)=>toolRuntimeText(lang,zh,en);
 const[items,setItems]=useState<FileItem[]>([]);
 const[busy,setBusy]=useState(false);
 const[error,setError]=useState("");
 const[accessError,setAccessError]=useState("");
 const[result,setResult]=useState<ToolResultFile[]|null>(null);
 const[previewUrl,setPreviewUrl]=useState("");
 const[outputName,setOutputName]=useState("lingxifield-merged");
 const[bookmarks,setBookmarks]=useState(true);
 const[tocPage,setTocPage]=useState(false);
 const[compress,setCompress]=useState(false);
 const[title,setTitle]=useState("");
 const[author,setAuthor]=useState("");
 const[quotaNote,setQuotaNote]=useState("");
 const dragId=useRef<string|null>(null);
 const dragPage=useRef<{fileId:string;pageId:string}|null>(null);
 const opened=useRef(false);

 useEffect(()=>{
  if(opened.current)return;opened.current=true;
  trackToolEvent("tool_open",toolId);
  if(TOOL_PASS_ENFORCED){
   fetch(`/api/tools/access?toolSlug=${encodeURIComponent(toolId)}`,{credentials:"same-origin",cache:"no-store"})
    .then(r=>r.json()).then(data=>{
     const remaining=[data?.freeRemaining,data?.remaining,data?.free_remaining,data?.remainingFree].find(v=>typeof v==="number");
     if(typeof remaining==="number")setQuotaNote(t(`今日免费剩余 ${remaining} 次`,`${remaining} free use(s) left today`));
     else if(data?.accessKind==="pass")setQuotaNote(t("工具包已开通，不限次使用","Tools pass active: unlimited use"));
    }).catch(()=>{});
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[toolId]);

 const displayNames=useMemo(()=>{
  const seen=new Map<string,number>();const out=new Map<string,string>();
  for(const item of items){
   const n=(seen.get(item.file.name)||0)+1;seen.set(item.file.name,n);
   out.set(item.id,n>1?item.file.name.replace(/(\.pdf)$/i,` (${n})$1`):item.file.name);
  }
  return out;
 },[items]);
 const totalSelected=items.reduce((sum,i)=>sum+i.pages.filter(p=>p.selected).length,0);
 const readyCount=items.filter(i=>i.status==="ready").length;

 async function inspect(item:FileItem){
  try{
   const head=new Uint8Array(await item.file.slice(0,1024).arrayBuffer());
   const magic=String.fromCharCode(...head.slice(0,5));
   if(!magic.startsWith("%PDF"))throw new Error("NOT_PDF");
   const{PDFDocument}=await import("pdf-lib");
   const doc=await PDFDocument.load(await item.file.arrayBuffer(),{ignoreEncryption:false});
   const count=doc.getPageCount();
   setItems(current=>current.map(i=>i.id===item.id?{...i,status:"ready",pageCount:count,
    pages:Array.from({length:count},(_,index)=>({id:uid(),index,selected:true,rotation:0}))}:i));
  }catch(e){
   const message=e instanceof Error?e.message:String(e);
   const encrypted=/encrypt/i.test(message);
   setItems(current=>current.map(i=>i.id===item.id?{...i,status:encrypted?"encrypted":"error",
    error:message==="NOT_PDF"?t("这不是 PDF 文件。Word/图片请先转成 PDF 再合并。","This is not a PDF. Convert Word/images to PDF first.")
     :encrypted?t("此 PDF 已加密，输入密码解锁后即可合并（密码只在本机使用）。","This PDF is encrypted. Enter its password to unlock it locally.")
     :t("无法读取此 PDF，文件可能已损坏。","Could not read this PDF; it may be damaged.")}:i));
  }
 }

 function syncFiles(next:File[]){
  setResult(null);setPreviewUrl("");setError("");
  setItems(current=>{
   const kept:FileItem[]=[];const pool=[...current];
   for(const file of next){
    const at=pool.findIndex(i=>i.file===file);
    if(at>=0){kept.push(pool[at]);pool.splice(at,1)}
    else{
     const item:FileItem={id:uid(),file,status:"loading",pageCount:0,pages:[],expanded:false,password:"",unlocking:false};
     kept.push(item);void inspect(item);
    }
   }
   return kept;
  });
 }

 async function unlock(item:FileItem){
  if(!item.password)return;
  setItems(c=>c.map(i=>i.id===item.id?{...i,unlocking:true,error:""}:i));
  try{
   const{getQpdfRuntime}=await import("@/lib/tools/shared/qpdf-runtime");
   const qpdf=await getQpdfRuntime();
   const bytes=await qpdf.runOne({input:new Uint8Array(await item.file.arrayBuffer()),
    args:[`--password=${item.password}`,"--decrypt","input.pdf","output.pdf"]});
   const file=new File([bytes.buffer as ArrayBuffer],item.file.name,{type:"application/pdf"});
   const next={...item,file,status:"loading" as const,password:"",unlocking:false};
   setItems(c=>c.map(i=>i.id===item.id?next:i));
   void inspect(next);
  }catch{
   setItems(c=>c.map(i=>i.id===item.id?{...i,unlocking:false,
    error:t("密码不正确或无法解锁。也可以用「PDF 解锁」工具处理后再合并。","Wrong password or unlock failed. Try the PDF Unlock tool first.")}:i));
  }
 }

 async function loadThumbs(item:FileItem){
  if(item.pages.some(p=>p.thumb))return;
  try{
   const pdfjs=await import("pdfjs-dist/legacy/build/pdf.mjs");
   if(!pdfjs.GlobalWorkerOptions.workerSrc)pdfjs.GlobalWorkerOptions.workerSrc="/pdfjs/pdf.worker.min.mjs";
   const doc=await pdfjs.getDocument({data:new Uint8Array(await item.file.arrayBuffer())}).promise;
   const thumbs=new Map<number,string>();
   for(const page of item.pages){
    const pdfPage=await doc.getPage(page.index+1);
    const viewport=pdfPage.getViewport({scale:0.28});
    const canvas=document.createElement("canvas");
    canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
    const ctx=canvas.getContext("2d");if(!ctx)continue;
    await pdfPage.render({canvasContext:ctx,viewport}).promise;
    thumbs.set(page.index,canvas.toDataURL("image/jpeg",0.62));
   }
   await doc.destroy();
   setItems(c=>c.map(i=>i.id===item.id?{...i,pages:i.pages.map(p=>({...p,thumb:thumbs.get(p.index)}))}:i));
  }catch{/* thumbnails are best-effort; page chips still work */}
 }

 function moveItem(id:string,dir:-1|1){
  setResult(null);
  setItems(current=>{
   const at=current.findIndex(i=>i.id===id);const to=at+dir;
   if(at<0||to<0||to>=current.length)return current;
   const next=[...current];[next[at],next[to]]=[next[to],next[at]];return next;
  });
 }
 function dropItem(targetId:string){
  const from=dragId.current;dragId.current=null;
  if(!from||from===targetId)return;
  setResult(null);
  setItems(current=>{
   const at=current.findIndex(i=>i.id===from),to=current.findIndex(i=>i.id===targetId);
   if(at<0||to<0)return current;
   const next=[...current];const[moved]=next.splice(at,1);next.splice(to,0,moved);return next;
  });
 }
 function patchPage(fileId:string,pageId:string,patch:Partial<PageItem>){
  setResult(null);
  setItems(c=>c.map(i=>i.id===fileId?{...i,pages:i.pages.map(p=>p.id===pageId?{...p,...patch}:p)}:i));
 }
 function dropPage(fileId:string,targetPageId:string){
  const drag=dragPage.current;dragPage.current=null;
  if(!drag||drag.fileId!==fileId||drag.pageId===targetPageId)return;
  setResult(null);
  setItems(c=>c.map(i=>{
   if(i.id!==fileId)return i;
   const at=i.pages.findIndex(p=>p.id===drag.pageId),to=i.pages.findIndex(p=>p.id===targetPageId);
   if(at<0||to<0)return i;
   const pages=[...i.pages];const[moved]=pages.splice(at,1);pages.splice(to,0,moved);
   return{...i,pages};
  }));
 }

 async function merge(){
  setError("");setAccessError("");setResult(null);setPreviewUrl("");
  const usable=items.filter(i=>i.status==="ready"&&i.pages.some(p=>p.selected));
  if(usable.length<1||totalSelected<1){setError(t("请至少选择一个 PDF 的一页。","Select at least one page from one PDF."));return}
  if(items.some(i=>i.status==="encrypted")){setError(t("有加密 PDF 未解锁，解锁或移除后再合并。","An encrypted PDF is still locked. Unlock or remove it first."));return}
  setBusy(true);
  const started=performance.now();
  trackToolEvent("process_started",toolId,{file_count:usable.length});
  try{
   if(TOOL_PASS_ENFORCED)await claimToolStart(toolId,1);
   const{PDFDocument,PDFName,PDFString,PDFNumber,PDFArray,PDFDict,degrees,StandardFonts,rgb}=await import("pdf-lib");
   const out=await PDFDocument.create();
   const outlineEntries:{title:string;pageIndex:number}[]=[];
   for(const item of usable){
    const source=await PDFDocument.load(await item.file.arrayBuffer(),{ignoreEncryption:false});
    const chosen=item.pages.filter(p=>p.selected);
    outlineEntries.push({title:displayNames.get(item.id)||item.file.name,pageIndex:out.getPageCount()});
    const copied=await out.copyPages(source,chosen.map(p=>p.index));
    copied.forEach((page,k)=>{
     const extra=chosen[k].rotation%360;
     if(extra)page.setRotation(degrees((page.getRotation().angle+extra)%360));
     out.addPage(page);
    });
   }
   if(tocPage){
    const font=await out.embedFont(StandardFonts.Helvetica);
    const toc=out.insertPage(0,[595,842]);
    toc.drawText("Contents",{x:56,y:770,size:22,font,color:rgb(0.1,0.1,0.16)});
    outlineEntries.forEach((entry,k)=>{
     const safe=entry.title.replace(/[^\x20-\x7E]/g,"-").slice(0,64);
     toc.drawText(`${k+1}. ${safe}`,{x:56,y:724-k*26,size:12,font});
     toc.drawText(String(entry.pageIndex+2),{x:500,y:724-k*26,size:12,font});
    });
    outlineEntries.forEach(e=>{e.pageIndex+=1});
   }
   if(bookmarks&&outlineEntries.length){
    const context=out.context;
    const pages=out.getPages();
    const outlinesRef=context.nextRef();
    const itemRefs=outlineEntries.map(()=>context.nextRef());
    outlineEntries.forEach((entry,k)=>{
     const dict=PDFDict.withContext(context);
     dict.set(PDFName.of("Title"),PDFString.of(entry.title));
     dict.set(PDFName.of("Parent"),outlinesRef);
     const dest=PDFArray.withContext(context);
     dest.push(pages[entry.pageIndex].ref);dest.push(PDFName.of("XYZ"));
     dest.push(PDFNumber.of(0));dest.push(PDFNumber.of(pages[entry.pageIndex].getHeight()));dest.push(PDFNumber.of(0));
     dict.set(PDFName.of("Dest"),dest);
     if(k>0)dict.set(PDFName.of("Prev"),itemRefs[k-1]);
     if(k<itemRefs.length-1)dict.set(PDFName.of("Next"),itemRefs[k+1]);
     context.assign(itemRefs[k],dict);
    });
    const outlines=PDFDict.withContext(context);
    outlines.set(PDFName.of("Type"),PDFName.of("Outlines"));
    outlines.set(PDFName.of("First"),itemRefs[0]);
    outlines.set(PDFName.of("Last"),itemRefs[itemRefs.length-1]);
    outlines.set(PDFName.of("Count"),PDFNumber.of(itemRefs.length));
    context.assign(outlinesRef,outlines);
    out.catalog.set(PDFName.of("Outlines"),outlinesRef);
    out.catalog.set(PDFName.of("PageMode"),PDFName.of("UseOutlines"));
   }
   if(title.trim())out.setTitle(title.trim());
   if(author.trim())out.setAuthor(author.trim());
   out.setProducer("LINGXIFIELD");
   let bytes=await out.save({useObjectStreams:true,addDefaultPage:false});
   if(compress){
    try{
     const{getQpdfRuntime}=await import("@/lib/tools/shared/qpdf-runtime");
     const qpdf=await getQpdfRuntime();
     const squeezed=await qpdf.runOne({input:bytes,args:["--object-streams=generate","--compress-streams=y","--recompress-flate","input.pdf","output.pdf"]});
     if(squeezed.length<bytes.length)bytes=squeezed;
    }catch{/* keep uncompressed result */}
   }
   const name=`${outputName.trim().replace(/\.pdf$/i,"")||"lingxifield-merged"}.pdf`;
   const blob=new Blob([bytes.buffer as ArrayBuffer],{type:"application/pdf"});
   setResult([{name,blob,mime:"application/pdf",size:blob.size}]);
   setPreviewUrl(URL.createObjectURL(blob));
   setQuotaNote("");
   trackToolEvent("process_completed",toolId,{file_count:usable.length,duration_ms:performance.now()-started});
  }catch(e){
   trackToolEvent("process_failed",toolId,{duration_ms:performance.now()-started});
   if(e instanceof ToolAccessError)setAccessError(toolAccessMessage(lang,e.code));
   else setError(t("合并没有完成，请检查文件后重试。","Merge failed. Check the files and try again."));
  }finally{setBusy(false)}
 }

 return <div className="space-y-5">
  <div className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-soft)] px-4 py-3 text-sm leading-6 text-[var(--lx-muted)]">
   <p>{t("每个工具每天免费使用 1 次（按账户与 IP 计），管理员每天每工具免费 10 次。超出后开通全场工具包更划算：7 天 ¥29 起，100+ 工具不限次，每天用 2 次平均每次约 ¥2。本地处理，文件不上传。",
    "One free use per tool per day (per account & IP); admins get 10 free uses per tool daily. Beyond that, the all-tools pass is better value: from ¥29 / 7 days, unlimited across 100+ tools. Files are processed locally, never uploaded.")}</p>
   {quotaNote&&<p className="mt-1 font-medium text-[var(--lx-ink)]">{quotaNote}</p>}
   <p className="mt-1">{t("只支持 PDF。Word/Excel/图片请先转 PDF：","PDF only. Convert Word/Excel/images first: ")}
    <Link className="underline" href="/tools/image-to-pdf">{t("图片转 PDF","Images to PDF")}</Link>
    {" · "}<Link className="underline" href="/tools/pdf-unlock">{t("PDF 解锁","PDF Unlock")}</Link></p>
  </div>

  <FileDropzone accept=".pdf,application/pdf" multiple append keepDuplicates authorize={false} normalizeDocuments={false}
   maxFiles={50} maxSizeMB={150} files={items.map(i=>i.file)} onChange={syncFiles} disabled={busy} kind="pdf"/>

  {items.length>0&&<ol className="space-y-3">
   {items.map((item,index)=>(
    <li key={item.id} draggable={!busy}
     onDragStart={()=>{dragId.current=item.id}}
     onDragOver={e=>e.preventDefault()}
     onDrop={e=>{e.preventDefault();dropItem(item.id)}}
     className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-4">
     <div className="flex flex-wrap items-center gap-2 text-sm">
      <span aria-hidden className="cursor-grab text-[var(--lx-faint)]" title={t("拖动排序","Drag to reorder")}>⠿</span>
      <span className="font-medium text-[var(--lx-ink)]">{index+1}. {displayNames.get(item.id)}</span>
      <span className="text-[var(--lx-muted)]">{fmtSize(item.file.size)}
       {item.status==="ready"&&` · ${item.pageCount} ${t("页","pages")} · ${t("已选","selected")} ${item.pages.filter(p=>p.selected).length}`}
       {item.status==="loading"&&` · ${t("读取中…","Reading…")}`}</span>
      <span className="ml-auto flex gap-1">
       <button type="button" disabled={index===0||busy} onClick={()=>moveItem(item.id,-1)} aria-label={t("上移","Move up")} className="min-h-9 rounded-lg border border-[var(--lx-line)] px-2.5 disabled:opacity-40">↑</button>
       <button type="button" disabled={index===items.length-1||busy} onClick={()=>moveItem(item.id,1)} aria-label={t("下移","Move down")} className="min-h-9 rounded-lg border border-[var(--lx-line)] px-2.5 disabled:opacity-40">↓</button>
       {item.status==="ready"&&<button type="button" disabled={busy}
        onClick={()=>{const next=!item.expanded;setItems(c=>c.map(i=>i.id===item.id?{...i,expanded:next}:i));if(next)void loadThumbs(item)}}
        className="min-h-9 rounded-lg border border-[var(--lx-line)] px-3">{item.expanded?t("收起页面","Hide pages"):t("选择页面","Select pages")}</button>}
       <button type="button" disabled={busy} onClick={()=>{setResult(null);setItems(c=>c.filter(i=>i.id!==item.id))}}
        className="min-h-9 rounded-lg border border-[var(--lx-line)] px-3">{t("移除","Remove")}</button>
      </span>
     </div>
     {item.error&&<p role="alert" className="mt-2 text-sm text-[var(--lx-danger)]">{item.error}</p>}
     {item.status==="encrypted"&&<div className="mt-3 flex flex-wrap gap-2">
      <input type="password" value={item.password} autoComplete="off"
       onChange={e=>setItems(c=>c.map(i=>i.id===item.id?{...i,password:e.target.value}:i))}
       placeholder={t("PDF 密码","PDF password")}
       className="min-h-11 rounded-xl border border-[var(--lx-line)] bg-[var(--lx-bg)] px-3 text-sm text-[var(--lx-ink)]"/>
      <button type="button" disabled={!item.password||item.unlocking} onClick={()=>void unlock(item)}
       className="min-h-11 rounded-xl bg-[var(--lx-ink)] px-4 text-sm text-[var(--lx-bg)] disabled:opacity-40">
       {item.unlocking?t("解锁中…","Unlocking…"):t("解锁并加入","Unlock & add")}</button>
     </div>}
     {item.expanded&&item.status==="ready"&&<div className="mt-3">
      <div className="mb-2 flex flex-wrap gap-2 text-xs">
       <button type="button" className="rounded-lg border border-[var(--lx-line)] px-3 py-1.5"
        onClick={()=>setItems(c=>c.map(i=>i.id===item.id?{...i,pages:i.pages.map(p=>({...p,selected:true}))}:i))}>{t("全选","Select all")}</button>
       <button type="button" className="rounded-lg border border-[var(--lx-line)] px-3 py-1.5"
        onClick={()=>setItems(c=>c.map(i=>i.id===item.id?{...i,pages:i.pages.map(p=>({...p,selected:false}))}:i))}>{t("全不选","Select none")}</button>
       <span className="self-center text-[var(--lx-muted)]">{t("拖动页面可调整页序，点选勾选要合并的页","Drag pages to reorder; tick pages to include")}</span>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-6">
       {item.pages.map(page=>(
        <div key={page.id} draggable
         onDragStart={e=>{e.stopPropagation();dragPage.current={fileId:item.id,pageId:page.id}}}
         onDragOver={e=>e.preventDefault()}
         onDrop={e=>{e.preventDefault();e.stopPropagation();dropPage(item.id,page.id)}}
         className={`rounded-xl border p-2 text-center text-xs ${page.selected?"border-[var(--lx-line-strong)] bg-[var(--lx-soft)]":"border-[var(--lx-line)] opacity-55"}`}>
         {page.thumb
          ?<img src={page.thumb} alt="" className="mx-auto h-24 w-auto rounded border border-[var(--lx-line)] object-contain"
            style={{transform:`rotate(${page.rotation}deg)`}}/>
          :<div className="flex h-24 items-center justify-center rounded border border-dashed border-[var(--lx-line)] text-[var(--lx-faint)]">PDF</div>}
         <label className="mt-1.5 flex items-center justify-center gap-1">
          <input type="checkbox" checked={page.selected} onChange={e=>patchPage(item.id,page.id,{selected:e.target.checked})}/>
          {t("第","p.")}{page.index+1}{t("页","")}
         </label>
         <button type="button" aria-label={t("旋转此页","Rotate page")}
          onClick={()=>patchPage(item.id,page.id,{rotation:(page.rotation+90)%360})}
          className="mt-1 rounded-lg border border-[var(--lx-line)] px-2 py-1">⟳ {page.rotation}°</button>
        </div>))}
      </div>
     </div>}
    </li>))}
  </ol>}

  <fieldset className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-4">
   <legend className="px-1 text-sm font-semibold text-[var(--lx-ink)]">{t("合并设置","Merge settings")}</legend>
   <div className="grid gap-3 sm:grid-cols-2">
    <label className="text-sm text-[var(--lx-muted)]">{t("输出文件名","Output file name")}
     <span className="mt-1 flex items-center gap-1">
      <input value={outputName} onChange={e=>setOutputName(e.target.value)} disabled={busy}
       className="min-h-11 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-bg)] px-3 text-[var(--lx-ink)]"/>
      <span>.pdf</span></span></label>
    <label className="text-sm text-[var(--lx-muted)]">{t("文档标题（元数据）","Document title (metadata)")}
     <input value={title} onChange={e=>setTitle(e.target.value)} disabled={busy}
      className="mt-1 min-h-11 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-bg)] px-3 text-[var(--lx-ink)]"/></label>
    <label className="text-sm text-[var(--lx-muted)]">{t("作者（元数据）","Author (metadata)")}
     <input value={author} onChange={e=>setAuthor(e.target.value)} disabled={busy}
      className="mt-1 min-h-11 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-bg)] px-3 text-[var(--lx-ink)]"/></label>
    <div className="flex flex-col justify-end gap-2 text-sm text-[var(--lx-muted)]">
     <label className="flex items-center gap-2"><input type="checkbox" checked={bookmarks} onChange={e=>setBookmarks(e.target.checked)} disabled={busy}/>
      {t("按文件生成书签目录","Add bookmarks per file")}</label>
     <label className="flex items-center gap-2"><input type="checkbox" checked={tocPage} onChange={e=>setTocPage(e.target.checked)} disabled={busy}/>
      {t("生成目录页","Add contents page")}</label>
     <label className="flex items-center gap-2"><input type="checkbox" checked={compress} onChange={e=>setCompress(e.target.checked)} disabled={busy}/>
      {t("压缩输出体积","Compress output")}</label>
    </div>
   </div>
   <p className="mt-3 text-sm text-[var(--lx-muted)]">
    {t(`已选 ${readyCount} 个文件、共 ${totalSelected} 页，合并顺序即上方列表顺序。`,
       `${readyCount} file(s), ${totalSelected} page(s) selected, merged in list order.`)}
   </p>
   <button type="button" disabled={busy||totalSelected<1} onClick={()=>void merge()}
    className="mt-3 min-h-11 rounded-xl bg-[#5143d6] px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-40">
    {busy?t("合并中…","Merging…"):t("合并 PDF","Merge PDFs")}
   </button>
  </fieldset>

  {accessError&&<div role="alert" className="rounded-2xl border border-[var(--lx-danger)] p-4 text-sm text-[var(--lx-danger)]">
   {accessError} <Link className="font-semibold underline" href="/tools/pass">
    {t("开通工具包：7 天 ¥29 起，100+ 工具不限次","Get the pass: from ¥29/7 days, unlimited 100+ tools")}</Link></div>}
  {error&&<p role="alert" className="rounded-2xl border border-[var(--lx-danger)] p-4 text-sm text-[var(--lx-danger)]">{error}</p>}

  {result&&previewUrl&&<div className="space-y-3">
   <p className="text-sm font-medium text-[var(--lx-ink)]">
    {t(`合并完成：共 ${totalSelected+(tocPage?1:0)} 页，先预览确认页序再下载。`,
       `Done: ${totalSelected+(tocPage?1:0)} pages. Preview to confirm order before downloading.`)}
   </p>
   <iframe title={t("合并结果预览","Merged PDF preview")} src={previewUrl}
    className="h-[480px] w-full rounded-2xl border border-[var(--lx-line)] bg-white"/>
  </div>}
  {result&&<><ResultPanel files={result} sourceSlug={toolId}
   messageZh="合并完成，可以先预览确认再保存。" messageEn="Merged. Preview first, then save."/>
   <ToolPassUpgradeLink afterResult/></>}
 </div>;
}
