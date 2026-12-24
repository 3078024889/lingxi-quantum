"use client";

import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import {getQpdfRuntime} from '@/lib/tools/shared/qpdf-runtime';
import {buildPdfBookmarks,extractPdfAttachment,readPdfStructure,type PdfAttachmentInfo} from '@/lib/tools/shared/pdf-structure';
import FileDropzone from "@/components/tools/FileDropzone";
import ResultPanel from "@/components/tools/ResultPanel";
import {useLingxiLang,type LingxiLang} from "@/lib/lingxi-i18n";
import type {ToolResultFile} from "@/lib/tools/types";

export type PdfStructureInfoMode="inspect"|"attachments"|"bookmarks";
type RunnerResult={ok:boolean;outputs:Record<string,Uint8Array>;stdout:string[];stderr:string[];warnings:string[];exitCode:number|null;durationMs:number};
type Runner={run:(o:{inputs:Record<string,Uint8Array|ArrayBuffer>;args:string[];outputs?:string[]})=>Promise<RunnerResult>;destroy:()=>Promise<void>|void};
async function getRunner(){return getQpdfRuntime()}
const asBytes=async(f:File)=>new Uint8Array(await f.arrayBuffer());
const asOwnedArrayBuffer=(bytes:Uint8Array):ArrayBuffer=>{
 const buffer=new ArrayBuffer(bytes.byteLength);
 new Uint8Array(buffer).set(bytes);
 return buffer;
};
const download=(name:string,bytes:Uint8Array):ToolResultFile=>({name,size:bytes.byteLength,mime:"application/pdf",blob:new Blob([asOwnedArrayBuffer(bytes)],{type:"application/pdf"})});

