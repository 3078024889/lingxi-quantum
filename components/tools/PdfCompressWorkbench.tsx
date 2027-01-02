"use client";

import {useEffect,useRef,useState} from "react";
import {PDFDocument} from "pdf-lib";
import Link from "next/link";
import FileDropzone from "./FileDropzone";
import ResultFileActions from "./ResultFileActions";
import ToolPassUpgradeLink from "./ToolPassUpgradeLink";
import ContinueProcessing from "./ContinueProcessing";
import {pdfWorkspaceCopy as ui} from "./pdf-workspace-copy";
import {openPdf,renderPdfPage,canvasToBlob} from "@/lib/tools/pdf-render-client";
import {useLingxiLang,type LingxiLang} from "@/lib/lingxi-i18n";
import type {ToolResultFile} from "@/lib/tools/types";
import {plainText} from "@/lib/tools/plain-copy";
import {smallerFileResult} from "@/lib/tools/shared/compression-result";
import {rebuildCompressedPdf} from "@/lib/tools/shared/pdf-rebuild-compress";
import {claimToolStart,TOOL_PASS_ENFORCED,ToolAccessError,toolAccessMessage} from "@/lib/tools/commerce/tool-start-client";
import {consumeToolHandoff,createToolHandoff,readToolHandoff} from "@/lib/tools/workspace/handoff";
import {ensureToolExportAccess} from "@/lib/tools/commerce/export-access-client";
import {recordRecentToolResult} from "@/lib/tools/workspace/recent-tools";
import {ORIGINALS_VISIBLE} from "@/lib/tools/originals/catalog";
import {originalsCopy} from "@/lib/tools/originals/copy";
import styles from "./PdfWorkspace.module.css";

type C={light:string;recommended:string;strong:string;warning:string;compress:string;busy:string;cancel:string;done:string;error:string;before:string;after:string;change:string};
const D:Record<LingxiLang,C>={
 zh:{light:"轻度",recommended:"推荐",strong:"强力",warning:"此模式会把每一页重新生成成图片型 PDF，适合扫描件或图片较多的 PDF。可选择文字、矢量内容和部分交互元素不会被保留。",compress:"开始压缩",busy:"正在压缩…",cancel:"取消",done:"压缩完成，可以先查看体积变化再下载。",error:"压缩没有完成",before:"原文件",after:"压缩后",change:"变化"},
 en:{light:"Light",recommended:"Recommended",strong:"Strong",warning:"This mode rebuilds each page as an image-based PDF. It works best for scanned or image-heavy files. Selectable text, vector content and some interactive elements will not be preserved.",compress:"Compress PDF",busy:"Compressing…",cancel:"Cancel",done:"Compression finished. Review the size change before downloading.",error:"Compression did not finish",before:"Before",after:"After",change:"Change"},
 ja:{light:"軽度",recommended:"おすすめ",strong:"強力",warning:"各ページを画像ベースの PDF として再構築します。スキャンや画像中心の PDF に向いています。選択可能な文字やベクター、一部のインタラクティブ要素は保持されません。",compress:"PDF を圧縮",busy:"圧縮中…",cancel:"キャンセル",done:"圧縮が完了しました。サイズ変化を確認してからダウンロードできます。",error:"圧縮を完了できませんでした",before:"元サイズ",after:"圧縮後",change:"変化"},
 ko:{light:"가볍게",recommended:"권장",strong:"강하게",warning:"각 페이지를 이미지형 PDF로 다시 만듭니다. 스캔본이나 이미지가 많은 PDF에 적합합니다. 선택 가능한 텍스트, 벡터 콘텐츠 및 일부 상호작용 요소는 유지되지 않습니다.",compress:"PDF 압축",busy:"압축 중…",cancel:"취소",done:"압축이 완료되었습니다. 용량 변화를 확인한 뒤 다운로드하세요.",error:"압축을 완료하지 못했습니다",before:"원본",after:"압축 후",change:"변화"},
 fr:{light:"Légère",recommended:"Recommandée",strong:"Forte",warning:"Ce mode reconstruit chaque page comme un PDF basé sur des images. Il convient surtout aux scans et aux PDF riches en images. Le texte sélectionnable, les vecteurs et certains éléments interactifs ne seront pas conservés.",compress:"Compresser le PDF",busy:"Compression…",cancel:"Annuler",done:"Compression terminée. Vérifiez la taille avant de télécharger.",error:"La compression n’a pas abouti",before:"Avant",after:"Après",change:"Variation"},
 de:{light:"Leicht",recommended:"Empfohlen",strong:"Stark",warning:"Dieser Modus erstellt jede Seite als bildbasiertes PDF neu. Geeignet für Scans und bildreiche PDFs. Auswählbarer Text, Vektoren und einige interaktive Elemente bleiben nicht erhalten.",compress:"PDF komprimieren",busy:"Komprimierung…",cancel:"Abbrechen",done:"Komprimierung abgeschlossen. Größenänderung prüfen und herunterladen.",error:"Komprimierung konnte nicht abgeschlossen werden",before:"Vorher",after:"Nachher",change:"Änderung"},
 es:{light:"Ligera",recommended:"Recomendada",strong:"Fuerte",warning:"Este modo reconstruye cada página como PDF basado en imágenes. Es ideal para escaneos o archivos con muchas imágenes. El texto seleccionable, los vectores y algunos elementos interactivos no se conservarán.",compress:"Comprimir PDF",busy:"Comprimiendo…",cancel:"Cancelar",done:"Compresión terminada. Revisa el cambio de tamaño antes de descargar.",error:"No se pudo completar la compresión",before:"Antes",after:"Después",change:"Cambio"},
 pt:{light:"Leve",recommended:"Recomendada",strong:"Forte",warning:"Este modo reconstrói cada página como PDF baseado em imagens. Funciona melhor para digitalizações e PDFs com muitas imagens. Texto selecionável, vetores e alguns elementos interativos não serão preservados.",compress:"Comprimir PDF",busy:"Comprimindo…",cancel:"Cancelar",done:"Compressão concluída. Confira a mudança de tamanho antes de baixar.",error:"Não foi possível concluir a compressão",before:"Antes",after:"Depois",change:"Mudança"},
 ar:{light:"خفيف",recommended:"موصى به",strong:"قوي",warning:"يعيد هذا الوضع إنشاء كل صفحة كملف PDF قائم على الصور. يناسب الملفات الممسوحة أو الغنية بالصور. لن يتم الاحتفاظ بالنص القابل للتحديد أو العناصر المتجهية وبعض العناصر التفاعلية.",compress:"ضغط PDF",busy:"جارٍ الضغط…",cancel:"إلغاء",done:"اكتمل الضغط. راجع تغير الحجم ثم نزّل الملف.",error:"تعذر إكمال الضغط",before:"قبل",after:"بعد",change:"التغير"}
};


