"use client";
import ToolUiText from "@/components/tools/ToolUiText";
import {useEffect,useState} from "react";
import FileDropzone from "@/components/tools/FileDropzone";
import ResultPanel from "@/components/tools/ResultPanel";
import PaidActionButton from "@/components/tools/PaidActionButton";
import {isFreeLocalAcceptanceTool} from "@/lib/tools/commerce/free-acceptance";
import {TOOL_PASS_ENFORCED} from "@/lib/tools/commerce/tool-start-client";
import type {ToolResultFile} from "@/lib/tools/types";
import {openPdf,renderPdfPage,canvasToBlob,loadPdfJs} from "@/lib/tools/pdf-render-client";
import {buildStructuredDocx,buildVisualDocx,type DocxImage} from "@/lib/tools/shared/docx-builder";
import {pageToBlocks,extractHeaderFooter,ocrTextToBlocks,cleanOcrText,type Block} from "@/lib/tools/shared/pdf-layout";
import {createOcrWorker} from '@/lib/tools/shared/ocr-runtime';
type Mode="editable"|"visual"|"both";
const LANGS=[["chi_sim+eng","简体中文 + English"],["chi_tra+eng","繁體中文 + English"],["eng","English"],["jpn+eng","日本語 + English"],["kor+eng","한국어 + English"],["fra+eng","Français + English"],["deu+eng","Deutsch + English"],["spa+eng","Español + English"]] as const;

async function extractImages(page:any):Promise<Array<{image:DocxImage;widthPt:number;heightPt:number}>>{
 const out:Array<{image:DocxImage;widthPt:number;heightPt:number}>=[];const seen=new Set<string>();
 try{
  const pdfjs=await loadPdfJs(),ops=await page.getOperatorList();
  for(let i=0;i<ops.fnArray.length;i++){
   if(ops.fnArray[i]!==pdfjs.OPS.paintImageXObject)continue;
   const name=ops.argsArray[i]?.[0];if(!name||seen.has(name))continue;seen.add(name);
   const img:any=await new Promise(res=>{try{page.objs.get(name,(v:any)=>res(v))}catch{res(null)}});
   if(!img?.data||!img.width||!img.height||img.width<24||img.height<24)continue;
   const canvas=document.createElement("canvas");canvas.width=img.width;canvas.height=img.height;
   const ctx=canvas.getContext("2d");if(!ctx)continue;
   const rgba=new Uint8ClampedArray(img.width*img.height*4),d=img.data;
   for(let p=0;p<img.width*img.height;p++){
    if(img.kind===3){rgba.set(d.subarray(p*4,p*4+4),p*4)}
    else if(img.kind===2){rgba[p*4]=d[p*3];rgba[p*4+1]=d[p*3+1];rgba[p*4+2]=d[p*3+2];rgba[p*4+3]=255}
    else{const v=d[p]??255;rgba[p*4]=rgba[p*4+1]=rgba[p*4+2]=v;rgba[p*4+3]=255}
   }
   ctx.putImageData(new ImageData(rgba,img.width,img.height),0,0);
   const blob=await canvasToBlob(canvas,"image/png");
   const vp=page.getViewport({scale:1});
   const wPt=Math.min(vp.width*0.92,img.width*0.75);
   out.push({image:{bytes:new Uint8Array(await blob.arrayBuffer()),width:img.width,height:img.height},widthPt:wPt,heightPt:wPt*img.height/img.width});
   canvas.width=canvas.height=1;
   if(out.length>=40)break;
  }
 }catch{/* images are best-effort; text conversion continues */}
 return out;
}

