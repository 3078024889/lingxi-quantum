"use client";
/* 图片编辑工作区极致版：滤镜调色 / 裁剪旋转拉直 / 涂鸦马赛克 / 文字贴纸 / 签名 /
   撤销重做 / 平铺水印 / 默认 JPG 导出 / 同一套参数批量套用多张图打包 ZIP。
   预览与导出共用 renderWorkspaceImage，所见即所得；全部浏览器本地处理。 */
import {useCallback,useEffect,useMemo,useRef,useState,type PointerEvent} from 'react';
import {useIncomingToolFiles} from '@/lib/tools/workspace/use-incoming-tool-files';
import {useLingxiLang} from '@/lib/lingxi-i18n';
import {clampImageBox,cropToRatio,type ImageBox} from '@/lib/tools/shared/image-workspace-geometry';
import {renderWorkspaceImage,FILTER_PRESETS,NEUTRAL_ADJUST,type ImageAdjust,type DrawStroke,type StickerItem,type ImageWorkspaceEdits} from '@/lib/tools/shared/image-workspace-render';
import {validateStaticBatchImage} from '@/lib/tools/shared/batch-image-client';
import {compressImageToTarget} from '@/lib/tools/shared/image-canvas';
import {claimToolStart,toolAccessMessage,ToolAccessError} from '@/lib/tools/commerce/tool-start-client';
import type {ToolResultFile} from '@/lib/tools/types';
import FileDropzone from './FileDropzone';
import ResultPanel from './ResultPanel';

const FULL:ImageBox={x:0,y:0,w:1,h:1};
const QUOTA:Record<string,string>={
 zh:'每日免费限额内可用（整批图片算 1 次）。用完后开通全场工具包，100+ 工具随便用，比单次付费划算得多。图片只在你的浏览器里处理，不上传。',
 en:'Free within the daily limit. Beyond that, get a ToolPass for unlimited use of 100+ tools during its validity — great value. Images are edited in your browser, never uploaded.',
 ja:'1日1回無料（まとめて1回分）。以降はツールパスで100以上のツールを自由に使えます。画像はブラウザ内でのみ処理されます。',
 ko:'하루 1회 무료(전체 묶음이 1회). 이후에는 툴패스로 100개 이상 도구를 자유롭게 사용하세요. 이미지는 브라우저에서만 처리됩니다.',
 fr:'Gratuit une fois par jour — tout le lot compte pour une utilisation. Ensuite, le ToolPass débloque plus de 100 outils. Vos images restent dans votre navigateur.',
 de:'Einmal täglich kostenlos – der ganze Stapel zählt als eine Nutzung. Danach schaltet der ToolPass 100+ Werkzeuge frei. Bilder bleiben in Ihrem Browser.',
 es:'Gratis una vez al día: todo el lote cuenta como un uso. Después, ToolPass desbloquea más de 100 herramientas. Las imágenes se editan en tu navegador.',
 pt:'Grátis uma vez por dia — o lote inteiro conta como um uso. Depois, o ToolPass libera mais de 100 ferramentas. As imagens ficam no seu navegador.',
 ar:'مجاني مرة واحدة يومياً — الدُفعة كلها تُحسب مرة واحدة. بعدها يفتح ToolPass أكثر من 100 أداة. تُحرَّر الصور في متصفحك فقط.',
};
const STICKERS=['😀','❤️','⭐','🔥','👍','🎉','🌸','🐱','✓','✕','➜','●','■','★','♥','⚠'];
type EditState={
 adjust:ImageAdjust;filterId:string;crop:ImageBox;scale:number;
 rotate:0|90|180|270;flipH:boolean;flipV:boolean;straighten:number;
 strokes:DrawStroke[];stickers:StickerItem[];
 text:string;textBox:ImageBox;font:number;color:string;opacity:number;
 textBold:boolean;textStroke:boolean;textShadow:boolean;tileWatermark:boolean;
 signatureBox:ImageBox;
};
const INITIAL:EditState={
 adjust:{...NEUTRAL_ADJUST},filterId:'original',crop:FULL,scale:1,
 rotate:0,flipH:false,flipV:false,straighten:0,
 strokes:[],stickers:[],
 text:'',textBox:{x:.08,y:.08,w:.4,h:.1},font:.05,color:'#ffffff',opacity:.9,
 textBold:true,textStroke:true,textShadow:false,tileWatermark:false,
 signatureBox:{x:.62,y:.78,w:.3,h:.14},
};
type Mode='adjust'|'crop'|'draw'|'text'|'signature';
function usePreview(blob?:Blob){const [url,setUrl]=useState('');useEffect(()=>{if(!blob){setUrl('');return}const next=URL.createObjectURL(blob);setUrl(next);return()=>URL.revokeObjectURL(next)},[blob]);return url}
function SignaturePad({onDone,zh}:{onDone:(blob:Blob)=>void;zh:boolean}){
 const canvas=useRef<HTMLCanvasElement>(null),drawing=useRef(false),hasInk=useRef(false);
 function point(event:PointerEvent<HTMLCanvasElement>){const rect=event.currentTarget.getBoundingClientRect();return{x:(event.clientX-rect.left)/rect.width*640,y:(event.clientY-rect.top)/rect.height*200}}
 return <div className="space-y-2"><p className="text-sm text-[var(--lx-muted)]">{zh?'在下面用手指或鼠标签名':'Draw your signature below with a finger or mouse'}</p><canvas ref={canvas} width={640} height={200} aria-label={zh?'手写签名画布':'Signature drawing area'} className="w-full touch-none rounded-xl border border-[var(--lx-line)] bg-white" onPointerDown={event=>{drawing.current=true;event.currentTarget.setPointerCapture(event.pointerId);const p=point(event),ctx=event.currentTarget.getContext('2d')!;ctx.lineWidth=3;ctx.lineCap='round';ctx.strokeStyle='#172033';ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x+.01,p.y+.01);ctx.stroke();hasInk.current=true}} onPointerMove={event=>{if(!drawing.current)return;const p=point(event),ctx=event.currentTarget.getContext('2d')!;ctx.lineTo(p.x,p.y);ctx.stroke()}} onPointerUp={()=>{drawing.current=false}} onPointerCancel={()=>{drawing.current=false}}/><div className="flex gap-2"><button type="button" className="min-h-11 rounded-xl border px-4" onClick={()=>{canvas.current?.getContext('2d')?.clearRect(0,0,640,200);hasInk.current=false}}>{zh?'重写':'Clear'}</button><button type="button" className="min-h-11 rounded-xl bg-slate-900 px-4 text-white" onClick={()=>{if(hasInk.current)canvas.current?.toBlob(blob=>{if(blob)onDone(blob)},'image/png')}}>{zh?'放到图片上':'Place on image'}</button></div></div>;
}

