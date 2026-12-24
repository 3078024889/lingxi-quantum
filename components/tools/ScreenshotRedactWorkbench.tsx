"use client";
import NextImage from 'next/image';
import {type PointerEvent,useEffect,useRef,useState} from 'react';
import FileDropzone from '@/components/tools/FileDropzone';
import ResultPanel from '@/components/tools/ResultPanel';
import {useLingxiLang} from '@/lib/lingxi-i18n';
import type {ToolResultFile} from '@/lib/tools/types';
import {validateStaticBatchImage} from '@/lib/tools/shared/batch-image-client';
import {createOcrWorker} from '@/lib/tools/shared/ocr-runtime';

type Mode='black'|'blur'|'pixelate';
type Shape='rect'|'ellipse'|'brush';
type Tool='select'|'rect'|'ellipse'|'brush';
type Box={id:number;x:number;y:number;w:number;h:number;shape:Shape;mode:Mode;strength:number;points?:{x:number;y:number}[];label?:string;auto?:boolean};
type Item={file:File;src:string;width:number;height:number;boxes:Box[]};

const PATTERNS:{label:string;labelEn:string;re:RegExp}[]=[
 {label:'手机号',labelEn:'Phone',re:/(?<!\d)1[3-9]\d{9}(?!\d)/g},
 {label:'身份证',labelEn:'ID number',re:/(?<!\d)\d{17}[\dXx](?!\d)/g},
 {label:'银行卡',labelEn:'Bank card',re:/(?<!\d)\d{16,19}(?!\d)/g},
 {label:'邮箱',labelEn:'Email',re:/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g},
 {label:'车牌号',labelEn:'License plate',re:/[京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼][A-Z][A-Z0-9]{5,6}/g},
];
let seq=1;
const clamp01=(v:number)=>Math.max(0,Math.min(1,v));

