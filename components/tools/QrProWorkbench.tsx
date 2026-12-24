"use client";
import styles from "./ToolWorkspace.module.css";
import {useLingxiLang,type LingxiLang} from "@/lib/lingxi-i18n";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";

/* 二维码生成极致版：本地生成零成本，免费不限次，不走工具包门控。
   样式：前景/背景/渐变、Logo嵌入(自动容错H)、码点(方/圆/圆角)、码眼、尺寸、容错、边距；
   实时预览+对比度可读性校验；批量(CSV/多行→ZIP)；历史；模板；九语言。 */

type Kind="url"|"wifi"|"vcard"|"email"|"sms"|"tel"|"geo"|"event"|"text";
type DotStyle="square"|"round"|"rounded";
type EyeStyle="square"|"round"|"rounded";
type EcLevel="L"|"M"|"Q"|"H";

const T:Record<string,Record<LingxiLang,string>>={
 free:{zh:"免费不限次 · 本地生成，内容不上传",en:"Free, unlimited · generated locally, nothing uploaded",ja:"無料・無制限 · ローカル生成",ko:"무료 무제한 · 로컬 생성",fr:"Gratuit illimité · génération locale",de:"Kostenlos unbegrenzt · lokal erstellt",es:"Gratis ilimitado · generación local",pt:"Grátis ilimitado · geração local",ar:"مجاني بلا حدود · إنشاء محلي"},
 url:{zh:"网址",en:"URL",ja:"URL",ko:"URL",fr:"URL",de:"URL",es:"URL",pt:"URL",ar:"رابط"},
 wifi:{zh:"Wi‑Fi",en:"Wi‑Fi",ja:"Wi‑Fi",ko:"Wi‑Fi",fr:"Wi‑Fi",de:"WLAN",es:"Wi‑Fi",pt:"Wi‑Fi",ar:"واي فاي"},
 vcard:{zh:"名片",en:"Contact card",ja:"連絡先",ko:"연락처",fr:"Carte de contact",de:"Kontaktkarte",es:"Tarjeta de contacto",pt:"Cartão de contato",ar:"بطاقة جهة اتصال"},
 email:{zh:"邮件",en:"Email",ja:"メール",ko:"이메일",fr:"E-mail",de:"E-Mail",es:"Correo",pt:"E-mail",ar:"بريد"},
 sms:{zh:"短信",en:"SMS",ja:"SMS",ko:"문자",fr:"SMS",de:"SMS",es:"SMS",pt:"SMS",ar:"رسالة"},
 tel:{zh:"电话",en:"Phone",ja:"電話",ko:"전화",fr:"Téléphone",de:"Telefon",es:"Teléfono",pt:"Telefone",ar:"هاتف"},
 geo:{zh:"位置",en:"Location",ja:"位置",ko:"위치",fr:"Position",de:"Standort",es:"Ubicación",pt:"Local",ar:"موقع"},
 event:{zh:"日程",en:"Event",ja:"予定",ko:"일정",fr:"Événement",de:"Termin",es:"Evento",pt:"Evento",ar:"حدث"},
 text:{zh:"文本",en:"Text",ja:"テキスト",ko:"텍스트",fr:"Texte",de:"Text",es:"Texto",pt:"Texto",ar:"نص"},
 style:{zh:"样式",en:"Style",ja:"スタイル",ko:"스타일",fr:"Style",de:"Stil",es:"Estilo",pt:"Estilo",ar:"النمط"},
 fg:{zh:"前景色",en:"Foreground",ja:"前景色",ko:"전경색",fr:"Premier plan",de:"Vordergrund",es:"Primer plano",pt:"Primeiro plano",ar:"المقدمة"},
 bg:{zh:"背景色",en:"Background",ja:"背景色",ko:"배경색",fr:"Arrière-plan",de:"Hintergrund",es:"Fondo",pt:"Fundo",ar:"الخلفية"},
 gradient:{zh:"渐变",en:"Gradient",ja:"グラデーション",ko:"그라데이션",fr:"Dégradé",de:"Verlauf",es:"Degradado",pt:"Gradiente",ar:"تدرج"},
 dot:{zh:"码点",en:"Dots",ja:"ドット",ko:"도트",fr:"Points",de:"Punkte",es:"Puntos",pt:"Pontos",ar:"النقاط"},
 eye:{zh:"码眼",en:"Eyes",ja:"目",ko:"눈",fr:"Yeux",de:"Augen",es:"Ojos",pt:"Olhos",ar:"العيون"},
 square:{zh:"方形",en:"Square",ja:"四角",ko:"사각",fr:"Carré",de:"Eckig",es:"Cuadrado",pt:"Quadrado",ar:"مربع"},
 round:{zh:"圆形",en:"Round",ja:"丸",ko:"원형",fr:"Rond",de:"Rund",es:"Redondo",pt:"Redondo",ar:"دائري"},
 rounded:{zh:"圆角",en:"Rounded",ja:"角丸",ko:"둥근",fr:"Arrondi",de:"Abgerundet",es:"Redondeado",pt:"Arredondado",ar:"مستدير"},
 size:{zh:"尺寸",en:"Size",ja:"サイズ",ko:"크기",fr:"Taille",de:"Größe",es:"Tamaño",pt:"Tamanho",ar:"الحجم"},
 margin:{zh:"边距",en:"Margin",ja:"余白",ko:"여백",fr:"Marge",de:"Rand",es:"Margen",pt:"Margem",ar:"الهامش"},
 ec:{zh:"容错",en:"Error correction",ja:"誤り訂正",ko:"오류 정정",fr:"Correction d'erreur",de:"Fehlerkorrektur",es:"Corrección de errores",pt:"Correção de erros",ar:"تصحيح الخطأ"},
 logo:{zh:"嵌入 Logo",en:"Embed logo",ja:"ロゴを埋め込む",ko:"로고 삽입",fr:"Intégrer un logo",de:"Logo einbetten",es:"Insertar logo",pt:"Inserir logo",ar:"تضمين شعار"},
 logoNote:{zh:"已自动提高容错到最高档，Logo 不宜过大",en:"Error correction raised to max; keep the logo modest",ja:"誤り訂正を最大にしました",ko:"오류 정정을 최대로 높였습니다",fr:"Correction portée au maximum",de:"Fehlerkorrektur auf Maximum",es:"Corrección al máximo",pt:"Correção no máximo",ar:"تم رفع التصحيح للحد الأقصى"},
 contrastWarn:{zh:"前景与背景对比度偏低，扫码可能失败，请加深前景或调亮背景",en:"Low contrast — scanning may fail. Darken the foreground or lighten the background",ja:"コントラストが低く読み取れない可能性があります",ko:"대비가 낮아 스캔이 실패할 수 있습니다",fr:"Contraste faible, la lecture peut échouer",de:"Wenig Kontrast, Scannen kann fehlschlagen",es:"Contraste bajo, puede fallar el escaneo",pt:"Contraste baixo, a leitura pode falhar",ar:"التباين منخفض وقد يفشل المسح"},
 download:{zh:"下载",en:"Download",ja:"ダウンロード",ko:"다운로드",fr:"Télécharger",de:"Herunterladen",es:"Descargar",pt:"Baixar",ar:"تنزيل"},
 batch:{zh:"批量生成",en:"Batch",ja:"一括生成",ko:"일괄 생성",fr:"Lot",de:"Stapel",es:"Lote",pt:"Lote",ar:"دفعة"},
 batchHint:{zh:"每行一个内容，或导入 CSV（名称,内容）。生成后打包 ZIP 下载。",en:"One item per line, or import CSV (name,content). Downloads as ZIP.",ja:"1行に1件、またはCSVを取り込みZIPで保存",ko:"한 줄에 하나, 또는 CSV 가져오기 후 ZIP 저장",fr:"Un élément par ligne ou CSV, téléchargé en ZIP",de:"Ein Eintrag pro Zeile oder CSV, als ZIP",es:"Uno por línea o CSV, en ZIP",pt:"Um por linha ou CSV, em ZIP",ar:"عنصر في كل سطر أو CSV، بتنزيل ZIP"},
 history:{zh:"历史记录",en:"History",ja:"履歴",ko:"기록",fr:"Historique",de:"Verlauf",es:"Historial",pt:"Histórico",ar:"السجل"},
 templates:{zh:"模板",en:"Templates",ja:"テンプレート",ko:"템플릿",fr:"Modèles",de:"Vorlagen",es:"Plantillas",pt:"Modelos",ar:"قوالب"},
 preview:{zh:"实时预览，生成后请用手机扫码核验",en:"Live preview — verify by scanning with your phone",ja:"プレビュー。スマホで読み取って確認",ko:"실시간 미리보기, 휴대폰으로 확인하세요",fr:"Aperçu en direct, vérifiez au téléphone",de:"Live-Vorschau, per Handy prüfen",es:"Vista previa, verifica con el móvil",pt:"Prévia ao vivo, confira no celular",ar:"معاينة مباشرة، تحقق بالهاتف"},
 tooLong:{zh:"内容太长，超出二维码容量，请缩短后重试",en:"Content too long for a QR code. Shorten it and retry",ja:"内容が長すぎます。短くしてください",ko:"내용이 너무 깁니다. 줄여주세요",fr:"Contenu trop long, raccourcissez-le",de:"Inhalt zu lang, bitte kürzen",es:"Contenido demasiado largo",pt:"Conteúdo muito longo",ar:"المحتوى طويل جدًا"},
};
const t=(k:string,lang:LingxiLang)=>T[k]?.[lang]||T[k]?.en||k;