export default function ImageWorkspace(){
 const {lang}=useLingxiLang(),zh=lang==='zh';
 const [files,setFiles]=useState<File[]>([]),[active,setActive]=useState(0),[size,setSize]=useState({width:0,height:0});
 const [edit,setEdit]=useState<EditState>(INITIAL);
 const [mode,setMode]=useState<Mode>('adjust');
 const [drawTool,setDrawTool]=useState<DrawStroke['tool']>('brush'),[brushColor,setBrushColor]=useState('#dc2626'),[brushSize,setBrushSize]=useState(.012);
 const [signature,setSignature]=useState<Blob>();
 const [mime,setMime]=useState('image/jpeg'),[target,setTarget]=useState(0);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[results,setResults]=useState<ToolResultFile[]>([]);
 const [preview,setPreview]=useState<Blob>();
 const stage=useRef<HTMLDivElement>(null),claim=useRef<string|null>(null),previewSeq=useRef(0);
 const history=useRef<{past:EditState[];future:EditState[]}>({past:[],future:[]});
 const [,forceTick]=useState(0);
 const source=files[active],sourceUrl=usePreview(source),previewUrl=usePreview(preview),signatureUrl=usePreview(signature),resultUrl=usePreview(results.length===1?results[0].blob:undefined);
 const t=(cn:string,en:string)=>zh?cn:en;

 /* 历史：每次提交修改前压栈，滑杆拖动用 commit=false 实时预览、松手压栈 */
 const commit=useCallback((next:EditState)=>{
  history.current.past.push(edit);if(history.current.past.length>60)history.current.past.shift();
  history.current.future=[];setEdit(next);forceTick(v=>v+1);
 },[edit]);
 const patch=useCallback((partial:Partial<EditState>,record=true)=>{
  if(record)commit({...edit,...partial});else setEdit({...edit,...partial});
 },[edit,commit]);
 function undo(){const prev=history.current.past.pop();if(!prev)return;history.current.future.push(edit);setEdit(prev);forceTick(v=>v+1)}
 function redo(){const next=history.current.future.pop();if(!next)return;history.current.past.push(edit);setEdit(next);forceTick(v=>v+1)}
 useEffect(()=>{
  const onKey=(event:KeyboardEvent)=>{
   if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'){event.preventDefault();if(event.shiftKey)redo();else undo()}
  };
  window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey);
 });
 function choose(next:File[]){
  setFiles(next.slice(0,20));setActive(0);setEdit(INITIAL);setSignature(undefined);
  history.current={past:[],future:[]};setResults([]);setError('');claim.current=null;forceTick(v=>v+1);
 }
 useIncomingToolFiles(next=>choose(next.filter(file=>/^image\//.test(file.type))));
 useEffect(()=>{let live=true;setSize({width:0,height:0});if(!source)return;
  validateStaticBatchImage(source).then(()=>createImageBitmap(source)).then(bitmap=>{if(live)setSize({width:bitmap.width,height:bitmap.height});bitmap.close()})
  .catch(()=>{if(live)setError(t('请使用静态 PNG、JPG 或 WebP 图片，过大的图片请先缩小后再试。','Use a still PNG, JPG or WebP image. Reduce very large images before retrying.'))});
  return()=>{live=false};
 },[source,zh]); // eslint-disable-line react-hooks/exhaustive-deps

 const editsFor=useCallback((file:File,forMime:string):ImageWorkspaceEdits=>({
  crop:edit.crop,scale:edit.scale,mime:forMime,
  text:edit.text,textBox:edit.textBox,font:edit.font,color:edit.color,opacity:edit.opacity,
  signature,signatureBox:edit.signatureBox,
  adjust:edit.adjust,rotate:edit.rotate,flipH:edit.flipH,flipV:edit.flipV,straighten:edit.straighten,
  strokes:edit.strokes,stickers:edit.stickers,
  textBold:edit.textBold,textStroke:edit.textStroke,textShadow:edit.textShadow,tileWatermark:edit.tileWatermark,
 }),[edit,signature]);

 /* 实时预览：与导出同一管线，限制 1100px 保证拖动流畅 */
 useEffect(()=>{
  if(!source||size.width===0||mode==='crop'){setPreview(undefined);return}
  const seq=++previewSeq.current;
  const timer=setTimeout(()=>{
   renderWorkspaceImage(source,editsFor(source,'image/jpeg'),{maxDimension:1100,quality:.85})
    .then(({blob})=>{if(seq===previewSeq.current)setPreview(blob)})
    .catch(()=>{});
  },90);
  return()=>clearTimeout(timer);
 },[source,size,edit,signature,mode,editsFor]);
 useEffect(()=>{setResults([])},[edit,signature,mime,target,files]);

 function stagePoint(event:PointerEvent){const rect=stage.current!.getBoundingClientRect();return{x:Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width)),y:Math.max(0,Math.min(1,(event.clientY-rect.top)/rect.height))}}
 const gesture=useRef<{kind:string;x:number;y:number;box:ImageBox;id?:string}|null>(null);
 function onStageDown(event:PointerEvent){
  if(busy||!source)return;
  const p=stagePoint(event);
  if(mode==='crop'){gesture.current={kind:'newCrop',...p,box:edit.crop};event.currentTarget.setPointerCapture(event.pointerId);return}
  if(mode==='draw'){
   const stroke:DrawStroke={tool:drawTool,color:brushColor,size:drawTool==='mosaic'?.05:brushSize,points:[p]};
   gesture.current={kind:'draw',...p,box:FULL};
   history.current.past.push(edit);history.current.future=[];
   setEdit({...edit,strokes:[...edit.strokes,stroke]});
   event.currentTarget.setPointerCapture(event.pointerId);
  }
 }
 function onStageMove(event:PointerEvent){
  const g=gesture.current;if(!g)return;const p=stagePoint(event),dx=p.x-g.x,dy=p.y-g.y;
  if(g.kind==='newCrop')setEdit({...edit,crop:clampImageBox({x:Math.min(p.x,g.x),y:Math.min(p.y,g.y),w:Math.abs(dx),h:Math.abs(dy)})});
  else if(g.kind==='crop')setEdit({...edit,crop:clampImageBox({...g.box,x:g.box.x+dx,y:g.box.y+dy})});
  else if(g.kind==='cropResize')setEdit({...edit,crop:clampImageBox({...g.box,w:Math.max(.02,Math.min(1-g.box.x,g.box.w+dx)),h:Math.max(.02,Math.min(1-g.box.y,g.box.h+dy))})});
  else if(g.kind==='draw'){
   const strokes=[...edit.strokes],last=strokes[strokes.length-1];
   if(last){strokes[strokes.length-1]={...last,points:[...last.points,p]};setEdit({...edit,strokes})}
  }
  else if(g.kind==='text')setEdit({...edit,textBox:clampImageBox({...g.box,x:g.box.x+dx,y:g.box.y+dy})});
  else if(g.kind==='signature')setEdit({...edit,signatureBox:clampImageBox({...g.box,x:g.box.x+dx,y:g.box.y+dy})});
  else if(g.kind==='sticker'&&g.id)setEdit({...edit,stickers:edit.stickers.map(s=>s.id===g.id?{...s,x:Math.max(0,Math.min(1,g.box.x+dx)),y:Math.max(0,Math.min(1,g.box.y+dy))}:s)});
 }
 function startDrag(event:PointerEvent,kind:string,box:ImageBox,id?:string){
  if(busy)return;event.stopPropagation();
  history.current.past.push(edit);history.current.future=[];
  gesture.current={kind,...stagePoint(event),box,id};
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
 }
 async function addSignature(blob:Blob){
  const bitmap=await createImageBitmap(blob);const ratio=bitmap.width/bitmap.height;bitmap.close();
  const aspect=size.width&&size.height?size.width/size.height:1.33;
  let w=.3,h=w*aspect/ratio;const fit=Math.min(1,.8/w,.8/Math.max(h,.01));w*=fit;h*=fit;
  patch({signatureBox:clampImageBox({x:.62,y:.72,w,h})});setSignature(blob);setMode('text');
 }
 async function renderOne(file:File){
  let {blob}=await renderWorkspaceImage(file,editsFor(file,target?'image/jpeg':mime));
  if(target){
   const compressed=await compressImageToTarget(new File([blob],'edited.jpg',{type:blob.type}),target*1024,{maxDimension:16384});
   blob=compressed.blob;if(blob.size>target*1024)throw Error('IMAGE_TARGET_UNREACHED');
  }
  const extension=blob.type==='image/png'?'png':blob.type==='image/webp'?'webp':'jpg';
  return{name:`edited-${file.name.replace(/\.[^.]+$/,'')}.${extension}`,blob,mime:blob.type,size:blob.size} as ToolResultFile;
 }
 async function run(batch:boolean){
  if(!source||busy)return;setBusy(true);setError('');setResults([]);
  try{
   claim.current??=crypto.randomUUID();
   await claimToolStart('image-workspace',1,claim.current);
   const list=batch?files:[source];
   const done:ToolResultFile[]=[];
   for(const file of list)done.push(await renderOne(file));
   if(batch&&done.length>1){
    const JSZip=(await import('jszip')).default,zip=new JSZip();
    done.forEach(item=>zip.file(item.name,item.blob));
    const blob=await zip.generateAsync({type:'blob'});
    setResults([{name:'edited-images.zip',blob,mime:'application/zip',size:blob.size}]);
   }else setResults(done);
   claim.current=null;
  }catch(err){
   setError(err instanceof ToolAccessError?toolAccessMessage(lang,err.code):t('暂时无法生成。请减小输出尺寸或选择更大的文件大小后重试。原图未修改。','Could not create this image. Reduce dimensions or choose a larger file size and retry. Your original is unchanged.'));
  }finally{setBusy(false)}
 }
 const boxStyle=(box:ImageBox)=>({left:`${box.x*100}%`,top:`${box.y*100}%`,width:`${box.w*100}%`,height:`${box.h*100}%`});
 const rotated=edit.rotate===90||edit.rotate===270;
 const stageAspect=size.width?((rotated?size.height:size.width)*edit.crop.w)/((rotated?size.width:size.height)*edit.crop.h):1.33;
 const slider=(label:string,value:number,min:number,max:number,step:number,onChange:(v:number)=>void,onCommit:()=>void)=>(
  <label className="block text-sm">{label} · {Math.round(value*100)/100}
   <input disabled={busy} type="range" min={min} max={max} step={step} value={value}
    onChange={event=>onChange(Number(event.target.value))} onPointerUp={onCommit} onKeyUp={onCommit}
    className="mt-2 w-full accent-[#6d28d9]"/></label>
 );
 const adjustSlider=(label:string,key:keyof ImageAdjust)=>slider(label,edit.adjust[key],-100,100,1,
  v=>setEdit({...edit,adjust:{...edit.adjust,[key]:v},filterId:'custom'}),
  ()=>{history.current.past.push({...edit,adjust:{...edit.adjust}});forceTick(v=>v+1)});
 const modes:{id:Mode;zh:string;en:string}[]=[
  {id:'adjust',zh:'滤镜调色',en:'Filter & adjust'},{id:'crop',zh:'裁剪旋转',en:'Crop & rotate'},
  {id:'draw',zh:'涂鸦马赛克',en:'Draw & mosaic'},{id:'text',zh:'文字贴纸',en:'Text & stickers'},
  {id:'signature',zh:'手写签名',en:'Signature'},
 ];
 const filterThumbs=useMemo(()=>FILTER_PRESETS,[ ]);
 return <div className="space-y-5">
  <p className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-soft)] px-4 py-3 text-sm text-[var(--lx-muted)]">{QUOTA[lang]??QUOTA.en}</p>
  <FileDropzone files={files} accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp" maxSizeMB={40} maxFiles={20} multiple onChange={choose} disabled={busy} kind="image" authorize={false}/>
  {source&&size.width>0&&<>
   {files.length>1&&<div className="flex flex-wrap items-center gap-2">
    <span className="text-sm text-[var(--lx-muted)]">{t(`共 ${files.length} 张，正在编辑第 ${active+1} 张；调好的参数可一键套用到全部。`,`${files.length} images, editing #${active+1}. Apply these settings to all in one click.`)}</span>
    {files.map((file,index)=><button key={file.name+index} type="button" disabled={busy} aria-pressed={index===active} onClick={()=>setActive(index)} className={`min-h-11 rounded-xl border px-3 text-sm ${index===active?'border-[#6d28d9] bg-[#f5f3ff] text-[#6d28d9]':''}`}>{index+1}. {file.name.slice(0,18)}</button>)}
   </div>}
   <div className="flex flex-wrap items-center gap-2">
    {modes.map(item=><button key={item.id} type="button" disabled={busy} aria-pressed={mode===item.id} onClick={()=>setMode(item.id)} className={`min-h-11 rounded-full border px-5 ${mode===item.id?'border-[#6d28d9] bg-[#6d28d9] text-white':'border-[var(--lx-line)] bg-[var(--lx-panel)]'}`}>{t(item.zh,item.en)}</button>)}
    <span className="mx-1 hidden h-6 w-px bg-[var(--lx-line)] sm:block"/>
    <button type="button" disabled={busy||!history.current.past.length} onClick={undo} className="min-h-11 rounded-full border px-4 disabled:opacity-40">↩ {t('撤销','Undo')}</button>
    <button type="button" disabled={busy||!history.current.future.length} onClick={redo} className="min-h-11 rounded-full border px-4 disabled:opacity-40">↪ {t('重做','Redo')}</button>
    <button type="button" disabled={busy} onClick={()=>{commit(INITIAL);setSignature(undefined)}} className="min-h-11 rounded-full border px-4">{t('恢复原图','Reset')}</button>
   </div>
   <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
    <div className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-soft)] p-3 sm:p-5">
     <p className="mb-3 text-sm text-[var(--lx-muted)]">{mode==='crop'?t('在图上拖出裁剪框，拖框移动、拖右下角缩放。','Drag on the image to draw a crop box; drag inside to move, corner to resize.'):mode==='draw'?t('直接在图上涂抹；马赛克可以遮住敏感内容。','Draw right on the image; mosaic hides sensitive areas.'):t('预览就是导出效果。文字、贴纸、签名可以直接拖动摆放。','The preview is exactly what you export. Drag text, stickers and signature to place them.')}</p>
     <div ref={stage} className={`relative mx-auto max-w-full overflow-hidden bg-white ${busy?'pointer-events-none':''}`}
      onPointerDown={onStageDown} onPointerMove={onStageMove}
      onPointerUp={()=>{gesture.current=null}} onPointerCancel={()=>{gesture.current=null}}
      style={{touchAction:mode==='crop'||mode==='draw'?'none':'pan-y',aspectRatio:mode==='crop'?undefined:String(stageAspect),maxHeight:'70vh'}}>
      {mode==='crop'
       ?<img src={sourceUrl} alt={source.name} draggable={false} className="block h-auto w-full select-none" style={{transform:`rotate(${edit.rotate+edit.straighten}deg) scaleX(${edit.flipH?-1:1}) scaleY(${edit.flipV?-1:1})`}}/>
       :<img src={previewUrl||sourceUrl} alt={source.name} draggable={false} className="block h-full w-full select-none object-contain"/>}
      {mode==='crop'&&<div className="absolute touch-none border-2 border-[#8b5cf6] bg-[#ede9fe]/10" style={{...boxStyle(edit.crop),boxShadow:'0 0 0 100vmax rgba(15,23,42,.28)'}} onPointerDown={event=>startDrag(event,'crop',edit.crop)}>
        <button type="button" aria-label={t('调整裁剪范围','Resize crop')} className="absolute -bottom-2 -right-2 h-8 w-8 touch-none rounded-full border-2 border-white bg-[#6d28d9] shadow" onPointerDown={event=>startDrag(event,'cropResize',edit.crop)}/></div>}
      {mode!=='crop'&&edit.text&&!edit.tileWatermark&&<button type="button" aria-label={t('拖动文字','Move text')} disabled={busy}
        onPointerDown={event=>startDrag(event,'text',edit.textBox)}
        className="absolute min-h-11 min-w-28 touch-none whitespace-pre border border-dashed border-transparent text-left hover:border-[#8b5cf6]"
        style={{left:`${edit.textBox.x*100}%`,top:`${edit.textBox.y*100}%`,opacity:0}}>{edit.text}</button>}
      {mode!=='crop'&&edit.stickers.map(sticker=><button key={sticker.id} type="button" aria-label={t('拖动贴纸','Move sticker')} disabled={busy}
        onPointerDown={event=>startDrag(event,'sticker',{x:sticker.x,y:sticker.y,w:0,h:0},sticker.id)}
        className="absolute h-10 w-10 -translate-x-1/2 -translate-y-1/2 touch-none rounded-full border border-dashed border-transparent hover:border-[#8b5cf6]"
        style={{left:`${sticker.x*100}%`,top:`${sticker.y*100}%`}}/>)}
      {mode!=='crop'&&signatureUrl&&<div className="absolute touch-none border border-dashed border-transparent hover:border-[#8b5cf6]" style={boxStyle(edit.signatureBox)} onPointerDown={event=>startDrag(event,'signature',edit.signatureBox)}/>}
     </div>
     <p className="mt-3 text-center text-sm text-[var(--lx-muted)]">{source.name} · {size.width}×{size.height} · {(source.size/1024).toFixed(0)}KB</p>
    </div>
    <aside className="space-y-5 rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-4">
     {mode==='adjust'&&<>
      <p className="font-semibold">{t('滤镜','Filters')}</p>
      <div className="grid grid-cols-5 gap-2">{filterThumbs.map(preset=><button key={preset.id} type="button" disabled={busy} aria-pressed={edit.filterId===preset.id}
        onClick={()=>patch({filterId:preset.id,adjust:{...NEUTRAL_ADJUST,...preset.adjust}})}
        className={`overflow-hidden rounded-xl border text-xs ${edit.filterId===preset.id?'border-[#6d28d9] ring-2 ring-[#c4b5fd]':'border-[var(--lx-line)]'}`}>
        <img src={sourceUrl} alt="" draggable={false} className="h-10 w-full object-cover"
         style={{filter:`brightness(${1+(preset.adjust.brightness??0)/100}) contrast(${1+(preset.adjust.contrast??0)/100}) saturate(${1+(preset.adjust.saturation??0)/100}) grayscale(${(preset.adjust.grayscale??0)/100}) sepia(${(preset.adjust.sepia??0)/100})`}}/>
        <span className="block py-1">{t(preset.zh,preset.en)}</span></button>)}</div>
      {adjustSlider(t('亮度','Brightness'),'brightness')}
      {adjustSlider(t('对比度','Contrast'),'contrast')}
      {adjustSlider(t('饱和度','Saturation'),'saturation')}
      {adjustSlider(t('色温','Temperature'),'temperature')}
      {adjustSlider(t('锐化','Sharpness'),'sharpness')}
      {adjustSlider(t('色相','Hue'),'hue')}
      <button type="button" disabled={busy} onClick={()=>patch({adjust:{...NEUTRAL_ADJUST},filterId:'original'})} className="min-h-11 rounded-xl border px-4 text-sm">{t('调色归零','Reset adjustments')}</button>
     </>}
     {mode==='crop'&&<>
      <p className="font-semibold">{t('裁剪比例','Crop ratio')}</p>
      <div className="flex flex-wrap gap-2">{[0,1,3/4,4/3,16/9,9/16,3/2].map((ratio,index)=><button type="button" disabled={busy} key={ratio}
        onClick={()=>patch({crop:ratio?cropToRatio(rotated?size.height:size.width,rotated?size.width:size.height,ratio):FULL})}
        className="min-h-11 rounded-xl border px-3">{[t('原图','Original'),'1:1','3:4','4:3','16:9','9:16','3:2'][index]}</button>)}</div>
      <p className="font-semibold">{t('旋转与翻转','Rotate & flip')}</p>
      <div className="flex flex-wrap gap-2">
       <button type="button" disabled={busy} onClick={()=>patch({rotate:((edit.rotate+270)%360) as EditState['rotate']})} className="min-h-11 rounded-xl border px-3">⟲ {t('左转','Left')}</button>
       <button type="button" disabled={busy} onClick={()=>patch({rotate:((edit.rotate+90)%360) as EditState['rotate']})} className="min-h-11 rounded-xl border px-3">⟳ {t('右转','Right')}</button>
       <button type="button" disabled={busy} aria-pressed={edit.flipH} onClick={()=>patch({flipH:!edit.flipH})} className="min-h-11 rounded-xl border px-3">⇋ {t('左右翻转','Flip H')}</button>
       <button type="button" disabled={busy} aria-pressed={edit.flipV} onClick={()=>patch({flipV:!edit.flipV})} className="min-h-11 rounded-xl border px-3">⇵ {t('上下翻转','Flip V')}</button>
      </div>
      {slider(t('拉直（度）','Straighten (°)'),edit.straighten,-15,15,.5,
        v=>setEdit({...edit,straighten:v}),
        ()=>{history.current.past.push({...edit});forceTick(v=>v+1)})}
      {slider(t('输出尺寸','Output size'),edit.scale,.1,2,.05,
        v=>setEdit({...edit,scale:v}),
        ()=>{history.current.past.push({...edit});forceTick(v=>v+1)})}
      <div className="flex gap-2">{[.5,1,2].map(value=><button type="button" disabled={busy} key={value} onClick={()=>patch({scale:value})} className="min-h-11 rounded-xl border px-3">{value===.5?'½':value===1?t('原尺寸','1×'):'2×'}</button>)}</div>
     </>}
     {mode==='draw'&&<>
      <p className="font-semibold">{t('画笔工具','Brush tools')}</p>
      <div className="flex flex-wrap gap-2">{([['brush',t('画笔','Brush')],['highlight',t('高亮','Highlight')],['mosaic',t('马赛克','Mosaic')]] as const).map(([value,label])=><button key={value} type="button" disabled={busy} aria-pressed={drawTool===value} onClick={()=>setDrawTool(value)} className={`min-h-11 rounded-xl border px-4 ${drawTool===value?'border-[#6d28d9] bg-[#f5f3ff] text-[#6d28d9]':''}`}>{label}</button>)}</div>
      {drawTool!=='mosaic'&&<div className="flex flex-wrap gap-2">{['#dc2626','#f59e0b','#fde047','#16a34a','#2563eb','#172033','#ffffff'].map(value=><button type="button" disabled={busy} key={value} aria-label={`${t('画笔颜色','Brush color')} ${value}`} aria-pressed={brushColor===value} onClick={()=>setBrushColor(value)} className="h-11 w-11 rounded-full border-2 shadow-sm" style={{background:value,borderColor:brushColor===value?'#a78bfa':'#e2e8f0'}}/>)}</div>}
      {slider(t('粗细','Size'),brushSize,.004,.05,.002,v=>setBrushSize(v),()=>{})}
      <button type="button" disabled={busy||!edit.strokes.length} onClick={()=>patch({strokes:[]})} className="min-h-11 rounded-xl border px-4 text-sm disabled:opacity-40">{t('清除全部涂鸦','Clear all drawing')}</button>
     </>}
     {mode==='text'&&<>
      <label className="block text-sm font-medium">{t('文字（可多行）','Text (multi-line)')}
       <textarea disabled={busy} maxLength={300} rows={2} value={edit.text} onChange={event=>patch({text:event.target.value},false)}
        placeholder={t('输入文字后在图上拖动摆放','Type, then drag it on the image')} className="mt-2 w-full rounded-xl border px-3 py-3"/></label>
      {slider(t('文字大小','Text size'),edit.font,.015,.18,.005,
        v=>setEdit({...edit,font:v}),()=>{history.current.past.push({...edit});forceTick(v=>v+1)})}
      <div className="flex flex-wrap gap-2">{['#ffffff','#172033','#6d28d9','#dc2626','#f59e0b'].map(value=><button type="button" disabled={busy} key={value} aria-label={`${t('文字颜色','Text color')} ${value}`} aria-pressed={edit.color===value} onClick={()=>patch({color:value})} className="h-11 w-11 rounded-full border-2 shadow-sm" style={{background:value,borderColor:edit.color===value?'#a78bfa':'#e2e8f0'}}/>)}</div>
      <div className="flex flex-wrap gap-2">
       {([['textBold',t('加粗','Bold')],['textStroke',t('描边','Outline')],['textShadow',t('阴影','Shadow')],['tileWatermark',t('平铺水印','Tiled watermark')]] as const).map(([key,label])=><button key={key} type="button" disabled={busy} aria-pressed={edit[key]} onClick={()=>patch({[key]:!edit[key]} as Partial<EditState>)} className={`min-h-11 rounded-xl border px-3 text-sm ${edit[key]?'border-[#6d28d9] bg-[#f5f3ff] text-[#6d28d9]':''}`}>{label}</button>)}
      </div>
      {slider(t('文字与签名透明度','Text & signature opacity'),edit.opacity,.1,1,.05,
        v=>setEdit({...edit,opacity:v}),()=>{history.current.past.push({...edit});forceTick(v=>v+1)})}
      <p className="font-semibold">{t('贴纸（点一下加到图上，可拖动）','Stickers (tap to add, drag to move)')}</p>
      <div className="grid grid-cols-8 gap-1">{STICKERS.map(item=><button key={item} type="button" disabled={busy} aria-label={`${t('添加贴纸','Add sticker')} ${item}`}
        onClick={()=>patch({stickers:[...edit.stickers,{id:crypto.randomUUID(),content:item,x:.5,y:.5,size:.09,color:edit.color}]})}
        className="min-h-11 rounded-lg border text-xl">{item}</button>)}</div>
      {!!edit.stickers.length&&<button type="button" disabled={busy} onClick={()=>patch({stickers:[]})} className="min-h-11 rounded-xl border px-4 text-sm">{t('移除全部贴纸','Remove stickers')}</button>}
      {signature&&<button type="button" disabled={busy} onClick={()=>setSignature(undefined)} className="min-h-11 rounded-xl border px-4 text-sm">{t('移除签名','Remove signature')}</button>}
     </>}
     {mode==='signature'&&<SignaturePad zh={zh} onDone={blob=>void addSignature(blob)}/>}
    </aside>
   </div>
   <div className="flex flex-wrap items-end gap-4 rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-4">
    <label className="text-sm">{t('保存格式','Format')}
     <select disabled={busy} value={mime} onChange={event=>setMime(event.target.value)} className="ml-2 min-h-11 rounded-xl border px-3">
      <option value="image/jpeg">JPG{t('（推荐，体积小）',' (recommended)')}</option>
      <option value="image/png">PNG{t('（透明背景）',' (transparency)')}</option>
      <option value="image/webp">WebP</option>
     </select></label>
    <fieldset><legend className="mb-2 text-sm">{t('文件大小（可选，压缩后保存为 JPG）','File size (optional, saves as JPG)')}</legend>
     <div className="flex flex-wrap gap-2">{[0,20,50,100,200,500].map(value=><button type="button" disabled={busy} key={value} aria-pressed={target===value} onClick={()=>setTarget(value)} className={`min-h-11 rounded-xl border px-3 text-sm ${target===value?'border-[#8b5cf6] bg-[#f5f3ff] text-[#6d28d9]':''}`}>{value?`${value}KB`:t('保留清晰度','Full quality')}</button>)}</div></fieldset>
    <button type="button" disabled={busy} onClick={()=>void run(false)} className="min-h-12 rounded-xl bg-[#6d28d9] px-6 py-3 font-semibold text-white disabled:opacity-40">{busy?t('正在生成…','Preparing…'):t('生成图片','Create image')}</button>
    {files.length>1&&<button type="button" disabled={busy} onClick={()=>void run(true)} className="min-h-12 rounded-xl border-2 border-[#6d28d9] px-6 py-3 font-semibold text-[#6d28d9] disabled:opacity-40">{t(`套用到全部 ${files.length} 张并打包 ZIP`,`Apply to all ${files.length} & ZIP`)}</button>}
   </div>
  </>}
  {error&&<p role="alert" className="text-sm text-rose-700">{error}</p>}
  {!!results.length&&<section aria-label={t('生成结果','Generated image')} className="space-y-3">
   {resultUrl&&<figure className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-soft)] p-4"><img src={resultUrl} alt={t('生成的图片，保存前请检查画面','Generated image. Check it before saving.')} className="mx-auto max-h-96 max-w-full object-contain"/><figcaption className="mt-3 text-center text-sm text-[var(--lx-muted)]">{t('这就是将要保存的图片。','This is the image you will save.')} {results[0]&&(results[0].size/1024).toFixed(0)}KB</figcaption></figure>}
   <ResultPanel sourceSlug="image-workspace" files={results} messageZh="图片已生成，可以预览、保存或继续处理。" messageEn="Your image is ready to preview, save or continue processing."/>
  </section>}
 </div>;
}
