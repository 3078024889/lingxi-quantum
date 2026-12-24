"use client";

import {isFreeLocalAcceptanceTool} from "@/lib/tools/commerce/free-acceptance";
import {TOOL_PASS_ENFORCED} from "@/lib/tools/commerce/tool-start-client";
import EditableNumberInput from "@/components/ui/EditableNumberInput";
import NextImage from "next/image";
import {PointerEvent,useEffect,useRef,useState} from "react";
import {PDFDocument} from "pdf-lib";
import FileDropzone from "@/components/tools/FileDropzone";
import ResultPanel from "@/components/tools/ResultPanel";
import PaidActionButton from "@/components/tools/PaidActionButton";
import {openPdf,renderPdfPage,canvasToBlob} from "@/lib/tools/pdf-render-client";
import {useLingxiLang,type LingxiLang} from "@/lib/lingxi-i18n";
import type {ToolResultFile} from "@/lib/tools/types";
import {clearPdfMetadata} from "@/lib/tools/shared/pdf-metadata";
import {detectSensitiveBoxes,pageHasTextLayer,type SensitiveHit,type SensitiveKind} from "@/lib/tools/shared/pdf-redact-detect";

type Box={x:number;y:number;w:number;h:number};
const controls:Record<LingxiLang,string[]>={
 zh:['滑动浏览','框选遮盖','撤销上一个','清除本页','先点“框选遮盖”，拖动选择一处；松手后可继续滑动。','已选区域','每天免费脱敏 1 次（整份文件算 1 次），管理员每天 10 次。用完后开通全场工具包更划算：7 天 ¥29、30 天 ¥99，100+ 工具随便用。文件只在你的浏览器里处理，不上传。','正在读取文件…'],
 en:['Scroll pages','Draw redaction','Undo last','Clear page','Choose Draw redaction, drag one area, then scroll normally.','Selected areas','One free redaction a day (the whole document counts once; admins 10 a day). After that the all-tools pass is better value: ¥29 / 7 days or ¥99 / 30 days. Files stay in your browser, never uploaded.','Reading file…'],
 ja:['スクロール','墨消し範囲','元に戻す','ページをクリア','範囲を選び、ドラッグ後はスクロールできます。','選択範囲','毎日1回無料（文書全体で1回分、管理者は1日10回）。以降は全ツールパスがお得：7日¥29／30日¥99。ファイルはブラウザ内だけで処理され、アップロードされません。','読込中…'],
 ko:['스크롤','가림 영역 선택','실행 취소','페이지 지우기','영역 선택 후 드래그하세요. 손을 떼면 스크롤됩니다.','선택 영역','매일 1회 무료(문서 전체가 1회, 관리자는 하루 10회). 이후에는 전체 도구 패스가 유리합니다: 7일 ¥29, 30일 ¥99. 파일은 브라우저 안에서만 처리되며 업로드되지 않습니다.','읽는 중…'],
 fr:['Défiler','Tracer une zone','Annuler','Effacer la page','Tracez une zone ; relâchez pour défiler.','Zones choisies','Un masquage gratuit par jour (tout le document compte une fois ; admin : 10 par jour). Ensuite, le pass tous outils est plus rentable : ¥29 / 7 jours ou ¥99 / 30 jours. Les fichiers restent dans votre navigateur.','Lecture…'],
 de:['Scrollen','Bereich schwärzen','Rückgängig','Seite leeren','Bereich ziehen; danach wieder normal scrollen.','Bereiche','Eine Schwärzung pro Tag kostenlos (das ganze Dokument zählt einmal; Admin: 10 pro Tag). Danach lohnt sich der Alles-Pass: ¥29 / 7 Tage oder ¥99 / 30 Tage. Dateien bleiben im Browser.','Wird gelesen…'],
 es:['Desplazar','Marcar zona','Deshacer','Borrar página','Arrastra una zona y suelta para volver a desplazar.','Zonas elegidas','Una ocultación gratis al día (todo el documento cuenta una vez; admin: 10 al día). Después, el pase de todas las herramientas sale mejor: ¥29 / 7 días o ¥99 / 30 días. Los archivos quedan en tu navegador.','Leyendo…'],
 pt:['Rolar','Marcar área','Desfazer','Limpar página','Arraste uma área e solte para voltar a rolar.','Áreas escolhidas','Uma ocultação grátis por dia (o documento inteiro conta uma vez; admin: 10 por dia). Depois, o passe de todas as ferramentas compensa mais: ¥29 / 7 dias ou ¥99 / 30 dias. Os ficheiros ficam no navegador.','Lendo…'],
 ar:['تمرير','تحديد منطقة','تراجع','مسح الصفحة','حدد منطقة بالسحب ثم ارفع إصبعك للتمرير.','المناطق المحددة','إخفاء مجاني واحد يومياً (المستند كله يُحسب مرة واحدة، وللمدير 10 يومياً). بعدها تصبح باقة كل الأدوات أوفر: ¥29 لسبعة أيام أو ¥99 لثلاثين يوماً. تبقى الملفات في متصفحك.','جارٍ القراءة…']
};
type C={page:string;one:string;all:string;warning:string;export:string;busy:string;ready:string;error:string};
const D:Record<LingxiLang,C>={
 zh:{page:"页码",one:"只处理这一页",all:"每页相同位置",warning:"安全遮盖会把导出的每一页重新生成成图片，遮盖区域下方的文字不会再被复制恢复；同时，导出的 PDF 也不会保留可搜索、可选择的文字。",export:"生成安全遮盖 PDF",busy:"正在生成…",ready:"安全遮盖 PDF 已生成，可以先核对结果再下载。",error:"安全遮盖没有完成"},
 en:{page:"Page",one:"This page only",all:"Same area on every page",warning:"Safe redaction rebuilds exported pages as images. Text beneath the covered area cannot be recovered by copy/paste, but searchable/selectable text is also removed from the exported PDF.",export:"Create safely redacted PDF",busy:"Creating…",ready:"The safely redacted PDF is ready. Review it before downloading.",error:"Redaction did not finish"},
 ja:{page:"ページ",one:"このページのみ",all:"すべてのページで同じ位置",warning:"安全な墨消しでは書き出すページを画像として再構築します。隠した領域の文字はコピーで復元できませんが、検索・選択可能な文字も失われます。",export:"安全な墨消し PDF を生成",busy:"生成中…",ready:"安全な墨消し PDF を生成しました。確認してからダウンロードできます。",error:"墨消しを完了できませんでした"},
 ko:{page:"페이지",one:"이 페이지만",all:"모든 페이지 같은 위치",warning:"안전한 가림 처리는 내보낸 페이지를 이미지로 다시 만듭니다. 가린 영역의 텍스트는 복사로 복원할 수 없지만 검색/선택 가능한 텍스트도 사라집니다.",export:"안전 가림 PDF 생성",busy:"생성 중…",ready:"안전 가림 PDF가 준비되었습니다. 확인 후 다운로드하세요.",error:"가림 처리를 완료하지 못했습니다"},
 fr:{page:"Page",one:"Cette page uniquement",all:"Même zone sur chaque page",warning:"Le masquage sécurisé reconstruit les pages exportées en images. Le texte sous la zone masquée n’est plus récupérable par copier-coller, mais le texte recherchable/sélectionnable disparaît aussi.",export:"Créer le PDF masqué",busy:"Création…",ready:"Le PDF masqué est prêt. Vérifiez-le avant de télécharger.",error:"Le masquage n’a pas abouti"},
 de:{page:"Seite",one:"Nur diese Seite",all:"Gleicher Bereich auf jeder Seite",warning:"Die sichere Schwärzung erstellt exportierte Seiten als Bilder neu. Text unter der Schwärzung kann nicht per Copy/Paste wiederhergestellt werden; such-/markierbarer Text geht ebenfalls verloren.",export:"Sicher geschwärztes PDF erstellen",busy:"Erstellung…",ready:"Das sicher geschwärzte PDF ist fertig. Vor dem Download prüfen.",error:"Schwärzung konnte nicht abgeschlossen werden"},
 es:{page:"Página",one:"Solo esta página",all:"Misma zona en todas las páginas",warning:"La ocultación segura reconstruye las páginas exportadas como imágenes. El texto bajo la zona no puede recuperarse copiando y pegando, pero también se pierde el texto buscable/seleccionable.",export:"Crear PDF ocultado de forma segura",busy:"Creando…",ready:"El PDF ocultado está listo. Revísalo antes de descargar.",error:"No se pudo completar la ocultación"},
 pt:{page:"Página",one:"Somente esta página",all:"Mesma área em todas as páginas",warning:"A ocultação segura reconstrói as páginas exportadas como imagens. O texto coberto não pode ser recuperado por copiar/colar, mas o texto pesquisável/selecionável também é removido.",export:"Criar PDF com ocultação segura",busy:"Criando…",ready:"O PDF com ocultação segura está pronto. Revise antes de baixar.",error:"Não foi possível concluir a ocultação"},
 ar:{page:"الصفحة",one:"هذه الصفحة فقط",all:"المنطقة نفسها في كل الصفحات",warning:"يعيد الإخفاء الآمن إنشاء الصفحات المصدّرة كصور. لا يمكن استرجاع النص الموجود تحت المنطقة المخفية بالنسخ واللصق، لكن النص القابل للبحث والتحديد سيزول أيضًا.",export:"إنشاء PDF بإخفاء آمن",busy:"جارٍ الإنشاء…",ready:"ملف PDF الآمن جاهز. راجعه قبل التنزيل.",error:"تعذر إكمال الإخفاء"}
};