function esc(v:string){return v.replace(/([\\;,:\n])/g,"\\$1")}
function vesc(v:string){return v.replace(/\\/g,"\\\\").replace(/\n/g,"\\n").replace(/;/g,"\\;").replace(/,/g,"\\,")}
function luminance(hex:string){const n=parseInt(hex.slice(1),16);const f=(c:number)=>{c/=255;return c<=0.03928?c/12.92:Math.pow((c+0.055)/1.055,2.4)};return 0.2126*f(n>>16&255)+0.7152*f(n>>8&255)+0.0722*f(n&255)}
function contrast(a:string,b:string){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)}
function slugName(payload:string){const s=payload.replace(/^https?:\/\//,"").replace(/[^a-zA-Z0-9\u4e00-\u9fff]+/g,"-").replace(/^-+|-+$/g,"").slice(0,40);return s||"qrcode"}

interface StyleState{fg:string;bg:string;gradient:boolean;fg2:string;dot:DotStyle;eye:EyeStyle;size:number;margin:number;ec:EcLevel}
const DEFAULT_STYLE:StyleState={fg:"#111827",bg:"#ffffff",gradient:false,fg2:"#2563eb",dot:"square",eye:"square",size:1024,margin:2,ec:"M"};
const TEMPLATES:{name:Record<string,string>;style:Partial<StyleState>;kind?:Kind}[]=[
 {name:{zh:"店面收款",en:"Store counter"},style:{fg:"#0f766e",bg:"#ffffff",dot:"rounded",eye:"rounded",size:1024,ec:"Q"}},
 {name:{zh:"商务名片",en:"Business card"},style:{fg:"#1e3a8a",bg:"#ffffff",dot:"square",eye:"square",size:1024,ec:"M"},kind:"vcard"},
 {name:{zh:"海报渐变",en:"Poster gradient"},style:{fg:"#7c3aed",fg2:"#db2777",gradient:true,bg:"#ffffff",dot:"round",eye:"round",size:2048,ec:"Q"}},
 {name:{zh:"极简黑白",en:"Minimal B/W"},style:{fg:"#000000",bg:"#ffffff",gradient:false,dot:"square",eye:"square",size:512,ec:"M"}},
];

type Modules={size:number;data:Uint8Array|number[]};
function isEye(x:number,y:number,n:number){return (x<7&&y<7)||(x>=n-7&&y<7)||(x<7&&y>=n-7)}

function drawQr(canvas:HTMLCanvasElement,mod:Modules,st:StyleState,logo:HTMLImageElement|null,px:number){
 canvas.width=px;canvas.height=px;
 const ctx=canvas.getContext("2d");if(!ctx)return;
 const n=mod.size,total=n+st.margin*2,cell=px/total;
 ctx.fillStyle=st.bg;ctx.fillRect(0,0,px,px);
 let fill:CanvasGradient|string=st.fg;
 if(st.gradient){const g=ctx.createLinearGradient(0,0,px,px);g.addColorStop(0,st.fg);g.addColorStop(1,st.fg2);fill=g}
 ctx.fillStyle=fill;
 const rr=(x:number,y:number,w:number,h:number,r:number)=>{ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()};
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  if(!mod.data[y*n+x])continue;
  if(st.eye!=="square"&&isEye(x,y,n))continue;
  const cx=(x+st.margin)*cell,cy=(y+st.margin)*cell;
  if(st.dot==="round"){ctx.beginPath();ctx.arc(cx+cell/2,cy+cell/2,cell*0.46,0,Math.PI*2);ctx.fill()}
  else if(st.dot==="rounded")rr(cx+cell*0.04,cy+cell*0.04,cell*0.92,cell*0.92,cell*0.3);
  else ctx.fillRect(cx,cy,cell+0.5,cell+0.5);
 }
 if(st.eye!=="square"){
  const eyeAt=(ex:number,ey:number)=>{
   const ox=(ex+st.margin)*cell,oy=(ey+st.margin)*cell,s=7*cell;
   const r=st.eye==="round"?s/2:s*0.28;
   ctx.fillStyle=fill;rr(ox,oy,s,s,r);
   ctx.fillStyle=st.bg;rr(ox+cell,oy+cell,5*cell,5*cell,st.eye==="round"?2.5*cell:cell*0.8);
   ctx.fillStyle=fill;rr(ox+2*cell,oy+2*cell,3*cell,3*cell,st.eye==="round"?1.5*cell:cell*0.6);
  };
  eyeAt(0,0);eyeAt(n-7,0);eyeAt(0,n-7);
 }
 if(logo){
  const ls=px*0.22,lx=(px-ls)/2,ly=(px-ls)/2,pad=ls*0.08;
  ctx.fillStyle=st.bg;rr(lx-pad,ly-pad,ls+pad*2,ls+pad*2,ls*0.18);
  ctx.save();ctx.beginPath();ctx.roundRect(lx,ly,ls,ls,ls*0.14);ctx.clip();
  ctx.drawImage(logo,lx,ly,ls,ls);ctx.restore();
 }
}
function svgQr(mod:Modules,st:StyleState,logoUrl:string){
 const n=mod.size,total=n+st.margin*2,px=st.size,cell=px/total;
 const fill=st.gradient?"url(#g)":st.fg;
 let body="";
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  if(!mod.data[y*n+x])continue;
  if(st.eye!=="square"&&isEye(x,y,n))continue;
  const cx=(x+st.margin)*cell,cy=(y+st.margin)*cell;
  if(st.dot==="round")body+=`<circle cx="${(cx+cell/2).toFixed(1)}" cy="${(cy+cell/2).toFixed(1)}" r="${(cell*0.46).toFixed(1)}"/>`;
  else if(st.dot==="rounded")body+=`<rect x="${(cx+cell*0.04).toFixed(1)}" y="${(cy+cell*0.04).toFixed(1)}" width="${(cell*0.92).toFixed(1)}" height="${(cell*0.92).toFixed(1)}" rx="${(cell*0.3).toFixed(1)}"/>`;
  else body+=`<rect x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" width="${cell.toFixed(1)}" height="${cell.toFixed(1)}"/>`;
 }
 let eyes="";
 if(st.eye!=="square"){
  const eyeAt=(ex:number,ey:number)=>{
   const ox=(ex+st.margin)*cell,oy=(ey+st.margin)*cell,s=7*cell;
   const r=st.eye==="round"?s/2:s*0.28;
   return `<rect x="${ox}" y="${oy}" width="${s}" height="${s}" rx="${r}" fill="${fill}"/><rect x="${ox+cell}" y="${oy+cell}" width="${5*cell}" height="${5*cell}" rx="${st.eye==="round"?2.5*cell:cell*0.8}" fill="${st.bg}"/><rect x="${ox+2*cell}" y="${oy+2*cell}" width="${3*cell}" height="${3*cell}" rx="${st.eye==="round"?1.5*cell:cell*0.6}" fill="${fill}"/>`;
  };
  eyes=eyeAt(0,0)+eyeAt(n-7,0)+eyeAt(0,n-7);
 }
 const ls=px*0.22,lx=(px-ls)/2,pad=ls*0.08;
 const logo=logoUrl?`<rect x="${lx-pad}" y="${lx-pad}" width="${ls+pad*2}" height="${ls+pad*2}" rx="${ls*0.18}" fill="${st.bg}"/><image href="${logoUrl}" x="${lx}" y="${lx}" width="${ls}" height="${ls}"/>`:"";
 const defs=st.gradient?`<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${st.fg}"/><stop offset="1" stop-color="${st.fg2}"/></linearGradient></defs>`:"";
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${px} ${px}">${defs}<rect width="${px}" height="${px}" fill="${st.bg}"/><g fill="${fill}">${body}</g>${eyes}${logo}</svg>`;
}

