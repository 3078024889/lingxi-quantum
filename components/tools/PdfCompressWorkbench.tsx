"use client";

import {useEffect,useRef,useState} from "react";
import {PDFDocument,PDFName,PDFNumber,PDFRawStream} from "pdf-lib";
import Link from "next/link";
import FileDropzone from "./FileDropzone";
import ResultFileActions from "./ResultFileActions";
import ContinueProcessing from "./ContinueProcessing";
import {pdfWorkspaceCopy as ui} from "./pdf-workspace-copy";
import {openPdf,renderPdfPage,canvasToBlob} from "@/lib/tools/pdf-render-client";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import type {ToolResultFile} from "@/lib/tools/types";
import {plainText} from "@/lib/tools/plain-copy";
import {smallerFileResult} from "@/lib/tools/shared/compression-result";
import {claimToolStart,TOOL_PASS_ENFORCED,ToolAccessError,toolAccessMessage} from "@/lib/tools/commerce/tool-start-client";
import {consumeToolHandoff} from "@/lib/tools/workspace/handoff";
import {recordRecentToolResult} from "@/lib/tools/workspace/recent-tools";
import styles from "./PdfWorkspace.module.css";

/**
 * PDF 压缩极致版（对标 iLovePDF / Smallpdf / Sejda）：
 * - 双模式：保文字智能压缩（图片重编码降采样+流压缩+去冗余，文字矢量保留）
 *   与扫描件强力压缩（栅格化）；按文字占比自动推荐并说明。
 * - 三档参数标注 DPI/适用场景/预估大小；自定义 DPI/质量/灰度；目标 KB 自动迭代。
 * - 批量队列 + ZIP 打包、逐个结果与总节省；原图/结果页面预览对比（选页+缩放）。
 * - 额度明示：每工具每账户每 IP 免费 1 次，管理员每天每工具 10 次，超出引导工具包算账。
 * 全部浏览器端处理，零服务器成本。
 */

type Tier="light"|"recommended"|"strong";
type Engine="smart"|"raster";
type PdfSlug="pdf-compress"|"compress-pdf";
type JobResult={file:ToolResultFile;retainedOriginal:boolean;sourceName:string;sourceSize:number;pages:number;note:string};
type Analysis={pages:number;textCharsPerPage:number;recommend:Engine;reason:string};

const TIERS:Record<Tier,{dpi:number;quality:number;maxImageDim:number;zh:string;en:string;sceneZh:string;sceneEn:string}>={
 light:{dpi:200,quality:.84,maxImageDim:2200,zh:"轻度",en:"Light",sceneZh:"打印/存档，画质优先",sceneEn:"Print/archive, quality first"},
 recommended:{dpi:150,quality:.72,maxImageDim:1600,zh:"推荐",en:"Recommended",sceneZh:"日常发送/上传报名",sceneEn:"Everyday sending/uploads"},
 strong:{dpi:110,quality:.56,maxImageDim:1100,zh:"强力",en:"Strong",sceneZh:"体积优先，屏幕阅读",sceneEn:"Smallest size, screen reading"}
};

function fmtSize(bytes:number,lang:string){
 const unit=bytes<1024*1024?"KB":"MB";
 return new Intl.NumberFormat(lang,{maximumFractionDigits:2}).format(bytes/(unit==="KB"?1024:1024*1024))+" "+unit;
}
function outName(name:string){return `${name.replace(/\.pdf$/i,"")||"document"}-compressed.pdf`}

