"use client";
import{PointerEvent,useEffect,useRef,useState,type Dispatch,type SetStateAction}from"react";
import ToolUiText from "@/components/tools/ToolUiText";
import FileDropzone from"@/components/tools/FileDropzone";
import PaidActionButton from"@/components/tools/PaidActionButton";
import {TOOL_PASS_ENFORCED} from "@/lib/tools/commerce/tool-start-client";
import{localInpaint,localInpaintMask,type NormalizedBox,type NormalizedPoint,type NormalizedStroke}from"@/lib/tools/autonomous/image-local";
import ResultFileActions from './ResultFileActions';
import{draftFiles,loadPaidTaskDraft,newPaidTaskDraftId,savePaidTaskDraft}from"@/lib/tools/workspace/paid-task-draft";
import{useLingxiLang}from"@/lib/lingxi-i18n";
import{toolRuntimeText}from"@/lib/tool-runtime-i18n";
import{isFreeLocalAcceptanceTool}from"@/lib/tools/commerce/free-acceptance";

const initial:NormalizedBox={x:.65,y:.72,w:.28,h:.18};

function BoxSelector({file,box,onChange}:{file:File;box:NormalizedBox;onChange:(b:NormalizedBox)=>void}){
 const ref=useRef<HTMLDivElement>(null),start=useRef<{x:number;y:number}|null>(null),[src,setSrc]=useState("");
 useEffect(()=>{const u=URL.createObjectURL(file);setSrc(u);return()=>URL.revokeObjectURL(u)},[file]);
 const point=(e:PointerEvent)=>{const r=ref.current!.getBoundingClientRect();return{x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))}};
 function update(e:PointerEvent){const anchor=start.current;if(!anchor)return;const p=point(e);onChange({x:Math.min(anchor.x,p.x),y:Math.min(anchor.y,p.y),w:Math.abs(anchor.x-p.x),h:Math.abs(anchor.y-p.y)})}
 return <div ref={ref} data-testid="image-cleanup-box" className="relative mx-auto mt-4 w-fit max-w-full touch-none overflow-hidden rounded-2xl" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);const p=point(e);start.current=p;onChange({...p,w:0,h:0})}} onPointerMove={update} onPointerUp={e=>{update(e);start.current=null}} onPointerCancel={()=>{start.current=null}}>
  {src&&<img src={src} alt="" draggable={false} className="block max-h-[560px] max-w-full select-none"/>}
  <div className="pointer-events-none absolute border-2 border-rose-500 bg-rose-500/15" style={{left:`${box.x*100}%`,top:`${box.y*100}%`,width:`${box.w*100}%`,height:`${box.h*100}%`}}/>
 </div>
}

function BrushSelector({file,strokes,onChange}:{file:File;strokes:NormalizedStroke[];onChange:Dispatch<SetStateAction<NormalizedStroke[]>>}){
 const ref=useRef<HTMLDivElement>(null),active=useRef<number|null>(null),[src,setSrc]=useState(""),[brush,setBrush]=useState(22);
 useEffect(()=>{const u=URL.createObjectURL(file);setSrc(u);return()=>URL.revokeObjectURL(u)},[file]);
 const point=(e:PointerEvent):NormalizedPoint=>{const r=ref.current!.getBoundingClientRect();return{x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))}};
 function addPoint(e:PointerEvent){if(active.current!==e.pointerId)return;const p=point(e);onChange(current=>current.map((stroke,i)=>i===current.length-1?{...stroke,points:[...stroke.points,p]}:stroke))}
 return <div className="space-y-3">
  <div ref={ref} data-testid="image-cleanup-brush" className="relative mx-auto mt-4 w-fit max-w-full cursor-crosshair touch-none overflow-hidden rounded-2xl border" onPointerDown={e=>{if(active.current!==null)return;active.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);onChange(current=>[...current,{radius:brush/1000,points:[point(e)]}])}} onPointerMove={addPoint} onPointerUp={e=>{addPoint(e);active.current=null}} onPointerCancel={()=>{active.current=null}}>
   {src&&<img src={src} alt="" draggable={false} className="block max-h-[560px] max-w-full select-none"/>}
   <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
    {strokes.map((stroke,i)=><polyline key={i} points={stroke.points.map(p=>`${p.x*1000},${p.y*1000}`).join(" ")} fill="none" stroke="rgba(244,63,94,.55)" strokeLinecap="round" strokeLinejoin="round" strokeWidth={Math.max(4,stroke.radius*2000)}/>)}
   </svg>
  </div>
  <div className="flex flex-wrap items-center gap-3">
   <label className="text-sm"><ToolUiText text="画笔大小" /> <input aria-label="Brush size" type="range" min="6" max="60" value={brush} onChange={e=>setBrush(Number(e.target.value))}/></label>
   <button type="button" disabled={!strokes.length} onClick={()=>onChange(current=>current.slice(0,-1))} className="rounded-xl border px-3 py-2 text-sm"><ToolUiText text="撤销一笔" /></button>
   <button type="button" disabled={!strokes.length} onClick={()=>onChange([])} className="rounded-xl border px-3 py-2 text-sm"><ToolUiText text="清空选区" /></button>
  </div>
 </div>
}

