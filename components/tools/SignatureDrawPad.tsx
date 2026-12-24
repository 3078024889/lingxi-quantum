"use client";
import {useRef,useState} from "react";
import {useLingxiLang} from "@/lib/lingxi-i18n";
const labels:Record<string,{title:string,clear:string,undo:string,apply:string,empty:string,hint:string}>={
 zh:{title:"在这里手写签名",clear:"清空",undo:"撤销一笔",apply:"放入 PDF",empty:"请先写下签名。",hint:"用鼠标、触控笔或手指直接签字，无需拍照。"},
 en:{title:"Draw your signature",clear:"Clear",undo:"Undo stroke",apply:"Place in PDF",empty:"Draw your signature first.",hint:"Sign with a mouse, stylus or finger. No photo needed."},
 ja:{title:"ここに署名を書く",clear:"消去",undo:"1画戻す",apply:"PDFに配置",empty:"先に署名を書いてください。",hint:"マウス、ペン、指で直接署名できます。"},
 ko:{title:"여기에 서명하세요",clear:"지우기",undo:"획 실행 취소",apply:"PDF에 넣기",empty:"먼저 서명해 주세요.",hint:"마우스, 펜 또는 손가락으로 직접 서명하세요."},
 fr:{title:"Dessinez votre signature",clear:"Effacer",undo:"Annuler un trait",apply:"Placer dans le PDF",empty:"Dessinez d’abord votre signature.",hint:"Signez avec souris, stylet ou doigt, sans photo."},
 de:{title:"Unterschrift zeichnen",clear:"Löschen",undo:"Strich zurück",apply:"In PDF einfügen",empty:"Bitte zuerst unterschreiben.",hint:"Mit Maus, Stift oder Finger unterschreiben, ohne Foto."},
 es:{title:"Dibuja tu firma",clear:"Borrar",undo:"Deshacer trazo",apply:"Colocar en PDF",empty:"Primero dibuja tu firma.",hint:"Firma con ratón, lápiz o dedo, sin foto."},
 pt:{title:"Desenhe sua assinatura",clear:"Limpar",undo:"Desfazer traço",apply:"Colocar no PDF",empty:"Desenhe sua assinatura primeiro.",hint:"Assine com mouse, caneta ou dedo, sem foto."},
 ar:{title:"ارسم توقيعك",clear:"مسح",undo:"تراجع عن خط",apply:"إضافة إلى PDF",empty:"ارسم توقيعك أولاً.",hint:"وقّع بالماوس أو القلم أو الإصبع، دون صورة."}
};
const PEN_COLORS=["#142b59","#111827","#b91c1c","#1d4ed8"];
const PEN_WIDTHS=[2.2,3.4,5];
export default function SignatureDrawPad({onApply,onClose}:{onApply:(image:string,ratio:number)=>void;onClose?:()=>void}){
 const {lang}=useLingxiLang(),t=labels[lang]||labels.en;
 const canvas=useRef<HTMLCanvasElement>(null),active=useRef(false),last=useRef<{x:number;y:number}|null>(null),history=useRef<ImageData[]>([]);
 const mid=useRef<{x:number;y:number}|null>(null);
 const pointer=useRef<number|null>(null);
 const [strokes,setStrokes]=useState(0),[error,setError]=useState("");
 const [penColor,setPenColor]=useState(PEN_COLORS[0]),[penWidth,setPenWidth]=useState(PEN_WIDTHS[1]);
 const draw=(event:React.PointerEvent<HTMLCanvasElement>)=>{
  if(!active.current||!canvas.current)return;
  const c=canvas.current,ctx=c.getContext("2d");if(!ctx)return;
  const rect=c.getBoundingClientRect(),x=(event.clientX-rect.left)*c.width/rect.width,y=(event.clientY-rect.top)*c.height/rect.height;
  ctx.strokeStyle=penColor;ctx.lineCap="round";ctx.lineJoin="round";
  // Smooth consecutive sample points with quadratic interpolation instead of jagged segments.
  // Pressure is used only for pen input; mouse and touch have a reliable fixed width.
  ctx.lineWidth=event.pointerType==="pen"?Math.max(1.2,Math.min(penWidth*1.6,penWidth*.55+(event.pressure||.5)*penWidth)):penWidth;
  if(!last.current){
   ctx.fillStyle=ctx.strokeStyle;ctx.beginPath();ctx.arc(x,y,ctx.lineWidth/2,0,Math.PI*2);ctx.fill();
   last.current={x,y};mid.current={x,y};return;
  }
  const nextMid={x:(last.current.x+x)/2,y:(last.current.y+y)/2};
  ctx.beginPath();ctx.moveTo(mid.current?.x??last.current.x,mid.current?.y??last.current.y);
  ctx.quadraticCurveTo(last.current.x,last.current.y,nextMid.x,nextMid.y);ctx.stroke();
  last.current={x,y};mid.current=nextMid;
 };
 const clear=()=>{const c=canvas.current;c?.getContext("2d")?.clearRect(0,0,c.width,c.height);history.current=[];active.current=false;pointer.current=null;last.current=null;mid.current=null;setStrokes(0);setError("")};
 const undo=()=>{const ctx=canvas.current?.getContext("2d"),prior=history.current.pop();if(!ctx||!canvas.current||!prior)return;ctx.putImageData(prior,0,0);setStrokes(history.current.length);setError("")};
 const apply=()=>{
  const c=canvas.current;if(!c||!strokes){setError(t.empty);return}
  const ctx=c.getContext("2d");if(!ctx)return;
  const a=ctx.getImageData(0,0,c.width,c.height).data;
  let x0=c.width,y0=c.height,x1=-1,y1=-1;
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(a[(y*c.width+x)*4+3]>8){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
  if(x1<x0){setError(t.empty);return}
  const pad=12,w=Math.min(c.width,x1+pad+1)-Math.max(0,x0-pad),h=Math.min(c.height,y1+pad+1)-Math.max(0,y0-pad);
  const cropped=document.createElement("canvas");cropped.width=w;cropped.height=h;
  cropped.getContext("2d")?.drawImage(c,Math.max(0,x0-pad),Math.max(0,y0-pad),w,h,0,0,w,h);
  onApply(cropped.toDataURL("image/png"),w/h);setError("");
 };
 return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3" role="dialog" aria-modal="true" aria-label={t.title} onPointerDown={e=>{if(e.target===e.currentTarget)onClose?.()}}>
 <section className="w-full max-w-2xl space-y-3 rounded-2xl border bg-[var(--lx-bg,#fff)] p-4 shadow-xl" data-testid="signature-draw-pad">
  <div className="flex items-start justify-between gap-3"><div><b>{t.title}</b><p className="text-xs opacity-70">{t.hint}</p></div>
  {onClose&&<button type="button" aria-label="×" onClick={onClose} className="rounded-full border px-2.5 py-1">×</button>}</div>
  <div className="flex flex-wrap items-center gap-3 text-sm">
   <span className="flex items-center gap-1.5">{PEN_COLORS.map(color=><button key={color} type="button" aria-label={color} onClick={()=>setPenColor(color)} className={"h-7 w-7 rounded-full border-2 "+(penColor===color?"border-sky-600":"border-transparent")} style={{backgroundColor:color}}/>)}</span>
   <span className="flex items-center gap-1.5">{PEN_WIDTHS.map(width=><button key={width} type="button" aria-label={"pen "+width} onClick={()=>setPenWidth(width)} className={"flex h-8 w-9 items-center justify-center rounded-lg border "+(penWidth===width?"border-sky-600 bg-sky-50":"")}><span className="block w-5 rounded-full bg-slate-800" style={{height:width}}/></button>)}</span>
  </div>
  <canvas ref={canvas} width={560} height={180} role="img" aria-label={t.title} className="block w-full max-w-2xl rounded-lg border bg-white touch-none cursor-crosshair" onPointerDown={e=>{
   if(active.current)return;
   const ctx=e.currentTarget.getContext("2d");if(!ctx)return;
   history.current.push(ctx.getImageData(0,0,e.currentTarget.width,e.currentTarget.height));
   active.current=true;pointer.current=e.pointerId;last.current=null;mid.current=null;
   e.currentTarget.setPointerCapture(e.pointerId);draw(e);
  }} onPointerMove={e=>{if(e.pointerId===pointer.current)draw(e)}} onPointerUp={e=>{
   if(e.pointerId!==pointer.current)return;
   draw(e);
   const ctx=e.currentTarget.getContext("2d"),m=mid.current,l=last.current;
   if(ctx&&m&&l){ctx.beginPath();ctx.moveTo(m.x,m.y);ctx.lineTo(l.x,l.y);ctx.stroke()}
   active.current=false;pointer.current=null;last.current=null;mid.current=null;setStrokes(history.current.length);
  }} onPointerCancel={e=>{if(e.pointerId!==pointer.current)return;active.current=false;pointer.current=null;last.current=null;mid.current=null;setStrokes(history.current.length)}}/>
  <div className="flex flex-wrap gap-2"><button type="button" onClick={undo} disabled={!strokes} className="rounded-lg border px-3 py-2 text-sm">{t.undo}</button><button type="button" onClick={clear} className="rounded-lg border px-3 py-2 text-sm">{t.clear}</button><button type="button" onClick={apply} className="rounded-lg border px-3 py-2 text-sm">{t.apply}</button></div>
  {error&&<p role="alert" className="text-sm text-rose-600">{error}</p>}
 </section></div>;
}