async function analyzePdf(file:File,zh:boolean):Promise<Analysis>{
 const pdf=await openPdf(file);
 try{
  const sample=Math.min(pdf.numPages,5);
  let chars=0;
  for(let n=1;n<=sample;n++){
   const page=await pdf.getPage(n);
   const text=await page.getTextContent();
   chars+=text.items.reduce((sum:number,item:any)=>sum+String(item.str||"").trim().length,0);
  }
  const perPage=Math.round(chars/sample);
  const recommend:Engine=perPage>=80?"smart":"raster";
  return {pages:pdf.numPages,textCharsPerPage:perPage,recommend,
   reason:zh?(recommend==="smart"?`检测到每页约 ${perPage} 个可复制文字，推荐「保文字智能压缩」，压缩后文字仍可复制搜索。`:`检测到文字很少（每页约 ${perPage} 字），像扫描件，推荐「扫描件强力压缩」体积最小。`)
    :(recommend==="smart"?`About ${perPage} selectable characters per page. Smart mode keeps text copyable.`:`Very little text (${perPage}/page), looks scanned. Raster mode gives the smallest file.`)};
 }finally{await pdf.destroy()}
}

/** 保文字智能压缩：重编码嵌入 JPEG 图片（降采样+质量）、去元数据/附件、对象流压缩。 */
async function smartCompress(file:File,opts:{maxImageDim:number;quality:number},signal:AbortSignal,onProgress:(n:number,total:number)=>void){
 const bytes=new Uint8Array(await file.arrayBuffer());
 const doc=await PDFDocument.load(bytes,{ignoreEncryption:false});
 const pages=doc.getPageCount();
 // 去冗余元数据与附件目录
 try{
  doc.setTitle("");doc.setAuthor("");doc.setSubject("");doc.setKeywords([]);
  doc.setProducer("LingxiField");doc.setCreator("LingxiField");
  doc.catalog.delete(PDFName.of("Names"));
  doc.catalog.delete(PDFName.of("Metadata"));
 }catch{/* 元数据清理失败不阻断压缩 */}
 const objects=doc.context.enumerateIndirectObjects();
 let done=0;
 for(const [ref,obj] of objects){
  signal.throwIfAborted();
  if(!(obj instanceof PDFRawStream))continue;
  const dict=obj.dict;
  const subtype=dict.get(PDFName.of("Subtype"));
  if(!subtype||subtype.toString()!=="/Image")continue;
  const filter=dict.get(PDFName.of("Filter"));
  if(!filter||!filter.toString().includes("DCTDecode"))continue; // 仅重编码 JPEG 图片，其余原样保留
  const width=(dict.get(PDFName.of("Width")) as PDFNumber|undefined)?.asNumber()||0;
  const height=(dict.get(PDFName.of("Height")) as PDFNumber|undefined)?.asNumber()||0;
  if(!width||!height)continue;
  onProgress(++done,objects.length);
  try{
   const raw=obj.getContents();
   const bitmap=await createImageBitmap(new Blob([new Uint8Array(raw)],{type:"image/jpeg"}));
   const scale=Math.min(1,opts.maxImageDim/Math.max(width,height));
   const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale));
   const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
   const ctx=canvas.getContext("2d",{alpha:false});if(!ctx)continue;
   ctx.fillStyle="#fff";ctx.fillRect(0,0,w,h);ctx.drawImage(bitmap,0,0,w,h);
   bitmap.close?.();
   const jpg=await canvasToBlob(canvas,"image/jpeg",opts.quality);
   canvas.width=1;canvas.height=1;
   const next=new Uint8Array(await jpg.arrayBuffer());
   if(next.length>=raw.length&&scale===1)continue; // 没变小就不换
   const stream=doc.context.stream(next,{
    Type:"XObject",Subtype:"Image",Width:w,Height:h,
    ColorSpace:"DeviceRGB",BitsPerComponent:8,Filter:"DCTDecode"
   });
   doc.context.assign(ref,stream);
  }catch{/* 单张图片重编码失败保留原图 */}
 }
 signal.throwIfAborted();
 const out=await doc.save({useObjectStreams:true});
 return {blob:new Blob([new Uint8Array(out)],{type:"application/pdf"}),pages};
}