export default function ScreenshotRedactWorkbench(){
 const {lang}=useLingxiLang();const zh=lang==='zh';
 const t=(a:string,b:string)=>zh?a:b;
 const [items,setItems]=useState<Item[]>([]),[active,setActive]=useState(0);
 const [tool,setTool]=useState<Tool>('rect'),[mode,setMode]=useState<Mode>('black'),[strength,setStrength]=useState(18),[brushSize,setBrushSize]=useState(36);
 const [selected,setSelected]=useState<number|null>(null),[pending,setPending]=useState<Box|null>(null);
 const [busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [format,setFormat]=useState<'image/jpeg'|'image/png'|'image/webp'>('image/jpeg'),[quality,setQuality]=useState(90);
 const [result,setResult]=useState<ToolResultFile[]>([]);
 const wrap=useRef<HTMLDivElement>(null);
 const drag=useRef<{kind:'draw'|'move'|'resize'|'brush';pointer:number;sx:number;sy:number;boxId?:number;orig?:Box}|null>(null);
 const undoStack=useRef<Box[][]>([]),redoStack=useRef<Box[][]>([]);
 const item=items[active];

 useEffect(()=>()=>{items.forEach(i=>URL.revokeObjectURL(i.src))},[]); // eslint-disable-line

 function setBoxes(next:Box[],record=true){
  if(record&&item){undoStack.current.push(item.boxes);if(undoStack.current.length>60)undoStack.current.shift();redoStack.current=[]}
  setItems(old=>old.map((it,i)=>i===active?{...it,boxes:next}:it));setResult([]);
 }
 function undo(){const prev=undoStack.current.pop();if(!prev||!item)return;redoStack.current.push(item.boxes);setItems(old=>old.map((it,i)=>i===active?{...it,boxes:prev}:it));setSelected(null)}
 function redo(){const next=redoStack.current.pop();if(!next||!item)return;undoStack.current.push(item.boxes);setItems(old=>old.map((it,i)=>i===active?{...it,boxes:next}:it));setSelected(null)}

 async function choose(next:File[]){
  setError('');setNotice('');setResult([]);
  const valid:Item[]=[];
  for(const f of next.slice(0,20)){
   try{await validateStaticBatchImage(f);const bmp=await createImageBitmap(f);valid.push({file:f,src:URL.createObjectURL(f),width:bmp.width,height:bmp.height,boxes:[]});bmp.close()}
   catch{setError(t('有文件不是有效的静态 JPG、PNG 或 WebP 图片，已跳过。动图和伪装格式不支持。','Some files are not valid static JPG/PNG/WebP images and were skipped.'))}
  }
  items.forEach(i=>URL.revokeObjectURL(i.src));
  setItems(valid);setActive(0);setSelected(null);undoStack.current=[];redoStack.current=[];
 }
 function point(e:PointerEvent){const r=wrap.current!.getBoundingClientRect();return{x:clamp01((e.clientX-r.left)/r.width),y:clamp01((e.clientY-r.top)/r.height)}}

 function onDown(e:PointerEvent){
  if(!item||busy||!e.isPrimary||e.button!==0||drag.current)return;
  const p=point(e);
  if(tool==='select'){
   const hit=[...item.boxes].reverse().find(b=>b.shape!=='brush'&&p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.h);
   if(hit){setSelected(hit.id);drag.current={kind:'move',pointer:e.pointerId,sx:p.x,sy:p.y,boxId:hit.id,orig:{...hit}};e.currentTarget.setPointerCapture(e.pointerId)}
   else setSelected(null);
   return;
  }
  e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);
  if(tool==='brush'){const b:Box={id:seq++,x:p.x,y:p.y,w:0,h:0,shape:'brush',mode,strength:brushSize,points:[p]};drag.current={kind:'brush',pointer:e.pointerId,sx:p.x,sy:p.y,boxId:b.id};setPending(b)}
  else{drag.current={kind:'draw',pointer:e.pointerId,sx:p.x,sy:p.y};setPending({id:seq++,x:p.x,y:p.y,w:0,h:0,shape:tool,mode,strength})}
 }
 function onMove(e:PointerEvent){
  const d=drag.current;if(!d||d.pointer!==e.pointerId||!item)return;const p=point(e);
  if(d.kind==='draw')setPending(old=>old?{...old,x:Math.min(d.sx,p.x),y:Math.min(d.sy,p.y),w:Math.abs(p.x-d.sx),h:Math.abs(p.y-d.sy)}:old);
  else if(d.kind==='brush')setPending(old=>old?{...old,points:[...(old.points||[]),p]}:old);
  else if(d.kind==='move'&&d.orig){const dx=p.x-d.sx,dy=p.y-d.sy;setItems(old=>old.map((it,i)=>i===active?{...it,boxes:it.boxes.map(b=>b.id===d.boxId?{...b,x:clamp01(Math.min(1-b.w,d.orig!.x+dx)),y:clamp01(Math.min(1-b.h,d.orig!.y+dy))}:b)}:it))}
  else if(d.kind==='resize'&&d.orig){setItems(old=>old.map((it,i)=>i===active?{...it,boxes:it.boxes.map(b=>b.id===d.boxId?{...b,w:Math.max(.01,Math.min(1-b.x,p.x-b.x)),h:Math.max(.01,Math.min(1-b.y,p.y-b.y))}:b)}:it))}
 }
 function onUp(e:PointerEvent){
  const d=drag.current;if(!d||d.pointer!==e.pointerId)return;drag.current=null;
  if((d.kind==='draw'||d.kind==='brush')&&pending){
   const ok=d.kind==='brush'?(pending.points?.length||0)>1:(pending.w>=.003&&pending.h>=.003);
   if(ok&&item&&item.boxes.length<300){setBoxes([...item.boxes,pending]);setSelected(pending.id)}
   setPending(null); // stay in draw tool: continuous framing, no mode switch
  }
  if((d.kind==='move'||d.kind==='resize')&&item){undoStack.current.push(item.boxes.map(b=>b.id===d.boxId&&d.orig?d.orig:b));setResult([])}
 }

 async function smartDetect(){
  if(!item||busy)return;setBusy('detect');setError('');setNotice('');
  const found:Box[]=[];
  try{
   // 1) Local OCR + pattern matching (phone / ID / bank card / email / plate)
   const worker=await createOcrWorker(zh?'chi_sim+eng':'eng');
   try{
    const {data}=await worker.recognize(item.file,{},{blocks:true});
    type Word={text:string;bbox:{x0:number;y0:number;x1:number;y1:number}};
    const words:Word[]=[];
    for(const block of (data as {blocks?:{paragraphs:{lines:{words:Word[]}[]}[]}[]}).blocks||[])
     for(const para of block.paragraphs)for(const line of para.lines)for(const w of line.words)words.push(w);
    const joined=words.map(w=>w.text).join('');
    const spans:{start:number;end:number}[]=[];let offset=0;
    for(const w of words){spans.push({start:offset,end:offset+w.text.length});offset+=w.text.length}
    for(const {label,labelEn,re} of PATTERNS){
     re.lastIndex=0;let m:RegExpExecArray|null;
     while((m=re.exec(joined))){
      const s=m.index,e2=m.index+m[0].length;
      const hit=words.filter((_,i)=>spans[i].end>s&&spans[i].start<e2);
      if(!hit.length)continue;
      const x0=Math.min(...hit.map(w=>w.bbox.x0)),y0=Math.min(...hit.map(w=>w.bbox.y0));
      const x1=Math.max(...hit.map(w=>w.bbox.x1)),y1=Math.max(...hit.map(w=>w.bbox.y1));
      const padX=(x1-x0)*.04+4,padY=(y1-y0)*.18+3;
      found.push({id:seq++,shape:'rect',mode:'black',strength:18,auto:true,label:zh?label:labelEn,
       x:clamp01((x0-padX)/item.width),y:clamp01((y0-padY)/item.height),
       w:clamp01((x1-x0+padX*2)/item.width),h:clamp01((y1-y0+padY*2)/item.height)});
     }
    }
   }finally{await worker.terminate().catch(()=>{})}
   // 2) Local face detection (MediaPipe assets shared with ID photo tool)
   try{
    const assets='/media/id-photo-vision-0.10.32';
    const runtime=await import(/* webpackIgnore: true */ `${assets}/vision_bundle.mjs`) as {
     FilesetResolver:{forVisionTasks(p:string):Promise<unknown>};
     FaceLandmarker:{createFromOptions(f:unknown,o:object):Promise<{detect(i:ImageBitmap):{faceLandmarks:{x:number;y:number}[][]}}>};
    };
    const files=await runtime.FilesetResolver.forVisionTasks(`${assets}/wasm`);
    const resp=await fetch(`${assets}/face_landmarker.task`);
    if(resp.ok){
     const detector=await runtime.FaceLandmarker.createFromOptions(files,{
      baseOptions:{modelAssetBuffer:new Uint8Array(await resp.arrayBuffer()),delegate:'CPU'},
      runningMode:'IMAGE',numFaces:10,minFaceDetectionConfidence:.5,minFacePresenceConfidence:.5});
     const bmp=await createImageBitmap(item.file);
     const {faceLandmarks}=detector.detect(bmp);bmp.close();
     for(const lm of faceLandmarks){
      const xs=lm.map(p=>p.x),ys=lm.map(p=>p.y);
      const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
      const padX=(x1-x0)*.12,padY=(y1-y0)*.12;
      found.push({id:seq++,shape:'ellipse',mode:'pixelate',strength:24,auto:true,label:t('人脸','Face'),
       x:clamp01(x0-padX),y:clamp01(y0-padY),w:clamp01(x1-x0+padX*2),h:clamp01(y1-y0+padY*2)});
     }
    }
   }catch{/* face model optional: OCR results still apply */}
   if(!found.length){setNotice(t('智能识别未发现手机号、证件号、银行卡、邮箱、车牌或人脸，可手动框选。识别全程在你的设备本地完成，图片不上传。','No phone, ID, bank card, email, plate or face found. Draw manually. Detection runs fully on your device.'));return}
   setBoxes([...item.boxes,...found]);
   setNotice(t(`智能识别到 ${found.length} 处敏感内容，已一键遮盖。逐个点击下方标签可取消误检。识别全程本地完成，图片不上传。`,`Found and covered ${found.length} sensitive areas. Tap a label below to undo a false positive. Detection is fully on-device.`));
  }catch{setError(t('智能识别失败，可手动框选遮盖。','Smart detection failed; draw manually.'))}
  finally{setBusy('')}
 }

 async function renderItem(it:Item):Promise<Blob>{
  await validateStaticBatchImage(it.file);
  const bmp=await createImageBitmap(it.file);
  if(bmp.width*bmp.height>32_000_000){bmp.close();throw Error(t('图片像素超过3200万上限。','Image exceeds 32MP limit.'))}
  const canvas=document.createElement('canvas');canvas.width=bmp.width;canvas.height=bmp.height;
  const ctx=canvas.getContext('2d');if(!ctx){bmp.close();throw Error('CANVAS_UNAVAILABLE')}
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bmp,0,0);bmp.close();
  const applyRegion=(x:number,y:number,w:number,h:number,b:Box,path?:()=>void)=>{
   if(b.mode==='black'){ctx.save();if(path){path();ctx.clip()}ctx.fillStyle='#000';ctx.fillRect(x,y,w,h);ctx.restore();return}
   const temp=document.createElement('canvas');
   try{
    if(b.mode==='pixelate'){const block=Math.max(4,Math.round(b.strength));temp.width=Math.max(1,Math.ceil(w/block));temp.height=Math.max(1,Math.ceil(h/block));
     temp.getContext('2d')!.drawImage(canvas,x,y,w,h,0,0,temp.width,temp.height);
     ctx.save();if(path){path();ctx.clip()}ctx.imageSmoothingEnabled=false;ctx.drawImage(temp,0,0,temp.width,temp.height,x,y,w,h);ctx.restore();
    }else{const r=Math.max(2,Math.round(b.strength));const sx=Math.max(0,x-r*2),sy=Math.max(0,y-r*2),sw=Math.min(canvas.width-sx,w+r*4),sh=Math.min(canvas.height-sy,h+r*4);
     temp.width=sw;temp.height=sh;temp.getContext('2d')!.drawImage(canvas,sx,sy,sw,sh,0,0,sw,sh);
     ctx.save();if(path){path();ctx.clip()}else{ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip()}ctx.filter=`blur(${r}px)`;ctx.drawImage(temp,sx,sy,sw,sh);ctx.restore()}
   }finally{temp.width=temp.height=1}
  };
  for(const b of it.boxes){
   if(b.shape==='brush'&&b.points?.length){
    const r=Math.max(2,b.strength/2*(canvas.width/760));
    for(const p of b.points){const cx=p.x*canvas.width,cy=p.y*canvas.height;
     applyRegion(Math.floor(cx-r),Math.floor(cy-r),Math.ceil(r*2),Math.ceil(r*2),b,()=>{ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2)})}
    continue;
   }
   const x=Math.floor(b.x*canvas.width),y=Math.floor(b.y*canvas.height);
   const w=Math.max(1,Math.ceil((b.x+b.w)*canvas.width)-x),h=Math.max(1,Math.ceil((b.y+b.h)*canvas.height)-y);
   applyRegion(x,y,w,h,b,b.shape==='ellipse'?()=>{ctx.beginPath();ctx.ellipse(x+w/2,y+h/2,w/2,h/2,0,0,Math.PI*2)}:undefined);
  }
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(v=>v?resolve(v):reject(Error('EXPORT_FAILED')),format,quality/100));
  canvas.width=canvas.height=1;return blob;
 }
 const ext=format==='image/png'?'png':format==='image/webp'?'webp':'jpg';
 async function exportCurrent(){
  if(!item||!item.boxes.length||busy)return;setBusy('export');setError('');
  try{const blob=await renderItem(item);setResult([{name:'redacted-'+item.file.name.replace(/\.[^.]+$/,'')+'.'+ext,blob,mime:format,size:blob.size}])}
  catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy('')}
 }
 async function exportAll(){
  if(!items.length||busy)return;setBusy('export');setError('');
  try{
   const files:ToolResultFile[]=[];
   for(const it of items){if(!it.boxes.length)continue;const blob=await renderItem(it);
    files.push({name:'redacted-'+it.file.name.replace(/\.[^.]+$/,'')+'.'+ext,blob,mime:format,size:blob.size})}
   if(!files.length){setError(t('还没有任何图片添加遮盖。','No image has redactions yet.'));return}
   setResult(files);
  }catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy('')}
 }

 const btn=(active:boolean)=>`rounded-xl border border-[var(--lx-line)] px-3.5 py-2.5 text-sm ${active?'bg-[var(--lx-ink)] text-[var(--lx-bg)]':''}`;
 const autoBoxes=item?.boxes.filter(b=>b.auto)||[];
 return <div dir={lang==='ar'?'rtl':'ltr'} className="space-y-4">
  <div className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-soft)] p-4 text-sm leading-6">
   <p className="font-medium">{t('🔒 全程本地处理，图片不上传服务器。智能识别也在你的设备上完成。','🔒 Fully on-device. Images never leave your device, including smart detection.')}</p>
   <p className="mt-1 text-[var(--lx-muted)]">{t('每日免费限额内可用，超出开通工具包，有效期内无限使用全场100+实用工具，超级划算。单文件上限 30MB，最多 20 张。导出自动清除 EXIF 定位等元数据。黑块彻底覆盖像素适合保密；模糊与像素化仅作视觉处理。','Free within the daily limit. Beyond that, get a ToolPass for unlimited use of 100+ tools during its validity — great value. Max 30MB each, 20 images. Export strips EXIF metadata. Opaque black is safest; blur/pixelate are visual only.')}</p>
  </div>
  <FileDropzone accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" files={items.map(i=>i.file)} onChange={choose} disabled={!!busy} kind="image" maxSizeMB={30} multiple maxFiles={20}/>
  {items.length>1&&<div className="flex flex-wrap gap-2">{items.map((it,i)=><button key={i} type="button" onClick={()=>{setActive(i);setSelected(null);undoStack.current=[];redoStack.current=[]}} className={btn(i===active)}>{it.file.name} · {it.boxes.length}{t('处遮盖',' redactions')}</button>)}</div>}
  {item&&<>
   <div className="flex flex-wrap items-center gap-2">
    <button type="button" disabled={!!busy} onClick={smartDetect} className="rounded-xl bg-[var(--lx-ink)] px-4 py-2.5 text-sm font-medium text-[var(--lx-bg)] disabled:opacity-40">{busy==='detect'?t('识别中…','Detecting…'):t('✨ 智能识别一键打码','✨ Smart detect & redact')}</button>
    {([['select',t('移动/调整','Move')],['rect',t('矩形框','Rectangle')],['ellipse',t('椭圆框','Ellipse')],['brush',t('涂抹画笔','Brush')]] as [Tool,string][]).map(([v,label])=><button key={v} type="button" aria-pressed={tool===v} onClick={()=>setTool(v)} className={btn(tool===v)}>{label}</button>)}
    {([['black',t('黑块','Black')],['pixelate',t('马赛克','Pixelate')],['blur',t('模糊','Blur')]] as [Mode,string][]).map(([v,label])=><button key={v} type="button" aria-pressed={mode===v} onClick={()=>setMode(v)} className={btn(mode===v)}>{label}</button>)}
    <button type="button" disabled={!item.boxes.length} onClick={undo} className={btn(false)}>{t('撤销','Undo')}</button>
    <button type="button" onClick={redo} className={btn(false)}>{t('重做','Redo')}</button>
    <button type="button" disabled={!item.boxes.length} onClick={()=>{setBoxes([]);setSelected(null)}} className={btn(false)}>{t('清空','Clear')}</button>
    {selected!==null&&<button type="button" onClick={()=>{setBoxes(item.boxes.filter(b=>b.id!==selected));setSelected(null)}} className={btn(false)}>{t('删除选中','Delete selected')}</button>}
   </div>
   <div className="flex flex-wrap items-center gap-4 text-sm">
    {tool==='brush'
     ?<label className="flex items-center gap-2">{t('画笔粗细','Brush size')}<input type="range" min={8} max={120} value={brushSize} onChange={e=>setBrushSize(+e.target.value)}/>{brushSize}px</label>
     :mode!=='black'&&<label className="flex items-center gap-2">{mode==='blur'?t('模糊半径','Blur radius'):t('像素块大小','Pixel size')}<input type="range" min={4} max={60} value={strength} onChange={e=>setStrength(+e.target.value)}/>{strength}px</label>}
    <span className="text-[var(--lx-muted)]">{t('连续框选不用切模式；切到「移动/调整」可拖动、缩放、删除已画的框。','Draw continuously; switch to Move to drag, resize or delete boxes.')}</span>
   </div>
   {!!autoBoxes.length&&<div className="flex flex-wrap gap-2">{autoBoxes.map(b=><button key={b.id} type="button" title={t('点击取消这处遮盖','Tap to remove')} onClick={()=>setBoxes(item.boxes.filter(x=>x.id!==b.id))} className="rounded-full border border-[var(--lx-line)] px-3 py-1.5 text-sm">{b.label} ✕</button>)}</div>}
   <div ref={wrap} data-redaction-surface className="relative mx-auto w-fit max-w-full overflow-hidden border border-[var(--lx-line)]"
    style={{touchAction:tool==='select'?'pan-y pinch-zoom':'none',cursor:tool==='select'?'default':'crosshair'}}
    onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={()=>{drag.current=null;setPending(null)}}>
    <NextImage src={item.src} alt="" draggable={false} width={item.width} height={item.height} className="block max-w-full select-none" style={{width:Math.min(item.width,760),height:'auto'}} unoptimized/>
    {[...item.boxes,...(pending?[pending]:[])].map(b=>b.shape==='brush'
     ?<svg key={b.id} className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline fill="none" stroke={b.mode==='black'?'#000':'rgba(0,0,0,.45)'} strokeWidth={b.strength/7.6} strokeLinecap="round" strokeLinejoin="round" points={(b.points||[]).map(p=>`${p.x*100},${p.y*100}`).join(' ')}/></svg>
     :<div key={b.id} data-redaction-box onPointerDown={e=>{if(tool!=='select')return;e.stopPropagation();setSelected(b.id);const p=point(e);drag.current={kind:'move',pointer:e.pointerId,sx:p.x,sy:p.y,boxId:b.id,orig:{...b}};wrap.current?.setPointerCapture(e.pointerId)}}
       className={`absolute ${b.mode==='black'?'bg-black':b.mode==='pixelate'?'bg-black/40':'backdrop-blur-md bg-white/10'} ${selected===b.id?'outline outline-2 outline-[var(--lx-accent,#2563eb)]':''}`}
       style={{left:`${b.x*100}%`,top:`${b.y*100}%`,width:`${b.w*100}%`,height:`${b.h*100}%`,borderRadius:b.shape==='ellipse'?'50%':'0',pointerEvents:tool==='select'?'auto':'none'}}>
       {selected===b.id&&<span aria-hidden onPointerDown={e=>{e.stopPropagation();drag.current={kind:'resize',pointer:e.pointerId,sx:0,sy:0,boxId:b.id,orig:{...b}};wrap.current?.setPointerCapture(e.pointerId)}} className="absolute -bottom-2 -right-2 h-5 w-5 cursor-nwse-resize rounded-full border-2 border-white bg-[var(--lx-accent,#2563eb)]"/>}
      </div>)}
   </div>
   <div className="flex flex-wrap items-center gap-3 text-sm">
    <label className="flex items-center gap-2">{t('导出格式','Format')}
     <select value={format} onChange={e=>setFormat(e.target.value as typeof format)} className="rounded-lg border border-[var(--lx-line)] bg-transparent px-2 py-2">
      <option value="image/jpeg">JPG{t('（推荐，体积小）',' (recommended)')}</option><option value="image/png">PNG</option><option value="image/webp">WebP</option>
     </select></label>
    {format!=='image/png'&&<label className="flex items-center gap-2">{t('质量','Quality')}<input type="range" min={50} max={100} value={quality} onChange={e=>setQuality(+e.target.value)}/>{quality}</label>}
    <button type="button" disabled={!item.boxes.length||!!busy} onClick={exportCurrent} className="rounded-xl bg-[var(--lx-ink)] px-5 py-3 text-sm text-[var(--lx-bg)] disabled:opacity-40">{busy==='export'?t('生成中…','Creating…'):t('生成隐私截图','Export redacted image')}</button>
    {items.length>1&&<button type="button" disabled={!!busy} onClick={exportAll} className={btn(false)}>{t('全部导出（ZIP打包）','Export all (ZIP)')}</button>}
   </div>
  </>}
  {notice&&<p className="text-sm text-[var(--lx-muted)]">{notice}</p>}
  {!!result.length&&<ResultPanel files={result} messageZh="隐私截图已生成，EXIF 元数据已清除，核对后下载。" messageEn="Redacted image ready; EXIF metadata stripped."/>}
  {error&&<p role="alert" className="text-sm text-[var(--lx-danger)]">{error}</p>}
 </div>;
}
