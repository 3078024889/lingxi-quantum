"use client";
import {useEffect,useRef,useState} from 'react';
import {PDFDocument} from 'pdf-lib';
import {useIncomingToolFiles} from '@/lib/tools/workspace/use-incoming-tool-files';
import {useLingxiLang,type LingxiLang} from '@/lib/lingxi-i18n';
import {openPdf,renderPdfPage} from '@/lib/tools/pdf-render-client';
import {createPdfPreviewPool} from '@/lib/tools/shared/pdf-preview-pool';
import {buildWorkspacePdfs,moveWorkspacePage,PDF_WORKSPACE_MAX_PAGES,PDF_WORKSPACE_PREVIEW_PAGES,type WorkspacePage} from '@/lib/tools/shared/pdf-workspace';
import {claimToolStart,toolAccessMessage,ToolAccessError} from '@/lib/tools/commerce/tool-start-client';
import type {ToolResultFile} from '@/lib/tools/types';
import FileDropzone from './FileDropzone';
import ResultPanel from './ResultPanel';

const previewDocuments=createPdfPreviewPool(openPdf);
type Copy={hint:string;pages:string;undo:string;redo:string;separate:string;prev:string;next:string;browse:string;range:string;pageUnit:string;orig:string;pos:string;drag:string;earlier:string;later:string;rotate:string;del:string;dup:string;rotateAll:string;reverse:string;create:string;working:string;done:string;fail:string;readFail:string;encrypted:string;badFile:string};
const C:Record<LingxiLang,Copy>={
zh:{"hint": "一次选择多个 PDF 即可合并，之后还能继续追加。按住页面上的拖动按钮排序，也可以用前后移动按钮。", "pages": "页", "undo": "撤销", "redo": "重做", "separate": "每页分别保存", "prev": "上一组", "next": "下一组", "browse": "浏览 PDF 页面", "range": "显示的页面范围", "pageUnit": "页", "orig": "原页码", "pos": "当前位置", "drag": "拖动排序", "earlier": "向前移动", "later": "向后移动", "rotate": "旋转页面", "del": "删除", "dup": "复制", "rotateAll": "全部旋转 90°", "reverse": "反转顺序", "create": "生成整理后的 PDF", "working": "正在生成…", "done": "页面已整理完成，可保存或继续处理。", "fail": "处理没有完成，原文件未修改。请检查文件后重试。", "readFail": "无法读取这批 PDF。请检查文件，最多可整理 {max} 页、共 400MB。", "encrypted": "「{name}」有密码保护，无法直接整理。请先用 PDF 解锁工具去掉密码，再回来整理。", "badFile": "「{name}」无法读取，可能已损坏或不是 PDF。其余文件未受影响，请换一个文件重试。"},
en:{"hint": "Choose several PDFs to merge them; you can keep adding more. Drag page handles to reorder, or use the move buttons.", "pages": "pages", "undo": "Undo", "redo": "Redo", "separate": "Save each page separately", "prev": "Previous", "next": "Next", "browse": "Browse PDF pages", "range": "Displayed page range", "pageUnit": "pages", "orig": "Original page", "pos": "Position", "drag": "Drag to reorder", "earlier": "Move earlier", "later": "Move later", "rotate": "Rotate page", "del": "Delete", "dup": "Duplicate", "rotateAll": "Rotate all 90°", "reverse": "Reverse order", "create": "Create organized PDF", "working": "Preparing…", "done": "Your pages are organized. Save or continue processing.", "fail": "Processing did not finish. Your original files are unchanged; check them and retry.", "readFail": "Cannot read these PDFs. Use up to {max} pages and 400 MB total.", "encrypted": "“{name}” is password-protected and cannot be organized directly. Unlock it with the PDF unlock tool first, then come back.", "badFile": "“{name}” could not be read; it may be damaged or not a PDF. Your other files are unaffected — try a different file."},
ja:{"hint": "PDFを複数選ぶと結合でき、後から追加もできます。ドラッグボタンで並べ替えるか、前後ボタンを使ってください。", "pages": "ページ", "undo": "元に戻す", "redo": "やり直す", "separate": "ページごとに保存", "prev": "前へ", "next": "次へ", "browse": "PDFページを見る", "range": "表示ページ範囲", "pageUnit": "ページ", "orig": "元のページ", "pos": "現在の位置", "drag": "ドラッグで並べ替え", "earlier": "前へ移動", "later": "後へ移動", "rotate": "ページを回転", "del": "削除", "dup": "複製", "rotateAll": "全ページ90°回転", "reverse": "逆順にする", "create": "整理したPDFを作成", "working": "生成中…", "done": "ページの整理が完了しました。保存するか続けて処理できます。", "fail": "処理が完了しませんでした。元ファイルは変更されていません。確認して再試行してください。", "readFail": "このPDFを読み取れません。最大{max}ページ、合計400MBまでです。", "encrypted": "「{name}」はパスワード保護されており直接整理できません。PDFロック解除ツールで解除してからお試しください。", "badFile": "「{name}」を読み取れません。破損しているかPDFではない可能性があります。他のファイルには影響ありません。"},
ko:{"hint": "PDF를 여러 개 고르면 합쳐지고, 나중에 계속 추가할 수 있습니다. 끌기 버튼으로 순서를 바꾸거나 앞뒤 버튼을 쓰세요.", "pages": "쪽", "undo": "실행 취소", "redo": "다시 실행", "separate": "페이지별 저장", "prev": "이전", "next": "다음", "browse": "PDF 페이지 보기", "range": "표시 페이지 범위", "pageUnit": "쪽", "orig": "원래 페이지", "pos": "현재 위치", "drag": "끌어서 순서 변경", "earlier": "앞으로 이동", "later": "뒤로 이동", "rotate": "페이지 회전", "del": "삭제", "dup": "복제", "rotateAll": "전체 90° 회전", "reverse": "순서 뒤집기", "create": "정리된 PDF 만들기", "working": "만드는 중…", "done": "페이지 정리가 끝났습니다. 저장하거나 계속 처리하세요.", "fail": "처리가 끝나지 않았습니다. 원본은 바뀌지 않았으니 확인 후 다시 시도하세요.", "readFail": "이 PDF들을 읽을 수 없습니다. 최대 {max}쪽, 총 400MB까지 가능합니다.", "encrypted": "‘{name}’은(는) 비밀번호로 보호되어 바로 정리할 수 없습니다. PDF 잠금 해제 도구로 먼저 풀어 주세요.", "badFile": "‘{name}’을(를) 읽을 수 없습니다. 손상됐거나 PDF가 아닐 수 있습니다. 다른 파일은 영향받지 않습니다."},
fr:{"hint": "Choisissez plusieurs PDF pour les fusionner ; vous pourrez en ajouter ensuite. Glissez les poignées ou utilisez les boutons de déplacement.", "pages": "pages", "undo": "Annuler", "redo": "Rétablir", "separate": "Enregistrer chaque page séparément", "prev": "Précédent", "next": "Suivant", "browse": "Parcourir les pages PDF", "range": "Plage de pages affichée", "pageUnit": "pages", "orig": "Page d’origine", "pos": "Position", "drag": "Glisser pour réordonner", "earlier": "Avancer", "later": "Reculer", "rotate": "Pivoter la page", "del": "Supprimer", "dup": "Dupliquer", "rotateAll": "Tout pivoter de 90°", "reverse": "Inverser l’ordre", "create": "Créer le PDF organisé", "working": "Préparation…", "done": "Vos pages sont organisées. Enregistrez ou continuez.", "fail": "Le traitement n’a pas abouti. Vos fichiers d’origine sont inchangés ; vérifiez-les et réessayez.", "readFail": "Impossible de lire ces PDF. Maximum {max} pages et 400 Mo au total.", "encrypted": "« {name} » est protégé par mot de passe et ne peut pas être organisé directement. Déverrouillez-le d’abord avec l’outil de déverrouillage PDF.", "badFile": "« {name} » est illisible ; il est peut-être endommagé ou n’est pas un PDF. Vos autres fichiers ne sont pas affectés."},
de:{"hint": "Mehrere PDFs auswählen und zusammenführen; weitere können später hinzukommen. Seiten ziehen oder mit den Schaltflächen verschieben.", "pages": "Seiten", "undo": "Rückgängig", "redo": "Wiederholen", "separate": "Jede Seite einzeln speichern", "prev": "Zurück", "next": "Weiter", "browse": "PDF-Seiten durchsuchen", "range": "Angezeigter Seitenbereich", "pageUnit": "Seiten", "orig": "Originalseite", "pos": "Position", "drag": "Ziehen zum Sortieren", "earlier": "Nach vorne", "later": "Nach hinten", "rotate": "Seite drehen", "del": "Löschen", "dup": "Duplizieren", "rotateAll": "Alle um 90° drehen", "reverse": "Reihenfolge umkehren", "create": "Organisiertes PDF erstellen", "working": "Wird vorbereitet…", "done": "Ihre Seiten sind organisiert. Speichern oder weiterverarbeiten.", "fail": "Die Verarbeitung wurde nicht abgeschlossen. Ihre Originaldateien sind unverändert; bitte prüfen und erneut versuchen.", "readFail": "Diese PDFs können nicht gelesen werden. Maximal {max} Seiten und 400 MB gesamt.", "encrypted": "„{name}“ ist passwortgeschützt und kann nicht direkt organisiert werden. Bitte zuerst mit dem PDF-Entsperr-Tool entsperren.", "badFile": "„{name}“ konnte nicht gelesen werden; die Datei ist möglicherweise beschädigt oder kein PDF. Ihre anderen Dateien sind nicht betroffen."},
es:{"hint": "Elige varios PDF para unirlos; podrás seguir añadiendo. Arrastra las páginas o usa los botones de mover.", "pages": "páginas", "undo": "Deshacer", "redo": "Rehacer", "separate": "Guardar cada página por separado", "prev": "Anterior", "next": "Siguiente", "browse": "Explorar páginas PDF", "range": "Rango de páginas mostrado", "pageUnit": "páginas", "orig": "Página original", "pos": "Posición", "drag": "Arrastrar para reordenar", "earlier": "Mover antes", "later": "Mover después", "rotate": "Girar página", "del": "Eliminar", "dup": "Duplicar", "rotateAll": "Girar todo 90°", "reverse": "Invertir orden", "create": "Crear PDF organizado", "working": "Preparando…", "done": "Tus páginas están organizadas. Guarda o sigue procesando.", "fail": "El proceso no terminó. Tus archivos originales no han cambiado; revísalos e inténtalo de nuevo.", "readFail": "No se pueden leer estos PDF. Máximo {max} páginas y 400 MB en total.", "encrypted": "«{name}» está protegido con contraseña y no se puede organizar directamente. Desbloquéalo primero con la herramienta de desbloqueo PDF.", "badFile": "«{name}» no se pudo leer; puede estar dañado o no ser un PDF. Tus demás archivos no se ven afectados."},
pt:{"hint": "Escolha vários PDFs para os juntar; pode continuar a adicionar. Arraste as páginas ou use os botões de mover.", "pages": "páginas", "undo": "Anular", "redo": "Refazer", "separate": "Guardar cada página em separado", "prev": "Anterior", "next": "Seguinte", "browse": "Explorar páginas PDF", "range": "Intervalo de páginas mostrado", "pageUnit": "páginas", "orig": "Página original", "pos": "Posição", "drag": "Arrastar para reordenar", "earlier": "Mover para antes", "later": "Mover para depois", "rotate": "Rodar página", "del": "Apagar", "dup": "Duplicar", "rotateAll": "Rodar tudo 90°", "reverse": "Inverter ordem", "create": "Criar PDF organizado", "working": "A preparar…", "done": "As suas páginas estão organizadas. Guarde ou continue.", "fail": "O processamento não terminou. Os ficheiros originais estão intactos; verifique e tente de novo.", "readFail": "Não foi possível ler estes PDFs. Máximo {max} páginas e 400 MB no total.", "encrypted": "«{name}» está protegido por palavra-passe e não pode ser organizado diretamente. Desbloqueie-o primeiro com a ferramenta de desbloqueio PDF.", "badFile": "«{name}» não pôde ser lido; pode estar danificado ou não ser um PDF. Os outros ficheiros não são afetados."},
ar:{"hint": "اختر عدة ملفات PDF لدمجها، ويمكنك الاستمرار في الإضافة. اسحب مقابض الصفحات لإعادة الترتيب أو استخدم أزرار النقل.", "pages": "صفحة", "undo": "تراجع", "redo": "إعادة", "separate": "حفظ كل صفحة على حدة", "prev": "السابق", "next": "التالي", "browse": "تصفح صفحات PDF", "range": "نطاق الصفحات المعروض", "pageUnit": "صفحة", "orig": "الصفحة الأصلية", "pos": "الموضع", "drag": "اسحب لإعادة الترتيب", "earlier": "نقل إلى الأمام", "later": "نقل إلى الخلف", "rotate": "تدوير الصفحة", "del": "حذف", "dup": "نسخ", "rotateAll": "تدوير الكل 90°", "reverse": "عكس الترتيب", "create": "إنشاء PDF المنظّم", "working": "جارٍ التحضير…", "done": "تم تنظيم صفحاتك. احفظ أو تابع المعالجة.", "fail": "لم تكتمل المعالجة. ملفاتك الأصلية لم تتغير؛ تحقق منها وحاول مجدداً.", "readFail": "تعذّرت قراءة ملفات PDF هذه. الحد الأقصى {max} صفحة و400MB إجمالاً.", "encrypted": "«{name}» محمي بكلمة مرور ولا يمكن تنظيمه مباشرة. افتح قفله أولاً بأداة فتح قفل PDF ثم عد.", "badFile": "تعذّرت قراءة «{name}»؛ ربما تالف أو ليس PDF. ملفاتك الأخرى لم تتأثر."},
};