/** 扫描件强力压缩：逐页栅格化为 JPEG 重组（文字不可复制，体积最小）。 */
async function rasterCompress(file:File,opts:{dpi:number;quality:number;gray:boolean},signal:AbortSignal,onProgress:(n:number,total:number)=>void){
 const pdf=await openPdf(file);
 try{
  const out=await PDFDocument.create();
  const scale=opts.dpi/72;
  for(let n=1;n<=pdf.numPages;n++){
   signal.throwIfAborted();onProgress(n,pdf.numPages);
   const {canvas}=await renderPdfPage(pdf,n,scale);
   try{
    if(opts.gray){
     const ctx=canvas.getContext("2d");
     if(ctx){
      const img=ctx.getImageData(0,0,canvas.width,canvas.height);const d=img.data;
      for(let i=0;i<d.length;i+=4){const g=Math.round(.299*d[i]+.587*d[i+1]+.114*d[i+2]);d[i]=d[i+1]=d[i+2]=g}
      ctx.putImageData(img,0,0);
     }
    }
    const jpg=await canvasToBlob(canvas,"image/jpeg",opts.quality);
    const img=await out.embedJpg(await jpg.arrayBuffer());
    const {width,height}=(await pdf.getPage(n)).getViewport({scale:1});
    out.addPage([width,height]).drawImage(img,{x:0,y:0,width,height});
   }finally{canvas.width=1;canvas.height=1}
  }
  const bytes=await out.save({useObjectStreams:true});
  return {blob:new Blob([new Uint8Array(bytes)],{type:"application/pdf"}),pages:pdf.numPages};
 }finally{await pdf.destroy()}
}