function Preview({pages}:{pages:Block[][]}){
 return <div className="max-h-[480px] overflow-auto rounded-xl border border-[var(--lx-line)] bg-white p-5 text-neutral-900">
  {pages.map((blocks,pi)=><div key={pi} className={pi?"mt-6 border-t border-dashed border-neutral-300 pt-4":""}>
   {blocks.map((b,i)=>{
    if(b.kind==="heading"){const cls=b.level===1?"text-2xl":b.level===2?"text-xl":"text-lg";return <p key={i} className={`${cls} font-bold my-2`}>{b.runs.map(r=>r.text).join("")}</p>}
    if(b.kind==="paragraph")return <p key={i} className="my-2 leading-7" style={{textAlign:b.align||"left"}}>{b.runs.map((r,j)=><span key={j} className={r.bold?"font-bold":""}>{r.text}</span>)}</p>;
    if(b.kind==="list")return b.ordered?<ol key={i} className="list-decimal pl-6 my-2">{b.items.map((it,j)=><li key={j}>{it.map(r=>r.text).join("")}</li>)}</ol>:<ul key={i} className="list-disc pl-6 my-2">{b.items.map((it,j)=><li key={j}>{it.map(r=>r.text).join("")}</li>)}</ul>;
    if(b.kind==="table")return <table key={i} className="my-3 w-full border-collapse text-sm"><tbody>{b.rows.map((row,j)=><tr key={j}>{row.map((c,k)=><td key={k} className={`border border-neutral-300 px-2 py-1 ${j===0?"bg-neutral-100 font-semibold":""}`}>{c}</td>)}</tr>)}</tbody></table>;
    return <p key={i} className="my-2 text-sm text-neutral-500">[图片]</p>;
   })}
  </div>)}
 </div>;
}