function Thumbnail({file,page,rotation}:{file:File;page:number;rotation:number}){
 const canvas=useRef<HTMLCanvasElement>(null),host=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  let cancelled=false,started=false;
  const draw=async()=>{if(started||cancelled)return;started=true;const lease=previewDocuments.acquire(file);try{
   const pdf=await lease.document;if(cancelled)return;
   const rendered=await renderPdfPage(pdf,page+1,.25);
   if(!cancelled&&canvas.current){canvas.current.width=rendered.width;canvas.current.height=rendered.height;canvas.current.getContext('2d')?.drawImage(rendered.canvas,0,0)}
  }catch{/* Page numbers and controls remain available if preview fails. */}finally{lease.release()}};
  const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();void draw()}},{rootMargin:'100px'});
  if(host.current)observer.observe(host.current);
  return()=>{cancelled=true;observer.disconnect()};
 },[file,page]);
 return <div ref={host} className="flex h-44 items-center justify-center overflow-hidden rounded-xl bg-slate-100 p-4"><canvas ref={canvas} aria-hidden="true" className="max-h-full max-w-full bg-white shadow-sm" style={{transform:`rotate(${rotation}deg)`}}/></div>;
}

export default function PdfWorkspace({toolSlug='pdf-workspace'}:{toolSlug?:'pdf-workspace'|'pdf-pages'}={}){
 const {lang}=useLingxiLang(),t=C[lang]??C.en;
 const [files,setFiles]=useState<File[]>([]),[items,setItems]=useState<WorkspacePage[]>([]),[past,setPast]=useState<WorkspacePage[][]>([]),[future,setFuture]=useState<WorkspacePage[][]>([]);
 const [busy,setBusy]=useState(false),[separate,setSeparate]=useState(false),[error,setError]=useState(''),[results,setResults]=useState<ToolResultFile[]>([]);
 const [previewGroup,setPreviewGroup]=useState(0);
 const previewGroups=Math.ceil(items.length/PDF_WORKSPACE_PREVIEW_PAGES);
 const activeGroup=Math.min(previewGroup,Math.max(0,previewGroups-1));
 const previewStart=activeGroup*PDF_WORKSPACE_PREVIEW_PAGES;
 const itemsRef=useRef(items);itemsRef.current=items;
 const version=useRef(0),drag=useRef<string|null>(null),claim=useRef<string|null>(null);
 function edit(update:(items:WorkspacePage[])=>WorkspacePage[]){const current=itemsRef.current,next=update(current);if(next===current)return;itemsRef.current=next;setPast(history=>[...history.slice(-19),current]);setFuture([]);setResults([]);setItems(next)}
 async function choose(next:File[]){
  const current=++version.current;
  // Appending more PDFs keeps existing page edits: only parse the new files
  // and add their pages at the end. Replacing the set starts fresh.
  const appending=files.length>0&&next.length>files.length&&files.every((file,index)=>next[index]===file);
  const startIndex=appending?files.length:0;
  setFiles(next);setResults([]);setError('');claim.current=null;
  if(!appending){setItems([]);itemsRef.current=[];setPast([]);setFuture([]);setPreviewGroup(0)}
  try{
   if(next.reduce((sum,file)=>sum+file.size,0)>400*1024*1024)throw Error('SIZE_LIMIT');
   const pages:WorkspacePage[]=appending?[...itemsRef.current]:[];
   for(let fileIndex=startIndex;fileIndex<next.length;fileIndex++){
    const file=next[fileIndex];
    let document;
    try{document=await PDFDocument.load(await file.arrayBuffer())}
    catch(loadError){
     const encrypted=loadError instanceof Error&&/encrypt/i.test(loadError.name+" "+loadError.message);
     throw Error(encrypted?`ENCRYPTED:${file.name}`:`BAD_FILE:${file.name}`);
    }
    if(pages.length+document.getPageCount()>PDF_WORKSPACE_MAX_PAGES)throw Error('PAGE_LIMIT');
    for(let page=0;page<document.getPageCount();page++)pages.push({id:`${fileIndex}:${page}`,file:fileIndex,page,rotation:0});
   }
   if(current===version.current){itemsRef.current=pages;setItems(pages)}
  }catch(error){
   if(current!==version.current)return;
   const message=error instanceof Error?error.message:'';
   if(message.startsWith('ENCRYPTED:'))setError(t.encrypted.replace('{name}',message.slice(10)));
   else if(message.startsWith('BAD_FILE:'))setError(t.badFile.replace('{name}',message.slice(9)));
   else setError(t.readFail.replace('{max}',String(PDF_WORKSPACE_MAX_PAGES)));
  }
 }
 useIncomingToolFiles(next=>choose(next));
 async function run(){
  if(busy||!items.length)return;setBusy(true);setError('');setResults([]);
  try{
   claim.current??=crypto.randomUUID();await claimToolStart(toolSlug,1,claim.current);
   const output=await buildWorkspacePdfs(files,items,separate,files[0]?.name||'organized');
   setResults(output.map(file=>{const blob=new Blob([new Uint8Array(file.bytes)],{type:'application/pdf'});return{name:file.name,blob,mime:blob.type,size:blob.size}}));claim.current=null;
  }catch(error){setError(error instanceof ToolAccessError?toolAccessMessage(lang,error.code):t.fail)}
  finally{setBusy(false)}
 }
 return <div className="space-y-5">
  <FileDropzone accept="application/pdf,.pdf" multiple append keepDuplicates maxFiles={20} maxSizeMB={200} files={files} onChange={next=>void choose(next)} disabled={busy} kind="pdf" authorize={false} normalizeDocuments={false}/>
  <p className="text-sm text-[var(--lx-muted)]">{t.hint}</p>
  {!!(items.length||past.length)&&<>
   <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-4"><b>{items.length} {t.pages}</b><button type="button" disabled={!past.length||busy} className="min-h-11 rounded-xl border px-4 disabled:opacity-40" onClick={()=>{const last=past[past.length-1];if(last){setFuture(f=>[itemsRef.current,...f]);itemsRef.current=last;setItems(last);setPast(past.slice(0,-1));setResults([])}}}>{t.undo}</button><button type="button" disabled={!future.length||busy} className="min-h-11 rounded-xl border px-4 disabled:opacity-40" onClick={()=>{const next=future[0];if(next){setPast(p=>[...p,itemsRef.current]);itemsRef.current=next;setItems(next);setFuture(future.slice(1));setResults([])}}}>{t.redo}</button><button type="button" disabled={!items.length||busy} className="min-h-11 rounded-xl border px-4 disabled:opacity-40" onClick={()=>edit(current=>current.map(page=>({...page,rotation:(page.rotation+90)%360})))}>{t.rotateAll}</button><button type="button" disabled={items.length<2||busy} className="min-h-11 rounded-xl border px-4 disabled:opacity-40" onClick={()=>edit(current=>[...current].reverse())}>{t.reverse}</button><label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={separate} disabled={busy} onChange={event=>{setSeparate(event.target.checked);setResults([])}}/>{t.separate}</label></div>
   {previewGroups>1&&<nav aria-label={t.browse} className="flex flex-wrap items-center gap-3">
    <button type="button" disabled={busy||activeGroup===0} onClick={()=>setPreviewGroup(activeGroup-1)} className="min-h-11 rounded-xl border px-4 disabled:opacity-40">{t.prev}</button>
    <select aria-label={t.range} disabled={busy} value={activeGroup} onChange={event=>setPreviewGroup(Number(event.target.value))} className="min-h-11 rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3">
     {Array.from({length:previewGroups},(_,group)=><option key={group} value={group}>{group*PDF_WORKSPACE_PREVIEW_PAGES+1}–{Math.min(items.length,(group+1)*PDF_WORKSPACE_PREVIEW_PAGES)} {t.pageUnit}</option>)}
    </select>
    <button type="button" disabled={busy||activeGroup===previewGroups-1} onClick={()=>setPreviewGroup(activeGroup+1)} className="min-h-11 rounded-xl border px-4 disabled:opacity-40">{t.next}</button>
   </nav>}
   <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">{items.slice(previewStart,previewStart+PDF_WORKSPACE_PREVIEW_PAGES).map((item,offset)=>{const index=previewStart+offset;return <article key={item.id} data-page-key={item.id} className="min-w-0 rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-3 shadow-sm">
    <Thumbnail file={files[item.file]} page={item.page} rotation={item.rotation}/><p className="mt-3 truncate text-sm font-medium" title={files[item.file].name}>{files[item.file].name}</p><p className="text-xs text-[var(--lx-muted)]">{t.orig} {item.page+1} · {t.pos} {index+1}</p>
    <div className="mt-3 flex flex-wrap gap-1.5">
     <button type="button" disabled={busy} aria-label={t.drag} className="min-h-11 touch-none rounded-lg border px-3" onPointerDown={event=>{drag.current=item.id;event.currentTarget.setPointerCapture(event.pointerId)}} onPointerMove={event=>{if(!drag.current)return;const target=document.elementFromPoint(event.clientX,event.clientY)?.closest<HTMLElement>('[data-page-key]')?.dataset.pageKey;if(target)edit(current=>moveWorkspacePage(current,drag.current!,target))}} onPointerUp={()=>{drag.current=null}} onPointerCancel={()=>{drag.current=null}}>⠿</button>
     <button type="button" disabled={busy||index===0} aria-label={t.earlier} className="min-h-11 rounded-lg border px-3 disabled:opacity-30" onClick={()=>edit(current=>moveWorkspacePage(current,item.id,current[index-1].id))}>←</button>
     <button type="button" disabled={busy||index===items.length-1} aria-label={t.later} className="min-h-11 rounded-lg border px-3 disabled:opacity-30" onClick={()=>edit(current=>moveWorkspacePage(current,item.id,current[index+1].id))}>→</button>
     <button type="button" disabled={busy} aria-label={t.rotate} className="min-h-11 rounded-lg border px-3" onClick={()=>edit(current=>current.map(page=>page.id===item.id?{...page,rotation:(page.rotation+90)%360}:page))}>↻</button><button type="button" disabled={busy} className="min-h-11 rounded-lg border px-3" onClick={()=>edit(current=>{const at=current.findIndex(page=>page.id===item.id);if(at<0)return current;const copy={...item,id:`${item.id}#${Date.now()}-${Math.random().toString(36).slice(2,7)}`};return [...current.slice(0,at+1),copy,...current.slice(at+1)]})}>{t.dup}</button>
     <button type="button" disabled={busy} className="min-h-11 rounded-lg border px-3 text-rose-600" onClick={()=>edit(current=>current.filter(page=>page.id!==item.id))}>{t.del}</button>
    </div>
   </article>})}</div>
  </>}
  <button type="button" disabled={busy||!items.length} onClick={()=>void run()} className="min-h-12 rounded-xl bg-[#6d28d9] px-6 py-3 font-semibold text-white disabled:opacity-40">{busy?t.working:t.create}</button>
  {error&&<p role="alert" className="text-sm text-rose-700">{error}</p>}
  {results.length>0&&<ResultPanel sourceSlug="pdf-workspace" files={results} messageZh={t.done} messageEn={C.en.done}/>}
 </div>;
}
