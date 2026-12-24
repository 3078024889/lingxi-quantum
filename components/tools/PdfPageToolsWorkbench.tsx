"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import FileDropzone from "./FileDropzone";
import ResultPanel from "./ResultPanel";
import ToolPassUpgradeLink from "./ToolPassUpgradeLink";
import {useLingxiLang,type LingxiLang} from "@/lib/lingxi-i18n";
import {openPdf,renderPdfPage} from "@/lib/tools/pdf-render-client";
import {createPdfPreviewPool} from "@/lib/tools/shared/pdf-preview-pool";
import {claimToolStart,TOOL_PASS_ENFORCED,ToolAccessError,toolAccessMessage} from "@/lib/tools/commerce/tool-start-client";
import {trackToolEvent} from "@/lib/tools/analytics-client";
import type {ToolResultFile} from "@/lib/tools/types";
import {
  parsePageRange,parsePageSegments,planExtract,planEach,planEvery,planOddEven,
  planBookmarks,planDelete,summarizePages,outputNames,
  type PdfPageMode,type PdfSplitGroup,
} from "@/lib/tools/pdf-page-plan";

/**
 * Unified PDF page tools: split / extract / delete share one workbench.
 * SEO entry pages keep their URLs and pass a preset mode + their own slug
 * (quota counting stays per entry). Everything runs in the browser:
 * pdf-lib copies pages, pdf.js renders thumbnails and reads bookmarks.
 */
const previewDocuments=createPdfPreviewPool(openPdf);
const MAX_PAGES=2000,THUMB_LIMIT=240;

type Copy={quota:string;pages:string;modes:Record<PdfPageMode,string>;range:string;rangeHint:string;
 separate:string;every:string;oddEvenHint:string;bookmarkHint:string;noBookmark:string;deleteHint:string;
 naming:string;namingHint:string;plan:string;files:string;run:string;busy:string;zip:string;ready:string;
 badRange:string;badEvery:string;pickFirst:string;allPages:string;clearSel:string;selected:string;error:string;encrypted:string};