export default function PdfToWordWorkbench(){
 const[files,setFiles]=useState<File[]>([]),[pageCount,setPageCount]=useState(0),[mode,setMode]=useState<Mode>("both"),[ocr,setOcr]=useState(true),[lang,setLang]=useState("chi_sim+eng"),[busy,setBusy]=useState(false),[stage,setStage]=useState(""),[error,setError]=useState(""),[results,setResults]=useState<ToolResultFile[]>([]),[preview,setPreview]=useState<Block[][]>([]);
 useEffect(()=>{let active=true;void(async()=>{let total=0;for(const f of files){try{const pdf=await openPdf(f);total+=pdf.numPages;pdf.destroy?.()}catch{}}if(active)setPageCount(total)})();return()=>{active=false}},[files]);
 async function run(){
  if(!files.length)throw Error('PROCESSING_INPUT_MISSING');
  setBusy(true);setResults([]);setPreview([]);setError("");let worker:any=null;
  try{
   const outs:ToolResultFile[]=[];
   for(let fi=0;fi<files.length;fi++){
    const file=files[fi],pdf=await openPdf(file),pageBlocks:Block[][]=[],images:DocxImage[]=[],visualImages:Array<{bytes:Uint8Array;width:number;height:number}>=[];
    const meta:Array<{blocks:Block[];topLine:string;bottomLine:string}>=[];
    try{for(let p=1;p<=pdf.numPages;p++){
     setStage(`${fi+1}/${files.length} · 第 ${p}/${pdf.numPages} 页`);
     if(mode!=="visual"){
      const page=await pdf.getPage(p),vp=page.getViewport({scale:1});
      const content=await page.getTextContent();
      const parsed=pageToBlocks(content,vp.width);
      const charCount=parsed.blocks.reduce((n,b)=>n+(b.kind==="table"?b.rows.flat().join("").length:b.kind==="image"?0:b.kind==="list"?b.items.flat().map(r=>r.text).join("").length:b.runs.map(r=>r.text).join("").length),0);
      if(ocr&&charCount<24){
       const r=await renderPdfPage(pdf,p,2);
       try{
        const b=await canvasToBlob(r.canvas,"image/png");
        worker??=await createOcrWorker(lang,{logger:m=>{if(m.status&&typeof m.progress==="number")setStage(`扫描页识别中 · ${Math.round(m.progress*100)}%`)}});
        const rr=await worker.recognize(b);
        parsed.blocks=ocrTextToBlocks(cleanOcrText(String(rr.data.text||"")));
       }finally{r.canvas.width=r.canvas.height=1}
      }else{
       for(const ex of await extractImages(page)){parsed.blocks.push({kind:"image",imageIndex:images.length,widthPt:ex.widthPt,heightPt:ex.heightPt});images.push(ex.image)}
      }
      meta.push(parsed);pageBlocks.push(parsed.blocks);
     }
     if(mode==="visual"||mode==="both"){
      const r=await renderPdfPage(pdf,p,1.7);try{const b=await canvasToBlob(r.canvas,"image/png"),bytes=new Uint8Array(await b.arrayBuffer());visualImages.push({bytes,width:r.width,height:r.height})}finally{r.canvas.width=r.canvas.height=1}
     }
    }}finally{await pdf.destroy?.()}
    const {header,footer}=extractHeaderFooter(meta);
    const stem=file.name.replace(/\.pdf$/i,"");
    if(mode==="editable"||mode==="both"){outs.push(await buildStructuredDocx(pageBlocks,images,`${stem}-可编辑版.docx`,{header,footer}));if(fi===0)setPreview(pageBlocks)}
    if(mode==="visual"||mode==="both")outs.push(await buildVisualDocx(visualImages,`${stem}-版式保真版.docx`));
   }
   setResults(outs);setStage("转换完成，先预览核对再下载");
  }catch(e){setError(e instanceof Error?e.message:String(e));setStage("");throw e}finally{try{await worker?.terminate()}catch{}setBusy(false)}
 }
 return <div className="space-y-4">
 <div className="rounded-xl bg-[var(--lx-soft)] p-3 text-xs leading-5 text-[var(--lx-muted)]"><ToolUiText text="免费规则：每个工具每账户每 IP 免费 1 次，管理员每天每工具 10 次；超出后开通工具包更划算。全部在浏览器本地转换，文件不上传。单文件上限 200MB、最多 10 个文件，建议单份不超过 300 页。" /></div>
 <FileDropzone accept="application/pdf,.pdf" multiple append maxFiles={10} maxSizeMB={200} files={files} onChange={f=>{setFiles(f);setResults([]);setPreview([]);setError("")}} disabled={busy} kind="pdf"/>
 <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm"><ToolUiText text="Word 输出方式" /><select disabled={busy} value={mode} onChange={e=>setMode(e.target.value as Mode)} className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-2"><option value="both"><ToolUiText text="可编辑版 + 版式保真版" /></option><option value="editable"><ToolUiText text="可编辑 Word" /></option><option value="visual"><ToolUiText text="版式保真 Word" /></option></select></label><label className="text-sm"><ToolUiText text="扫描件 OCR 语言" /><select disabled={busy} value={lang} onChange={e=>setLang(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-2">{LANGS.map(([v,n])=><option key={v} value={v}><ToolUiText text={n}/></option>)}</select></label></div>
 <label className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={busy} checked={ocr} onChange={e=>setOcr(e.target.checked)}/><ToolUiText text="文本层不足时自动 OCR 扫描页" /></label>
 <div className="rounded-xl bg-[var(--lx-soft)] p-3 text-xs leading-5 text-[var(--lx-muted)]"><ToolUiText text="可编辑版自动还原标题层级、段落、列表、表格和图片，中文不会逐字加空格；扫描页自动 OCR 并清理识别杂字。版式保真版把每页原貌嵌入 Word。复杂分栏与特殊字体建议转换后预览核对。" /></div>
 {files.length>0&&pageCount>0&&(TOOL_PASS_ENFORCED||isFreeLocalAcceptanceTool("pdf-to-word")
  ?<button type="button" data-testid="acceptance-convert-word" disabled={busy} onClick={()=>void run().catch(()=>{})} className="min-h-11 rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-[var(--lx-bg)] disabled:opacity-40"><ToolUiText text="开始转换" /></button>
  :<PaidActionButton toolId="pdf-to-word" quantity={pageCount} draftReady={!busy} metadata={{pages:pageCount,files:files.length,mode,ocr}} onPaid={run} label="开始转换"/>)}
 {stage&&<p className="text-sm text-[var(--lx-muted)]">{stage}</p>}
 {preview.length>0&&<div className="space-y-2"><p className="text-sm font-medium"><ToolUiText text="可编辑版预览（下载前核对）" /></p><Preview pages={preview}/></div>}
 {results.length>0&&<ResultPanel sourceSlug="pdf-to-word" files={results} messageZh="Word 已生成；建议先预览核对复杂排版和 OCR 内容。" messageEn="Word files are ready. Preview and review complex layout and OCR output."/>}
 {error&&<p role="alert" className="text-sm text-[var(--lx-danger)]">{error}</p>}</div>
}