export default function ImageWatermarkWorkbench({batch=false}:{batch?:boolean}){
 const{lang}=useLingxiLang(),t=(zh:string,en:string)=>toolRuntimeText(lang,zh,en);
 const toolId=batch?"batch-image-watermark-remover":"image-watermark-remover";
 const[files,setFiles]=useState<File[]>([]),[box,setBox]=useState(initial),[strokes,setStrokes]=useState<NormalizedStroke[]>([]);
 const[fileBoxes,setFileBoxes]=useState<Record<number,NormalizedBox>>({});
 const[activeIndex,setActiveIndex]=useState(-1);
 const approvedFiles=useRef(new WeakSet<File>());
 const processAuthorizedInput=isFreeLocalAcceptanceTool(toolId)||
   (TOOL_PASS_ENFORCED&&files.length>0&&files.every(file=>approvedFiles.current.has(file)));
 const[mode,setMode]=useState<"brush"|"box">(batch?"box":"brush"),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const[results,setResults]=useState<Array<{name:string;blob:Blob}>>([]),[draftId,setDraftId]=useState(""),[draftReady,setDraftReady]=useState(false);

 useEffect(()=>{const id=new URLSearchParams(location.search).get("resumeDraft")||"";if(!id){setDraftReady(true);return}void(async()=>{const d=await loadPaidTaskDraft<any>(id),f=draftFiles(d);if(d?.toolId===toolId){setDraftId(id);setFiles(f);if(d.state?.box)setBox(d.state.box);if(batch&&d.state?.fileBoxes)setFileBoxes(d.state.fileBoxes);if(Array.isArray(d.state?.strokes))setStrokes(d.state.strokes);if(d.state?.mode==="brush"||d.state?.mode==="box")setMode(batch?"box":d.state.mode)}setDraftReady(true)})()},[toolId,batch]);
 useEffect(()=>{if(!draftReady||!files.length)return;const id=draftId||newPaidTaskDraftId();if(!draftId)setDraftId(id);const tm=setTimeout(()=>void savePaidTaskDraft({id,toolId,files,state:{box,fileBoxes,strokes,mode,batch}}),120);return()=>clearTimeout(tm)},[files,box,fileBoxes,strokes,mode,batch,draftId,draftReady,toolId]);

 const selectionReady=mode==="brush"?strokes.some(s=>s.points.length>0):files.every((_,index)=>{
  const selection=fileBoxes[index]??box;
  return selection.w>=.01&&selection.h>=.01;
 });
 async function run(){
  if(!selectionReady||!files.length)throw Error('PROCESSING_INPUT_MISSING');setBusy(true);setError("");
  const out:Array<{name:string;blob:Blob}>=[];
  try{
   for(const [index,file] of files.entries()){
    const blob=mode==="brush"?await localInpaintMask(file,strokes):await localInpaint(file,fileBoxes[index]??box);
    out.push({name:file.name,blob});
   }
   setResults(out);
  }catch(cause){
   setError(t("这次没有完成修复。请缩小选区，或分几次处理复杂区域。","Cleanup could not finish. Use a smaller selection or repair complex areas in several passes."));
   throw cause;
  }finally{setBusy(false)}
 }

 return <div className="space-y-4">
  <FileDropzone accept="image/*" multiple={batch} maxFiles={batch?20:1} maxSizeMB={30} files={files} onChange={rows=>{
   for(const file of rows){if(!files.includes(file))approvedFiles.current.add(file)}
   const remaining:Record<number,NormalizedBox>={};
   rows.forEach((file,index)=>{const previous=files.indexOf(file);if(fileBoxes[previous])remaining[index]=fileBoxes[previous]});
   setFileBoxes(remaining);setActiveIndex(-1);setFiles(rows);setResults([]);setDraftId("");setStrokes([]);setError("")
  }} disabled={busy} kind="image"/>
  {files[0]&&<>
   {!batch&&<div className="flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={()=>{setMode("brush");setResults([])}} className={`rounded-xl border px-4 py-2 text-sm ${mode==="brush"?"bg-[var(--lx-soft)]":""}`}>{t("精细画笔","Precision brush")}</button><button type="button" disabled={busy} onClick={()=>{setMode("box");setResults([])}} className={`rounded-xl border px-4 py-2 text-sm ${mode==="box"?"bg-[var(--lx-soft)]":""}`}>{t("快速框选","Quick box")}</button></div>}
   <p className="text-sm text-[var(--lx-muted)]">{mode==="brush"?t("用画笔只涂住水印本身，可撤销或分多笔选择；选区越准确，修复越自然。","Paint only over the watermark. Smaller, precise masks usually produce cleaner repairs."):t(batch?"先框出批量共用区域。水印位置不同时，选择对应图片单独调整。":"拖动框出要移除的区域；适合纯色或简单背景。",batch?"Draw a shared box for the batch. Select an image to adjust its box if the watermark is in a different position.":"Draw a box around the area to remove; best for simple backgrounds.")}</p>
   {batch&&files.length>1&&<div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
    <label className="min-w-0 text-sm">{t("编辑选区","Edit selection")}
     <select disabled={busy} value={activeIndex} onChange={event=>setActiveIndex(Number(event.target.value))} className="mt-1 block max-w-full rounded-xl border bg-[var(--lx-panel)] px-3 py-2">
      <option value={-1}>{t("批量共用选区","Shared batch selection")}</option>
      {files.map((file,index)=><option key={index} value={index}>{file.name}{fileBoxes[index]?` · ${t("独立选区","custom box")}`:""}</option>)}
     </select>
    </label>
    {activeIndex>=0&&<button type="button" disabled={busy||!fileBoxes[activeIndex]} onClick={()=>{
     setFileBoxes(current=>{const next={...current};delete next[activeIndex];return next});
     setResults([]);setError("");
    }} className="rounded-xl border px-3 py-2 text-sm disabled:opacity-40">{t("恢复共用选区","Use shared selection")}</button>}
   </div>}
   <fieldset disabled={busy} className="min-w-0" style={{pointerEvents:busy?"none":undefined}}>
    {mode==="brush"?<BrushSelector file={files[0]} strokes={strokes} onChange={next=>{setStrokes(next);setResults([])}}/>
     :<BoxSelector key={activeIndex} file={files[activeIndex]??files[0]} box={fileBoxes[activeIndex]??box} onChange={next=>{
      if(activeIndex===-1)setBox(next);
      else setFileBoxes(current=>({...current,[activeIndex]:next}));
      setResults([]);setError("");
     }}/>}
   </fieldset>
  </>}
  {files.length>0&&draftReady&&(processAuthorizedInput
   ?<button type="button" disabled={!selectionReady||busy} data-testid="acceptance-image-cleanup"
     onClick={()=>void run().catch(()=>{})} className="min-h-[44px] rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-[var(--lx-bg)] disabled:opacity-40">{t("修复选中区域","Repair selection")}</button>
   :selectionReady&&<PaidActionButton toolId={toolId} quantity={files.length} draftId={draftId} draftReady={draftReady} metadata={{mode:"local",selectionMode:mode,box,strokes:mode==="brush"?strokes.length:0}} onPaid={run} label={t("查看本次价格","See price")}/>)}
  {busy&&<p className="text-sm text-[var(--lx-muted)]">{t("正在根据选区修复画面…","Repairing the selected area…")}</p>}
  {error&&<p role="alert" className="text-sm text-[var(--lx-danger)]">{error}</p>}
  {results.length>0&&<div className="grid gap-4 sm:grid-cols-2">{results.map((r,i)=><div key={r.name+i} className="rounded-2xl border p-3"><ResultFileActions blob={r.blob} name={`clean-${r.name.replace(/\.[^.]+$/,".png")}`} saveLabel={t("保存结果","Save result")}/></div>)}</div>}
 </div>;
}