const KIND_LABEL:Record<LingxiLang,Record<SensitiveKind,string>>={
 zh:{phone:"手机号","id-card":"身份证","bank-card":"银行卡",email:"邮箱",plate:"车牌"},
 en:{phone:"Phone","id-card":"ID card","bank-card":"Bank card",email:"Email",plate:"Plate"},
 ja:{phone:"電話番号","id-card":"身分証","bank-card":"銀行カード",email:"メール",plate:"ナンバー"},
 ko:{phone:"휴대폰","id-card":"신분증","bank-card":"은행 카드",email:"이메일",plate:"번호판"},
 fr:{phone:"Téléphone","id-card":"Pièce d’identité","bank-card":"Carte bancaire",email:"E-mail",plate:"Plaque"},
 de:{phone:"Telefon","id-card":"Ausweis","bank-card":"Bankkarte",email:"E-Mail",plate:"Kennzeichen"},
 es:{phone:"Teléfono","id-card":"Documento de identidad","bank-card":"Tarjeta bancaria",email:"Correo",plate:"Matrícula"},
 pt:{phone:"Telefone","id-card":"Documento de identidade","bank-card":"Cartão bancário",email:"E-mail",plate:"Matrícula"},
 ar:{phone:"الهاتف","id-card":"بطاقة الهوية","bank-card":"البطاقة البنكية",email:"البريد",plate:"لوحة السيارة"}
};
const SMART:Record<LingxiLang,{title:string;run:string;scanning:string;none:string;noText:string;found:(n:number)=>string;remove:string;applyAll:string;hint:string}>={
 zh:{title:"智能查找，一键遮盖",run:"自动查找敏感信息",scanning:"正在查找…",none:"没有找到所选类型的敏感信息。可以换个类型再找，或手动框选。",noText:"这份 PDF 没有可读取的文字（多半是扫描件），智能查找用不上。请手动框选，或先用 PDF OCR 转成可搜索文字再回来。",found:n=>`找到 ${n} 处，已自动框选。逐项核对，误检的点「取消」即可。`,remove:"取消",applyAll:"把本页框选应用到所有页",hint:"在你的浏览器里查找，不上传。身份证和银行卡会先校验真伪再框选，减少误检。"},
 en:{title:"Smart find, one-click cover",run:"Find sensitive info automatically",scanning:"Searching…",none:"Nothing of the selected types was found. Try other types or draw boxes manually.",noText:"This PDF has no readable text layer (likely a scan), so smart find cannot run. Draw boxes manually, or run PDF OCR first.",found:n=>`Found ${n} item(s), already boxed. Review each one and cancel any false positives.`,remove:"Cancel",applyAll:"Apply this page’s boxes to every page",hint:"Runs in your browser, nothing is uploaded. ID and bank card numbers are checksum-validated before boxing."},
 ja:{title:"スマート検索で一括墨消し",run:"個人情報を自動検索",scanning:"検索中…",none:"選択した種類は見つかりませんでした。種類を変えるか手動で範囲を選んでください。",noText:"この PDF には読み取れる文字がありません（スキャンの可能性）。手動で選ぶか、先に PDF OCR を実行してください。",found:n=>`${n} 件見つかり、自動で範囲を選択しました。誤検出は「取消」で外せます。`,remove:"取消",applyAll:"このページの範囲を全ページに適用",hint:"ブラウザ内で検索し、アップロードしません。身分証と銀行カードはチェックサムで検証します。"},
 ko:{title:"스마트 찾기, 한 번에 가리기",run:"민감 정보 자동 찾기",scanning:"찾는 중…",none:"선택한 종류를 찾지 못했습니다. 종류를 바꾸거나 직접 영역을 선택하세요.",noText:"이 PDF에는 읽을 수 있는 텍스트가 없습니다(스캔본일 가능성). 직접 선택하거나 먼저 PDF OCR을 실행하세요.",found:n=>`${n}곳을 찾아 자동으로 표시했습니다. 오탐은 「취소」로 제외하세요.`,remove:"취소",applyAll:"이 페이지 영역을 모든 페이지에 적용",hint:"브라우저 안에서 찾으며 업로드하지 않습니다. 신분증과 은행 카드는 체크섬으로 검증합니다."},
 fr:{title:"Recherche intelligente, masquage en un clic",run:"Trouver automatiquement les infos sensibles",scanning:"Recherche…",none:"Rien trouvé pour les types choisis. Essayez d’autres types ou tracez les zones manuellement.",noText:"Ce PDF n’a pas de texte lisible (probablement un scan). Tracez les zones manuellement ou lancez d’abord l’OCR PDF.",found:n=>`${n} élément(s) trouvé(s) et déjà encadré(s). Vérifiez chacun et annulez les faux positifs.`,remove:"Annuler",applyAll:"Appliquer les zones de cette page à toutes les pages",hint:"Recherche dans votre navigateur, sans envoi. Pièces d’identité et cartes sont validées par somme de contrôle."},
 de:{title:"Intelligent finden, mit einem Klick schwärzen",run:"Sensible Daten automatisch finden",scanning:"Suche läuft…",none:"Für die gewählten Arten wurde nichts gefunden. Andere Arten wählen oder Bereiche manuell ziehen.",noText:"Dieses PDF hat keine lesbare Textebene (vermutlich ein Scan). Bereiche manuell ziehen oder zuerst PDF-OCR ausführen.",found:n=>`${n} Treffer gefunden und markiert. Jeden prüfen und Fehlalarme abbrechen.`,remove:"Abbrechen",applyAll:"Bereiche dieser Seite auf alle Seiten anwenden",hint:"Läuft im Browser, nichts wird hochgeladen. Ausweis- und Kartennummern werden per Prüfsumme validiert."},
 es:{title:"Búsqueda inteligente, ocultación en un clic",run:"Buscar información sensible automáticamente",scanning:"Buscando…",none:"No se encontró nada de los tipos elegidos. Prueba otros tipos o marca las zonas a mano.",noText:"Este PDF no tiene texto legible (probablemente un escaneo). Marca las zonas a mano o ejecuta primero el OCR de PDF.",found:n=>`Se encontraron ${n} elemento(s), ya marcados. Revisa cada uno y cancela los falsos positivos.`,remove:"Cancelar",applyAll:"Aplicar las zonas de esta página a todas las páginas",hint:"Se ejecuta en tu navegador, sin subir nada. Identidad y tarjetas se validan con suma de comprobación."},
 pt:{title:"Pesquisa inteligente, ocultação num clique",run:"Encontrar informações sensíveis automaticamente",scanning:"A pesquisar…",none:"Nada encontrado para os tipos escolhidos. Tente outros tipos ou marque as áreas manualmente.",noText:"Este PDF não tem texto legível (provavelmente uma digitalização). Marque manualmente ou execute primeiro o OCR de PDF.",found:n=>`Encontrados ${n} item(ns), já marcados. Reveja cada um e cancele falsos positivos.`,remove:"Cancelar",applyAll:"Aplicar as áreas desta página a todas as páginas",hint:"Executa no navegador, sem envio. Identidade e cartões são validados por soma de verificação."},
 ar:{title:"بحث ذكي وإخفاء بنقرة واحدة",run:"العثور على المعلومات الحساسة تلقائياً",scanning:"جارٍ البحث…",none:"لم يتم العثور على شيء من الأنواع المختارة. جرّب أنواعاً أخرى أو حدّد المناطق يدوياً.",noText:"لا يحتوي هذا PDF على نص قابل للقراءة (غالباً نسخة ممسوحة). حدّد المناطق يدوياً أو شغّل OCR للـ PDF أولاً.",found:n=>`تم العثور على ${n} عنصر وتم تحديده. راجع كل عنصر وألغِ النتائج الخاطئة.`,remove:"إلغاء",applyAll:"تطبيق مناطق هذه الصفحة على كل الصفحات",hint:"يعمل في متصفحك دون رفع أي شيء. يتم التحقق من أرقام الهوية والبطاقات بالمجموع الاختباري."}
};
const ALL_KINDS:SensitiveKind[]=["phone","id-card","bank-card","email","plate"];

