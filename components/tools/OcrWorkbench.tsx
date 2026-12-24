"use client";
import styles from "./ToolWorkspace.module.css";
import {copyToolResult} from "@/lib/tools/commerce/copy-result";
import ToolUiText from "@/components/tools/ToolUiText";
import {plainMessage} from "@/lib/tools/plain-copy";

import {useEffect,useMemo,useRef,useState} from "react";
import {createOcrWorker} from '@/lib/tools/shared/ocr-runtime';
import {ocrCopy} from '@/lib/tools/shared/ocr-copy';
import {
  cleanOcrText, extractOcrLines, extractSceneFields, extractWordTokens,
  linesToMarkdownTable, prepareOcrImage, scenePsm,
  type OcrLine, type OcrScene, type OcrWordToken,
} from '@/lib/tools/shared/ocr-enhance';
import FileDropzone from "@/components/tools/FileDropzone";
import ResultPanel from "@/components/tools/ResultPanel";
import ToolPassUpgradeLink from "@/components/tools/ToolPassUpgradeLink";
import {useLingxiLang,type LingxiLang} from "@/lib/lingxi-i18n";
import {toolRuntimeText} from "@/lib/tool-runtime-i18n";
import type {ToolResultFile} from "@/lib/tools/types";
import {trackToolEvent} from "@/lib/tools/analytics-client";

const toolId="ocr";

type Copy={language:string;run:string;batch:string;working:string;done:string;copy:string;copied:string;result:string;download:string;error:string};
const C:Record<LingxiLang,Copy>={
 zh:{language:"识别语言",run:"提取文字",batch:"批量提取文字",working:"正在识别…",done:"文字已经提取，可以核对、复制或下载。",copy:"复制文字",copied:"已复制",result:"识别结果",download:"下载结果",error:"识别没有完成"},
 en:{language:"Recognition language",run:"Extract text",batch:"Extract text from batch",working:"Recognizing…",done:"Text extracted. Review, copy or download the result.",copy:"Copy text",copied:"Copied",result:"Recognition result",download:"Download result",error:"Recognition did not finish"},
 ja:{language:"認識言語",run:"文字を抽出",batch:"一括で文字を抽出",working:"認識中…",done:"文字を抽出しました。確認、コピー、ダウンロードできます。",copy:"文字をコピー",copied:"コピーしました",result:"認識結果",download:"結果をダウンロード",error:"認識を完了できませんでした"},
 ko:{language:"인식 언어",run:"텍스트 추출",batch:"일괄 텍스트 추출",working:"인식 중…",done:"텍스트를 추출했습니다. 확인, 복사 또는 다운로드할 수 있습니다.",copy:"텍스트 복사",copied:"복사됨",result:"인식 결과",download:"결과 다운로드",error:"인식을 완료하지 못했습니다"},
 fr:{language:"Langue de reconnaissance",run:"Extraire le texte",batch:"Extraire le texte par lot",working:"Reconnaissance…",done:"Texte extrait. Vérifiez, copiez ou téléchargez le résultat.",copy:"Copier le texte",copied:"Copié",result:"Résultat OCR",download:"Télécharger",error:"La reconnaissance n’a pas abouti"},
 de:{language:"Erkennungssprache",run:"Text extrahieren",batch:"Text stapelweise extrahieren",working:"Erkennung läuft…",done:"Text extrahiert. Ergebnis prüfen, kopieren oder herunterladen.",copy:"Text kopieren",copied:"Kopiert",result:"Erkennungsergebnis",download:"Ergebnis herunterladen",error:"Erkennung konnte nicht abgeschlossen werden"},
 es:{language:"Idioma de reconocimiento",run:"Extraer texto",batch:"Extraer texto por lotes",working:"Reconociendo…",done:"Texto extraído. Revisa, copia o descarga el resultado.",copy:"Copiar texto",copied:"Copiado",result:"Resultado OCR",download:"Descargar resultado",error:"No se pudo completar el reconocimiento"},
 pt:{language:"Idioma de reconhecimento",run:"Extrair texto",batch:"Extrair texto em lote",working:"Reconhecendo…",done:"Texto extraído. Revise, copie ou baixe o resultado.",copy:"Copiar texto",copied:"Copiado",result:"Resultado OCR",download:"Baixar resultado",error:"Não foi possível concluir o reconhecimento"},
 ar:{language:"لغة التعرّف",run:"استخراج النص",batch:"استخراج النص دفعة واحدة",working:"جارٍ التعرّف…",done:"تم استخراج النص. يمكنك مراجعته أو نسخه أو تنزيله.",copy:"نسخ النص",copied:"تم النسخ",result:"نتيجة التعرّف",download:"تنزيل النتيجة",error:"تعذر إكمال التعرّف"}
};

