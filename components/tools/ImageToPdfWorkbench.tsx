"use client";
import {useEffect,useMemo,useRef,useState,type PointerEvent} from "react";
import {PDFDocument,StandardFonts} from "pdf-lib";
import FileDropzone from "@/components/tools/FileDropzone";
import ResultPanel from "@/components/tools/ResultPanel";
import {useLingxiLang,type LingxiLang} from "@/lib/lingxi-i18n";
import type {ToolResultFile} from "@/lib/tools/types";
import {useIncomingToolFiles} from "@/lib/tools/workspace/use-incoming-tool-files";
import {claimToolStart,ToolAccessError,toolAccessMessage} from "@/lib/tools/commerce/tool-start-client";
import {createOcrWorker} from "@/lib/tools/shared/ocr-runtime";

/* 图片转 PDF 极致版：任意图片格式、每页多图拼版、压缩质量/目标大小、
   可选 OCR 可搜索文字层、额度人话。全部浏览器本地处理，不上传。 */
type PageSize="fit"|"a4"|"a5"|"letter";
type Orientation="auto"|"portrait"|"landscape";
type Margin="none"|"small"|"big";
type PerPage=1|2|4|6|9;
type Quality="original"|"balanced"|"small";
type Item={file:File;url:string;rotate:0|90|180|270};
type C={lead:string;quota:string;run:string;busy:string;ready:string;error:string;pageSize:string;orientation:string;margin:string;fit:string;a4:string;a5:string;letter:string;auto:string;portrait:string;landscape:string;none:string;small:string;big:string;up:string;down:string;remove:string;rotate:string;perPage:string;perPageUnit:string;quality:string;qOriginal:string;qBalanced:string;qSmall:string;target:string;targetHint:string;ocr:string;ocrHint:string;ocrLang:string;filename:string;pages:string;progress:string;targetMiss:string};
const D:Record<LingxiLang,C>={
 zh:{lead:"多张图片合成一个 PDF，拖动调整顺序，可拼版、压缩，还能加可搜索文字层。图片只在你的浏览器里处理，不上传。",quota:"每日免费限额内可用，超出开通工具包，有效期内无限使用全场100+实用工具，超级划算。",run:"生成 PDF",busy:"正在生成…",ready:"PDF 已生成，可以核对页数后下载。",error:"图片转 PDF 没有完成，请换一张图片再试",pageSize:"页面大小",orientation:"方向",margin:"边距",fit:"按图片原尺寸",a4:"A4",a5:"A5",letter:"US Letter",auto:"自动",portrait:"竖向",landscape:"横向",none:"无",small:"小",big:"大",up:"上移",down:"下移",remove:"移除",rotate:"旋转",perPage:"每页图片",perPageUnit:"张",quality:"画质与体积",qOriginal:"原图画质（文件较大）",qBalanced:"均衡（推荐）",qSmall:"更小文件",target:"目标大小（MB，可选）",targetHint:"填了就自动压缩到接近这个大小，适合微信/邮箱发送上限",ocr:"加可搜索文字层（OCR）",ocrHint:"识别图片里的文字藏进 PDF，之后能搜索、复制；处理会慢一些",ocrLang:"识别语言",filename:"文件名",pages:"预计页数",progress:"正在处理第 {a}/{b} 张",targetMiss:"已尽量压缩，仍略高于目标大小"},
 en:{lead:"Combine images into one PDF: reorder, tile several per page, compress, and optionally add a searchable text layer. Images are processed locally in your browser, never uploaded.",quota:"One free PDF every day. After that, the all-tools pass is better value (7 days / 30 days, 100+ tools included).",run:"Create PDF",busy:"Creating…",ready:"The PDF is ready. Review the page count before downloading.",error:"Image-to-PDF did not finish. Try another image.",pageSize:"Page size",orientation:"Orientation",margin:"Margin",fit:"Fit image size",a4:"A4",a5:"A5",letter:"US Letter",auto:"Auto",portrait:"Portrait",landscape:"Landscape",none:"None",small:"Small",big:"Large",up:"Up",down:"Down",remove:"Remove",rotate:"Rotate",perPage:"Images per page",perPageUnit:"",quality:"Quality & size",qOriginal:"Original quality (larger file)",qBalanced:"Balanced (recommended)",qSmall:"Smaller file",target:"Target size (MB, optional)",targetHint:"Compress automatically toward this size, e.g. for chat or email limits",ocr:"Add searchable text layer (OCR)",ocrHint:"Recognize text inside images so the PDF can be searched and copied; slower",ocrLang:"OCR language",filename:"File name",pages:"Estimated pages",progress:"Processing image {a}/{b}",targetMiss:"Compressed as much as possible; still slightly above target"},
 ja:{lead:"複数の画像を1つのPDFに。順序変更、1ページ複数枚、圧縮、検索可能テキスト層も追加できます。ブラウザ内で処理し、アップロードしません。",quota:"毎日の無料枠内で利用できます。超過後はツールパスで、有効期間中100以上のツールを無制限に使えます。とてもお得です。",run:"PDFを生成",busy:"生成中…",ready:"PDFを生成しました。ページ数を確認して保存できます。",error:"PDFを生成できませんでした。別の画像でお試しください。",pageSize:"用紙サイズ",orientation:"向き",margin:"余白",fit:"画像サイズ",a4:"A4",a5:"A5",letter:"US Letter",auto:"自動",portrait:"縦",landscape:"横",none:"なし",small:"小",big:"大",up:"上へ",down:"下へ",remove:"削除",rotate:"回転",perPage:"1ページの枚数",perPageUnit:"枚",quality:"画質と容量",qOriginal:"原画質（大きめ）",qBalanced:"バランス（推奨）",qSmall:"小さく",target:"目標サイズ（MB・任意）",targetHint:"この大きさに近づくよう自動圧縮します",ocr:"検索可能テキスト層（OCR）",ocrHint:"画像内の文字を認識して検索・コピー可能にします。少し時間がかかります",ocrLang:"認識言語",filename:"ファイル名",pages:"予定ページ数",progress:"{a}/{b} 枚目を処理中",targetMiss:"できるだけ圧縮しましたが目標を少し超えています"},
 ko:{lead:"여러 이미지를 하나의 PDF로: 순서 변경, 한 페이지에 여러 장, 압축, 검색 가능한 텍스트 레이어까지. 브라우저에서 처리하며 업로드하지 않습니다.",quota:"매일 무료 한도 내에서 사용할 수 있습니다. 초과 시 이용권을 개통하면 유효기간 동안 100개 이상의 도구를 무제한으로 사용할 수 있어 매우 경제적입니다.",run:"PDF 생성",busy:"생성 중…",ready:"PDF가 준비되었습니다. 페이지 수를 확인한 후 저장하세요.",error:"이미지 PDF 변환을 완료하지 못했습니다. 다른 이미지를 시도하세요.",pageSize:"페이지 크기",orientation:"방향",margin:"여백",fit:"이미지 크기",a4:"A4",a5:"A5",letter:"US Letter",auto:"자동",portrait:"세로",landscape:"가로",none:"없음",small:"작게",big:"크게",up:"위로",down:"아래로",remove:"삭제",rotate:"회전",perPage:"페이지당 이미지",perPageUnit:"장",quality:"화질과 용량",qOriginal:"원본 화질(용량 큼)",qBalanced:"균형(추천)",qSmall:"더 작게",target:"목표 크기(MB, 선택)",targetHint:"이 크기에 가깝게 자동 압축합니다",ocr:"검색 가능한 텍스트 레이어(OCR)",ocrHint:"이미지 속 글자를 인식해 검색·복사 가능하게 합니다. 조금 느립니다",ocrLang:"인식 언어",filename:"파일 이름",pages:"예상 페이지",progress:"{a}/{b}번째 이미지 처리 중",targetMiss:"최대한 압축했지만 목표보다 조금 큽니다"},
 fr:{lead:"Réunissez des images en un PDF : réorganisez, plusieurs par page, compression et couche texte cherchable en option. Traitement local, aucun envoi.",quota:"Un PDF gratuit par jour. Ensuite, le pass tous outils est plus avantageux (7 ou 30 jours, 100+ outils).",run:"Créer le PDF",busy:"Création…",ready:"Le PDF est prêt. Vérifiez le nombre de pages avant de télécharger.",error:"La création du PDF n’a pas abouti. Essayez une autre image.",pageSize:"Format",orientation:"Orientation",margin:"Marge",fit:"Taille de l’image",a4:"A4",a5:"A5",letter:"US Letter",auto:"Auto",portrait:"Portrait",landscape:"Paysage",none:"Aucune",small:"Petite",big:"Grande",up:"Monter",down:"Descendre",remove:"Supprimer",rotate:"Pivoter",perPage:"Images par page",perPageUnit:"",quality:"Qualité et taille",qOriginal:"Qualité originale (plus gros)",qBalanced:"Équilibrée (recommandée)",qSmall:"Plus petit",target:"Taille cible (Mo, optionnel)",targetHint:"Compression automatique vers cette taille",ocr:"Couche texte cherchable (OCR)",ocrHint:"Reconnaît le texte des images pour chercher et copier ; plus lent",ocrLang:"Langue OCR",filename:"Nom du fichier",pages:"Pages estimées",progress:"Image {a}/{b} en cours",targetMiss:"Compressé au maximum, encore légèrement au-dessus de la cible"},
 de:{lead:"Bilder zu einem PDF: sortieren, mehrere pro Seite, komprimieren, optional durchsuchbare Textebene. Lokal im Browser, kein Upload.",quota:"Ein PDF pro Tag kostenlos. Danach ist der Alle-Tools-Pass günstiger (7/30 Tage, 100+ Tools).",run:"PDF erstellen",busy:"Erstellung…",ready:"PDF ist fertig. Seitenzahl vor dem Download prüfen.",error:"PDF-Erstellung fehlgeschlagen. Anderes Bild versuchen.",pageSize:"Seitengröße",orientation:"Ausrichtung",margin:"Rand",fit:"Bildgröße",a4:"A4",a5:"A5",letter:"US Letter",auto:"Automatisch",portrait:"Hochformat",landscape:"Querformat",none:"Keine",small:"Klein",big:"Groß",up:"Nach oben",down:"Nach unten",remove:"Entfernen",rotate:"Drehen",perPage:"Bilder pro Seite",perPageUnit:"",quality:"Qualität & Größe",qOriginal:"Originalqualität (größer)",qBalanced:"Ausgewogen (empfohlen)",qSmall:"Kleiner",target:"Zielgröße (MB, optional)",targetHint:"Automatisch auf diese Größe komprimieren",ocr:"Durchsuchbare Textebene (OCR)",ocrHint:"Text in Bildern erkennen, damit das PDF durchsuchbar ist; langsamer",ocrLang:"OCR-Sprache",filename:"Dateiname",pages:"Geschätzte Seiten",progress:"Bild {a}/{b} wird verarbeitet",targetMiss:"Maximal komprimiert, noch etwas über dem Ziel"},
 es:{lead:"Une imágenes en un PDF: reordena, varias por página, compresión y capa de texto buscable opcional. Procesamiento local, sin subir nada.",quota:"Un PDF gratis al día. Después, el pase de todas las herramientas conviene más (7/30 días, 100+ herramientas).",run:"Crear PDF",busy:"Creando…",ready:"El PDF está listo. Revisa el número de páginas antes de descargar.",error:"No se pudo crear el PDF. Prueba otra imagen.",pageSize:"Tamaño",orientation:"Orientación",margin:"Margen",fit:"Tamaño de imagen",a4:"A4",a5:"A5",letter:"US Letter",auto:"Automática",portrait:"Vertical",landscape:"Horizontal",none:"Ninguno",small:"Pequeño",big:"Grande",up:"Subir",down:"Bajar",remove:"Quitar",rotate:"Girar",perPage:"Imágenes por página",perPageUnit:"",quality:"Calidad y tamaño",qOriginal:"Calidad original (más grande)",qBalanced:"Equilibrada (recomendada)",qSmall:"Más pequeño",target:"Tamaño objetivo (MB, opcional)",targetHint:"Comprime automáticamente hacia este tamaño",ocr:"Capa de texto buscable (OCR)",ocrHint:"Reconoce el texto de las imágenes para buscar y copiar; más lento",ocrLang:"Idioma OCR",filename:"Nombre del archivo",pages:"Páginas estimadas",progress:"Procesando imagen {a}/{b}",targetMiss:"Comprimido al máximo; aún algo por encima del objetivo"},
 pt:{lead:"Junte imagens em um PDF: reordene, várias por página, compressão e camada de texto pesquisável opcional. Processamento local, sem envio.",quota:"Um PDF grátis por dia. Depois, o passe de todas as ferramentas compensa mais (7/30 dias, 100+ ferramentas).",run:"Criar PDF",busy:"Criando…",ready:"O PDF está pronto. Confira o número de páginas antes de baixar.",error:"Não foi possível criar o PDF. Tente outra imagem.",pageSize:"Tamanho",orientation:"Orientação",margin:"Margem",fit:"Tamanho da imagem",a4:"A4",a5:"A5",letter:"US Letter",auto:"Automática",portrait:"Retrato",landscape:"Paisagem",none:"Nenhuma",small:"Pequena",big:"Grande",up:"Subir",down:"Descer",remove:"Remover",rotate:"Girar",perPage:"Imagens por página",perPageUnit:"",quality:"Qualidade e tamanho",qOriginal:"Qualidade original (maior)",qBalanced:"Equilibrada (recomendada)",qSmall:"Menor",target:"Tamanho alvo (MB, opcional)",targetHint:"Comprime automaticamente para perto deste tamanho",ocr:"Camada de texto pesquisável (OCR)",ocrHint:"Reconhece o texto das imagens para buscar e copiar; mais lento",ocrLang:"Idioma OCR",filename:"Nome do arquivo",pages:"Páginas estimadas",progress:"Processando imagem {a}/{b}",targetMiss:"Comprimido ao máximo; ainda um pouco acima do alvo"},
 ar:{lead:"اجمع الصور في ملف PDF واحد: رتّبها، عدة صور في الصفحة، ضغط، وطبقة نص قابلة للبحث اختيارية. المعالجة محلية دون رفع.",quota:"ملف PDF واحد مجاناً كل يوم. بعد ذلك تصبح باقة كل الأدوات أوفر (7/30 يوماً، أكثر من 100 أداة).",run:"إنشاء PDF",busy:"جارٍ الإنشاء…",ready:"ملف PDF جاهز. راجع عدد الصفحات قبل التنزيل.",error:"تعذر إنشاء PDF. جرّب صورة أخرى.",pageSize:"حجم الصفحة",orientation:"الاتجاه",margin:"الهامش",fit:"حجم الصورة",a4:"A4",a5:"A5",letter:"US Letter",auto:"تلقائي",portrait:"عمودي",landscape:"أفقي",none:"بدون",small:"صغير",big:"كبير",up:"أعلى",down:"أسفل",remove:"إزالة",rotate:"تدوير",perPage:"صور في الصفحة",perPageUnit:"",quality:"الجودة والحجم",qOriginal:"الجودة الأصلية (أكبر)",qBalanced:"متوازنة (موصى بها)",qSmall:"أصغر",target:"الحجم المستهدف (MB، اختياري)",targetHint:"ضغط تلقائي للاقتراب من هذا الحجم",ocr:"طبقة نص قابلة للبحث (OCR)",ocrHint:"يتعرف على نص الصور للبحث والنسخ؛ أبطأ قليلاً",ocrLang:"لغة OCR",filename:"اسم الملف",pages:"الصفحات المتوقعة",progress:"معالجة الصورة {a}/{b}",targetMiss:"تم الضغط قدر الإمكان؛ ما زال أعلى قليلاً من الهدف"}
};
const OCR_LANGS:[string,string][]=[["chi_sim+eng","中文+English"],["eng","English"],["chi_tra+eng","繁體+English"],["jpn+eng","日本語"],["kor+eng","한국어"],["fra+eng","Français"],["deu+eng","Deutsch"],["spa+eng","Español"],["por+eng","Português"],["ara+eng","العربية"]];
function marginPt(m:Margin){return m==="none"?0:m==="small"?18:36}
function gridFor(per:PerPage,landscape:boolean):[number,number]{
 if(per===1)return[1,1];if(per===2)return landscape?[2,1]:[1,2];
 if(per===4)return[2,2];if(per===6)return landscape?[3,2]:[2,3];return[3,3];
}
async function decode(file:File):Promise<ImageBitmap>{
 try{return await createImageBitmap(file,{imageOrientation:"from-image"} as ImageBitmapOptions)}
 catch{return await createImageBitmap(file)}
}
/** 按画质档位把图片重编码为 JPEG（透明底铺白）；原图档且为 JPG/PNG 时直通不重编码。 */
async function encodeForPdf(item:Item,quality:Quality,scaleFactor:number):Promise<{bytes:ArrayBuffer;kind:"jpg"|"png";w:number;h:number}>{
 const bmp=await decode(item.file);
 const rot=item.rotate===90||item.rotate===270;
 const srcW=rot?bmp.height:bmp.width,srcH=rot?bmp.width:bmp.height;
 const isPng=/png$/i.test(item.file.type)||/\.png$/i.test(item.file.name);
 const isJpg=/jpe?g$/i.test(item.file.type)||/\.jpe?g$/i.test(item.file.name);
 if(quality==="original"&&scaleFactor>=1&&item.rotate===0&&(isPng||isJpg)){
  return{bytes:await item.file.arrayBuffer(),kind:isPng?"png":"jpg",w:bmp.width,h:bmp.height};
 }
 const maxEdge=quality==="original"?6000:quality==="balanced"?2400:1600;
 const s=Math.min(1,maxEdge/Math.max(srcW,srcH))*scaleFactor;
 const w=Math.max(1,Math.round(srcW*s)),h=Math.max(1,Math.round(srcH*s));
 const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext("2d")!;ctx.fillStyle="#fff";ctx.fillRect(0,0,w,h);
 ctx.translate(w/2,h/2);ctx.rotate(item.rotate*Math.PI/180);
 ctx.drawImage(bmp,-bmp.width*s/2,-bmp.height*s/2,bmp.width*s,bmp.height*s);
 const q=quality==="original"?0.95:quality==="balanced"?0.82:0.68;
 const blob=await new Promise<Blob|null>(r=>canvas.toBlob(r,"image/jpeg",q));
 if(!blob)throw new Error("ENCODE_FAILED");
 return{bytes:await blob.arrayBuffer(),kind:"jpg",w,h};
}
type OcrWord={text:string;x0:number;y0:number;x1:number;y1:number};
async function ocrWords(file:File,lang:string):Promise<{words:OcrWord[];w:number;h:number}>{
 const bmp=await decode(file);
 const worker=await createOcrWorker(lang);
 try{
  const{data}=await worker.recognize(file as never);
  const words:OcrWord[]=[];
  const blocks=(data as {blocks?:{paragraphs:{lines:{words:{text:string;bbox:{x0:number;y0:number;x1:number;y1:number}}[]}[]}[]}[]}).blocks??[];
  for(const b of blocks)for(const p of b.paragraphs)for(const l of p.lines)for(const wd of l.words)
   if(wd.text.trim())words.push({text:wd.text,...wd.bbox});
  return{words,w:bmp.width,h:bmp.height};
 }finally{await worker.terminate().catch(()=>{})}
}
export default function ImageToPdfWorkbench(){
 const{lang}=useLingxiLang();const c=D[lang]??D.en;
 const[items,setItems]=useState<Item[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(""),[result,setResult]=useState<ToolResultFile[]>([]),[note,setNote]=useState("");
 const[pageSize,setPageSize]=useState<PageSize>("a4"),[orientation,setOrientation]=useState<Orientation>("auto"),[margin,setMargin]=useState<Margin>("small");
 const[perPage,setPerPage]=useState<PerPage>(1),[quality,setQuality]=useState<Quality>("balanced"),[targetMB,setTargetMB]=useState("");
 const[ocr,setOcr]=useState(false),[ocrLang,setOcrLang]=useState("chi_sim+eng"),[filename,setFilename]=useState("lingxifield-images");
 const[progress,setProgress]=useState(""),[dragOver,setDragOver]=useState<number|null>(null);
 const dragSource=useRef<number|null>(null),listRef=useRef<HTMLDivElement>(null);
 const orderTouch=useRef<{pointer:number;from:number}|null>(null);
 useEffect(()=>()=>{items.forEach(i=>URL.revokeObjectURL(i.url))},[]); // eslint-disable-line
 function setFiles(files:File[]){
  setItems(prev=>{prev.forEach(i=>URL.revokeObjectURL(i.url));
   return files.map(file=>({file,url:URL.createObjectURL(file),rotate:0 as const}))});
  setResult([]);setError("");setNote("");
 }
 useIncomingToolFiles(async incoming=>{
  try{
   if(incoming.length>100||incoming.some(f=>f.size>50*1024*1024||!f.type.startsWith("image/")))throw Error("INVALID_IMAGES");
   await claimToolStart("image-to-pdf",incoming.length);
   setFiles(incoming);
  }catch(e){setError(e instanceof ToolAccessError?toolAccessMessage(lang,e.code):c.error);throw e}
 });
 function invalidate(){setResult([]);setError("");setNote("")}
 function reorder(index:number,target:number){
  if(index<0||target<0||index>=items.length||target>=items.length||index===target)return;
  invalidate();setItems(cur=>{const next=[...cur];const[p]=next.splice(index,1);next.splice(target,0,p);return next});
 }
 function move(i:number,d:-1|1){reorder(i,i+d)}
 function targetPage(e:PointerEvent<HTMLButtonElement>){
  const el=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>("[data-pdf-sort-index]");
  return el&&listRef.current?.contains(el)?Number(el.dataset.pdfSortIndex):null;
 }
 async function build(scaleFactor:number):Promise<Uint8Array>{
  const out=await PDFDocument.create();
  const font=ocr?await out.embedFont(StandardFonts.Helvetica):null;
  const m=marginPt(margin);
  const groups:Item[][]=[];
  for(let i=0;i<items.length;i+=perPage)groups.push(items.slice(i,i+perPage));
  let done=0;
  for(const group of groups){
   const encoded=[];
   for(const item of group){
    setProgress(c.progress.replace("{a}",String(++done)).replace("{b}",String(items.length)));
    encoded.push({item,...await encodeForPdf(item,quality,scaleFactor)});
   }
   const first=encoded[0];
   let boxW:number,boxH:number;
   if(pageSize==="fit"&&perPage===1){boxW=first.w+ m*2;boxH=first.h+m*2}
   else{
    const base=pageSize==="a5"?[419.53,595.28]:pageSize==="letter"?[612,792]:[595.28,841.89];
    [boxW,boxH]=base as [number,number];
    const landscape=orientation==="landscape"||(orientation==="auto"&&(perPage>2||first.w>first.h));
    if(landscape)[boxW,boxH]=[boxH,boxW];
   }
   const page=out.addPage([boxW,boxH]);
   const landscape=boxW>boxH,[cols,rows]=gridFor(perPage,landscape);
   const gap=perPage>1?8:0;
   const cellW=(boxW-m*2-gap*(cols-1))/cols,cellH=(boxH-m*2-gap*(rows-1))/rows;
   for(let idx=0;idx<encoded.length;idx++){
    const e=encoded[idx];
    const img=e.kind==="png"?await out.embedPng(e.bytes):await out.embedJpg(e.bytes);
    const col=idx%cols,row=Math.floor(idx/cols);
    const cellX=m+col*(cellW+gap),cellTop=boxH-m-row*(cellH+gap);
    const s=pageSize==="fit"&&perPage===1?1:Math.min(cellW/e.w,cellH/e.h);
    const dw=e.w*s,dh=e.h*s;
    const x=cellX+(cellW-dw)/2,y=cellTop-cellH+(cellH-dh)/2;
    page.drawImage(img,{x,y,width:dw,height:dh});
    if(ocr&&font){
     const{words,w:ow,h:oh}=await ocrWords(e.item.file,ocrLang).catch(()=>({words:[] as OcrWord[],w:e.w,h:e.h}));
     for(const wd of words){
      // 标准字体只能编码拉丁字符；其余字符过滤，避免整份生成失败（中文文字层待子集字体）
      const text=wd.text.replace(/[^\x20-\x7EÀ-ÿ]/g,"").trim();
      if(!text)continue;
      const tx=x+(wd.x0/ow)*dw,ty=y+dh-((wd.y1)/oh)*dh;
      const size=Math.max(4,((wd.y1-wd.y0)/oh)*dh*0.9);
      try{page.drawText(text,{x:tx,y:ty,size,font,opacity:0})}catch{/* 单词编码失败跳过 */}
     }
    }
   }
  }
  return out.save();
 }
 async function run(){
  if(!items.length)return;setBusy(true);setError("");setResult([]);setNote("");
  try{
   const target=parseFloat(targetMB);
   let bytes=await build(1);
   if(Number.isFinite(target)&&target>0){
    // 目标大小：按体积比迭代缩放重编码，最多 3 轮
    for(let round=0;round<3&&bytes.length>target*1024*1024;round++){
     const factor=Math.max(0.25,Math.sqrt((target*1024*1024)/bytes.length)*0.92);
     bytes=await build(factor);
    }
    if(bytes.length>target*1024*1024)setNote(c.targetMiss);
   }
   const copy=new Uint8Array(bytes.length);copy.set(bytes);
   const blob=new Blob([copy.buffer],{type:"application/pdf"});
   const name=(filename.trim()||"lingxifield-images").replace(/[\\/:*?"<>|]/g,"-")+".pdf";
   setResult([{name,blob,mime:"application/pdf",size:blob.size}]);
  }catch(e){setError(c.error)}finally{setBusy(false);setProgress("")}
 }
 const estPages=Math.ceil(items.length/perPage)||0;
 const details=useMemo(()=>({pages:estPages,pageSize,orientation,margin}),[estPages,pageSize,orientation,margin]);
 const sel="w-full rounded-xl border bg-[var(--lx-panel)] p-3";
 return <div className="space-y-4">
  <FileDropzone accept="image/*,.jpg,.jpeg,.png,.webp,.bmp,.gif,.heic,.heif" multiple maxFiles={100} maxSizeMB={50}
   files={items.map(i=>i.file)} onChange={setFiles} disabled={busy} kind="image"/>
  <p className="text-sm text-[var(--lx-muted)]">{c.lead}</p>
  <p className="rounded-xl bg-[var(--lx-soft)] px-3 py-2 text-sm">{c.quota}</p>
  {items.length>0&&<div ref={listRef} className="space-y-2 rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] p-3 text-sm">
   {items.map((it,i)=><div key={it.file.name+"-"+it.file.lastModified+"-"+i} data-testid="image-to-pdf-sort-item" data-pdf-sort-index={i} draggable={!busy}
    onDragStart={e=>{dragSource.current=i;e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",String(i))}}
    onDragOver={e=>{if(dragSource.current===null)return;e.preventDefault();e.dataTransfer.dropEffect="move";if(dragOver!==i)setDragOver(i)}}
    onDrop={e=>{if(dragSource.current===null)return;e.preventDefault();reorder(dragSource.current,i);dragSource.current=null;setDragOver(null)}}
    onDragEnd={()=>{dragSource.current=null;setDragOver(null)}}
    className={`flex flex-wrap items-center gap-2 rounded-lg px-2 py-2 sm:flex-nowrap sm:cursor-move ${dragOver===i?"outline outline-2 outline-[var(--lx-line-strong)]":""}`}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={it.url} alt="" className="h-12 w-12 rounded object-cover" style={{transform:`rotate(${it.rotate}deg)`}}/>
    <span className="min-w-0 basis-full truncate sm:flex-1 sm:basis-auto">{i+1}. {it.file.name}</span>
    <button type="button" disabled={busy||items.length<2} data-testid="image-to-pdf-touch-grip"
     aria-label={(lang==="zh"?"拖动调整页序":"Drag to reorder")+": "+it.file.name}
     onPointerDown={e=>{if(busy||e.pointerType==="mouse"||!e.isPrimary)return;orderTouch.current={pointer:e.pointerId,from:i};e.currentTarget.setPointerCapture(e.pointerId);setDragOver(i)}}
     onPointerMove={e=>{if(orderTouch.current?.pointer===e.pointerId)setDragOver(targetPage(e))}}
     onPointerUp={e=>{const s=orderTouch.current;if(s?.pointer!==e.pointerId)return;const t=targetPage(e);orderTouch.current=null;setDragOver(null);if(t!==null)reorder(s.from,t)}}
     onLostPointerCapture={()=>{orderTouch.current=null;setDragOver(null)}}
     onKeyDown={e=>{if(e.key!=="ArrowUp"&&e.key!=="ArrowDown")return;e.preventDefault();move(i,e.key==="ArrowUp"?-1:1)}}
     className="min-h-[44px] min-w-[44px] cursor-grab touch-none rounded-lg border text-xl disabled:opacity-40">⠿</button>
    <button type="button" disabled={busy} onClick={()=>{invalidate();setItems(cur=>cur.map((x,j)=>j===i?{...x,rotate:((x.rotate+90)%360) as Item["rotate"]}:x))}} className="min-h-[44px] rounded-lg border px-3 py-2 text-sm">{c.rotate}</button>
    <button type="button" disabled={i===0||busy} onClick={()=>move(i,-1)} className="min-h-[44px] rounded-lg border px-3 py-2 text-sm">{c.up}</button>
    <button type="button" disabled={i===items.length-1||busy} onClick={()=>move(i,1)} className="min-h-[44px] rounded-lg border px-3 py-2 text-sm">{c.down}</button>
    <button type="button" disabled={busy} onClick={()=>{invalidate();setItems(cur=>cur.filter((_,j)=>j!==i))}} className="min-h-[44px] rounded-lg border px-3 py-2 text-sm">{c.remove}</button>
   </div>)}
  </div>}
  {items.length>0&&<>
   <div className="grid gap-3 sm:grid-cols-3">
    <label className="space-y-1 text-sm"><span>{c.pageSize}</span><select disabled={busy} value={pageSize} onChange={e=>{setPageSize(e.target.value as PageSize);invalidate()}} className={sel}><option value="fit">{c.fit}</option><option value="a4">{c.a4}</option><option value="a5">{c.a5}</option><option value="letter">{c.letter}</option></select></label>
    <label className="space-y-1 text-sm"><span>{c.orientation}</span><select disabled={busy} value={orientation} onChange={e=>{setOrientation(e.target.value as Orientation);invalidate()}} className={sel}><option value="auto">{c.auto}</option><option value="portrait">{c.portrait}</option><option value="landscape">{c.landscape}</option></select></label>
    <label className="space-y-1 text-sm"><span>{c.margin}</span><select disabled={busy} value={margin} onChange={e=>{setMargin(e.target.value as Margin);invalidate()}} className={sel}><option value="none">{c.none}</option><option value="small">{c.small}</option><option value="big">{c.big}</option></select></label>
    <label className="space-y-1 text-sm"><span>{c.perPage}</span><select disabled={busy} value={perPage} onChange={e=>{setPerPage(Number(e.target.value) as PerPage);invalidate()}} className={sel}>{([1,2,4,6,9] as PerPage[]).map(n=><option key={n} value={n}>{n}{c.perPageUnit}</option>)}</select></label>
    <label className="space-y-1 text-sm"><span>{c.quality}</span><select disabled={busy} value={quality} onChange={e=>{setQuality(e.target.value as Quality);invalidate()}} className={sel}><option value="original">{c.qOriginal}</option><option value="balanced">{c.qBalanced}</option><option value="small">{c.qSmall}</option></select></label>
    <label className="space-y-1 text-sm"><span>{c.target}</span><input disabled={busy} inputMode="decimal" value={targetMB} onChange={e=>{setTargetMB(e.target.value.replace(/[^0-9.]/g,""));invalidate()}} placeholder="10" className={sel}/><span className="block text-xs text-[var(--lx-muted)]">{c.targetHint}</span></label>
   </div>
   <div className="flex flex-wrap items-end gap-3">
    <label className="flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" disabled={busy} checked={ocr} onChange={e=>{setOcr(e.target.checked);invalidate()}} className="h-5 w-5"/><span>{c.ocr}</span></label>
    {ocr&&<label className="space-y-1 text-sm"><span>{c.ocrLang}</span><select disabled={busy} value={ocrLang} onChange={e=>setOcrLang(e.target.value)} className={sel}>{OCR_LANGS.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>}
    <label className="space-y-1 text-sm"><span>{c.filename}</span><input disabled={busy} value={filename} onChange={e=>setFilename(e.target.value)} className={sel}/></label>
    <p className="text-sm text-[var(--lx-muted)]">{c.pages}：{estPages}</p>
   </div>
   {ocr&&<p className="text-xs text-[var(--lx-muted)]">{c.ocrHint}</p>}
  </>}
  <button disabled={!items.length||busy} onClick={()=>void run()} className="min-h-[44px] rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm text-[var(--lx-bg)] disabled:opacity-40">{busy?(progress||c.busy):c.run}</button>
  {note&&<p className="text-sm text-[var(--lx-muted)]">{note}</p>}
  {!!result.length&&<ResultPanel files={result} messageZh={c.ready} messageEn={c.ready} details={details}/>}
  {error&&<p role="alert" className="text-sm text-[var(--lx-danger)]">{error}</p>}
 </div>;
}