const FIELDS:Record<Kind,{key:string;label:Record<string,string>;type?:string;options?:string[]}[]>={
 url:[{key:"a",label:{zh:"网址",en:"URL"}}],
 text:[{key:"a",label:{zh:"文本",en:"Text"}}],
 wifi:[{key:"a",label:{zh:"Wi‑Fi 名称",en:"Wi‑Fi name (SSID)"}},{key:"b",label:{zh:"密码",en:"Password"}},{key:"c",label:{zh:"安全类型",en:"Security"},options:["WPA","WEP","nopass"]}],
 vcard:[{key:"a",label:{zh:"姓名",en:"Name"}},{key:"org",label:{zh:"公司",en:"Company"}},{key:"title",label:{zh:"职位",en:"Title"}},{key:"b",label:{zh:"电话",en:"Phone"}},{key:"c",label:{zh:"邮箱",en:"Email"}},{key:"addr",label:{zh:"地址",en:"Address"}},{key:"url",label:{zh:"网址",en:"Website"}},{key:"note",label:{zh:"备注",en:"Note"}}],
 email:[{key:"a",label:{zh:"邮箱",en:"Email"}},{key:"b",label:{zh:"主题",en:"Subject"}},{key:"c",label:{zh:"正文",en:"Body"}}],
 sms:[{key:"a",label:{zh:"手机号",en:"Phone"}},{key:"b",label:{zh:"短信内容",en:"Message"}}],
 tel:[{key:"a",label:{zh:"电话号码",en:"Phone number"}}],
 geo:[{key:"a",label:{zh:"纬度",en:"Latitude"}},{key:"b",label:{zh:"经度",en:"Longitude"}},{key:"c",label:{zh:"地点名称（可选）",en:"Place name (optional)"}}],
 event:[{key:"a",label:{zh:"事件标题",en:"Title"}},{key:"b",label:{zh:"开始时间",en:"Start"},type:"datetime-local"},{key:"c",label:{zh:"结束时间",en:"End"},type:"datetime-local"},{key:"addr",label:{zh:"地点",en:"Location"}},{key:"note",label:{zh:"说明",en:"Description"}}],
};
function buildPayload(kind:Kind,f:Record<string,string>){
 const a=f.a||"",b=f.b||"",c=f.c||"";
 if(kind==="wifi")return `WIFI:T:${c||"WPA"};S:${esc(a)};P:${esc(b)};;`;
 if(kind==="vcard")return ["BEGIN:VCARD","VERSION:3.0",`FN:${vesc(a)}`,f.org?`ORG:${vesc(f.org)}`:"",f.title?`TITLE:${vesc(f.title)}`:"",b?`TEL:${b}`:"",c?`EMAIL:${c}`:"",f.addr?`ADR:;;${vesc(f.addr)};;;;`:"",f.url?`URL:${f.url}`:"",f.note?`NOTE:${vesc(f.note)}`:"","END:VCARD"].filter(Boolean).join("\n");
 if(kind==="email")return `mailto:${a}?subject=${encodeURIComponent(b)}&body=${encodeURIComponent(c)}`;
 if(kind==="sms")return `SMSTO:${a}:${b}`;
 if(kind==="tel")return `tel:${a}`;
 if(kind==="geo")return `geo:${a},${b}${c?`?q=${encodeURIComponent(c)}`:""}`;
 if(kind==="event"){const dt=(v:string)=>v?v.replace(/[-:]/g,"").replace("T","T")+"00":"";return ["BEGIN:VEVENT",`SUMMARY:${vesc(a)}`,b?`DTSTART:${dt(b)}`:"",c?`DTEND:${dt(c)}`:"",f.addr?`LOCATION:${vesc(f.addr)}`:"",f.note?`DESCRIPTION:${vesc(f.note)}`:"","END:VEVENT"].filter(Boolean).join("\n")}
 return a;
}