const retainedCopy:Record<LingxiLang,string>={
 zh:"压缩后体积没有减小，下载将保留原文件。",
 en:"The compressed file is not smaller. Your download keeps the original PDF.",
 ja:"ファイルが小さくならなかったため、元の PDF をダウンロードします。",
 ko:"파일 크기가 줄지 않아 원본 PDF를 다운로드합니다.",
 fr:"Le fichier compressé est aussi volumineux ou plus. Le téléchargement conserve le PDF d’origine.",
 de:"Die Datei wurde nicht kleiner. Beim Download erhalten Sie das Original-PDF.",
 es:"El tamaño no se redujo. La descarga conserva el PDF original.",
 pt:"O tamanho não diminuiu. O download mantém o PDF original.",
 ar:"لم ينخفض حجم الملف. سيحفظ التنزيل ملف PDF الأصلي."
};
type Mode="light"|"recommended"|"strong";
type PdfSlug="pdf-compress"|"compress-pdf";
const MODES=["light","recommended","strong"] as const;
const CONFIG={
 light:{scale:1.6,quality:.84,legacy:"high"},
 recommended:{scale:1.3,quality:.72,legacy:"balanced"},
 strong:{scale:1.05,quality:.58,legacy:"small"}
} as const;

async function compressPdf(file:File,mode:Mode,slug:PdfSlug,signal:AbortSignal,onProgress:(n:number,total:number)=>void){
 const cfg=CONFIG[mode];
 if(slug==="compress-pdf")return rebuildCompressedPdf(file,cfg.legacy,{signal,onProgress});
 const pdf=await openPdf(file);
 try{
  const out=await PDFDocument.create();
  for(let n=1;n<=pdf.numPages;n++){
   signal.throwIfAborted();
   onProgress(n,pdf.numPages);
   const {canvas}=await renderPdfPage(pdf,n,cfg.scale);
   try{
    signal.throwIfAborted();
    const jpg=await canvasToBlob(canvas,"image/jpeg",cfg.quality);
    const img=await out.embedJpg(await jpg.arrayBuffer());
    const {width,height}=(await pdf.getPage(n)).getViewport({scale:1});
    out.addPage([width,height]).drawImage(img,{x:0,y:0,width,height});
   }finally{
    canvas.width=1;
    canvas.height=1;
   }
  }
  signal.throwIfAborted();
  const bytes=await out.save({useObjectStreams:true});
  return smallerFileResult(file,new Blob([new Uint8Array(bytes)],{type:"application/pdf"}),`compressed-${file.name}`);
 }finally{
  await pdf.destroy();
 }
}