export default function PdfCompressWorkbench({slug="pdf-compress"}:{slug?:PdfSlug}){
 const {lang}=useLingxiLang();
 const zh=lang==="zh";
 const t=(z:string,e:string)=>zh?z:e;
 const [files,setFiles]=useState<File[]>([]);
 const [engine,setEngine]=useState<Engine>("smart");
 const [tier,setTier]=useState<Tier>("recommended");
 const [custom,setCustom]=useState(false);
 const [dpi,setDpi]=useState(150);
 const [quality,setQuality]=useState(72);
 const [gray,setGray]=useState(false);
 const [targetKB,setTargetKB]=useState("");
 const [analysis,setAnalysis]=useState<Analysis|null>(null);
 const [busy,setBusy]=useState(false);
 const [stage,setStage]=useState("");
 const [results,setResults]=useState<JobResult[]>([]);
 const [error,setError]=useState("");
 const [passRequired,setPassRequired]=useState(false);
 const [outFileName,setOutFileName]=useState("");
 const [previewPage,setPreviewPage]=useState(1);
 const [previewZoom,setPreviewZoom]=useState(1);
 const [beforeUrl,setBeforeUrl]=useState("");
 const [afterUrl,setAfterUrl]=useState("");
 const [compare,setCompare]=useState(50);
 const controller=useRef<AbortController|null>(null);
 const uploaded=useRef<File|null>(null);
 const maxSizeMB=200;
 const file=files[0];
 const result=results[0]||null;
 const saveLabel=zh?"下载文件":plainText(lang,"save");

 const cfg=custom?{dpi,quality:quality/100,maxImageDim:Math.round(dpi*11)}:{dpi:TIERS[tier].dpi,quality:TIERS[tier].quality,maxImageDim:TIERS[tier].maxImageDim};
 const estimate=file&&analysis?Math.round(engine==="smart"?file.size*(tier==="light"?.72:tier==="recommended"?.52:.38):analysis.pages*Math.pow(cfg.dpi/150,2)*(cfg.quality/.72)*180*1024):0;

 function clearResult(){setResults([]);setError("");setPassRequired(false);setBeforeUrl("");setAfterUrl("")}
 function accept(next:File[]){
  uploaded.current=next[0]??null;setFiles(next);clearResult();setAnalysis(null);
  if(next[0])setOutFileName(outName(next[0].name));
 }
 useEffect(()=>()=>controller.current?.abort(),[]);
 const language=useRef(lang);language.current=lang;
 useEffect(()=>{
  if(slug!=="compress-pdf")return;
  const url=new URL(location.href);const token=url.searchParams.get("handoff");
  if(!token)return;let active=true;
  void consumeToolHandoff(token).then(async data=>{
   const incoming=data?.files[0];
   if(!active||!incoming||incoming.size>maxSizeMB*1024*1024||uploaded.current)return;
   await claimToolStart(slug);
   if(!active||uploaded.current)return;
   accept([incoming]);
   url.searchParams.delete("handoff");
   history.replaceState(history.state,"",url.pathname+url.search+url.hash);
  }).catch(e=>{
   if(active&&!uploaded.current)setError(toolAccessMessage(language.current,e instanceof ToolAccessError?e.code:"TOOL_ACCESS_UNAVAILABLE"));
  });
  return()=>{active=false};
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[slug]);
 useEffect(()=>{
  if(!file)return;let active=true;
  analyzePdf(file,zh).then(a=>{if(active){setAnalysis(a);setEngine(a.recommend)}})
   .catch(e=>{if(active)setError(describeError(e))});
  return()=>{active=false};
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[file]);

 function describeError(e:unknown){
  const name=(e as Error)?.name||"";const msg=(e as Error)?.message||"";
  if(name==="PasswordException"||/password|encrypted/i.test(msg))
   return t("这个 PDF 已加密，无法直接压缩。请先用「PDF 解锁/去密码」工具解除密码后再回来压缩。","This PDF is encrypted. Unlock it first with the PDF unlock tool, then compress.");
  if(/Invalid PDF|Missing PDF|header/i.test(msg))
   return t("这个文件不是有效的 PDF（可能已损坏或改了扩展名）。请确认文件后重试，或用文档转换工具先转成 PDF。","Not a valid PDF. Check the file, or convert it to PDF first.");
  return t("压缩没有完成，文件可能损坏或过大。可以换「扫描件强力压缩」重试，或拆分后再压缩。","Compression did not finish. Try raster mode, or split the file first.");
 }

 async function compressOne(f:File,signal:AbortSignal):Promise<JobResult>{
  const target=targetKB?Math.max(10,Number(targetKB))*1024:0;
  const ladder=engine==="smart"
   ?[{maxImageDim:cfg.maxImageDim,quality:cfg.quality},{maxImageDim:Math.round(cfg.maxImageDim*.75),quality:Math.max(.4,cfg.quality-.12)},{maxImageDim:Math.round(cfg.maxImageDim*.55),quality:Math.max(.32,cfg.quality-.22)},{maxImageDim:800,quality:.3}]
   :[{dpi:cfg.dpi,quality:cfg.quality},{dpi:Math.round(cfg.dpi*.8),quality:Math.max(.4,cfg.quality-.12)},{dpi:Math.round(cfg.dpi*.65),quality:Math.max(.32,cfg.quality-.22)},{dpi:72,quality:.3}];
  let best:{blob:Blob;pages:number}|null=null;let note="";
  for(let i=0;i<ladder.length;i++){
   signal.throwIfAborted();
   const step=ladder[i] as any;
   const out=engine==="smart"
    ?await smartCompress(f,{maxImageDim:step.maxImageDim,quality:step.quality},signal,(n,total)=>setStage(`${f.name} ${n}/${total}`))
    :await rasterCompress(f,{dpi:step.dpi,quality:step.quality,gray},signal,(n,total)=>setStage(`${f.name} ${n}/${total}`));
   if(!best||out.blob.size<best.blob.size)best=out;
   if(!target||out.blob.size<=target){best=out;break}
   if(i===ladder.length-1)
    note=t(`已用最强参数仍为 ${fmtSize(out.blob.size,lang)}，达不到目标 ${targetKB} KB（图片/字体本身占体积）。可改用扫描件强力压缩、灰度，或拆分文件。`,
           `Even at strongest settings it is ${fmtSize(out.blob.size,lang)}, above the ${targetKB} KB target. Try raster mode, grayscale, or splitting.`);
  }
  const output=smallerFileResult(f,best!.blob,files.length===1&&outFileName?outFileName:outName(f.name));
  return {file:{name:output.name,blob:output.blob,mime:"application/pdf",size:output.blob.size},
   retainedOriginal:output.retainedOriginal,sourceName:f.name,sourceSize:f.size,pages:best!.pages,note};
 }

 async function run(){
  if(!files.length||controller.current)return;
  clearResult();setBusy(true);
  const job=new AbortController();controller.current=job;
  try{
   if(TOOL_PASS_ENFORCED&&uploaded.current!==files[0]){
    await claimToolStart(slug,files.length);uploaded.current=files[0];
   }
   const done:JobResult[]=[];
   for(const f of files){job.signal.throwIfAborted();done.push(await compressOne(f,job.signal));setResults([...done])}
   if(slug==="compress-pdf"&&done[0])recordRecentToolResult(slug,[done[0].file]);
   if(done[0])void renderPreview(done[0],previewPage,previewZoom);
  }catch(e){
   if(job.signal.aborted)setError(ui.cancelled[lang]);
   else if(e instanceof ToolAccessError){setError(toolAccessMessage(lang,e.code));setPassRequired(["DAILY_TOOL_FREE_USED","TOOL_PASS_REQUIRED"].includes(e.code))}
   else setError(describeError(e));
  }finally{controller.current=null;setStage("");setBusy(false)}
 }

 async function renderPreview(r:JobResult,page:number,zoom:number){
  try{
   const src=files.find(f=>f.name===r.sourceName)||files[0];
   const render=async(f:File)=>{
    const pdf=await openPdf(f);
    try{const {canvas}=await renderPdfPage(pdf,Math.min(page,pdf.numPages),zoom);return canvas.toDataURL("image/jpeg",.85)}
    finally{await pdf.destroy()}
   };
   setBeforeUrl(await render(src));
   setAfterUrl(await render(new File([r.file.blob],r.file.name,{type:"application/pdf"})));
  }catch{/* 预览失败不影响下载 */}
 }

 async function downloadZip(){
  const JSZip=(await import("jszip")).default;
  const zip=new JSZip();const seen=new Map<string,number>();
  for(const r of results){
   const count=(seen.get(r.file.name)||0)+1;seen.set(r.file.name,count);
   zip.file(count>1?r.file.name.replace(/\.pdf$/i,`-${count}.pdf`):r.file.name,r.file.blob);
  }
  const blob=await zip.generateAsync({type:"blob",compression:"STORE"});
  const url=URL.createObjectURL(blob);const a=document.createElement("a");
  a.href=url;a.download="lingxifield-compressed-pdfs.zip";a.click();
  setTimeout(()=>URL.revokeObjectURL(url),4000);
 }

 const totalBefore=results.reduce((s,r)=>s+r.sourceSize,0);
 const totalAfter=results.reduce((s,r)=>s+r.file.size,0);

 return <div className={styles.workbench} id="pdf-compression" data-tool-workbench>
  <section className={styles.panel} aria-labelledby="pdf-input-title">
   <div className={styles.panelHead}><h2 id="pdf-input-title">{ui.choose[lang]}</h2><span className={styles.badge}>{ui.local[lang]}</span></div>
   <p className={styles.inputNote}>{t("支持 PDF，单文件上限 200MB，可批量添加多个；文件只在本机浏览器处理，不上传。","PDF only, up to 200MB each, batch supported. Files stay in your browser.")}</p>
   <p className={styles.inputNote}>{t("免费规则：每个工具每账户每 IP 免费 1 次（管理员每天每工具 10 次）；超出后开通工具包更划算，100+ 工具通用。","Free rule: 1 free use per tool per account/IP (admin 10/day/tool). Beyond that, the ToolPass covers 100+ tools.")} <Link href="/tools/pass">{t("查看工具包","ToolPass")}</Link></p>
   <FileDropzone accept="application/pdf,.pdf" files={files} onChange={accept} disabled={busy} kind="pdf" maxSizeMB={maxSizeMB}
    multiple maxFiles={20} append picker={{className:styles.dropzone,action:ui.choose[lang]}}/>
   {analysis&&file&&<p role="status" className={styles.inputNote}>{t(`已分析：${analysis.pages} 页，原文件 ${fmtSize(file.size,lang)}。` ,`Analyzed: ${analysis.pages} pages, ${fmtSize(file.size,lang)}.`)} {analysis.reason}</p>}
  </section>
  <section className={styles.panel} aria-labelledby="pdf-settings-title">
   <h2 id="pdf-settings-title">{ui.settings[lang]}</h2>
   <label className={styles.preset}>{t("压缩模式","Mode")}
    <select value={engine} disabled={busy} onChange={e=>{setEngine(e.target.value as Engine);clearResult()}}>
     <option value="smart">{t("保文字智能压缩（文字可复制，推荐文字型 PDF）","Smart: keep text copyable")}</option>
     <option value="raster">{t("扫描件强力压缩（体积最小，文字变图片）","Raster: smallest, text becomes image")}</option>
    </select>
   </label>
   <label className={styles.preset}>{t("压缩档位","Level")}
    <select value={custom?"custom":tier} disabled={busy} onChange={e=>{if(e.target.value==="custom")setCustom(true);else{setCustom(false);setTier(e.target.value as Tier)}clearResult()}}>
     {(Object.keys(TIERS) as Tier[]).map(k=><option value={k} key={k}>{zh?TIERS[k].zh:TIERS[k].en} · {TIERS[k].dpi} DPI · {zh?TIERS[k].sceneZh:TIERS[k].sceneEn}</option>)}
     <option value="custom">{t("自定义 DPI / 质量","Custom DPI / quality")}</option>
    </select>
   </label>
   {custom&&<>
    <label className={styles.preset}>DPI {dpi}<input type="range" min={72} max={300} step={1} value={dpi} disabled={busy} onChange={e=>setDpi(Number(e.target.value))}/></label>
    <label className={styles.preset}>{t("图片质量","Image quality")} {quality}<input type="range" min={30} max={95} step={1} value={quality} disabled={busy} onChange={e=>setQuality(Number(e.target.value))}/></label>
   </>}
   {engine==="raster"&&<label className={styles.preset}><input type="checkbox" checked={gray} disabled={busy} onChange={e=>setGray(e.target.checked)}/> {t("转灰度（扫描件体积更小）","Grayscale (smaller scans)")}</label>}
   <label className={styles.preset}>{t("目标大小 KB（可选，如报名限额 500）","Target size KB (optional)")}
    <input type="number" min={10} inputMode="numeric" value={targetKB} disabled={busy} placeholder={t("留空按档位压缩","Blank = use level")} onChange={e=>setTargetKB(e.target.value)}/>
   </label>
   {files.length===1&&<label className={styles.preset}>{t("输出文件名","Output name")}
    <input type="text" value={outFileName} disabled={busy} onChange={e=>setOutFileName(e.target.value)}/>
   </label>}
   <p className={styles.warning}>{engine==="smart"
    ?t("保文字模式：重编码图片、清理冗余，文字与矢量保留可复制。字体子集化受浏览器端限制，纯文字小文件压缩空间有限。","Smart mode re-encodes images and strips redundancy; text stays selectable.")
    :t("强力模式会把每页变成图片：体积最小，但文字不可复制、矢量与交互不保留，适合扫描件。","Raster mode turns pages into images: smallest size, text not selectable.")}</p>
   <div className={styles.result}>
    <h3>{ui.result[lang]}</h3>
    <dl className={styles.metrics}>
     <div><dt>{t("原文件","Before")}</dt><dd data-original-bytes={file?.size}>{file?fmtSize(files.reduce((s,f)=>s+f.size,0),lang):"—"}</dd></div>
     <div><dt>{result?t("压缩后","After"):t("预估大小","Estimate")}</dt><dd data-result-bytes={result?totalAfter:undefined}>{result?fmtSize(totalAfter,lang):estimate?`≈ ${fmtSize(estimate,lang)}`:"—"}</dd></div>
     {result&&totalBefore>0&&<div><dt>{t("节省","Saved")}</dt><dd>{Math.round((1-totalAfter/totalBefore)*100)}% · {fmtSize(Math.max(0,totalBefore-totalAfter),lang)}</dd></div>}
    </dl>
    <div className={styles.actions}>
     <button type="button" className={styles.primary} disabled={!files.length||busy} onClick={run}>{busy?t("正在压缩…","Compressing…"):error?ui.retry[lang]:t(`开始压缩${files.length>1?`（${files.length} 个）`:""}`,`Compress${files.length>1?` (${files.length})`:""}`)}</button>
     {busy&&<button type="button" className={styles.button} onClick={()=>controller.current?.abort()}>{t("取消","Cancel")}</button>}
     {results.length>1&&<button type="button" className={styles.button} onClick={downloadZip}>{t("全部打包 ZIP 下载","Download all as ZIP")}</button>}
    </div>
    {busy&&<p role="status">{stage}</p>}
    {error&&<p role="alert" className={styles.error}>{error}{passRequired&&<> · <Link href="/tools/pass">ToolPass</Link></>}</p>}
    {results.map(r=><div className={styles.delivery} key={r.sourceName+r.file.name}>
     <p role="status">{r.sourceName} · {r.pages} {t("页","pages")} · {fmtSize(r.sourceSize,lang)} → {fmtSize(r.file.size,lang)}{r.retainedOriginal?t("（未变小，保留原文件）"," (kept original)"):""}</p>
     {r.note&&<p role="alert" className={styles.error}>{r.note}</p>}
     <ResultFileActions blob={r.file.blob} name={r.file.name} saveLabel={saveLabel}/>
    </div>)}
    {!result&&<button type="button" className={styles.button} disabled>{saveLabel}</button>}
    {result&&<div>
     <h3>{t("画质对比预览","Quality preview")}</h3>
     <label className={styles.preset}>{t("页码","Page")}
      <input type="number" min={1} max={result.pages} value={previewPage} onChange={e=>{const p=Math.max(1,Math.min(result.pages,Number(e.target.value)||1));setPreviewPage(p);void renderPreview(result,p,previewZoom)}}/>
     </label>
     <label className={styles.preset}>{t("缩放","Zoom")} {previewZoom.toFixed(1)}x
      <input type="range" min={.6} max={2.4} step={.2} value={previewZoom} onChange={e=>{const z=Number(e.target.value);setPreviewZoom(z);void renderPreview(result,previewPage,z)}}/>
     </label>
     {beforeUrl&&afterUrl&&<>
      <div style={{position:"relative",overflow:"hidden",maxWidth:"100%"}}>
       <img src={beforeUrl} alt={t("原图预览","Before")} style={{display:"block",width:"100%"}}/>
       <img src={afterUrl} alt={t("压缩后预览","After")} style={{display:"block",width:"100%",position:"absolute",inset:0,clipPath:`inset(0 0 0 ${compare}%)`}}/>
      </div>
      <label className={styles.preset}>{t("左原图 / 右压缩后，拖动对比","Before / after")}
       <input type="range" min={0} max={100} value={compare} onChange={e=>setCompare(Number(e.target.value))}/>
      </label>
     </>}
    </div>}
   </div>
  </section>
  {slug==="compress-pdf"&&result&&<div className={styles.continue}><ContinueProcessing sourceSlug={slug} files={[result.file]}/></div>}
 </div>;
}