const D:Record<LingxiLang,Copy>={
 zh:{quota:"每个工具每天免费使用 1 次（按账户与 IP 计），管理员每天每工具免费 10 次。超出后开通全场工具包更划算：7 天 ¥29 起，100+ 工具不限次。本地处理，文件不上传。",
  pages:"共 {n} 页",modes:{extract:"按范围提取",each:"逐页拆分",every:"每 N 页一份",oddEven:"奇偶页分开",bookmark:"按书签拆分",delete:"删除页面"},
  range:"页码范围",rangeHint:"例如 1-3,5,8-10；用分号分隔多段，每段生成一个文件，如 1-3;5-8。也可以点下方缩略图选页。",
  separate:"每页单独一个文件",every:"每份页数",oddEvenHint:"奇数页一份、偶数页一份，适合双面扫描后分开整理。",
  bookmarkHint:"按文档目录（书签）拆成章节文件，文件名用章节标题。",noBookmark:"这个 PDF 没有书签目录，换一种拆法试试。",
  deleteHint:"点选或填写要删掉的页，剩下的页生成一个新 PDF。",naming:"文件名规则",namingHint:"可用 {name} 原名、{pages} 页码、{index} 序号、{label} 章节名。",
  plan:"拆分预览",files:"将生成 {n} 个文件",run:"开始拆分",busy:"正在拆分…",zip:"打包下载 ZIP",
  ready:"拆分完成，核对每个文件的页码后下载。",badRange:"页码不对，请按 1-3,5 的格式填写，不要超过总页数。",
  badEvery:"每份页数请填 1 以上的整数。",pickFirst:"先选一个 PDF。",allPages:"全选",clearSel:"清空选择",selected:"已选 {n} 页",
  error:"这次拆分没有完成",encrypted:"这个 PDF 有打开密码，先用「PDF 解锁」去掉密码再拆。"},
 en:{quota:"Each tool is free once a day per account and IP; admins get 10 free uses per tool daily. Beyond that, the all-tools pass is better value: from ¥29 for 7 days, 100+ tools unlimited. Files are processed locally, never uploaded.",
  pages:"{n} pages",modes:{extract:"Extract ranges",each:"Every page separate",every:"Every N pages",oddEven:"Odd / even pages",bookmark:"By bookmarks",delete:"Delete pages"},
  range:"Page ranges",rangeHint:"For example 1-3,5,8-10. Separate segments with semicolons to make one file per segment, e.g. 1-3;5-8. You can also click thumbnails below.",
  separate:"One file per page",every:"Pages per file",oddEvenHint:"Odd pages in one file, even pages in another — handy after duplex scanning.",
  bookmarkHint:"Split into chapter files using the document outline; files are named after chapter titles.",noBookmark:"This PDF has no bookmarks. Try another split mode.",
  deleteHint:"Click or type the pages to remove; the rest becomes one new PDF.",naming:"File naming",namingHint:"Use {name}, {pages}, {index} and {label} (chapter title).",
  plan:"Split preview",files:"Will create {n} file(s)",run:"Split now",busy:"Splitting…",zip:"Download all as ZIP",
  ready:"Done. Check the pages in each file, then download.",badRange:"Those page numbers look wrong. Use the form 1-3,5 within the page count.",
  badEvery:"Pages per file must be a whole number of at least 1.",pickFirst:"Choose a PDF first.",allPages:"Select all",clearSel:"Clear",selected:"{n} page(s) selected",
  error:"Splitting did not finish",encrypted:"This PDF has an open password. Unlock it first, then split."},
 ja:{quota:"各ツールは1日1回無料（アカウント・IPごと）、管理者は1日10回無料。超えたら全ツールパス（7日¥29〜、100+ツール無制限）がお得です。処理はブラウザ内のみで、アップロードされません。",
  pages:"全 {n} ページ",modes:{extract:"範囲を抽出",each:"1ページずつ分割",every:"Nページごと",oddEven:"奇数・偶数ページ",bookmark:"しおりで分割",delete:"ページ削除"},
  range:"ページ範囲",rangeHint:"例 1-3,5,8-10。セミコロンで区切ると区間ごとにファイル化（例 1-3;5-8）。下のサムネイルでも選べます。",
  separate:"1ページ1ファイル",every:"1ファイルのページ数",oddEvenHint:"奇数ページと偶数ページを別ファイルに。両面スキャン後の整理に便利です。",
  bookmarkHint:"目次（しおり）で章ごとに分割し、章タイトルをファイル名にします。",noBookmark:"このPDFにはしおりがありません。別の分割方法をお試しください。",
  deleteHint:"削除するページを選ぶと、残りが1つのPDFになります。",naming:"ファイル名ルール",namingHint:"{name} 元名、{pages} ページ、{index} 番号、{label} 章名が使えます。",
  plan:"分割プレビュー",files:"{n} ファイルを生成",run:"分割する",busy:"分割中…",zip:"ZIPで一括ダウンロード",
  ready:"完了しました。各ファイルのページを確認してダウンロードしてください。",badRange:"ページ番号が正しくありません。1-3,5 の形式で総ページ数以内にしてください。",
  badEvery:"1ファイルのページ数は1以上の整数にしてください。",pickFirst:"まずPDFを選んでください。",allPages:"全選択",clearSel:"選択解除",selected:"{n} ページ選択中",
  error:"分割を完了できませんでした",encrypted:"このPDFにはパスワードがあります。先に解除してから分割してください。"},
 ko:{quota:"각 도구는 하루 1회 무료(계정·IP 기준), 관리자는 도구당 하루 10회 무료입니다. 초과 시 전 도구 이용권(7일 ¥29부터, 100+ 도구 무제한)이 더 유리합니다. 파일은 브라우저에서만 처리됩니다.",
  pages:"총 {n}페이지",modes:{extract:"범위 추출",each:"페이지별 분리",every:"N페이지마다",oddEven:"홀수/짝수 페이지",bookmark:"책갈피로 분리",delete:"페이지 삭제"},
  range:"페이지 범위",rangeHint:"예: 1-3,5,8-10. 세미콜론으로 나누면 구간마다 파일이 됩니다(예: 1-3;5-8). 아래 썸네일을 눌러 선택할 수도 있습니다.",
  separate:"페이지마다 파일 하나",every:"파일당 페이지 수",oddEvenHint:"홀수 페이지와 짝수 페이지를 따로 저장합니다. 양면 스캔 정리에 좋습니다.",
  bookmarkHint:"문서 목차(책갈피)로 장별 파일을 만들고 장 제목을 파일명으로 씁니다.",noBookmark:"이 PDF에는 책갈피가 없습니다. 다른 방식을 시도하세요.",
  deleteHint:"삭제할 페이지를 고르면 나머지가 하나의 PDF가 됩니다.",naming:"파일 이름 규칙",namingHint:"{name} 원본명, {pages} 페이지, {index} 순번, {label} 장 제목을 쓸 수 있습니다.",
  plan:"분리 미리보기",files:"파일 {n}개 생성 예정",run:"분리 시작",busy:"분리 중…",zip:"ZIP으로 모두 받기",
  ready:"완료했습니다. 각 파일의 페이지를 확인하고 다운로드하세요.",badRange:"페이지 번호가 올바르지 않습니다. 1-3,5 형식으로 전체 페이지 수 안에서 입력하세요.",
  badEvery:"파일당 페이지 수는 1 이상의 정수여야 합니다.",pickFirst:"먼저 PDF를 선택하세요.",allPages:"전체 선택",clearSel:"선택 해제",selected:"{n}페이지 선택됨",
  error:"분리를 완료하지 못했습니다",encrypted:"이 PDF에는 열기 암호가 있습니다. 먼저 잠금을 해제하세요."},
 fr:{quota:"Chaque outil est gratuit une fois par jour et par compte/IP ; les admins ont 10 usages gratuits par outil et par jour. Au-delà, le pass tous outils est plus rentable : dès 29 ¥ pour 7 jours, 100+ outils illimités. Traitement local, aucun envoi.",
  pages:"{n} pages",modes:{extract:"Extraire des plages",each:"Une page par fichier",every:"Toutes les N pages",oddEven:"Pages impaires/paires",bookmark:"Par signets",delete:"Supprimer des pages"},
  range:"Plages de pages",rangeHint:"Par exemple 1-3,5,8-10. Séparez les segments par des points-virgules pour un fichier par segment, ex. 1-3;5-8. Vous pouvez aussi cliquer les vignettes.",
  separate:"Un fichier par page",every:"Pages par fichier",oddEvenHint:"Pages impaires dans un fichier, pages paires dans un autre — pratique après un scan recto verso.",
  bookmarkHint:"Divise en chapitres selon le sommaire ; les fichiers portent le titre du chapitre.",noBookmark:"Ce PDF n’a pas de signets. Essayez un autre mode.",
  deleteHint:"Choisissez les pages à retirer ; le reste forme un nouveau PDF.",naming:"Nom des fichiers",namingHint:"Variables : {name}, {pages}, {index}, {label} (titre du chapitre).",
  plan:"Aperçu de la division",files:"{n} fichier(s) à créer",run:"Diviser",busy:"Division…",zip:"Tout télécharger en ZIP",
  ready:"Terminé. Vérifiez les pages de chaque fichier puis téléchargez.",badRange:"Numéros de page invalides. Utilisez la forme 1-3,5 dans la limite des pages.",
  badEvery:"Les pages par fichier doivent être un entier d’au moins 1.",pickFirst:"Choisissez d’abord un PDF.",allPages:"Tout sélectionner",clearSel:"Effacer",selected:"{n} page(s) sélectionnée(s)",
  error:"La division n’a pas abouti",encrypted:"Ce PDF a un mot de passe d’ouverture. Déverrouillez-le d’abord."},
 de:{quota:"Jedes Werkzeug ist einmal täglich pro Konto und IP kostenlos; Admins erhalten 10 kostenlose Nutzungen pro Werkzeug und Tag. Darüber lohnt sich der Pass für alle Werkzeuge: ab 29 ¥ für 7 Tage, 100+ Werkzeuge unbegrenzt. Lokale Verarbeitung, kein Upload.",
  pages:"{n} Seiten",modes:{extract:"Bereiche extrahieren",each:"Jede Seite einzeln",every:"Alle N Seiten",oddEven:"Ungerade/gerade Seiten",bookmark:"Nach Lesezeichen",delete:"Seiten löschen"},
  range:"Seitenbereiche",rangeHint:"Zum Beispiel 1-3,5,8-10. Segmente mit Semikolon trennen ergibt eine Datei pro Segment, z. B. 1-3;5-8. Miniaturen unten sind ebenfalls anklickbar.",
  separate:"Eine Datei pro Seite",every:"Seiten pro Datei",oddEvenHint:"Ungerade Seiten in eine Datei, gerade in eine andere — praktisch nach Duplex-Scans.",
  bookmarkHint:"Teilt nach Inhaltsverzeichnis in Kapiteldateien mit Kapitelnamen.",noBookmark:"Diese PDF hat keine Lesezeichen. Bitte anderen Modus wählen.",
  deleteHint:"Zu entfernende Seiten wählen; der Rest wird eine neue PDF.",naming:"Dateinamen",namingHint:"Variablen: {name}, {pages}, {index}, {label} (Kapiteltitel).",
  plan:"Teilungsvorschau",files:"Erstellt {n} Datei(en)",run:"Jetzt teilen",busy:"Teilen…",zip:"Alle als ZIP herunterladen",
  ready:"Fertig. Seiten je Datei prüfen und herunterladen.",badRange:"Ungültige Seitenzahlen. Form 1-3,5 innerhalb der Seitenzahl verwenden.",
  badEvery:"Seiten pro Datei muss eine ganze Zahl ab 1 sein.",pickFirst:"Bitte zuerst eine PDF wählen.",allPages:"Alle auswählen",clearSel:"Auswahl löschen",selected:"{n} Seite(n) ausgewählt",
  error:"Teilen konnte nicht abgeschlossen werden",encrypted:"Diese PDF hat ein Öffnungspasswort. Bitte zuerst entsperren."},
 es:{quota:"Cada herramienta es gratis una vez al día por cuenta e IP; los administradores tienen 10 usos gratis por herramienta al día. Después, el pase de todas las herramientas conviene más: desde 29 ¥ por 7 días, 100+ herramientas sin límite. Procesamiento local, sin subidas.",
  pages:"{n} páginas",modes:{extract:"Extraer rangos",each:"Cada página por separado",every:"Cada N páginas",oddEven:"Páginas impares/pares",bookmark:"Por marcadores",delete:"Eliminar páginas"},
  range:"Rangos de páginas",rangeHint:"Por ejemplo 1-3,5,8-10. Separa segmentos con punto y coma para un archivo por segmento, ej. 1-3;5-8. También puedes tocar las miniaturas.",
  separate:"Un archivo por página",every:"Páginas por archivo",oddEvenHint:"Impares en un archivo y pares en otro, útil tras escanear a doble cara.",
  bookmarkHint:"Divide en capítulos según el índice; los archivos llevan el título del capítulo.",noBookmark:"Este PDF no tiene marcadores. Prueba otro modo.",
  deleteHint:"Elige las páginas a quitar; el resto forma un PDF nuevo.",naming:"Nombre de archivos",namingHint:"Variables: {name}, {pages}, {index}, {label} (título del capítulo).",
  plan:"Vista previa",files:"Se crearán {n} archivo(s)",run:"Dividir ahora",busy:"Dividiendo…",zip:"Descargar todo en ZIP",
  ready:"Listo. Revisa las páginas de cada archivo y descarga.",badRange:"Números de página no válidos. Usa la forma 1-3,5 dentro del total.",
  badEvery:"Las páginas por archivo deben ser un entero desde 1.",pickFirst:"Elige primero un PDF.",allPages:"Seleccionar todo",clearSel:"Limpiar",selected:"{n} página(s) seleccionada(s)",
  error:"La división no se completó",encrypted:"Este PDF tiene contraseña de apertura. Desbloquéalo primero."},
 pt:{quota:"Cada ferramenta é grátis uma vez por dia por conta e IP; admins têm 10 usos grátis por ferramenta ao dia. Depois, o passe de todas as ferramentas compensa mais: a partir de 29 ¥ por 7 dias, 100+ ferramentas sem limite. Processamento local, sem envio.",
  pages:"{n} páginas",modes:{extract:"Extrair intervalos",each:"Cada página separada",every:"A cada N páginas",oddEven:"Páginas ímpares/pares",bookmark:"Por marcadores",delete:"Excluir páginas"},
  range:"Intervalos de páginas",rangeHint:"Por exemplo 1-3,5,8-10. Separe segmentos com ponto e vírgula para um arquivo por segmento, ex. 1-3;5-8. Também pode clicar nas miniaturas.",
  separate:"Um arquivo por página",every:"Páginas por arquivo",oddEvenHint:"Ímpares num arquivo e pares noutro — útil após digitalizar frente e verso.",
  bookmarkHint:"Divide em capítulos pelo sumário; os arquivos levam o título do capítulo.",noBookmark:"Este PDF não tem marcadores. Experimente outro modo.",
  deleteHint:"Escolha as páginas a remover; o resto forma um novo PDF.",naming:"Nome dos arquivos",namingHint:"Variáveis: {name}, {pages}, {index}, {label} (título do capítulo).",
  plan:"Pré-visualização",files:"Vai criar {n} arquivo(s)",run:"Dividir agora",busy:"Dividindo…",zip:"Baixar tudo em ZIP",
  ready:"Pronto. Confira as páginas de cada arquivo e baixe.",badRange:"Números de página inválidos. Use a forma 1-3,5 dentro do total.",
  badEvery:"Páginas por arquivo deve ser um inteiro a partir de 1.",pickFirst:"Escolha primeiro um PDF.",allPages:"Selecionar tudo",clearSel:"Limpar",selected:"{n} página(s) selecionada(s)",
  error:"A divisão não foi concluída",encrypted:"Este PDF tem senha de abertura. Desbloqueie primeiro."},
 ar:{quota:"كل أداة مجانية مرة واحدة يوميًا لكل حساب وعنوان IP، وللمشرفين 10 مرات مجانية لكل أداة يوميًا. بعد ذلك تكون باقة كل الأدوات أوفر: من 29 يوانًا لمدة 7 أيام، أكثر من 100 أداة بلا حدود. المعالجة محلية دون رفع الملفات.",
  pages:"{n} صفحة",modes:{extract:"استخراج نطاقات",each:"كل صفحة منفصلة",every:"كل N صفحة",oddEven:"الصفحات الفردية/الزوجية",bookmark:"حسب الإشارات المرجعية",delete:"حذف الصفحات"},
  range:"نطاقات الصفحات",rangeHint:"مثال 1-3,5,8-10. افصل المقاطع بفاصلة منقوطة ليصبح كل مقطع ملفًا، مثل 1-3;5-8. يمكنك أيضًا النقر على المصغرات.",
  separate:"ملف لكل صفحة",every:"الصفحات في كل ملف",oddEvenHint:"الصفحات الفردية في ملف والزوجية في آخر، مفيد بعد المسح على الوجهين.",
  bookmarkHint:"يقسم إلى فصول حسب فهرس المستند وتسمى الملفات بعناوين الفصول.",noBookmark:"لا توجد إشارات مرجعية في هذا الملف. جرّب وضعًا آخر.",
  deleteHint:"اختر الصفحات المراد حذفها وسيصبح الباقي ملف PDF جديدًا.",naming:"قاعدة تسمية الملفات",namingHint:"المتغيرات: {name} و{pages} و{index} و{label} (عنوان الفصل).",
  plan:"معاينة التقسيم",files:"سيتم إنشاء {n} ملف",run:"ابدأ التقسيم",busy:"جارٍ التقسيم…",zip:"تنزيل الكل ZIP",
  ready:"اكتمل. تحقق من صفحات كل ملف ثم نزّله.",badRange:"أرقام الصفحات غير صحيحة. استخدم صيغة 1-3,5 ضمن عدد الصفحات.",
  badEvery:"يجب أن تكون الصفحات في كل ملف عددًا صحيحًا من 1 فأكثر.",pickFirst:"اختر ملف PDF أولًا.",allPages:"تحديد الكل",clearSel:"مسح التحديد",selected:"تم تحديد {n} صفحة",
  error:"لم يكتمل التقسيم",encrypted:"لهذا الملف كلمة مرور للفتح. أزلها أولًا ثم قسّم."},
};