export default function PdfCompressWorkbench({slug="pdf-compress"}:{slug?:PdfSlug}){
 const {lang}=useLingxiLang();
 const c=D[lang];
 const [files,setFiles]=useState<File[]>([]);
 const [mode,setMode]=useState<Mode>("recommended");
 const [busy,setBusy]=useState(false);
 const [stage,setStage]=useState("");
 const [notice,setNotice]=useState("");
 const [result,setResult]=useState<{file:ToolResultFile;retainedOriginal:boolean}|null>(null);
 const [error,setError]=useState("");
 const [passRequired,setPassRequired]=useState(false);
 const [returnToInspector,setReturnToInspector]=useState<string|null>(null);
 const [handoffRetry,setHandoffRetry]=useState(false);
 const [handoffAttempt,setHandoffAttempt]=useState(0);
 const controller=useRef<AbortController|null>(null);
 const transferClaim=useRef<{token:string;requestId:string}|null>(null);
 const uploaded=useRef<File|null>(null);
 const processed=useRef<File|null>(null);
 const file=files[0];
 const maxSizeMB=200;
 const saveLabel=lang==="zh"?"下载文件":plainText(lang,"save");

 function clearResult(){
  setResult(null);
  setError("");
  setNotice("");
  setPassRequired(false);
  setHandoffRetry(false);
 }

 function accept(next:File[]){
  setReturnToInspector(null);
  uploaded.current=next[0]??null;
  processed.current=null;
  setFiles(next);
  clearResult();
 }

 useEffect(()=>()=>controller.current?.abort(),[]);
 const language=useRef(lang);
 language.current=lang;
 useEffect(()=>{
  if(slug!=="compress-pdf")return;
  const url=new URL(location.href);
  const token=url.searchParams.get("handoff");
  if(!token)return;
  let active=true;
  void readToolHandoff(token).then(async data=>{
   const incoming=data?.files[0];
   if(!active||uploaded.current)return;
   if(!incoming||incoming.size>maxSizeMB*1024*1024){
    setError(language.current==="zh"?"传递的文件已失效，请从交付检测仪重新发送。":"The file transfer expired. Send the file again from File Inspector.");
    return;
   }
   if(transferClaim.current?.token!==token)transferClaim.current={token,requestId:crypto.randomUUID()};
   await claimToolStart(slug,1,transferClaim.current.requestId);
   if(!active||uploaded.current)return;
   const received=await consumeToolHandoff(token);
   if(!active||uploaded.current)return;
   if(!received?.files.length)throw Error("HANDOFF_READ_FAILED");
   accept([received.files[0]]);
   if(ORIGINALS_VISIBLE&&received.sourceSlug==="originals-inspector")setReturnToInspector(received.inspectorRequestId||null);
   url.searchParams.delete("handoff");
   history.replaceState(history.state,"",url.pathname+url.search+url.hash);
  }).catch(error=>{
   if(active&&!uploaded.current){
    const code=error instanceof ToolAccessError?error.code:"TOOL_ACCESS_UNAVAILABLE";
    setError(toolAccessMessage(language.current,code));
    setPassRequired(["DAILY_TOOL_FREE_USED","TOOL_PASS_REQUIRED"].includes(code));
    setHandoffRetry(true);
   }
  });
  return()=>{active=false};
 },[slug,handoffAttempt]);

 async function run(){
  if(!file||controller.current)return;
  clearResult();
  setBusy(true);
  const job=new AbortController();
  controller.current=job;
  try{
   if(slug==="compress-pdf"&&TOOL_PASS_ENFORCED&&(uploaded.current!==file||processed.current===file)){
    await claimToolStart(slug);
    uploaded.current=file;
   }
   job.signal.throwIfAborted();
   processed.current=file;
   const output=await compressPdf(file,mode,slug,job.signal,(n,total)=>setStage(`${n}/${total}`));
   job.signal.throwIfAborted();
   const ready={name:output.name,blob:output.blob,mime:"application/pdf",size:output.blob.size};
   setResult({file:ready,retainedOriginal:output.retainedOriginal});
   if(slug==="compress-pdf")recordRecentToolResult(slug,[ready]);
  }catch(error){
   if(job.signal.aborted)setNotice(ui.cancelled[lang]);
   else if(error instanceof ToolAccessError){
    setError(toolAccessMessage(lang,error.code));
    setPassRequired(["DAILY_TOOL_FREE_USED","TOOL_PASS_REQUIRED"].includes(error.code));
   }else setError(c.error+" · "+plainText(lang,"fileError"));
  }finally{
   controller.current=null;
   setStage("");
   setBusy(false);
  }
 }

 function size(bytes:number){
  const unit=bytes<1024*1024?"KB":"MB";
  const divisor=unit==="KB"?1024:1024*1024;
  return new Intl.NumberFormat(lang,{maximumFractionDigits:2}).format(bytes/divisor)+" "+unit;
 }

 return <div className={styles.workbench} id="pdf-compression" data-tool-workbench>
  <section className={styles.panel} aria-labelledby="pdf-input-title">
   <div className={styles.panelHead}><h2 id="pdf-input-title">{ui.choose[lang]}</h2><span className={styles.badge}>{ui.local[lang]}</span></div>
   <FileDropzone accept="application/pdf,.pdf" files={files} onChange={accept} disabled={busy} kind="pdf" maxSizeMB={maxSizeMB}
    picker={{className:styles.dropzone,action:ui.choose[lang]}}/>
   {!file&&<p className={styles.inputNote}>{ui.waiting[lang]}</p>}
  </section>
  <section className={styles.panel} aria-labelledby="pdf-settings-title">
   <h2 id="pdf-settings-title">{ui.settings[lang]}</h2>
   <label className={styles.preset}>{ui.preset[lang]}
    <select value={file?mode:""} disabled={!file||busy} onChange={event=>{setMode(event.target.value as Mode);clearResult()}}>
     <option value="" disabled>{ui.waiting[lang]}</option>
     {MODES.map(value=><option value={value} key={value}>{c[value]}</option>)}
    </select>
   </label>
   <p className={styles.warning}>{c.warning}</p>
   <div className={styles.result}>
    <h3>{ui.result[lang]}</h3>
    <dl className={styles.metrics}>
     <div><dt>{c.before}</dt><dd data-original-bytes={file?.size}>{file?size(file.size):"—"}</dd></div>
     <div><dt>{c.after}</dt><dd data-result-bytes={result?.file.size}>{result?size(result.file.size):"—"}</dd></div>
     {result&&file.size>0&&<div><dt>{c.change}</dt><dd>{Math.round((1-result.file.size/file.size)*100)}%</dd></div>}
    </dl>
    <div className={styles.actions}>
     <button type="button" className={styles.primary} disabled={!file||busy} onClick={run}>{busy?c.busy:error?ui.retry[lang]:slug==="compress-pdf"&&lang==="en"?"Process now":c.compress}</button>
     {busy&&<button type="button" className={styles.button} onClick={()=>controller.current?.abort()}>{c.cancel}</button>}
    </div>
    {busy&&<p role="status">{c.busy}{stage&&` ${stage}`}</p>}
    {notice&&<p role="status">{notice}</p>}
    {error&&<p role="alert" className={styles.error}>{error}{passRequired&&<> · <Link href="/tools/pass">ToolPass</Link></>}</p>}
    {handoffRetry&&<button type="button" className={styles.button} onClick={()=>{clearResult();setHandoffAttempt(value=>value+1);}}>{lang==="zh"?"重试接收文件":"Retry file transfer"}</button>}
    {result?<div className={styles.delivery} key={result.file.name+"-"+mode}>
     <p role="status">{result.retainedOriginal?retainedCopy[lang]:c.done}</p>
     <ResultFileActions blob={result.file.blob} name={result.file.name} saveLabel={saveLabel}/>
     <ToolPassUpgradeLink afterResult href="/tools/pass#pass-plans"/>
    </div>:<button type="button" className={styles.button} disabled>{saveLabel}</button>}
   </div>
  </section>
  {slug==="compress-pdf"&&result&&<div className={styles.continue}><ContinueProcessing sourceSlug={slug} files={[result.file]}/>
   {returnToInspector&&<button className={styles.primary} type="button" onClick={async()=>{
    try{
     await ensureToolExportAccess(result.file.blob,result.file.name);
     const handoff=await createToolHandoff(slug,[result.file],{inspectorRequestId:returnToInspector});
     const limit=new URLSearchParams(location.search).get("maxMiB");
     location.assign("/tools/originals/inspector?"+new URLSearchParams({handoff,maxMiB:limit||"10",lang}));
    }catch{setError(lang==="zh"?"暂时无法将该结果交回复检。":"Could not send the result back for inspection.");}
   }}>{originalsCopy(lang,"返回交付检测仪复检")}</button>}
  </div>}
 </div>;
}