export default function QrProWorkbench(){
 const {lang}=useLingxiLang();
 const [kind,setKind]=useState<Kind>("url");
 const [fields,setFields]=useState<Record<string,string>>({a:"https://lingxifield.com",c:"WPA"});
 const [st,setSt]=useState<StyleState>(DEFAULT_STYLE);
 const [logoUrl,setLogoUrl]=useState("");
 const [error,setError]=useState("");
 const [batchText,setBatchText]=useState("");
 const [batchBusy,setBatchBusy]=useState("");
 const [history,setHistory]=useState<{kind:Kind;payload:string;at:number}[]>([]);
 const canvasRef=useRef<HTMLCanvasElement>(null);
 const logoImgRef=useRef<HTMLImageElement|null>(null);
 const payload=useMemo(()=>buildPayload(kind,fields),[kind,fields]);
 const ec:EcLevel=logoUrl?"H":st.ec;
 const lowContrast=contrast(st.fg,st.bg)<3||(st.gradient&&contrast(st.fg2,st.bg)<3);

 useEffect(()=>{try{setHistory(JSON.parse(localStorage.getItem("lx-qr-history")||"[]"))}catch{}},[]);
 useEffect(()=>{
  if(!logoUrl){logoImgRef.current=null;return}
  const img=new Image();img.onload=()=>{logoImgRef.current=img;render()};img.src=logoUrl;
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[logoUrl]);
 const render=useCallback(async()=>{
  if(!payload.trim()||!canvasRef.current)return;
  try{
   const QR=(await import("qrcode")).default;
   const qr=QR.create(payload,{errorCorrectionLevel:ec});
   drawQr(canvasRef.current,qr.modules as Modules,st,logoImgRef.current,512);
   setError("");
  }catch{setError(t("tooLong",lang))}
 },[payload,st,ec,lang]);
 useEffect(()=>{const id=setTimeout(render,120);return()=>clearTimeout(id)},[render]);

 function pushHistory(){
  const item={kind,payload,at:Date.now()};
  setHistory(prev=>{const next=[item,...prev.filter(h=>h.payload!==payload)].slice(0,20);try{localStorage.setItem("lx-qr-history",JSON.stringify(next))}catch{}return next});
 }
 async function download(format:"png"|"svg"){
  try{
   const QR=(await import("qrcode")).default;
   const qr=QR.create(payload,{errorCorrectionLevel:ec});
   const name=`qr-${slugName(payload)}.${format}`;
   let blob:Blob;
   if(format==="svg")blob=new Blob([svgQr(qr.modules as Modules,st,logoUrl)],{type:"image/svg+xml"});
   else{const cv=document.createElement("canvas");drawQr(cv,qr.modules as Modules,st,logoImgRef.current,st.size);blob=await new Promise<Blob>((res,rej)=>cv.toBlob(b=>b?res(b):rej(new Error("png")),"image/png"))}
   const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);
   pushHistory();
  }catch{setError(t("tooLong",lang))}
 }
 async function runBatch(){
  const lines=batchText.split(/\r?\n/).map(s=>s.trim()).filter(Boolean).slice(0,200);
  if(!lines.length)return;
  setBatchBusy(`0/${lines.length}`);
  try{
   const QR=(await import("qrcode")).default;
   const JSZip=(await import("jszip")).default;
   const zip=new JSZip();let done=0;
   for(const line of lines){
    const idx=line.indexOf(",");
    const hasName=idx>0&&!/^https?:$/i.test(line.slice(0,idx))&&line.slice(0,idx).length<60&&!line.slice(0,idx).includes(" ");
    const name=hasName?line.slice(0,idx).trim():slugName(line);
    const content=hasName?line.slice(idx+1).trim():line;
    try{
     const qr=QR.create(content,{errorCorrectionLevel:ec});
     const cv=document.createElement("canvas");drawQr(cv,qr.modules as Modules,st,logoImgRef.current,st.size);
     const blob=await new Promise<Blob|null>(res=>cv.toBlob(res,"image/png"));
     if(blob)zip.file(`${name.replace(/[\\/:*?"<>|]/g,"-")}.png`,blob);
    }catch{/* skip overlong */}
    done++;setBatchBusy(`${done}/${lines.length}`);
   }
   const out=await zip.generateAsync({type:"blob"});
   const url=URL.createObjectURL(out);const a=document.createElement("a");a.href=url;a.download="qr-batch.zip";a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);
  }finally{setBatchBusy("")}
 }
 const set=(patch:Partial<StyleState>)=>setSt(prev=>({...prev,...patch}));
 const inp="mt-1 w-full rounded-xl border p-2 text-sm";
 return <div className={styles.split}><div className="space-y-4">
  <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800">{t("free",lang)}</p>
  <div className="flex flex-wrap gap-2">{(Object.keys(FIELDS) as Kind[]).map(x=><button key={x} type="button" aria-pressed={kind===x} onClick={()=>{setKind(x);setFields(x==="url"?{a:"https://lingxifield.com"}:x==="wifi"?{a:"",b:"",c:"WPA"}:{a:""})}} className={`rounded-full border px-3 py-1.5 text-xs ${kind===x?"bg-[var(--lx-ink)] text-[var(--lx-bg)]":"border-[var(--lx-line)]"}`}>{t(x,lang)}</button>)}</div>
  <div className="grid gap-3 sm:grid-cols-2">{FIELDS[kind].map(f=><label key={f.key} className="text-sm">{f.label[lang]||f.label.en}
   {f.options?<select value={fields[f.key]||f.options[0]} onChange={e=>setFields(p=>({...p,[f.key]:e.target.value}))} className={inp}>{f.options.map(o=><option key={o}>{o}</option>)}</select>
   :<input type={f.type||"text"} value={fields[f.key]||""} onChange={e=>setFields(p=>({...p,[f.key]:e.target.value}))} className={inp}/>}</label>)}</div>

  <fieldset className="space-y-3 rounded-2xl border p-3">
   <legend className="px-1 text-sm font-semibold">{t("templates",lang)}</legend>
   <div className="flex flex-wrap gap-2">{TEMPLATES.map(tp=><button key={tp.name.en} type="button" onClick={()=>{set(tp.style);if(tp.kind)setKind(tp.kind)}} className="rounded-full border px-3 py-1.5 text-xs">{tp.name[lang]||tp.name.en}</button>)}</div>
  </fieldset>

  <fieldset className="space-y-3 rounded-2xl border p-3">
   <legend className="px-1 text-sm font-semibold">{t("style",lang)}</legend>
   <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
    <label>{t("fg",lang)}<input type="color" value={st.fg} onChange={e=>set({fg:e.target.value})} className="mt-1 h-9 w-full"/></label>
    <label>{t("bg",lang)}<input type="color" value={st.bg} onChange={e=>set({bg:e.target.value})} className="mt-1 h-9 w-full"/></label>
    <label className="flex items-end gap-2 pb-1"><input type="checkbox" checked={st.gradient} onChange={e=>set({gradient:e.target.checked})}/>{t("gradient",lang)}{st.gradient&&<input type="color" value={st.fg2} onChange={e=>set({fg2:e.target.value})} className="h-9 w-14"/>}</label>
    <label>{t("dot",lang)}<select value={st.dot} onChange={e=>set({dot:e.target.value as DotStyle})} className={inp}>{(["square","round","rounded"] as DotStyle[]).map(o=><option key={o} value={o}>{t(o,lang)}</option>)}</select></label>
    <label>{t("eye",lang)}<select value={st.eye} onChange={e=>set({eye:e.target.value as EyeStyle})} className={inp}>{(["square","round","rounded"] as EyeStyle[]).map(o=><option key={o} value={o}>{t(o,lang)}</option>)}</select></label>
    <label>{t("size",lang)}<select value={st.size} onChange={e=>set({size:Number(e.target.value)})} className={inp}>{[256,512,1024,2048].map(o=><option key={o} value={o}>{o}×{o}</option>)}</select></label>
    <label>{t("ec",lang)}<select value={ec} disabled={!!logoUrl} onChange={e=>set({ec:e.target.value as EcLevel})} className={inp}>{(["L","M","Q","H"] as EcLevel[]).map(o=><option key={o} value={o}>{o}</option>)}</select></label>
    <label>{t("margin",lang)} {st.margin}<input type="range" min={0} max={8} value={st.margin} onChange={e=>set({margin:Number(e.target.value)})} className="mt-2 w-full"/></label>
    <label>{t("logo",lang)}<input type="file" accept="image/*" onChange={e=>{const f=e.target.files?.[0];if(!f)return;const r=new FileReader();r.onload=()=>setLogoUrl(String(r.result));r.readAsDataURL(f)}} className="mt-1 w-full text-xs"/></label>
   </div>
   {logoUrl&&<p className="text-xs text-[var(--lx-muted)]">{t("logoNote",lang)} <button type="button" className="underline" onClick={()=>setLogoUrl("")}>×</button></p>}
   {lowContrast&&<p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{t("contrastWarn",lang)}</p>}
  </fieldset>

  <fieldset className="space-y-2 rounded-2xl border p-3">
   <legend className="px-1 text-sm font-semibold">{t("batch",lang)}</legend>
   <p className="text-xs text-[var(--lx-muted)]">{t("batchHint",lang)}</p>
   <textarea value={batchText} onChange={e=>setBatchText(e.target.value)} rows={4} className={inp} placeholder={"https://example.com/a\n店面,https://example.com/shop"}/>
   <div className="flex gap-2">
    <label className="rounded-xl border px-4 py-2 text-sm">CSV<input type="file" accept=".csv,.txt" className="hidden" onChange={async e=>{const f=e.target.files?.[0];if(f)setBatchText(await f.text())}}/></label>
    <button type="button" disabled={!batchText.trim()||!!batchBusy} onClick={runBatch} className="rounded-xl bg-[var(--lx-ink)] px-4 py-2 text-sm text-[var(--lx-bg)] disabled:opacity-50">{batchBusy||`${t("batch",lang)} ZIP`}</button>
   </div>
  </fieldset>

  {history.length>0&&<div className="space-y-1"><h3 className="text-sm font-semibold">{t("history",lang)}</h3>
   {history.slice(0,8).map((h,i)=><button key={i} type="button" onClick={()=>{setKind(h.payload.startsWith("http")?"url":"text");setFields({a:h.payload})}} className="block w-full truncate rounded-lg border px-3 py-1.5 text-left text-xs">{t(h.kind,lang)} · {h.payload.slice(0,60)}</button>)}
  </div>}
  {error&&<p role="alert" className="text-sm text-[var(--lx-danger)]">{error}</p>}
 </div><div className={`${styles.settings} space-y-3`} aria-live="polite">
  <canvas ref={canvasRef} width={512} height={512} className="mx-auto aspect-square w-full max-w-72 rounded-2xl border bg-white" aria-label="QR"/>
  <p className="text-center text-xs text-[var(--lx-muted)]">{t("preview",lang)}</p>
  <div className="flex justify-center gap-2">
   <button type="button" disabled={!payload.trim()} onClick={()=>download("png")} className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm text-[var(--lx-bg)] disabled:opacity-50">{t("download",lang)} PNG</button>
   <button type="button" disabled={!payload.trim()} onClick={()=>download("svg")} className="rounded-xl border px-5 py-2.5 text-sm disabled:opacity-50">{t("download",lang)} SVG</button>
  </div>
 </div></div>;
}