function Thumb({file,page}:{file:File;page:number}){
 const canvas=useRef<HTMLCanvasElement>(null),host=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  let cancelled=false,started=false;
  const draw=async()=>{if(started||cancelled)return;started=true;const lease=previewDocuments.acquire(file);
   try{const pdf=await lease.document;if(cancelled)return;
    const rendered=await renderPdfPage(pdf,page+1,.22);
    if(!cancelled&&canvas.current){canvas.current.width=rendered.width;canvas.current.height=rendered.height;canvas.current.getContext("2d")?.drawImage(rendered.canvas,0,0)}
   }catch{/* page number stays visible if preview fails */}
   finally{lease.release()}};
  const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();void draw()}},{rootMargin:"120px"});
  if(host.current)observer.observe(host.current);
  return()=>{cancelled=true;observer.disconnect()};
 },[file,page]);
 return <div ref={host} className="flex h-32 items-center justify-center overflow-hidden rounded-lg bg-slate-100 p-2">
  <canvas ref={canvas} aria-hidden="true" className="max-h-full max-w-full bg-white shadow-sm"/></div>;
}

export default function PdfPageToolsWorkbench({toolId="split-pdf",preset="each"}:{toolId?:string;preset?:PdfPageMode}){
 const{lang}=useLingxiLang();const c=D[lang]??D.en;
 const[file,setFile]=useState<File|null>(null),[total,setTotal]=useState(0);
 const[mode,setMode]=useState<PdfPageMode>(preset);
 const[range,setRange]=useState(""),[separate,setSeparate]=useState(false),[every,setEvery]=useState("5");
 const[selected,setSelected]=useState<Set<number>>(new Set());
 const[marks,setMarks]=useState<{title:string;page:number}[]|null>(null);
 const[naming,setNaming]=useState("{name}-p{pages}");
 const[busy,setBusy]=useState(false),[error,setError]=useState(""),[accessError,setAccessError]=useState("");
 const[results,setResults]=useState<ToolResultFile[]>([]),[quotaNote,setQuotaNote]=useState("");
 const version=useRef(0),opened=useRef(false);

 useEffect(()=>{
  if(opened.current)return;opened.current=true;
  trackToolEvent("tool_open",toolId);
  if(TOOL_PASS_ENFORCED){
   fetch(`/api/tools/access?toolSlug=${encodeURIComponent(toolId)}`,{credentials:"same-origin",cache:"no-store"})
    .then(r=>r.json()).then(data=>{
     const remaining=[data?.freeRemaining,data?.remaining,data?.free_remaining,data?.remainingFree].find(v=>typeof v==="number");
     if(typeof remaining==="number")setQuotaNote(lang==="zh"?`今日免费剩余 ${remaining} 次`:`${remaining} free use(s) left today`);
     else if(data?.accessKind==="pass")setQuotaNote(lang==="zh"?"工具包已开通，不限次使用":"Tools pass active: unlimited use");
    }).catch(()=>{});
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[toolId]);

 async function choose(next:File[]){
  const revision=++version.current;
  const picked=next[0]||null;
  setFile(picked);setTotal(0);setResults([]);setError("");setAccessError("");setSelected(new Set());setMarks(null);setRange("");
  if(!picked)return;
  trackToolEvent("file_selected",toolId,{file_count:1});
  try{
   const{PDFDocument}=await import("pdf-lib");
   const doc=await PDFDocument.load(await picked.arrayBuffer(),{ignoreEncryption:false});
   const count=doc.getPageCount();
   if(count>MAX_PAGES)throw new Error("PAGE_LIMIT");
   if(version.current===revision)setTotal(count);
   // Bookmarks via pdf.js outline; failure only disables that mode.
   try{
    const lease=previewDocuments.acquire(picked);
    try{
     const pdf=await lease.document;
     const outline=await pdf.getOutline().catch(()=>null);
     const found:{title:string;page:number}[]=[];
     const walk=async(items:any[])=>{
      for(const item of items||[]){
       try{
        const dest=typeof item.dest==="string"?await pdf.getDestination(item.dest):item.dest;
        if(Array.isArray(dest)&&dest[0])found.push({title:String(item.title||""),page:await pdf.getPageIndex(dest[0])});
       }catch{/* skip unresolvable bookmark */}
       if(item.items?.length)await walk(item.items);
      }
     };
     await walk(outline||[]);
     if(version.current===revision)setMarks(found);
    }finally{lease.release()}
   }catch{if(version.current===revision)setMarks([])}
  }catch(e){
   if(version.current!==revision)return;
   const msg=e instanceof Error?e.message:String(e);
   setError(/encrypt|password/i.test(msg)?c.encrypted:`${c.error} · ${msg}`);
  }
 }

 const plan=useMemo(():PdfSplitGroup[]|null=>{
  if(!total)return null;
  switch(mode){
   case "each":return planEach(total);
   case "every":{const n=Number(every);return Number.isSafeInteger(n)&&n>=1?planEvery(total,n):null}
   case "oddEven":return planOddEven(total);
   case "bookmark":return marks&&marks.length?planBookmarks(total,marks):null;
   case "delete":{
    const pages=range.trim()?parsePageRange(range,total):[...selected].sort((a,b)=>a-b);
    return pages&&pages.length?planDelete(total,pages):null;
   }
   default:{
    if(range.includes(";")||range.includes("；")){
     const segments=parsePageSegments(range,total);
     return segments;
    }
    const pages=range.trim()?parsePageRange(range,total):[...selected].sort((a,b)=>a-b);
    return pages&&pages.length?planExtract(pages,separate):null;
   }
  }
 },[mode,total,range,separate,every,selected,marks]);

 const names=useMemo(()=>file&&plan?outputNames(naming,file.name,plan):[],[file,plan,naming]);

 function togglePage(page:number){
  setResults([]);
  setSelected(prev=>{const next=new Set(prev);if(next.has(page))next.delete(page);else next.add(page);return next});
  if(range.trim())setRange("");
 }

 async function run(){
  if(!file){setError(c.pickFirst);return}
  if(!plan||!plan.length){
   setError(mode==="every"?c.badEvery:mode==="bookmark"?c.noBookmark:c.badRange);return;
  }
  setBusy(true);setError("");setAccessError("");setResults([]);
  const started=performance.now();
  trackToolEvent("process_started",toolId,{file_count:1});
  try{
   if(TOOL_PASS_ENFORCED)await claimToolStart(toolId,1);
   const{PDFDocument}=await import("pdf-lib");
   const src=await PDFDocument.load(await file.arrayBuffer(),{ignoreEncryption:false});
   const outputs:ToolResultFile[]=[];
   for(let i=0;i<plan.length;i++){
    const out=await PDFDocument.create();
    const copied=await out.copyPages(src,plan[i].pages);
    copied.forEach(p=>out.addPage(p));
    const bytes=await out.save();
    const copy=new Uint8Array(bytes.length);copy.set(bytes);
    const blob=new Blob([copy.buffer],{type:"application/pdf"});
    outputs.push({name:names[i],blob,mime:"application/pdf",size:blob.size});
   }
   setResults(outputs);
   trackToolEvent("process_completed",toolId,{file_count:outputs.length,duration_ms:performance.now()-started});
  }catch(e){
   if(e instanceof ToolAccessError)setAccessError(toolAccessMessage(lang,e.code));
   else setError(`${c.error} · ${e instanceof Error?e.message:String(e)}`);
   trackToolEvent("process_failed",toolId,{duration_ms:performance.now()-started});
  }finally{setBusy(false)}
 }

 async function downloadZip(){
  if(!results.length||!file)return;
  const{default:JSZip}=await import("jszip");
  const zip=new JSZip();
  for(const r of results)zip.file(r.name,r.blob);
  const blob=await zip.generateAsync({type:"blob",compression:"STORE"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;a.download=`${file.name.replace(/\.pdf$/i,"")}-split.zip`;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),4000);
 }

 const selectable=mode==="extract"||mode==="delete";
 const inputCls="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2.5 text-[var(--lx-ink)] outline-none focus:border-[var(--lx-line-strong)]";

 return <div className="space-y-5">
  <div className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-4 text-sm text-[var(--lx-muted)]">
   <p>{c.quota}</p>
   {quotaNote&&<p className="mt-1 font-medium text-[var(--lx-ink)]">{quotaNote}</p>}
  </div>

  <FileDropzone accept="application/pdf,.pdf" maxFiles={1} maxSizeMB={200} files={file?[file]:[]} onChange={choose} disabled={busy} kind="pdf"/>

  {file&&total>0&&<>
   <p className="text-sm text-[var(--lx-ink)]">{file.name} · {c.pages.replace("{n}",String(total))}</p>

   <div className="flex flex-wrap gap-2" role="tablist" aria-label="mode">
    {(Object.keys(c.modes) as PdfPageMode[]).map(m=>
     <button key={m} type="button" role="tab" aria-selected={mode===m}
      onClick={()=>{setMode(m);setResults([]);setError("")}}
      className={`rounded-full px-4 py-2 text-sm ${mode===m?"bg-[var(--lx-ink)] text-[var(--lx-bg)]":"border border-[var(--lx-line)] bg-[var(--lx-panel)] text-[var(--lx-ink)]"}`}>
      {c.modes[m]}</button>)}
   </div>

   {selectable&&<div>
    <label className="block text-sm text-[var(--lx-muted)]">{c.range}
     <input value={range} onChange={e=>{setRange(e.target.value);setResults([])}}
      placeholder={mode==="delete"?"2,5-6":"1-3,5;8-10"} className={inputCls}/>
    </label>
    <p className="mt-1 text-xs text-[var(--lx-muted)]">{mode==="delete"?c.deleteHint:c.rangeHint}</p>
    {mode==="extract"&&<label className="mt-2 flex items-center gap-2 text-sm text-[var(--lx-ink)]">
     <input type="checkbox" checked={separate} onChange={e=>setSeparate(e.target.checked)}/>{c.separate}</label>}
   </div>}
   {mode==="every"&&<label className="block max-w-xs text-sm text-[var(--lx-muted)]">{c.every}
    <input value={every} inputMode="numeric" onChange={e=>{setEvery(e.target.value.replace(/[^\d]/g,""));setResults([])}} className={inputCls}/></label>}
   {mode==="oddEven"&&<p className="text-sm text-[var(--lx-muted)]">{c.oddEvenHint}</p>}
   {mode==="bookmark"&&<p className="text-sm text-[var(--lx-muted)]">
    {marks===null?"…":marks.length?`${c.bookmarkHint} (${marks.length})`:c.noBookmark}</p>}

   <div>
    <div className="mb-2 flex flex-wrap items-center gap-3 text-sm">
     <span className="text-[var(--lx-muted)]">{c.selected.replace("{n}",String(selected.size))}</span>
     {selectable&&<>
      <button type="button" className="underline" onClick={()=>{setSelected(new Set(Array.from({length:total},(_,i)=>i)));setRange("")}}>{c.allPages}</button>
      <button type="button" className="underline" onClick={()=>setSelected(new Set())}>{c.clearSel}</button>
     </>}
    </div>
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
     {Array.from({length:Math.min(total,THUMB_LIMIT)},(_,i)=>
      <button key={i} type="button" disabled={!selectable} onClick={()=>togglePage(i)}
       aria-pressed={selected.has(i)}
       className={`rounded-xl border p-1.5 text-center ${selected.has(i)?"border-[var(--lx-ink)] ring-2 ring-[var(--lx-ink)]":"border-[var(--lx-line)]"} ${selectable?"cursor-pointer":"cursor-default"}`}>
       <Thumb file={file} page={i}/>
       <span className="mt-1 block text-xs text-[var(--lx-muted)]">{i+1}</span>
      </button>)}
    </div>
    {total>THUMB_LIMIT&&<p className="mt-2 text-xs text-[var(--lx-muted)]">… {total}</p>}
   </div>

   <label className="block max-w-md text-sm text-[var(--lx-muted)]">{c.naming}
    <input value={naming} onChange={e=>setNaming(e.target.value)} className={inputCls}/>
    <span className="mt-1 block text-xs">{c.namingHint}</span>
   </label>

   <div className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-4 text-sm">
    <p className="font-medium text-[var(--lx-ink)]">{c.plan}
     {plan?` · ${c.files.replace("{n}",String(plan.length))}`:""}</p>
    {plan&&<ul className="mt-2 max-h-48 space-y-1 overflow-auto text-[var(--lx-muted)]">
     {plan.slice(0,100).map((g,i)=><li key={i}>{names[i]} — {summarizePages(g.pages)}</li>)}
     {plan.length>100&&<li>… {plan.length}</li>}
    </ul>}
   </div>

   <button type="button" disabled={busy||!plan?.length} onClick={run}
    className="rounded-xl bg-[var(--lx-ink)] px-6 py-3 text-sm text-[var(--lx-bg)] disabled:opacity-40">
    {busy?c.busy:c.run}</button>
  </>}

  {!!results.length&&<>
   <ResultPanel files={results} messageZh={c.ready} messageEn={c.ready} sourceSlug={toolId}/>
   {results.length>1&&<button type="button" onClick={downloadZip}
    className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-5 py-2.5 text-sm text-[var(--lx-ink)]">{c.zip}</button>}
   <ToolPassUpgradeLink afterResult/>
  </>}
  {accessError&&<p role="alert" className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-4 text-sm text-[var(--lx-ink)]">{accessError}</p>}
  {error&&<p role="alert" className="rounded-xl border border-[var(--lx-danger)] bg-[var(--lx-panel)] p-4 text-sm text-[var(--lx-danger)]">{error}</p>}
 </div>;
}