type Copy={local:string;run:string;working:string;invalid:string;inspectHint:string;attachHint:string;bookHint:string;pages:string;attachments:string;bookmarks:string;warnings:string;none:string;addFile:string;add:string;remove:string;refresh:string;ready:string;download:string;search:string;exportList:string;generate:string;generateHint:string;page:string;};
const C:Record<LingxiLang,Copy>={
zh:{local:"文件只在浏览器里处理，不上传。",run:"开始检查",working:"正在处理…",invalid:"这个 PDF 暂时无法处理，请换一个文件再试。",inspectHint:"查看页数、附件、书签和 PDF 检查信息，不修改文件。",attachHint:"查看 PDF 里的附件，也可以添加或移除附件。",bookHint:"查看 PDF 的书签层级和跳转页。",pages:"页数",attachments:"附件",bookmarks:"书签",warnings:"发现的信息",none:"没有",addFile:"选择要加入 PDF 的附件",add:"加入附件",remove:"移除附件",refresh:"重新读取",ready:"完成。"},
en:{local:"Files stay in your browser and are not uploaded.",run:"Inspect PDF",working:"Working…",invalid:"This PDF could not be processed. Try another file.",inspectHint:"Check page count, attachments, bookmarks and PDF inspection details without changing the PDF.",attachHint:"View embedded attachments, add a file, or remove an attachment.",bookHint:"View the PDF bookmark tree and destination pages.",pages:"Pages",attachments:"Attachments",bookmarks:"Bookmarks",warnings:"Details",none:"None",addFile:"Choose a file to attach",add:"Add attachment",remove:"Remove attachment",refresh:"Refresh",ready:"Done."},
ja:{local:"ファイルはブラウザ内だけで処理され、アップロードされません。",run:"PDFを確認",working:"処理中…",invalid:"このPDFは処理できませんでした。",inspectHint:"ページ数、添付ファイル、しおり、PDFの確認情報を表示します。",attachHint:"PDF内の添付ファイルを確認し、追加または削除できます。",bookHint:"PDFのしおり階層と移動先ページを確認します。",pages:"ページ数",attachments:"添付",bookmarks:"しおり",warnings:"情報",none:"なし",addFile:"添付するファイルを選択",add:"添付を追加",remove:"添付を削除",refresh:"再読み込み",ready:"完了。"},
ko:{local:"파일은 브라우저 안에서만 처리되며 업로드되지 않습니다.",run:"PDF 확인",working:"처리 중…",invalid:"이 PDF를 처리할 수 없습니다.",inspectHint:"페이지 수, 첨부 파일, 북마크와 PDF 검사 정보를 확인합니다.",attachHint:"PDF 첨부 파일을 확인하고 추가하거나 제거합니다.",bookHint:"PDF 북마크 구조와 이동 페이지를 확인합니다.",pages:"페이지",attachments:"첨부 파일",bookmarks:"북마크",warnings:"정보",none:"없음",addFile:"첨부할 파일 선택",add:"첨부 추가",remove:"첨부 삭제",refresh:"새로 읽기",ready:"완료."},
fr:{local:"Les fichiers restent dans votre navigateur, sans envoi.",run:"Inspecter le PDF",working:"Traitement…",invalid:"Ce PDF n’a pas pu être traité.",inspectHint:"Vérifie le nombre de pages, les pièces jointes, les signets et les informations du PDF.",attachHint:"Affichez, ajoutez ou supprimez les pièces jointes intégrées.",bookHint:"Affichez l’arborescence des signets et leurs pages de destination.",pages:"Pages",attachments:"Pièces jointes",bookmarks:"Signets",warnings:"Informations",none:"Aucun",addFile:"Choisir un fichier à joindre",add:"Ajouter",remove:"Supprimer",refresh:"Actualiser",ready:"Terminé."},
de:{local:"Dateien bleiben im Browser und werden nicht hochgeladen.",run:"PDF prüfen",working:"Wird verarbeitet…",invalid:"Dieses PDF konnte nicht verarbeitet werden.",inspectHint:"Zeigt Seitenzahl, Anhänge, Lesezeichen und PDF-Prüfinformationen.",attachHint:"PDF-Anhänge anzeigen, hinzufügen oder entfernen.",bookHint:"Lesezeichenstruktur und Zielseiten anzeigen.",pages:"Seiten",attachments:"Anhänge",bookmarks:"Lesezeichen",warnings:"Informationen",none:"Keine",addFile:"Datei zum Anhängen wählen",add:"Anhang hinzufügen",remove:"Anhang entfernen",refresh:"Neu laden",ready:"Fertig."},
es:{local:"Los archivos permanecen en tu navegador, sin subirse.",run:"Revisar PDF",working:"Procesando…",invalid:"No se pudo procesar este PDF.",inspectHint:"Consulta páginas, adjuntos, marcadores e información de inspección del PDF.",attachHint:"Consulta, añade o elimina archivos adjuntos del PDF.",bookHint:"Consulta el árbol de marcadores y sus páginas de destino.",pages:"Páginas",attachments:"Adjuntos",bookmarks:"Marcadores",warnings:"Información",none:"Ninguno",addFile:"Elegir archivo para adjuntar",add:"Añadir adjunto",remove:"Eliminar adjunto",refresh:"Actualizar",ready:"Listo."},
pt:{local:"Os ficheiros ficam no navegador, sem envio.",run:"Verificar PDF",working:"A processar…",invalid:"Não foi possível processar este PDF.",inspectHint:"Veja páginas, anexos, marcadores e informações de inspeção do PDF.",attachHint:"Veja, adicione ou remova anexos incorporados no PDF.",bookHint:"Veja a árvore de marcadores e as páginas de destino.",pages:"Páginas",attachments:"Anexos",bookmarks:"Marcadores",warnings:"Informações",none:"Nenhum",addFile:"Escolher ficheiro para anexar",add:"Adicionar anexo",remove:"Remover anexo",refresh:"Atualizar",ready:"Concluído."},
ar:{local:"تبقى الملفات داخل متصفحك ولا تُرفع.",run:"فحص PDF",working:"جارٍ العمل…",invalid:"تعذر معالجة ملف PDF هذا.",inspectHint:"اعرض عدد الصفحات والمرفقات والإشارات المرجعية ومعلومات فحص qpdf.",attachHint:"اعرض المرفقات داخل PDF وأضف ملفات أو احذفها.",bookHint:"اعرض شجرة الإشارات المرجعية وصفحات الوجهة.",pages:"الصفحات",attachments:"المرفقات",bookmarks:"الإشارات المرجعية",warnings:"المعلومات",none:"لا يوجد",addFile:"اختر ملفًا لإرفاقه",add:"إضافة مرفق",remove:"حذف المرفق",refresh:"تحديث",ready:"تم.",download:"下载附件",search:"搜索书签",exportList:"导出目录清单",generate:"生成书签并下载新 PDF",generateHint:"没有书签或想重做目录时，逐行粘贴「标题 页码」，行首空格表示下级，例如：\n第一章 1\n  第一节 3",page:"页",download:"Download",search:"Search bookmarks",exportList:"Export contents list",generate:"Generate bookmarks and download new PDF",generateHint:"No bookmarks, or redoing the contents? Paste one “Title page” per line; leading spaces make sub-items, e.g.\nChapter 1 1\n  Section 1 3",page:"p.",download:"ダウンロード",search:"しおりを検索",exportList:"目次を書き出す",generate:"しおりを生成して新しいPDFをダウンロード",generateHint:"しおりがない／作り直す場合は「タイトル ページ」を1行ずつ貼り付け。行頭の空白で下位項目になります。例：\n第1章 1\n  第1節 3",page:"ページ",download:"내려받기",search:"북마크 검색",exportList:"목차 내보내기",generate:"북마크 만들고 새 PDF 내려받기",generateHint:"북마크가 없거나 목차를 다시 만들려면 ‘제목 페이지’를 줄마다 붙여넣으세요. 앞 공백은 하위 항목입니다. 예:\n1장 1\n  1절 3",page:"쪽",download:"Télécharger",search:"Rechercher un signet",exportList:"Exporter le sommaire",generate:"Générer les signets et télécharger le nouveau PDF",generateHint:"Aucun signet, ou sommaire à refaire ? Collez une ligne « Titre page » par entrée ; les espaces en début de ligne créent des sous-entrées, ex.\nChapitre 1 1\n  Section 1 3",page:"p.",download:"Herunterladen",search:"Lesezeichen suchen",exportList:"Inhaltsverzeichnis exportieren",generate:"Lesezeichen erzeugen und neues PDF herunterladen",generateHint:"Keine Lesezeichen oder neues Verzeichnis? Eine Zeile „Titel Seite“ pro Eintrag einfügen; führende Leerzeichen ergeben Unterpunkte, z. B.\nKapitel 1 1\n  Abschnitt 1 3",page:"S.",download:"Descargar",search:"Buscar marcador",exportList:"Exportar índice",generate:"Generar marcadores y descargar el nuevo PDF",generateHint:"¿Sin marcadores o rehaciendo el índice? Pega una línea «Título página» por entrada; los espacios iniciales crean subentradas, ej.\nCapítulo 1 1\n  Sección 1 3",page:"pág.",download:"Baixar",search:"Pesquisar marcador",exportList:"Exportar índice",generate:"Gerar marcadores e baixar o novo PDF",generateHint:"Sem marcadores ou a refazer o índice? Cole uma linha «Título página» por entrada; espaços no início criam subentradas, ex.\nCapítulo 1 1\n  Secção 1 3",page:"pág.",download:"تنزيل",search:"ابحث في الإشارات",exportList:"تصدير قائمة المحتويات",generate:"إنشاء الإشارات وتنزيل PDF الجديد",generateHint:"لا توجد إشارات أو تريد إعادة بناء المحتويات؟ الصق سطراً «العنوان الصفحة» لكل عنصر؛ المسافات في أول السطر تصنع عناصر فرعية، مثال:\nالفصل 1 1\n  القسم 1 3",page:"ص."}
};
function countOutlines(x:any):number{if(!Array.isArray(x))return 0;return x.reduce((n,v)=>n+1+countOutlines(v?.kids),0)}
function flattenOutlines(x:any[],depth=0,out:{title:string;page:string;depth:number}[]=[]){for(const v of x||[]){out.push({title:String(v?.title||"—"),page:String(v?.destpageposfrom1??v?.page??"—"),depth});if(Array.isArray(v?.kids))flattenOutlines(v.kids,depth+1,out)}return out}
const EXTRA:Record<LingxiLang,{meta:string;size:string;form:string;report:string;healthy:string;next:string}>={
zh:{meta:"文件信息",size:"页面尺寸",form:"可填写字段",report:"下载检查报告",healthy:"结构正常，可以放心使用。",next:"下一步"},
en:{meta:"File details",size:"Page sizes",form:"Fillable fields",report:"Download report",healthy:"Structure looks healthy.",next:"Next steps"},
ja:{meta:"ファイル情報",size:"ページサイズ",form:"入力欄",report:"レポートを保存",healthy:"構造は正常です。",next:"次へ"},
ko:{meta:"파일 정보",size:"페이지 크기",form:"입력 필드",report:"보고서 다운로드",healthy:"구조가 정상입니다.",next:"다음 단계"},
fr:{meta:"Détails du fichier",size:"Tailles de page",form:"Champs à remplir",report:"Télécharger le rapport",healthy:"Structure saine.",next:"Ensuite"},
de:{meta:"Dateidetails",size:"Seitengrößen",form:"Ausfüllbare Felder",report:"Bericht herunterladen",healthy:"Struktur ist in Ordnung.",next:"Nächste Schritte"},
es:{meta:"Detalles del archivo",size:"Tamaños de página",form:"Campos rellenables",report:"Descargar informe",healthy:"La estructura está bien.",next:"Siguiente paso"},
pt:{meta:"Detalhes do ficheiro",size:"Tamanhos de página",form:"Campos preenchíveis",report:"Baixar relatório",healthy:"Estrutura saudável.",next:"A seguir"},
ar:{meta:"تفاصيل الملف",size:"أحجام الصفحات",form:"حقول قابلة للتعبئة",report:"تنزيل التقرير",healthy:"البنية سليمة.",next:"الخطوة التالية"}};
function countOutlines(x:any):number{if(!Array.isArray(x))return 0;return x.reduce((n,v)=>n+1+countOutlines(v?.kids),0)}
function flattenOutlines(x:any[],depth=0,out:{title:string;page:string;depth:number}[]=[]){for(const v of x||[]){out.push({title:String(v?.title||"—"),page:String(v?.destpageposfrom1??v?.page??"—"),depth});if(Array.isArray(v?.kids))flattenOutlines(v.kids,depth+1,out)}return out}
export default function PdfStructureInfoWorkbench({mode}:{mode:PdfStructureInfoMode}){
 const {lang}=useLingxiLang(),t=C[lang];const[files,setFiles]=useState<File[]>([]);const[file]=files;const[busy,setBusy]=useState(false);const[error,setError]=useState("");const[summary,setSummary]=useState<any>(null);const[result,setResult]=useState<ToolResultFile[]>([]);const[extra,setExtra]=useState<File[]>([]);const[query,setQuery]=useState("");const[toc,setToc]=useState("");
 const ready=!!file&&!busy;
 const autoRef=useRef("");
 useEffect(()=>{if(mode!=="inspect"||!file||busy)return;const key=file.name+file.size+file.lastModified;if(autoRef.current===key)return;autoRef.current=key;void inspect();});
 async function readSummary(input:File){const data=await readPdfStructure(await asBytes(input));return {...data,outlineRows:flattenOutlines(data.outlines)}}
 async function inspect(){if(!file)return;setBusy(true);setError("");setResult([]);try{setSummary(await readSummary(file))}catch(e){console.error(e);setError(t.invalid)}finally{setBusy(false)}}
 async function updateAttachment(remove:boolean,attachmentKey=""){
  if(!file||(remove?!attachmentKey:!extra.length)||busy)return;setBusy(true);setError("");setResult([]);
  try{
   const q=await getRunner();
   let current=await asBytes(file);
   if(remove){
    const r=await q.run({inputs:{"input.pdf":current},args:["input.pdf",`--remove-attachment=${attachmentKey}`,"output.pdf"],outputs:["output.pdf"]});
    if(!r.ok||!r.outputs["output.pdf"]?.length)throw Error('PDF_ATTACHMENT_UPDATE_FAILED');
    current=r.outputs["output.pdf"];
   }else{
    // Add files one by one; same-name attachments are renamed (name-2.ext)
    // instead of silently overwriting the existing one.
    const taken=new Set<string>(summary?.attachments||[]);
    for(const item of extra){
     let key=item.name;
     if(taken.has(key)){
      const dot=key.lastIndexOf("."),stem=dot>0?key.slice(0,dot):key,ext=dot>0?key.slice(dot):"";
      let n=2;while(taken.has(`${stem}-${n}${ext}`))n++;
      key=`${stem}-${n}${ext}`;
     }
     taken.add(key);
     const r=await q.run({inputs:{"input.pdf":current,"attachment.bin":await asBytes(item)},args:["input.pdf","--add-attachment","attachment.bin","--filename="+key,"--key="+key,"--","output.pdf"],outputs:["output.pdf"]});
     if(!r.ok||!r.outputs["output.pdf"]?.length)throw Error('PDF_ATTACHMENT_UPDATE_FAILED');
     current=r.outputs["output.pdf"];
    }
   }
   const updated=new File([asOwnedArrayBuffer(current)],file.name,{type:'application/pdf'});
   const nextSummary=await readSummary(updated);
   setFiles([updated]);setSummary(nextSummary);setResult([download(file.name.replace(/\.pdf$/i,"")+(remove?"-attachments-updated.pdf":"-with-attachment.pdf"),current)]);
   if(!remove)setExtra([]);
  }catch(e){console.error(e);setError(t.invalid)}finally{setBusy(false)}
 }
 async function downloadAttachment(info:PdfAttachmentInfo){
  if(!file||busy)return;setBusy(true);setError("");
  try{
   const bytes=await extractPdfAttachment(await asBytes(file),info.key);
   const blob=new Blob([asOwnedArrayBuffer(bytes)],{type:info.mime||"application/octet-stream"});
   const url=URL.createObjectURL(blob);const link=document.createElement("a");
   link.href=url;link.download=info.name||info.key;link.click();
   setTimeout(()=>URL.revokeObjectURL(url),4000);
  }catch(e){console.error(e);setError(t.invalid)}finally{setBusy(false)}
 }
 async function generateBookmarks(){
  if(!file||busy)return;
  const entries=toc.split(/\r?\n/).map(line=>{
   const match=line.match(/^(\s*)(.+?)\s+(\d+)\s*$/);
   return match?{title:match[2],page:Number(match[3]),depth:Math.floor(match[1].replace(/\t/g,"  ").length/2)}:null;
  }).filter(Boolean) as {title:string;page:number;depth:number}[];
  if(!entries.length){setError(t.generateHint);return}
  setBusy(true);setError("");setResult([]);
  try{
   const bytes=await buildPdfBookmarks(await asBytes(file),entries);
   // Self-check before offering the download: the outline must re-read
   // with exactly as many bookmarks as the user listed.
   const check=await readPdfStructure(bytes);
   if(countOutlines(check.outlines)!==entries.length)throw Error('PDF_BOOKMARK_VERIFY_FAILED');
   const updated=new File([asOwnedArrayBuffer(bytes)],file.name,{type:'application/pdf'});
   setFiles([updated]);setSummary(await readSummary(updated));
   setResult([download(file.name.replace(/\.pdf$/i,"")+"-bookmarks.pdf",bytes)]);
  }catch(e){console.error(e);setError(t.invalid)}finally{setBusy(false)}
 }
 function exportOutline(){
  if(!summary?.outlineRows?.length)return;
  const lines=summary.outlineRows.map((r:any)=>`${"  ".repeat(r.depth)}- ${r.title} · ${t.page} ${r.page}`);
  const blob=new Blob([lines.join("\n")],{type:"text/plain;charset=utf-8"});
  setResult([{name:(file?.name.replace(/\.pdf$/i,"")||"pdf")+"-bookmarks.txt",size:blob.size,mime:"text/plain",blob}]);
 }
 const hint=mode==="inspect"?t.inspectHint:mode==="attachments"?t.attachHint:t.bookHint;
 return <div className="space-y-4"><p className="text-sm text-[var(--lx-muted)]">{t.local}</p><FileDropzone accept="application/pdf,.pdf" maxFiles={1} maxSizeMB={100} files={files} onChange={n=>{const next=n.slice(0,1);setFiles(next);setSummary(null);setResult([]);setExtra([]);setError("");setQuery("");if(next[0]){setBusy(true);readSummary(next[0]).then(setSummary).catch(e=>{console.error(e);setError(t.invalid)}).finally(()=>setBusy(false))}}} disabled={busy} kind="pdf"/><p className="rounded-xl border border-[var(--lx-line)] p-4 text-sm text-[var(--lx-muted)]">{hint}</p>{ready&&<button type="button" onClick={inspect} className="rounded-xl bg-[var(--lx-ink)] px-5 py-3 text-sm font-medium text-[var(--lx-bg)]">{busy?t.working:(summary?t.refresh:t.run)}</button>}{busy&&<p className="text-sm text-[var(--lx-muted)]">{t.working}</p>}{error&&<p role="alert" className="text-sm text-[var(--lx-danger)]">{error}</p>}
 {summary&&mode==="inspect"&&<div className="grid gap-3 md:grid-cols-3"><div className="rounded-xl border border-[var(--lx-line)] p-4"><b>{t.pages}</b><div className="mt-2 text-2xl">{summary.pages}</div></div><div className="rounded-xl border border-[var(--lx-line)] p-4"><b>{t.attachments}</b><div className="mt-2 text-2xl">{summary.attachments.length}</div></div><div className="rounded-xl border border-[var(--lx-line)] p-4"><b>{t.bookmarks}</b><div className="mt-2 text-2xl">{countOutlines(summary.outlines)}</div></div><div className="md:col-span-3 rounded-xl border border-[var(--lx-line)] p-4"><b>{t.warnings}</b><pre className="mt-2 whitespace-pre-wrap text-xs text-[var(--lx-muted)]">{summary.warnings.length?summary.warnings.join("\n"):t.none}</pre></div>
 <div className="md:col-span-3 rounded-xl border border-[var(--lx-line)] p-4 text-sm"><b>{EXTRA[lang].meta}</b>
  <dl className="mt-2 grid gap-1 text-[var(--lx-muted)] sm:grid-cols-2">
   {summary.title&&<div>Title: {summary.title}</div>}{summary.author&&<div>Author: {summary.author}</div>}
   {summary.creator&&<div>Creator: {summary.creator}</div>}{summary.producer&&<div>Producer: {summary.producer}</div>}
   {summary.created&&<div>Created: {summary.created.slice(0,10)}</div>}{summary.modified&&<div>Modified: {summary.modified.slice(0,10)}</div>}
   <div>{EXTRA[lang].size}: {(summary.pageSizes||[]).map((x:any)=>`${x.width}×${x.height}pt`).join(" · ")||t.none}</div>
   <div>{EXTRA[lang].form}: {summary.formFields??0}</div>
   {file&&<div>{(file.size/1024/1024).toFixed(2)} MB</div>}
  </dl>
  <div className="mt-3 flex flex-wrap gap-3">
   <button type="button" className="min-h-11 rounded-xl border border-[var(--lx-line)] px-4 py-2" onClick={()=>{
    const lines=[file?.name||"PDF",`${t.pages}: ${summary.pages}`,`${t.attachments}: ${summary.attachments.length}`,`${t.bookmarks}: ${countOutlines(summary.outlines)}`,
     summary.title&&`Title: ${summary.title}`,summary.author&&`Author: ${summary.author}`,
     `${EXTRA[lang].size}: ${(summary.pageSizes||[]).map((x:any)=>x.width+"x"+x.height+"pt").join(", ")}`,
     `${EXTRA[lang].form}: ${summary.formFields??0}`,
     ...summary.outlineRows.map((r:any)=>"  ".repeat(r.depth)+`- ${r.title} (p.${r.page})`)].filter(Boolean).join("\n");
    const blob=new Blob([lines],{type:"text/plain;charset=utf-8"});
    setResult([{name:(file?.name||"pdf").replace(/\.pdf$/i,"")+"-inspect.txt",blob,mime:"text/plain",size:blob.size}]);
   }}>{EXTRA[lang].report}</button>
  </div>
  <p className="mt-3 text-[var(--lx-muted)]">{EXTRA[lang].next}：
   <Link href="/tools/pdf-to-text" className="underline underline-offset-2">PDF→TXT</Link>{" · "}
   <Link href="/tools/pdf-search" className="underline underline-offset-2">PDF Search</Link>{" · "}
   <Link href="/tools/pdf-compress" className="underline underline-offset-2">Compress</Link>{" · "}
   <Link href="/tools/pdf-remove-metadata" className="underline underline-offset-2">Remove metadata</Link>
  </p>
 </div></div>}
 {mode==="inspect"&&summary&&summary.outlineRows.length>0&&<div className="rounded-xl border border-[var(--lx-line)] p-4"><b>{t.bookmarks}</b><div className="mt-3 space-y-1 text-sm">{summary.outlineRows.length?summary.outlineRows.map((r:any,i:number)=><div key={i} style={{paddingInlineStart:`${r.depth*16}px`}}>{r.title} <span className="text-[var(--lx-muted)]">· {r.page}</span></div>):<span className="text-[var(--lx-muted)]">{t.none}</span>}</div></div>}
 {mode==="attachments"&&<div className="space-y-3"><div className="rounded-xl border border-[var(--lx-line)] p-4"><b>{t.attachments}</b><div className="mt-2 text-sm text-[var(--lx-muted)]">{summary?.attachmentDetails?.length?<ul className="space-y-2">{summary.attachmentDetails.map((info:PdfAttachmentInfo)=><li key={info.key} className="flex flex-wrap items-center justify-between gap-3"><span className="min-w-0 break-all">{info.name}{info.size!=null?` · ${info.size<1024?info.size+" B":info.size<1048576?(info.size/1024).toFixed(1)+" KB":(info.size/1048576).toFixed(1)+" MB"}`:""}{info.description?` · ${info.description}`:""}</span><span className="flex gap-2"><button type="button" disabled={busy} aria-label={`${t.download}: ${info.name}`} onClick={()=>void downloadAttachment(info)} className="min-h-11 rounded-xl border border-[var(--lx-line)] px-4 py-2 text-sm disabled:opacity-50">{t.download}</button><button type="button" disabled={busy} aria-label={`${t.remove}: ${info.name}`} onClick={()=>void updateAttachment(true,info.key)} className="min-h-11 rounded-xl border border-[var(--lx-line)] px-4 py-2 text-sm disabled:opacity-50">{t.remove}</button></span></li>)}</ul>:t.none}</div></div><label className="block text-sm">{t.addFile}<input type="file" multiple disabled={busy} onChange={e=>setExtra(Array.from(e.target.files||[]))} className="mt-2 block w-full"/></label>{extra.length>0&&<p className="text-sm text-[var(--lx-muted)]">{extra.map(item=>item.name).join("、")}</p>}<button type="button" disabled={!file||!extra.length||busy} onClick={()=>void updateAttachment(false)} className="min-h-11 rounded-xl border border-[var(--lx-line)] px-4 py-2 text-sm disabled:opacity-50">{t.add}</button></div>}
 {mode==="bookmarks"&&<div className="space-y-3"><div className="rounded-xl border border-[var(--lx-line)] p-4"><div className="flex flex-wrap items-center justify-between gap-3"><b>{t.bookmarks}{summary?` · ${countOutlines(summary.outlines)}`:""}</b>{!!summary?.outlineRows?.length&&<button type="button" disabled={busy} onClick={exportOutline} className="min-h-11 rounded-xl border border-[var(--lx-line)] px-4 py-2 text-sm disabled:opacity-50">{t.exportList}</button>}</div>{!!summary?.outlineRows?.length&&<input value={query} onChange={e=>setQuery(e.target.value)} placeholder={t.search} aria-label={t.search} className="mt-3 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-3 text-sm"/>}<div className="mt-3 space-y-1 text-sm">{summary?.outlineRows?.length?summary.outlineRows.filter((r:any)=>!query||r.title.toLowerCase().includes(query.toLowerCase())).map((r:any,i:number)=><div key={i} style={{paddingInlineStart:`${r.depth*16}px`}}>{r.title} <span className="text-[var(--lx-muted)]">· {t.page} {r.page}</span></div>):<span className="text-[var(--lx-muted)]">{t.none}</span>}</div></div><div className="rounded-xl border border-[var(--lx-line)] p-4"><p className="whitespace-pre-wrap text-sm text-[var(--lx-muted)]">{t.generateHint}</p><textarea value={toc} onChange={e=>setToc(e.target.value)} rows={6} disabled={busy||!file} className="mt-3 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-3 text-sm" placeholder={"第一章 1\n  第一节 3"}/><button type="button" disabled={!file||!toc.trim()||busy} onClick={()=>void generateBookmarks()} className="mt-3 min-h-11 rounded-xl bg-[var(--lx-ink)] px-5 py-3 text-sm font-medium text-[var(--lx-bg)] disabled:opacity-50">{t.generate}</button></div></div>}
 {result.length>0&&<ResultPanel sourceSlug={`pdf-${mode}`} files={result} messageZh="处理完成，可直接下载。" messageEn="Done. Your PDF is ready to download."/>}</div>
}