const PROCESS_AUTHORIZED_INPUT=TOOL_PASS_ENFORCED||isFreeLocalAcceptanceTool("pdf-redact");

export default function PdfRedactWorkbench(){
 const{lang}=useLingxiLang();const c=D[lang]??D.en;
 const ui=controls[lang]??controls.en;const sm=SMART[lang]??SMART.en;const kindLabel=KIND_LABEL[lang]??KIND_LABEL.en;
 const[files,setFiles]=useState<File[]>([]),[pages,setPages]=useState(0),[page,setPage]=useState(1),[preview,setPreview]=useState(""),[previewSize,setPreviewSize]=useState({width:1,height:1}),[marks,setMarks]=useState<Record<number,Box[]>>({}),[shared,setShared]=useState<Box[]>([]),[pending,setPending]=useState<Box|null>(null),[scope,setScope]=useState<"one"|"all">("one"),[draw,setDraw]=useState(false),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[progress,setProgress]=useState(0),[error,setError]=useState(""),[result,setResult]=useState<ToolResultFile[]>([]),[draftId,setDraftId]=useState(""),[kinds,setKinds]=useState<SensitiveKind[]>(ALL_KINDS),[hits,setHits]=useState<SensitiveHit[]>([]),[scanning,setScanning]=useState(false),[scanNote,setScanNote]=useState("");
 const wrap=useRef<HTMLDivElement>(null),start=useRef<{x:number;y:number;pointer:number}|null>(null),version=useRef(0),file=files[0]||null;
 const boxes=scope==='all'?shared:marks[page]||[],count=scope==='all'?shared.length:Object.values(marks).reduce((sum,list)=>sum+list.length,0);
 function edit(next:Box[]){if(scope==='all')setShared(next);else setMarks(old=>({...old,[page]:next}));setResult([]);setDraftId(crypto.randomUUID())}
 useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview)},[preview]);
 useEffect(()=>()=>{version.current++},[]);
 async function load(next:File[]){
  const ticket=++version.current;setFiles(next);setResult([]);setError("");setPages(0);setPage(1);setMarks({});setShared([]);setHits([]);setScanNote("");setPending(null);setDraw(false);start.current=null;setDraftId(crypto.randomUUID());
  setPreview("");
  if(!next[0]){setLoading(false);return}setLoading(true);
  try{const pdf=await openPdf(next[0]);try{if(pdf.numPages>200)throw Error('PDF_PAGE_LIMIT_200');if(ticket!==version.current)return;setPages(pdf.numPages);await show(pdf,1,ticket)}finally{await pdf.destroy?.()}}catch(e){if(ticket===version.current)setError(e instanceof Error?e.message:String(e))}finally{if(ticket===version.current)setLoading(false)}
 }
 async function show(pdfOrFile:File|Awaited<ReturnType<typeof openPdf>>,n:number,ticket:number){
  const pdf=pdfOrFile instanceof File?await openPdf(pdfOrFile):pdfOrFile;
  try{const r=await renderPdfPage(pdf,n,1.2);try{const b=await canvasToBlob(r.canvas,"image/png");if(ticket!==version.current)return;setPreviewSize({width:r.width,height:r.height});setPreview(URL.createObjectURL(b))}finally{r.canvas.width=1;r.canvas.height=1}}finally{if(pdfOrFile instanceof File)await pdf.destroy?.()}
 }
 async function changePage(n:number){if(!file||loading||busy||n===page)return;const ticket=++version.current;setPage(n);setDraw(false);setPending(null);start.current=null;setLoading(true);try{await show(file,n,ticket)}catch(e){setError(e instanceof Error?e.message:String(e))}finally{if(ticket===version.current)setLoading(false)}}
 function point(e:PointerEvent){const r=wrap.current!.getBoundingClientRect();return{x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))}}

 async function smartFind(){
  if(!file||scanning||busy||loading)return;const ticket=version.current;setScanning(true);setScanNote("");
  try{
   const pdf=await openPdf(file);
   try{
    const pageTexts=[];let anyText=false;
    for(let n=1;n<=pdf.numPages;n++){const pg=await pdf.getPage(n),vp=pg.getViewport({scale:1}),content=await pg.getTextContent();
     const pt={page:n,width:vp.width,height:vp.height,items:content.items};pageTexts.push(pt);if(pageHasTextLayer(pt))anyText=true}
    if(ticket!==version.current)return;
    if(!anyText){setScanNote(sm.noText);return}
    const found=detectSensitiveBoxes(pageTexts,kinds);
    if(!found.length){setScanNote(sm.none);return}
    setScope("one");
    setMarks(old=>{const next={...old};for(const hit of found){const list=next[hit.page]||[];
     if(!list.some(b=>Math.abs(b.x-hit.box.x)<.002&&Math.abs(b.y-hit.box.y)<.002))next[hit.page]=[...list,hit.box]}return next});
    setHits(found);setScanNote(sm.found(found.length));setResult([]);setDraftId(crypto.randomUUID());
   }finally{await pdf.destroy?.()}
  }catch(e){if(ticket===version.current)setError(e instanceof Error?e.message:String(e))}finally{if(ticket===version.current)setScanning(false)}
 }
 function cancelHit(hit:SensitiveHit){
  setHits(old=>old.filter(h=>h!==hit));
  setMarks(old=>({...old,[hit.page]:(old[hit.page]||[]).filter(b=>!(Math.abs(b.x-hit.box.x)<.002&&Math.abs(b.y-hit.box.y)<.002&&Math.abs(b.w-hit.box.w)<.002))}));
  setResult([]);setDraftId(crypto.randomUUID());
 }
 function applyPageToAll(){
  const list=marks[page]||[];if(!list.length||pages<2)return;
  setMarks(old=>{const next={...old};for(let n=1;n<=pages;n++){const cur=next[n]||[];
   next[n]=[...cur,...list.filter(b=>!cur.some(c=>Math.abs(c.x-b.x)<.002&&Math.abs(c.y-b.y)<.002))]}return next});
  setResult([]);setDraftId(crypto.randomUUID());
 }
 async function exportRedacted(){
  if(!file||!count||loading)throw Error('PROCESSING_INPUT_MISSING');setBusy(true);setError("");setResult([]);setProgress(0);
  try{
   const pdf=await openPdf(file),out=await PDFDocument.create();
   try{
    for(let n=1;n<=pdf.numPages;n++){
     const r=await renderPdfPage(pdf,n,1.5);try{const ctx=r.canvas.getContext("2d");if(!ctx)throw Error('CANVAS_UNAVAILABLE');ctx.globalAlpha=1;ctx.fillStyle="#000";
     for(const box of scope==='all'?shared:marks[n]||[]){const x=Math.floor(box.x*r.width),y=Math.floor(box.y*r.height);ctx.fillRect(x,y,Math.ceil((box.x+box.w)*r.width)-x,Math.ceil((box.y+box.h)*r.height)-y)}
     const png=await canvasToBlob(r.canvas,"image/png"),img=await out.embedPng(await png.arrayBuffer()),src=await pdf.getPage(n),vp=src.getViewport({scale:1}),p=out.addPage([vp.width,vp.height]);p.drawImage(img,{x:0,y:0,width:vp.width,height:vp.height});setProgress(n);await new Promise(resolve=>setTimeout(resolve,0))}finally{r.canvas.width=1;r.canvas.height=1}
    }
   }finally{pdf.destroy?.()}
   clearPdfMetadata(out);const bytes=await out.save(),copy=new Uint8Array(bytes.length);copy.set(bytes);const blob=new Blob([copy.buffer],{type:"application/pdf"});
   setResult([{name:`redacted-${file.name}`,blob,mime:"application/pdf",size:blob.size}]);
  }catch(e){setError(e instanceof Error?e.message:String(e));throw e}finally{setBusy(false)}
 }
 return <div dir={lang==='ar'?'rtl':'ltr'} className="space-y-4">
  <div className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] p-3 text-sm leading-6 text-[var(--lx-muted)]">{ui[6]}</div>
  <FileDropzone accept="application/pdf,.pdf" files={files} onChange={load} disabled={busy||loading} kind="pdf" maxSizeMB={40}/>
  {preview&&<><div className="flex flex-wrap items-center gap-3 text-sm text-[var(--lx-muted)]"><label>{c.page} <EditableNumberInput aria-label={c.page} type="number" min={1} max={pages} disabled={busy||loading} value={page} onChange={e=>void changePage(Math.max(1,Math.min(pages,Math.trunc(Number(e.target.value)))))} className="w-20 rounded-lg border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2 text-[var(--lx-ink)]"/> / {pages}</label>
   <button type="button" aria-label={lang==="zh"?"上一页":"Previous page"} disabled={busy||loading||page<=1}
    onClick={()=>void changePage(page-1)} className="min-h-[44px] rounded-lg border px-3 disabled:opacity-40">‹</button>
   <button type="button" aria-label={lang==="zh"?"下一页":"Next page"} disabled={busy||loading||page>=pages}
    onClick={()=>void changePage(page+1)} className="min-h-[44px] rounded-lg border px-3 disabled:opacity-40">›</button>
   <select aria-label={c.all} disabled={busy||loading} value={scope} onChange={e=>{setScope(e.target.value as 'one'|'all');setDraw(false);setPending(null);setResult([]);setDraftId(crypto.randomUUID())}} className="rounded-lg border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2 text-[var(--lx-ink)]"><option value="one">{c.one}</option><option value="all">{c.all}</option></select></div>
  <div className="flex flex-wrap gap-2">{[false,true].map(active=><button key={String(active)} type="button" aria-pressed={draw===active} disabled={busy||loading} onClick={()=>{setDraw(active);setPending(null);start.current=null}} className="rounded-xl border border-[var(--lx-line)] px-4 py-3 text-sm aria-pressed:bg-[var(--lx-ink)] aria-pressed:text-[var(--lx-bg)]">{ui[active?1:0]}</button>)}<button type="button" disabled={!boxes.length||busy||loading} onClick={()=>edit(boxes.slice(0,-1))} className="rounded-xl border border-[var(--lx-line)] px-3 py-3 text-sm">{ui[2]}</button><button type="button" disabled={!boxes.length||busy||loading} onClick={()=>edit([])} className="rounded-xl border border-[var(--lx-line)] px-3 py-3 text-sm">{ui[3]}</button></div><p className="text-sm text-[var(--lx-muted)]">{ui[4]} · {ui[5]}: {boxes.length}</p>
  <div ref={wrap} data-redaction-surface data-mode={draw?'draw':'scroll'} className="relative mx-auto w-fit max-w-full overflow-hidden border border-[var(--lx-line)] bg-[var(--lx-soft)]" style={{touchAction:draw?'none':'pan-y pinch-zoom',cursor:draw?'crosshair':'auto'}}
   onPointerDown={e=>{if(!draw||loading||busy||!e.isPrimary||e.button!==0||start.current)return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);const p=point(e);start.current={...p,pointer:e.pointerId};setPending({...p,w:0,h:0})}}
   onPointerMove={e=>{const s=start.current;if(!s||s.pointer!==e.pointerId)return;const p=point(e);setPending({x:Math.min(s.x,p.x),y:Math.min(s.y,p.y),w:Math.abs(p.x-s.x),h:Math.abs(p.y-s.y)})}}
   onPointerUp={e=>{const s=start.current;if(!s||s.pointer!==e.pointerId)return;const p=point(e),box={x:Math.min(s.x,p.x),y:Math.min(s.y,p.y),w:Math.abs(p.x-s.x),h:Math.abs(p.y-s.y)};start.current=null;setPending(null);setDraw(false);if(box.w>=.003&&box.h>=.003&&count<200)edit([...boxes,box]);if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)}}
   onPointerCancel={()=>{start.current=null;setPending(null);setDraw(false)}} onLostPointerCapture={()=>{start.current=null;setPending(null);setDraw(false)}}>
   <NextImage src={preview} alt="" draggable={false} className="block max-w-full select-none" style={{width:Math.min(previewSize.width,760),height:'auto'}} width={previewSize.width} height={previewSize.height} unoptimized/>
   {[...boxes,...(pending?[pending]:[])].map((box,index)=><div key={index} data-redaction-box className="pointer-events-none absolute bg-black" style={{left:`${box.x*100}%`,top:`${box.y*100}%`,width:`${box.w*100}%`,height:`${box.h*100}%`}}/>)}
  </div></>}
{preview&&<div className="rounded-xl border border-[var(--lx-line)] p-3 space-y-3">
   <p className="text-sm font-medium">{sm.title}</p>
   <div className="flex flex-wrap gap-2">{ALL_KINDS.map(kind=><label key={kind} className="flex items-center gap-1.5 rounded-lg border border-[var(--lx-line)] px-3 py-2 text-sm"><input type="checkbox" checked={kinds.includes(kind)} disabled={scanning||busy} onChange={e=>setKinds(old=>e.target.checked?[...old,kind]:old.filter(k=>k!==kind))}/>{kindLabel[kind]}</label>)}</div>
   <div className="flex flex-wrap gap-2">
    <button type="button" disabled={!kinds.length||scanning||busy||loading} onClick={()=>void smartFind()} className="min-h-[44px] rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm text-[var(--lx-bg)] disabled:opacity-40">{scanning?sm.scanning:sm.run}</button>
    <button type="button" disabled={!(marks[page]?.length)||pages<2||busy||loading} onClick={applyPageToAll} className="min-h-[44px] rounded-xl border border-[var(--lx-line)] px-4 py-2.5 text-sm disabled:opacity-40">{sm.applyAll}</button>
   </div>
   <p className="text-xs leading-5 text-[var(--lx-muted)]">{sm.hint}</p>
   {scanNote&&<p role="status" className="text-sm text-[var(--lx-muted)]">{scanNote}</p>}
   {!!hits.length&&<ul className="space-y-1 text-sm">{hits.map((hit,i)=><li key={i} className="flex flex-wrap items-center gap-2"><span className="rounded bg-[var(--lx-soft)] px-2 py-0.5 text-xs">{kindLabel[hit.kind]}</span><span>{hit.masked}</span><span className="text-[var(--lx-muted)]">{c.page} {hit.page}</span><button type="button" onClick={()=>void changePage(hit.page)} className="underline underline-offset-2">{c.page} {hit.page} ›</button><button type="button" onClick={()=>cancelHit(hit)} className="text-[var(--lx-danger)] underline underline-offset-2">{sm.remove}</button></li>)}</ul>}
  </div>}
  {loading&&<p role="status">{ui[7]}</p>}
  <div className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] p-3 text-xs leading-5 text-[var(--lx-muted)]">{c.warning}</div>
  {file&&count>0&&(PROCESS_AUTHORIZED_INPUT
    ?<button type="button" data-testid="acceptance-create-redacted" disabled={busy||loading}
       onClick={()=>void exportRedacted().catch(()=>{})} className="min-h-[44px] rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-[var(--lx-bg)] disabled:opacity-40">{c.export}</button>
    :<PaidActionButton toolId="pdf-redact" quantity={pages} draftId={draftId} draftReady={!busy&&!loading} metadata={{pages,scope,regions:count}} onPaid={exportRedacted} label={c.export}/>)}
  {busy&&<p role="status" aria-live="polite">{c.busy} {progress} / {pages}</p>}
  {!!result.length&&<ResultPanel files={result} messageZh={c.ready} messageEn={c.ready}/>}
  {error&&<p role="alert" className="text-sm text-[var(--lx-danger)]">{c.error} · {error}</p>}
 </div>;
}
