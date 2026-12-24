"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {PDFDocument} from "pdf-lib";
import FileDropzone from "@/components/tools/FileDropzone";
import ResultPanel from "@/components/tools/ResultPanel";
import {useLingxiLang,type LingxiLang} from "@/lib/lingxi-i18n";
import type {ToolResultFile} from "@/lib/tools/types";
import {prepareDocumentCopy,type CopyTone} from "@/lib/tools/document/image-preparation";

type DocType={id:string;wMm:number;hMm:number};
const DOC_TYPES:DocType[]=[
 {id:"id",wMm:85.6,hMm:54},
 {id:"passport",wMm:125,hMm:88},
 {id:"license",wMm:85.6,hMm:54},
 {id:"bank",wMm:85.6,hMm:53.98},
 {id:"a5",wMm:148,hMm:210},
 {id:"custom",wMm:85.6,hMm:54},
];
type Item={id:number;file:File;rotate:number};
type C={banner:string;front:string;back:string;addMore:string;docType:string;types:Record<string,string>;custom:string;widthMm:string;heightMm:string;scale:string;trueSize:string;fitPage:string;auto:string;corrected:string;notCorrected:string;rotate:string;remove:string;brightness:string;contrast:string;tone:string;bw:string;gray:string;color:string;purpose:string;purposeDefault:string;purposeToggle:string;purposePos:string;posDiag:string;posBottom:string;posCenter:string;opacity:string;preview:string;printNote:string;run:string;busy:string;ready:string;lead:string;error:string;side:(i:number)=>string};
const Z:C={banner:"证件照片只在你的浏览器里处理，不上传、不保存。每天免费生成 1 次（管理员每天 10 次）；用完后开通全场工具包更划算：7 天 29 元、30 天 99 元，100 多个工具随便用。",front:"上传正面",back:"上传反面（可选）",addMore:"再加一张证件（最多 6 张同页）",docType:"证件类型（按标准尺寸 1:1 排版）",types:{id:"身份证 85.6×54mm",passport:"护照 125×88mm",license:"驾驶证 85.6×54mm",bank:"银行卡 85.6×54mm",a5:"户口本页 A5",custom:"自定义尺寸"},custom:"自定义",widthMm:"宽 mm",heightMm:"高 mm",scale:"排版大小",trueSize:"原尺寸 1:1（复印店效果）",fitPage:"放大填满页面",auto:"自动检测边缘并矫正倾斜",corrected:"已自动裁切矫正",notCorrected:"未检测到证件边缘，按原图排版",rotate:"旋转",remove:"移除",brightness:"亮度",contrast:"对比度",tone:"复印效果",bw:"黑白复印",gray:"灰度复印",color:"原彩",purpose:"用途文字",purposeDefault:"仅用于本次业务办理",purposeToggle:"添加用途文字（防滥用）",purposePos:"用途文字位置",posDiag:"斜纹平铺",posBottom:"底部横条",posCenter:"居中一行",opacity:"文字深浅",preview:"A4 排版预览",printNote:"打印时请选择「实际大小 / 100%」，不要选「适合页面」，证件才是标准尺寸。",run:"生成 A4 PDF",busy:"正在生成…",ready:"A4 复印件已经生成。",lead:"保持证件比例不拉伸。默认黑白复印、自动矫正、原尺寸排版；用途文字默认关闭，需要时再打开。",error:"文档复印件生成没有完成",side:i=>i===0?"正面":i===1?"反面":`证件 ${i+1}`};
const E:C={banner:"ID photos are processed only in your browser — never uploaded or stored. Free once a day (admins 10×/day); after that the all-tools pass is better value: 7 days ¥29 / 30 days ¥99.",front:"Upload front",back:"Upload back (optional)",addMore:"Add another document (up to 6 per page)",docType:"Document type (laid out at true standard size)",types:{id:"ID card 85.6×54mm",passport:"Passport 125×88mm",license:"Driver licence 85.6×54mm",bank:"Bank card 85.6×54mm",a5:"Household register A5",custom:"Custom size"},custom:"Custom",widthMm:"Width mm",heightMm:"Height mm",scale:"Layout size",trueSize:"True size 1:1 (copy-shop style)",fitPage:"Enlarge to fill page",auto:"Auto-detect edges and straighten",corrected:"Auto-cropped and straightened",notCorrected:"No document edge found; using original photo",rotate:"Rotate",remove:"Remove",brightness:"Brightness",contrast:"Contrast",tone:"Copy style",bw:"Black & white",gray:"Grayscale",color:"Original color",purpose:"Purpose text",purposeDefault:"For this transaction only",purposeToggle:"Add purpose text (anti-misuse)",purposePos:"Purpose text position",posDiag:"Diagonal tiling",posBottom:"Bottom bar",posCenter:"Centered line",opacity:"Text darkness",preview:"A4 layout preview",printNote:"When printing choose “Actual size / 100%”, not “Fit to page”, so the document keeps its standard size.",run:"Create A4 PDF",busy:"Creating…",ready:"The A4 copy is ready.",lead:"Preserves document proportions without stretching. Black-and-white, auto-straighten and true-size layout are the defaults; purpose text is opt-in.",error:"Document copy creation did not finish",side:i=>i===0?"Front":i===1?"Back":`Document ${i+1}`};
const D:Record<LingxiLang,C>={zh:Z,en:E,
 ja:{...E,banner:"証明書写真はブラウザ内でのみ処理され、アップロードされません。1日1回無料（管理者は10回）。以降は全ツールパス（7日29元/30日99元）がお得です。",front:"表面をアップロード",back:"裏面をアップロード（任意）",addMore:"証明書を追加（1ページ最大6枚）",docType:"証明書の種類（標準サイズで配置）",auto:"縁を自動検出して傾きを補正",corrected:"自動で切り抜き補正しました",notCorrected:"縁を検出できませんでした。元の写真を使用します",preview:"A4 レイアウトプレビュー",run:"A4 PDF を生成",busy:"生成中…",ready:"A4 コピーを生成しました。",error:"文書コピーを生成できませんでした",side:i=>i===0?"表面":i===1?"裏面":`証明書 ${i+1}`},
 ko:{...E,banner:"신분증 사진은 브라우저에서만 처리되며 업로드되지 않습니다. 하루 1회 무료(관리자 10회), 이후에는 전체 도구 패스(7일 29위안/30일 99위안)가 유리합니다.",front:"앞면 업로드",back:"뒷면 업로드 (선택)",addMore:"문서 추가 (한 페이지 최대 6장)",docType:"문서 종류 (표준 크기 배치)",auto:"가장자리 자동 감지 및 기울기 보정",corrected:"자동으로 잘라 보정했습니다",notCorrected:"가장자리를 찾지 못해 원본 사진을 사용합니다",preview:"A4 레이아웃 미리보기",run:"A4 PDF 생성",busy:"생성 중…",ready:"A4 사본이 완성되었습니다.",error:"문서 사본 생성을 완료하지 못했습니다",side:i=>i===0?"앞면":i===1?"뒷면":`문서 ${i+1}`},
 fr:{...E,banner:"Les photos de documents sont traitées uniquement dans votre navigateur, jamais envoyées. Gratuit 1 fois par jour (admin 10 fois) ; ensuite le pass tous outils (7 jours 29 ¥ / 30 jours 99 ¥) est plus avantageux.",front:"Importer le recto",back:"Importer le verso (facultatif)",addMore:"Ajouter un document (6 max par page)",docType:"Type de document (taille standard réelle)",auto:"Détecter les bords et redresser",corrected:"Recadré et redressé automatiquement",notCorrected:"Bords non détectés ; photo originale utilisée",preview:"Aperçu de la mise en page A4",run:"Créer le PDF A4",busy:"Création…",ready:"La copie A4 est prête.",error:"La copie du document n’a pas pu être créée",side:i=>i===0?"Recto":i===1?"Verso":`Document ${i+1}`},
 de:{...E,banner:"Ausweisfotos werden nur in Ihrem Browser verarbeitet und nie hochgeladen. Einmal täglich kostenlos (Admins 10×); danach lohnt sich der Alle-Tools-Pass (7 Tage 29 ¥ / 30 Tage 99 ¥).",front:"Vorderseite hochladen",back:"Rückseite hochladen (optional)",addMore:"Weiteres Dokument (max. 6 pro Seite)",docType:"Dokumenttyp (echte Standardgröße)",auto:"Kanten erkennen und begradigen",corrected:"Automatisch zugeschnitten und begradigt",notCorrected:"Keine Kante gefunden; Originalfoto wird verwendet",preview:"A4-Layoutvorschau",run:"A4-PDF erstellen",busy:"Erstellung…",ready:"Die A4-Kopie ist fertig.",error:"Dokumentkopie konnte nicht erstellt werden",side:i=>i===0?"Vorderseite":i===1?"Rückseite":`Dokument ${i+1}`},
 es:{...E,banner:"Las fotos de documentos se procesan solo en tu navegador, nunca se suben. Gratis 1 vez al día (admin 10 veces); después conviene el pase de todas las herramientas (7 días 29 ¥ / 30 días 99 ¥).",front:"Subir anverso",back:"Subir reverso (opcional)",addMore:"Añadir otro documento (máx. 6 por página)",docType:"Tipo de documento (tamaño estándar real)",auto:"Detectar bordes y enderezar",corrected:"Recortado y enderezado automáticamente",notCorrected:"No se detectaron bordes; se usa la foto original",preview:"Vista previa del diseño A4",run:"Crear PDF A4",busy:"Creando…",ready:"La copia A4 está lista.",error:"No se pudo crear la copia",side:i=>i===0?"Anverso":i===1?"Reverso":`Documento ${i+1}`},
 pt:{...E,banner:"Fotos de documentos são processadas apenas no seu navegador, nunca enviadas. Grátis 1 vez por dia (admin 10 vezes); depois o passe de todas as ferramentas (7 dias 29 ¥ / 30 dias 99 ¥) compensa mais.",front:"Enviar frente",back:"Enviar verso (opcional)",addMore:"Adicionar outro documento (máx. 6 por página)",docType:"Tipo de documento (tamanho padrão real)",auto:"Detectar bordas e endireitar",corrected:"Recortado e endireitado automaticamente",notCorrected:"Bordas não detectadas; usando a foto original",preview:"Pré-visualização do layout A4",run:"Criar PDF A4",busy:"Criando…",ready:"A cópia A4 está pronta.",error:"Não foi possível criar a cópia",side:i=>i===0?"Frente":i===1?"Verso":`Documento ${i+1}`},
 ar:{...E,banner:"تُعالج صور المستندات في متصفحك فقط ولا تُرفع أبدًا. مجانًا مرة يوميًا (المسؤول 10 مرات)؛ وبعدها تصبح بطاقة كل الأدوات أوفر (7 أيام 29 يوان / 30 يومًا 99 يوان).",front:"رفع الوجه الأمامي",back:"رفع الوجه الخلفي (اختياري)",addMore:"إضافة مستند آخر (6 كحد أقصى في الصفحة)",docType:"نوع المستند (بالحجم القياسي الحقيقي)",auto:"اكتشاف الحواف وتصحيح الميلان تلقائيًا",corrected:"تم القص والتصحيح تلقائيًا",notCorrected:"لم يتم العثور على حواف؛ تُستخدم الصورة الأصلية",preview:"معاينة تخطيط A4",run:"إنشاء PDF بحجم A4",busy:"جارٍ الإنشاء…",ready:"نسخة A4 جاهزة.",error:"تعذر إنشاء نسخة المستند",side:i=>i===0?"الوجه الأمامي":i===1?"الوجه الخلفي":`مستند ${i+1}`},
};