type OcrResult={
  name:string; text:string; lines:OcrLine[]; previewUrl:string;
  width:number; height:number; tableMd:string|null;
  fields:Array<[string,string]>; tokens:OcrWordToken[]; pages:number;
};

const SCENES:Array<{id:OcrScene;zh:string;en:string}>=[
 {id:"general",zh:"通用",en:"General"},
 {id:"scan",zh:"扫描件",en:"Scanned page"},
 {id:"id",zh:"证件",en:"ID card"},
 {id:"invoice",zh:"发票/票据",en:"Invoice"},
 {id:"plate",zh:"车牌",en:"License plate"},
 {id:"handwriting",zh:"手写（准确率有限）",en:"Handwriting (limited)"},
];

const isPdf=(f:File)=>f.type==="application/pdf"||/\.pdf$/i.test(f.name);
const baseName=(n:string)=>n.replace(/\.[^.]+$/,"")||"ocr";

export default function OcrWorkbench(){
 const{lang}=useLingxiLang();const c=C[lang]??C.en;
 const t=(zh:string,en:string)=>toolRuntimeText(lang,zh,en);
 const runtimeCopy=ocrCopy(lang),controller=useRef<AbortController|null>(null);
 const opened=useRef(false);
 useEffect(()=>{
  if(opened.current)return;
  opened.current=true;
  trackToolEvent("tool_open",toolId);
 },[]);
 useEffect(()=>()=>controller.current?.abort(),[]);
 const[files,setFiles]=useState<File[]>([]),[ocrLang,setOcrLang]=useState("chi_sim+eng"),
  [scene,setScene]=useState<OcrScene>("general"),
  [results,setResults]=useState<OcrResult[]>([]),[busy,setBusy]=useState(false),
  [stage,setStage]=useState(""),[error,setError]=useState(""),[copied,setCopied]=useState(""),
  [activeLine,setActiveLine]=useState<string>(""),[extraFiles,setExtraFiles]=useState<ToolResultFile[]>([]);

 useEffect(()=>()=>{results.forEach(r=>{if(r.previewUrl)URL.revokeObjectURL(r.previewUrl)})},[]); // eslint-disable-line react-hooks/exhaustive-deps

 const exports=useMemo<ToolResultFile[]>(()=>{
   const out:ToolResultFile[]=[];
   for(const r of results){
     const txt=new Blob([r.text],{type:"text/plain;charset=utf-8"});
     out.push({name:baseName(r.name)+".txt",blob:txt,mime:"text/plain",size:txt.size});
     const mdText=(r.tableMd?r.text+"\n\n"+r.tableMd:r.text);
     const md=new Blob([mdText],{type:"text/markdown;charset=utf-8"});
     out.push({name:baseName(r.name)+".md",blob:md,mime:"text/markdown",size:md.size});
   }
   if(results.length>1){
     const merged=new Blob([results.map(r=>`===== ${r.name} =====\n${r.text}`).join("\n\n")],{type:"text/plain;charset=utf-8"});
     out.push({name:"ocr-merged.txt",blob:merged,mime:"text/plain",size:merged.size});
   }
   return [...out,...extraFiles];
 },[results,extraFiles]);

 /** Build Word (+Excel when a table structure exists) once results settle. */
 useEffect(()=>{
   if(!results.length){setExtraFiles([]);return}
   let alive=true;
   void (async()=>{
     const built:ToolResultFile[]=[];
     try{
       const {buildEditableDocx}=await import("@/lib/tools/shared/docx-builder");
       for(const r of results){
         built.push(await buildEditableDocx(r.text.split(/\n={3,} Page \d+ ={3,}\n/),baseName(r.name)+".docx"));
       }
       if(results.length>1){
         built.push(await buildEditableDocx(results.map(r=>`${r.name}\n\n${r.text}`),"ocr-merged.docx"));
       }
     }catch{/* Word is an extra; TXT/MD above always work */}
     try{
       const withTokens=results.filter(r=>r.tokens.length>=4);
       if(withTokens.length){
         const {positionedTextPagesToXlsx}=await import("@/lib/tools/shared/pdf-to-xlsx");
         const xlsx=await positionedTextPagesToXlsx("ocr-table",withTokens.map(r=>({name:baseName(r.name).slice(0,28),tokens:r.tokens})));
         built.push({name:xlsx.name,blob:xlsx.blob,mime:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",size:xlsx.blob.size});
       }
     }catch{/* no stable table structure -> no misleading spreadsheet */}
     if(alive)setExtraFiles(built);
   })();
   return()=>{alive=false};
 },[results]);

 async function recognizeOne(worker:any,file:File,signal:AbortSignal):Promise<OcrResult>{
   if(isPdf(file)){
     const {openPdf,renderPdfPage,canvasToBlob}=await import("@/lib/tools/pdf-render-client");
     const pdf=await openPdf(file);
     try{
       const chunks:string[]=[],lines:OcrLine[]=[],tokens:OcrWordToken[]=[];
       let previewUrl="",width=0,height=0;
       for(let n=1;n<=pdf.numPages;n++){
         if(signal.aborted)throw new Error("OCR_CANCELLED");
         setStage(t(`识别 ${file.name} 第 ${n}/${pdf.numPages} 页`,`Recognizing ${file.name} page ${n}/${pdf.numPages}`));
         const rendered=await renderPdfPage(pdf,n,2);
         try{
           const blob=await canvasToBlob(rendered.canvas,"image/png",1);
           if(n===1){previewUrl=URL.createObjectURL(blob);width=rendered.canvas.width;height=rendered.canvas.height}
           const prep=await prepareOcrImage(blob,scene);
           const r=await worker.recognize(prep.blob,{},{text:true,blocks:true});
           const pageLines=extractOcrLines(r.data.blocks,n,prep.scaleBack);
           lines.push(...pageLines);
           tokens.push(...extractWordTokens(r.data.blocks,prep.scaleBack));
           chunks.push(`===== Page ${n} =====\n${pageLines.map(l=>l.text).join("\n")||cleanOcrText(r.data.text||"")}`);
         }finally{rendered.canvas.width=rendered.canvas.height=1}
       }
       const text=chunks.join("\n\n").trim();
       if(!text.replace(/===== Page \d+ =====/g,"").trim())throw new Error("OCR_EMPTY");
       return {name:file.name,text,lines,previewUrl,width,height,tableMd:linesToMarkdownTable(lines),
         fields:extractSceneFields(scene,text),tokens,pages:pdf.numPages};
     }finally{try{pdf.destroy?.()}catch{}}
   }
   const prep=await prepareOcrImage(file,scene);
   const r=await worker.recognize(prep.blob,{},{text:true,blocks:true});
   const lines=extractOcrLines(r.data.blocks,1,prep.scaleBack);
   const text=(lines.length?lines.map(l=>l.text).join("\n"):cleanOcrText(r.data.text||"")).trim();
   if(!text)throw new Error("OCR_EMPTY");
   return {name:file.name,text,lines,previewUrl:URL.createObjectURL(file),
     width:prep.width,height:prep.height,tableMd:linesToMarkdownTable(lines),
     fields:extractSceneFields(scene,text),tokens:extractWordTokens(r.data.blocks,prep.scaleBack),pages:1};
 }

 async function run(){
  if(!files.length||controller.current)return;
  const abort=new AbortController();controller.current=abort;
  const started=performance.now();
  trackToolEvent("process_started",toolId,{file_count:files.length});
  setBusy(true);setResults([]);setError("");setCopied("");setStage(runtimeCopy.loading);
  let worker:any=null;
  try{
   worker=await createOcrWorker(ocrLang,{signal:abort.signal,logger:m=>{if(m.status)setStage(`${m.status==='recognizing text'?runtimeCopy.recognizing:runtimeCopy.loading}${typeof m.progress==="number"?` · ${Math.round(m.progress*100)}%`:""}`)}});
   try{
     await worker.setParameters({
       tessedit_pageseg_mode:scenePsm(scene),
       preserve_interword_spaces:scene==="invoice"?"1":"0",
       user_defined_dpi:"300",
     });
   }catch{/* older runtime: defaults still work */}
   const out:OcrResult[]=[];
   for(let i=0;i<files.length;i++){
     setStage(`${i+1}/${files.length} · ${files[i].name}`);
     out.push(await recognizeOne(worker,files[i],abort.signal));
     setResults([...out]);
   }
   setStage(c.done);
   trackToolEvent("process_completed",toolId,{file_count:out.length,duration_ms:performance.now()-started});
  }catch(e){
   setError(abort.signal.aborted?runtimeCopy.cancelled:e instanceof Error&&e.message==='OCR_EMPTY'?runtimeCopy.empty:runtimeCopy.error);
   setStage("");
   if(!abort.signal.aborted)trackToolEvent("process_failed",toolId,{duration_ms:performance.now()-started});
  }
  finally{try{await worker?.terminate()}catch{}controller.current=null;setBusy(false)}
 }

 async function copy(name:string,text:string){
  try{await copyToolResult(text);setCopied(name);setTimeout(()=>setCopied(""),1600)}catch{}
 }

 function editResult(name:string,text:string){
   setResults(prev=>prev.map(r=>r.name===name?{...r,text}:r));
 }

 return <div className={styles.split}><div>
  <p className="mb-3 rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] px-4 py-3 text-sm leading-6 text-[var(--lx-muted)]">
   {t("免费额度：每个工具每账户每 IP 免费 1 次，管理员每天每工具免费 10 次；超出后购买工具包更划算。支持图片（JPG/PNG/WebP 等）与扫描版 PDF，单文件上限 30MB、最多 30 个，全部在浏览器本地识别，文件不上传。",
      "Free: 1 use per tool per account/IP (admins 10/day per tool); beyond that a ToolPass is better value. Images (JPG/PNG/WebP…) and scanned PDFs, up to 30MB each, 30 files, recognized locally in your browser — files are never uploaded.")}
  </p>
  <FileDropzone accept="image/*,application/pdf,.pdf" multiple maxFiles={30} maxSizeMB={30} files={files} onChange={rows=>{setFiles(rows);setResults([]);setStage('');setError('');if(rows.length)trackToolEvent("file_selected",toolId,{file_count:rows.length})}} disabled={busy} kind="image"/>
  <p className="mt-3 text-sm text-[var(--lx-faint)]">
   {t("整份扫描 PDF 也可直接放进来逐页识别；只需处理 PDF 时也可用「PDF OCR」工具。手写体请用「手写识别」工具，准确率更高。",
      "Scanned PDFs are recognized page by page here; the dedicated PDF OCR tool also works. For handwriting, the Handwriting OCR tool is more accurate.")}
   {" "}<a className="underline" href="/tools/pdf-ocr">PDF OCR</a>{" · "}
   <a className="underline" href="/tools/handwriting-ocr">{t("手写识别","Handwriting OCR")}</a>
  </p>
  </div><div className={`${styles.settings} space-y-4`}>
  <label className="block text-sm text-[var(--lx-muted)]">{c.language}
   <select disabled={busy} value={ocrLang} onChange={e=>setOcrLang(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2.5 text-[var(--lx-ink)] outline-none focus:border-[var(--lx-line-strong)]">
    <option value="chi_sim+eng"><ToolUiText text="简体中文 + English" /></option><option value="chi_tra+eng"><ToolUiText text="繁體中文 + English" /></option><option value="eng">English</option><option value="jpn+eng"><ToolUiText text="日本語 + English" /></option><option value="kor+eng">한국어 + English</option><option value="fra+eng">Français + English</option><option value="deu+eng">Deutsch + English</option><option value="spa+eng">Español + English</option>
    <option value="por+eng">Português + English</option><option value="ara+eng">العربية + English</option>
   </select>
  </label>
  <div>
   <p className="text-sm text-[var(--lx-muted)]">{t("场景模式（自动优化识别参数）","Scene mode (auto-tunes recognition)")}</p>
   <div className="mt-2 flex flex-wrap gap-2">
    {SCENES.map(s=><button key={s.id} type="button" disabled={busy} onClick={()=>setScene(s.id)}
      className={`rounded-full border px-3.5 py-1.5 text-sm ${scene===s.id?"border-[var(--lx-ink)] bg-[var(--lx-ink)] text-[var(--lx-bg)]":"border-[var(--lx-line)] text-[var(--lx-ink)]"}`}>
      {t(s.zh,s.en)}</button>)}
   </div>
   {scene==="handwriting"&&<p className="mt-2 text-sm text-[var(--lx-faint)]">{t("手写体识别准确率有限，工整手写效果较好；重要内容请逐行校对标红处。","Handwriting accuracy is limited; neat writing works best. Proofread the highlighted lines.")}</p>}
  </div>
  <div className="flex flex-wrap items-center gap-3">
   <button disabled={!files.length||busy} onClick={run} className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm font-medium text-[var(--lx-bg)] disabled:opacity-40">{busy?c.working:files.length>1?`${c.batch} · ${files.length}`:c.run}</button>
   {busy&&<button onClick={()=>controller.current?.abort()} className="rounded-xl border border-[var(--lx-line)] px-4 py-2.5 text-sm">{runtimeCopy.cancel}</button>}
   {stage&&<span role="status" aria-live="polite" className="text-sm text-[var(--lx-faint)]">{stage}</span>}
  </div>

  {results.map(r=><section key={r.name} className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-4">
   <div className="flex flex-wrap items-center justify-between gap-3">
    <div><p className="text-xs text-[var(--lx-faint)]">{c.result}{r.pages>1?` · ${r.pages} ${t("页","pages")}`:""}</p><div className="mt-1 text-sm font-medium text-[var(--lx-ink)]">{r.name}</div></div>
    <div className="flex flex-wrap gap-2">
     <button onClick={()=>void copy(r.name,r.text)} className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] px-4 py-2 text-sm text-[var(--lx-ink)]">{copied===r.name?c.copied:c.copy}</button>
     <button onClick={async()=>{await copy(r.name+"-translate",r.text);window.open("/tools/document-translate","_blank","noopener")}}
       className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] px-4 py-2 text-sm text-[var(--lx-ink)]">
       {t("复制并去翻译","Copy & translate")}</button>
    </div>
   </div>

   {!!r.fields.length&&<dl className="mt-3 grid gap-2 sm:grid-cols-2">
     {r.fields.map(([k,v])=><div key={k} className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] px-3 py-2 text-sm">
       <dt className="text-[var(--lx-faint)]">{k}</dt><dd className="mt-0.5 break-all text-[var(--lx-ink)]">{v}</dd></div>)}
   </dl>}

   {r.previewUrl&&r.width>0&&<div className="relative mt-3 overflow-hidden rounded-xl border border-[var(--lx-line)]">
     {/* eslint-disable-next-line @next/next/no-img-element */}
     <img src={r.previewUrl} alt={r.name} className="block w-full"/>
     {r.lines.filter(l=>l.bbox&&l.page===1).map((l,i)=>{
       const key=`${r.name}-${i}`,active=activeLine===key,low=l.confidence<60;
       return <button key={key} type="button" aria-label={l.text} onClick={()=>setActiveLine(active?"":key)}
         className="absolute"
         style={{
           left:`${(l.bbox!.x0/r.width)*100}%`,top:`${(l.bbox!.y0/r.height)*100}%`,
           width:`${((l.bbox!.x1-l.bbox!.x0)/r.width)*100}%`,height:`${((l.bbox!.y1-l.bbox!.y0)/r.height)*100}%`,
           border:active?"2px solid var(--lx-ink)":low?"1px solid var(--lx-danger)":"1px solid transparent",
           background:active?"rgba(255,200,0,.25)":low?"rgba(255,0,0,.08)":"transparent",
         }}/>;
     })}
   </div>}

   {!!r.lines.length&&<div className="mt-3 max-h-56 space-y-1 overflow-auto pr-1">
     {r.lines.map((l,i)=>{
       const key=`${r.name}-${i}`,low=l.confidence<60;
       return <button key={key} type="button" onClick={()=>setActiveLine(activeLine===key?"":key)}
         className={`block w-full rounded-lg px-2.5 py-1.5 text-left text-sm leading-6 ${activeLine===key?"bg-[var(--lx-soft)]":""} ${low?"text-[var(--lx-danger)]":"text-[var(--lx-ink)]"}`}>
         {r.pages>1&&<span className="mr-2 text-xs text-[var(--lx-faint)]">P{l.page}</span>}
         {l.text}
         <span className="ml-2 text-xs text-[var(--lx-faint)]">{l.confidence}%</span>
         {low&&<span className="ml-1 text-xs">{t("请校对","check")}</span>}
       </button>;
     })}
   </div>}

   <textarea value={r.text} onChange={e=>editResult(r.name,e.target.value)} rows={10}
     aria-label={t("识别文字，可直接编辑校对","Recognized text, editable")}
     className="mt-3 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] p-3 font-mono text-sm text-[var(--lx-ink)]"/>
   <p className="mt-2 text-xs text-[var(--lx-faint)]">
     {t("导出包含 TXT / Markdown / Word；检测到表格结构时附 Excel，批量时附合并文档，可在下方打包 ZIP。编辑后的文字会同步到导出文件。",
        "Exports include TXT / Markdown / Word, plus Excel when a table is detected and a merged document for batches; ZIP them below. Edits sync into exports.")}
   </p>
  </section>)}

  {!!exports.length&&<ResultPanel files={exports} messageZh={c.done} messageEn={c.done} sourceSlug={toolId}/>}
  {stage===c.done&&exports.length>0&&<ToolPassUpgradeLink afterResult/>}
  {error&&<p role="alert" className="rounded-xl border border-[var(--lx-danger)] bg-[var(--lx-panel)] p-4 text-sm text-[var(--lx-danger)]">{plainMessage(lang,error)}</p>}
 </div></div>;
}