let nextId=1;
export default function DocumentCopyLayoutWorkbench(){
 const{lang}=useLingxiLang();const c=D[lang]??E;
 const[items,setItems]=useState<Item[]>([]);
 const[docType,setDocType]=useState("id");
 const[customW,setCustomW]=useState(85.6),[customH,setCustomH]=useState(54);
 const[fitPage,setFitPage]=useState(false);
 const[auto,setAuto]=useState(true);
 const[brightness,setBrightness]=useState(0),[contrast,setContrast]=useState(0);
 const[tone,setTone]=useState<CopyTone>("bw");
 const[purpose,setPurpose]=useState(c.purposeDefault),[withPurpose,setWithPurpose]=useState(false);
 const[purposePos,setPurposePos]=useState<"diag"|"bottom"|"center">("diag");
 const[opacity,setOpacity]=useState(35);
 const[busy,setBusy]=useState(false),[error,setError]=useState(""),[result,setResult]=useState<ToolResultFile[]>([]);
 const[status,setStatus]=useState<Record<number,boolean>>({});
 const previewRef=useRef<HTMLCanvasElement>(null);
 const cacheRef=useRef(new Map<string,HTMLCanvasElement>());
 const spec=useMemo(()=>{const t=DOC_TYPES.find(d=>d.id===docType)??DOC_TYPES[0];return docType==="custom"?{wMm:Math.max(20,customW||85.6),hMm:Math.max(20,customH||54)}:{wMm:t.wMm,hMm:t.hMm};},[docType,customW,customH]);

 function setSlot(index:number,files:File[]){
  setResult([]);
  setItems(prev=>{
   const next=[...prev];
   if(files[0]){const item={id:nextId++,file:files[0],rotate:0};if(index<next.length)next[index]=item;else next.push(item);}
   else if(index<next.length)next.splice(index,1);
   return next.slice(0,6);
  });
 }
 async function processed(item:Item){
  const key=[item.id,item.rotate,tone,auto,spec.wMm,spec.hMm,brightness,contrast].join("|");
  const hit=cacheRef.current.get(key);if(hit)return hit;
  const{canvas,corrected}=await prepareDocumentCopy(item.file,{tone,autoCorrect:auto,targetAspect:spec.wMm/spec.hMm,brightness,contrast,rotate:item.rotate});
  setStatus(s=>({...s,[item.id]:corrected}));
  cacheRef.current.set(key,canvas);
  return canvas;
 }
 function drawPage(ctx:CanvasRenderingContext2D,W:number,H:number,imgs:HTMLCanvasElement[]){
  ctx.fillStyle="#fff";ctx.fillRect(0,0,W,H);
  const pxPerMm=W/210,margin=15*pxPerMm;
  const cols=imgs.length<=2?1:2,rows=Math.ceil(imgs.length/cols);
  const cellW=(W-margin*2)/cols,cellH=(H-margin*2)/rows;
  imgs.forEach((im,i)=>{
   const cx=margin+(i%cols)*cellW,cy=margin+Math.floor(i/cols)*cellH;
   let w=spec.wMm*pxPerMm,h=spec.hMm*pxPerMm;
   if(fitPage||w>cellW-8||h>cellH-30){const s=Math.min((cellW-16)/w,(cellH-36)/h);w*=s;h*=s;}
   const x=cx+(cellW-w)/2,y=cy+(cellH-h)/2-8;
   ctx.save();ctx.strokeStyle="rgba(0,0,0,.18)";ctx.strokeRect(x,y,w,h);ctx.drawImage(im,x,y,w,h);ctx.restore();
   ctx.fillStyle="rgba(0,0,0,.45)";ctx.font=`${Math.max(11,W*0.011)}px sans-serif`;ctx.textAlign="center";
   ctx.fillText(`${spec.wMm} × ${spec.hMm} mm${fitPage?"":" · 1:1"}`,cx+cellW/2,y+h+Math.max(16,W*0.016));
  });
  if(withPurpose&&purpose.trim()){
   const alpha=0.08+opacity/100*0.5;
   ctx.save();ctx.fillStyle=`rgba(185,28,28,${alpha})`;ctx.textAlign="center";
   if(purposePos==="diag"){
    ctx.translate(W/2,H/2);ctx.rotate(-Math.PI/8);ctx.font=`bold ${W*0.04}px sans-serif`;
    for(let yy=-H*0.42;yy<=H*0.42;yy+=H*0.1)for(let xx=-W*0.6;xx<=W*0.6;xx+=W*0.46)ctx.fillText(purpose.trim(),xx,yy);
   }else if(purposePos==="bottom"){
    ctx.font=`bold ${W*0.032}px sans-serif`;ctx.fillText(purpose.trim(),W/2,H-14*pxPerMm);
   }else{
    ctx.font=`bold ${W*0.05}px sans-serif`;ctx.fillText(purpose.trim(),W/2,H/2);
   }
   ctx.restore();
  }
 }
 useEffect(()=>{
  let cancelled=false;
  (async()=>{
   const canvas=previewRef.current;if(!canvas)return;
   const ctx=canvas.getContext("2d")!;
   if(!items.length){ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.strokeStyle="rgba(0,0,0,.15)";ctx.strokeRect(20,20,canvas.width-40,canvas.height-40);return;}
   const imgs:HTMLCanvasElement[]=[];
   for(const item of items)imgs.push(await processed(item));
   if(!cancelled)drawPage(ctx,canvas.width,canvas.height,imgs);
  })().catch(()=>{});
  return()=>{cancelled=true;};
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[items,tone,auto,brightness,contrast,spec,fitPage,withPurpose,purpose,purposePos,opacity]);

 async function run(){
  if(!items.length)return;setBusy(true);setError("");setResult([]);
  try{
   const imgs:HTMLCanvasElement[]=[];
   for(const item of items)imgs.push(await processed(item));
   const canvas=document.createElement("canvas");canvas.width=1654;canvas.height=2339; // A4 @200dpi
   drawPage(canvas.getContext("2d")!,canvas.width,canvas.height,imgs);
   const jpg=await new Promise<Blob>((res,rej)=>canvas.toBlob(b=>b?res(b):rej(new Error("EXPORT_FAILED")),"image/jpeg",.94));
   const pdf=await PDFDocument.create(),img=await pdf.embedJpg(await jpg.arrayBuffer()),page=pdf.addPage([595.28,841.89]);
   page.drawImage(img,{x:0,y:0,width:595.28,height:841.89});
   const bytes=await pdf.save(),copy=new Uint8Array(bytes.length);copy.set(bytes);
   const blob=new Blob([copy.buffer],{type:"application/pdf"});
   setResult([{name:"lingxifield-document-copy.pdf",blob,mime:"application/pdf",size:blob.size}]);
  }catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
 }
 const details=useMemo(()=>({sides:items.length,tone,purpose:withPurpose,docType}),[items.length,tone,withPurpose,docType]);
 return <div className="space-y-4">
  <p className="rounded-xl border border-white/10 bg-[var(--lx-soft)] p-3 text-sm leading-6">{c.banner}</p>
  <div className="grid gap-3 sm:grid-cols-2">
   <div><p className="mb-2 text-sm">{c.front}</p><FileDropzone accept="image/*" files={items[0]?[items[0].file]:[]} onChange={f=>setSlot(0,f)} disabled={busy} kind="image" maxSizeMB={30}/></div>
   <div><p className="mb-2 text-sm">{c.back}</p><FileDropzone accept="image/*" files={items[1]?[items[1].file]:[]} onChange={f=>setSlot(1,f)} disabled={busy} kind="image" maxSizeMB={30}/></div>
  </div>
  {items.length>=2&&items.length<6&&<div><p className="mb-2 text-sm">{c.addMore}</p><FileDropzone accept="image/*" files={[]} onChange={f=>{if(f[0])setSlot(items.length,f);}} disabled={busy} kind="image" maxSizeMB={30}/></div>}
  {!!items.length&&<ul className="space-y-1 text-sm">{items.map((item,i)=><li key={item.id} className="flex flex-wrap items-center gap-2">
   <span>{c.side(i)} · {item.file.name}</span>
   {auto&&status[item.id]!==undefined&&<span className="text-xs text-[var(--lx-muted)]">{status[item.id]?c.corrected:c.notCorrected}</span>}
   <button type="button" className="rounded-lg border px-2 py-1 text-xs" onClick={()=>setItems(prev=>prev.map(p=>p.id===item.id?{...p,rotate:(p.rotate+90)%360}:p))}>{c.rotate} 90°</button>
   <button type="button" className="rounded-lg border px-2 py-1 text-xs" onClick={()=>setSlot(i,[])}>{c.remove}</button>
  </li>)}</ul>}
  <div className="grid gap-3 sm:grid-cols-2">
   <label className="block text-sm">{c.docType}
    <select value={docType} onChange={e=>setDocType(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-2.5">
     {DOC_TYPES.map(t=><option key={t.id} value={t.id}>{c.types[t.id]}</option>)}
    </select></label>
   <fieldset className="rounded-xl border p-3"><legend className="px-1 text-sm">{c.scale}</legend>
    <label className="mr-4 inline-flex items-center gap-2 text-sm"><input type="radio" checked={!fitPage} onChange={()=>setFitPage(false)}/>{c.trueSize}</label>
    <label className="inline-flex items-center gap-2 text-sm"><input type="radio" checked={fitPage} onChange={()=>setFitPage(true)}/>{c.fitPage}</label>
   </fieldset>
  </div>
  {docType==="custom"&&<div className="grid gap-3 sm:grid-cols-2">
   <label className="block text-sm">{c.widthMm}<input type="number" min={20} max={200} value={customW} onChange={e=>setCustomW(Number(e.target.value))} className="mt-1 w-full rounded-xl border px-3 py-2.5"/></label>
   <label className="block text-sm">{c.heightMm}<input type="number" min={20} max={290} value={customH} onChange={e=>setCustomH(Number(e.target.value))} className="mt-1 w-full rounded-xl border px-3 py-2.5"/></label>
  </div>}
  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={auto} onChange={e=>setAuto(e.target.checked)}/>{c.auto}</label>
  <div className="grid gap-3 sm:grid-cols-2">
   <label className="block text-sm">{c.brightness} {brightness}<input type="range" min={-50} max={50} value={brightness} onChange={e=>setBrightness(Number(e.target.value))} className="w-full"/></label>
   <label className="block text-sm">{c.contrast} {contrast}<input type="range" min={-50} max={50} value={contrast} onChange={e=>setContrast(Number(e.target.value))} className="w-full"/></label>
  </div>
  <fieldset className="rounded-xl border p-4"><legend className="px-2 text-sm">{c.tone}</legend>
   <div className="flex flex-wrap gap-4">{([["bw",c.bw],["gray",c.gray],["color",c.color]] as const).map(([v,l])=><label key={v} className="flex items-center gap-2"><input type="radio" data-testid={`document-copy-tone-${v}`} checked={tone===v} onChange={()=>setTone(v)}/>{l}</label>)}</div>
  </fieldset>
  <label className="flex items-center gap-2 text-sm"><input type="checkbox" data-testid="document-copy-purpose-toggle" checked={withPurpose} onChange={e=>setWithPurpose(e.target.checked)}/>{c.purposeToggle}</label>
  {withPurpose&&<div className="space-y-3">
   <label className="block text-sm">{c.purpose}<input value={purpose} onChange={e=>setPurpose(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-2.5"/></label>
   <div className="grid gap-3 sm:grid-cols-2">
    <label className="block text-sm">{c.purposePos}
     <select value={purposePos} onChange={e=>setPurposePos(e.target.value as typeof purposePos)} className="mt-1 w-full rounded-xl border px-3 py-2.5">
      <option value="diag">{c.posDiag}</option><option value="bottom">{c.posBottom}</option><option value="center">{c.posCenter}</option>
     </select></label>
    <label className="block text-sm">{c.opacity}<input type="range" min={5} max={100} value={opacity} onChange={e=>setOpacity(Number(e.target.value))} className="w-full"/></label>
   </div>
  </div>}
  <div>
   <p className="mb-2 text-sm">{c.preview} · {spec.wMm} × {spec.hMm} mm</p>
   <canvas ref={previewRef} width={620} height={877} className="w-full max-w-md rounded-xl border bg-white shadow-sm"/>
   <p className="mt-2 text-xs text-[var(--lx-muted)]">{c.printNote}</p>
  </div>
  <button disabled={!items.length||busy} onClick={run} className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm text-[var(--lx-bg)] disabled:opacity-40">{busy?c.busy:c.run}</button>
  <p className="text-xs text-[var(--lx-muted)]">{c.lead}</p>
  {!!result.length&&<ResultPanel files={result} messageZh={c.ready} messageEn={c.ready} details={details}/>}
  {error&&<p role="alert" className="text-sm text-[var(--lx-danger)]">{c.error} · {error}</p>}
 </div>;
}
