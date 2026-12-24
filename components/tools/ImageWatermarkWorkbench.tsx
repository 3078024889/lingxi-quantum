"use client";
import {PointerEvent,useCallback,useEffect,useMemo,useRef,useState} from "react";
import ToolUiText from "@/components/tools/ToolUiText";
import FileDropzone from "@/components/tools/FileDropzone";
import PaidActionButton from "@/components/tools/PaidActionButton";
import {TOOL_PASS_ENFORCED} from "@/lib/tools/commerce/tool-start-client";
import {
  detectWatermarkBoxes,localInpaintSelection,
  type NormalizedBox,type NormalizedPoint,type NormalizedStroke,
} from "@/lib/tools/autonomous/image-local";
import ResultFileActions from "./ResultFileActions";
import {draftFiles,loadPaidTaskDraft,newPaidTaskDraftId,savePaidTaskDraft} from "@/lib/tools/workspace/paid-task-draft";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import {toolRuntimeText} from "@/lib/tool-runtime-i18n";
import {isFreeLocalAcceptanceTool} from "@/lib/tools/commerce/free-acceptance";
import {downloadBlob} from "@/lib/tools/shared/download";

type Selection={boxes:NormalizedBox[];strokes:NormalizedStroke[];eraseStrokes:NormalizedStroke[]};
type Tool="box"|"brush"|"eraser";
type Result={name:string;blob:Blob;sourceIndex:number};

const emptySelection=():Selection=>({boxes:[],strokes:[],eraseStrokes:[]});
const cloneSelection=(s:Selection):Selection=>JSON.parse(JSON.stringify(s)) as Selection;
const selectionReady=(s:Selection)=>s.boxes.some(b=>b.w>=.008&&b.h>=.008)||s.strokes.some(st=>st.points.length>0);

function useObjectUrl(source:File|Blob|null){
  const [url,setUrl]=useState("");
  useEffect(()=>{
    if(!source){setUrl("");return}
    const u=URL.createObjectURL(source);setUrl(u);
    return()=>URL.revokeObjectURL(u);
  },[source]);
  return url;
}

function SelectionEditor({file,selection,tool,brushSize,onChange}:{
  file:File;selection:Selection;tool:Tool;brushSize:number;
  onChange:(next:Selection,commit:boolean)=>void;
}){
  const ref=useRef<HTMLDivElement>(null);
  const drag=useRef<{kind:"box";anchor:NormalizedPoint;index:number}|{kind:"stroke"}|null>(null);
  const src=useObjectUrl(file);
  const point=(e:PointerEvent):NormalizedPoint=>{
    const r=ref.current!.getBoundingClientRect();
    return{x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))};
  };
  function down(e:PointerEvent){
    e.currentTarget.setPointerCapture(e.pointerId);
    const p=point(e);
    if(tool==="box"){
      const boxes=[...selection.boxes,{x:p.x,y:p.y,w:0,h:0}];
      drag.current={kind:"box",anchor:p,index:boxes.length-1};
      onChange({...selection,boxes},false);
    }else{
      drag.current={kind:"stroke"};
      const stroke:NormalizedStroke={radius:brushSize/1000,points:[p]};
      onChange(tool==="brush"
        ?{...selection,strokes:[...selection.strokes,stroke]}
        :{...selection,eraseStrokes:[...selection.eraseStrokes,stroke]},false);
    }
  }
  function move(e:PointerEvent){
    const d=drag.current;if(!d)return;
    const p=point(e);
    if(d.kind==="box"){
      const boxes=selection.boxes.map((b,i)=>i===d.index
        ?{x:Math.min(d.anchor.x,p.x),y:Math.min(d.anchor.y,p.y),w:Math.abs(d.anchor.x-p.x),h:Math.abs(d.anchor.y-p.y)}:b);
      onChange({...selection,boxes},false);
    }else{
      const key=tool==="brush"?"strokes":"eraseStrokes";
      const list=selection[key].map((s,i)=>i===selection[key].length-1?{...s,points:[...s.points,p]}:s);
      onChange({...selection,[key]:list},false);
    }
  }
  function up(e:PointerEvent){
    move(e);
    const d=drag.current;drag.current=null;
    if(d?.kind==="box"){
      const boxes=selection.boxes.filter(b=>b.w>=.008&&b.h>=.008);
      onChange({...selection,boxes},true);
    }else onChange(selection,true);
  }
  const strokeLine=(s:NormalizedStroke,color:string,key:string)=>(
    <polyline key={key} points={s.points.map(p=>`${p.x*1000},${p.y*1000}`).join(" ")}
      fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round"
      strokeWidth={Math.max(4,s.radius*2000)}/>
  );
  return (
    <div ref={ref} data-testid="image-cleanup-editor"
      className="relative mx-auto mt-4 w-fit max-w-full cursor-crosshair touch-none overflow-hidden rounded-2xl border"
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={()=>{drag.current=null}}>
      {src&&<img src={src} alt="" draggable={false} className="block max-h-[560px] max-w-full select-none"/>}
      <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
        {selection.strokes.map((s,i)=>strokeLine(s,"rgba(244,63,94,.55)",`s${i}`))}
        {selection.eraseStrokes.map((s,i)=>strokeLine(s,"rgba(59,130,246,.55)",`e${i}`))}
      </svg>
      {selection.boxes.map((b,i)=>(
        <div key={i} className="pointer-events-none absolute border-2 border-rose-500 bg-rose-500/15"
          style={{left:`${b.x*100}%`,top:`${b.y*100}%`,width:`${b.w*100}%`,height:`${b.h*100}%`}}>
          <span className="absolute -top-6 left-0 rounded bg-rose-500 px-1.5 py-0.5 text-xs text-white">{i+1}</span>
        </div>
      ))}
    </div>
  );
}

function CompareSlider({original,result,label}:{original:File;result:Blob;label:string}){
  const [pos,setPos]=useState(50);
  const before=useObjectUrl(original),after=useObjectUrl(result);
  return (
    <div className="space-y-2">
      <div className="relative overflow-hidden rounded-xl border">
        {after&&<img src={after} alt={label} className="block max-h-80 w-full object-contain"/>}
        {before&&<img src={before} alt="" className="absolute inset-0 h-full w-full object-contain"
          style={{clipPath:`inset(0 ${100-pos}% 0 0)`}}/>}
        <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow" style={{left:`${pos}%`}}/>
      </div>
      <input aria-label="Before after compare" type="range" min="0" max="100" value={pos}
        onChange={e=>setPos(Number(e.target.value))} className="w-full"/>
    </div>
  );
}

export default function ImageWatermarkWorkbench({batch=false}:{batch?:boolean}){
  const {lang}=useLingxiLang();
  const t=(zh:string,en:string)=>toolRuntimeText(lang,zh,en);
  const toolId=batch?"batch-image-watermark-remover":"image-watermark-remover";

  const [files,setFiles]=useState<File[]>([]);
  const [shared,setShared]=useState<Selection>(emptySelection());
  const [overrides,setOverrides]=useState<Record<number,Selection>>({});
  const [activeIndex,setActiveIndex]=useState(0);
  const [tool,setTool]=useState<Tool>("box");
  const [brushSize,setBrushSize]=useState(22);
  const [strength,setStrength]=useState(90);
  const [format,setFormat]=useState<"png"|"jpeg"|"webp">("png");
  const [quality,setQuality]=useState(92);
  const [busy,setBusy]=useState(false);
  const [progress,setProgress]=useState("");
  const [detecting,setDetecting]=useState(false);
  const [error,setError]=useState("");
  const [results,setResults]=useState<Result[]>([]);
  const [draftId,setDraftId]=useState("");
  const [draftReady,setDraftReady]=useState(false);
  const [quota,setQuota]=useState<string>("");
  const history=useRef<{past:Selection[];future:Selection[]}>({past:[],future:[]});
  const approvedFiles=useRef(new WeakSet<File>());
  const [,forceHistory]=useState(0);

  const processAuthorizedInput=isFreeLocalAcceptanceTool(toolId)||
    (TOOL_PASS_ENFORCED&&files.length>0&&files.every(file=>approvedFiles.current.has(file)));

  const activeSelection=overrides[activeIndex]||shared;
  const ready=files.length>0&&files.every((_,i)=>selectionReady(overrides[i]||shared));

  // Free-quota status (read-only; the server remains the source of truth).
  useEffect(()=>{
    let alive=true;
    fetch(`/api/tools/access?toolSlug=${encodeURIComponent(toolId)}`,{credentials:"same-origin",cache:"no-store"})
      .then(r=>r.json()).then((d:any)=>{
        if(!alive||!d?.ok)return;
        const remaining=d.freeRemaining??d.remaining??d.free_remaining??d.dailyFreeRemaining;
        const limit=d.freeLimit??d.dailyFreeLimit??d.limit;
        if(remaining!=null)setQuota(t(
          `今日免费剩余 ${remaining} 次${limit!=null?`（上限 ${limit} 次）`:""}`,
          `Free uses left today: ${remaining}${limit!=null?` of ${limit}`:""}`));
      }).catch(()=>{});
    return()=>{alive=false};
  },[toolId,results.length]);

  useEffect(()=>{
    const id=new URLSearchParams(location.search).get("resumeDraft")||"";
    if(!id){setDraftReady(true);return}
    void(async()=>{
      const d=await loadPaidTaskDraft<any>(id),f=draftFiles(d);
      if(d?.toolId===toolId){
        setDraftId(id);setFiles(f);
        if(d.state?.shared)setShared(d.state.shared);
        else if(d.state?.box)setShared({boxes:[d.state.box],strokes:d.state.strokes||[],eraseStrokes:[]});
        if(d.state?.overrides)setOverrides(d.state.overrides);
      }
      setDraftReady(true);
    })();
  },[toolId]);

  useEffect(()=>{
    if(!draftReady||!files.length)return;
    const id=draftId||newPaidTaskDraftId();
    if(!draftId)setDraftId(id);
    const tm=setTimeout(()=>void savePaidTaskDraft({id,toolId,files,state:{shared,overrides,batch}}),150);
    return()=>clearTimeout(tm);
  },[files,shared,overrides,draftId,draftReady,toolId,batch]);

  const applySelection=useCallback((next:Selection,commit:boolean)=>{
    if(commit){
      history.current.past.push(cloneSelection(activeSelection));
      if(history.current.past.length>60)history.current.past.shift();
      history.current.future=[];
      forceHistory(n=>n+1);
    }
    if(activeIndex===0&&!overrides[0])setShared(next);
    else setOverrides(prev=>({...prev,[activeIndex]:next}));
    setResults([]);
  },[activeIndex,activeSelection,overrides]);

  function undo(){
    const prev=history.current.past.pop();if(!prev)return;
    history.current.future.push(cloneSelection(activeSelection));
    if(activeIndex===0&&!overrides[0])setShared(prev);
    else setOverrides(p=>({...p,[activeIndex]:prev}));
    forceHistory(n=>n+1);
  }
  function redo(){
    const next=history.current.future.pop();if(!next)return;
    history.current.past.push(cloneSelection(activeSelection));
    if(activeIndex===0&&!overrides[0])setShared(next);
    else setOverrides(p=>({...p,[activeIndex]:next}));
    forceHistory(n=>n+1);
  }

  async function autoDetect(){
    const file=files[activeIndex];if(!file)return;
    setDetecting(true);setError("");
    try{
      const boxes=await detectWatermarkBoxes(file);
      if(!boxes.length){
        setError(t("没有自动识别到明显水印，请手动框选或涂抹。","No obvious watermark detected. Draw a box or paint over it manually."));
        return;
      }
      applySelection({...activeSelection,boxes:[...activeSelection.boxes,...boxes]},true);
    }catch{
      setError(t("自动识别失败，请手动框选。","Auto-detect failed. Draw a box manually."));
    }finally{setDetecting(false)}
  }

  function outputName(file:File,index:number){
    const base=file.name.replace(/\.[^.]+$/,"")||"image";
    const ext=format==="jpeg"?"jpg":format;
    return `clean-${base}-${String(index+1).padStart(2,"0")}.${ext}`;
  }

  async function run(){
    if(!ready)throw Error("PROCESSING_INPUT_MISSING");
    setBusy(true);setError("");
    const out:Result[]=[];
    try{
      for(let i=0;i<files.length;i++){
        setProgress(t(`正在修复第 ${i+1} / ${files.length} 张…`,`Repairing ${i+1} / ${files.length}…`));
        const sel=overrides[i]||shared;
        const blob=await localInpaintSelection(files[i],sel,{
          strength:strength/100,format,quality:quality/100,
        });
        out.push({name:outputName(files[i],i),blob,sourceIndex:i});
      }
      setResults(out);
    }catch(cause){
      setError(t("这次没有完成修复。请缩小选区，或分几次处理复杂区域。",
        "Cleanup could not finish. Use a smaller selection or repair complex areas in several passes."));
      throw cause;
    }finally{setBusy(false);setProgress("")}
  }

  async function downloadZip(){
    if(!results.length)return;
    setBusy(true);
    try{
      const JSZip=(await import("jszip")).default;
      const zip=new JSZip(),used=new Set<string>();
      for(const r of results){
        let name=r.name,n=2;
        while(used.has(name))name=r.name.replace(/(\.[^.]+)$/,`-${n++}$1`);
        used.add(name);zip.file(name,r.blob);
      }
      const blob=await zip.generateAsync({type:"blob",compression:"STORE"});
      await downloadBlob(blob,`lingxifield-cleaned-${results.length}.zip`);
    }finally{setBusy(false)}
  }

  function repairAgain(result:Result){
    const file=new File([result.blob],result.name,{type:result.blob.type||"image/png"});
    approvedFiles.current.add(file);
    setFiles(prev=>prev.map((f,i)=>i===result.sourceIndex?file:f));
    setActiveIndex(result.sourceIndex);
    setOverrides(prev=>{
      const next={...prev};delete next[result.sourceIndex];return next;
    });
    if(result.sourceIndex===0)setShared(emptySelection());
    setTool("brush");setResults([]);
    setProgress(t("已把结果放回编辑区，涂抹残留处再修复一次。","Result loaded back into the editor. Paint any residue and repair again."));
  }

  const toolButton=(value:Tool,zh:string,en:string)=>(
    <button type="button" disabled={busy} onClick={()=>setTool(value)}
      className={`min-h-[44px] rounded-xl border px-4 py-2 text-sm ${tool===value?"bg-[var(--lx-soft)] font-medium":""}`}>
      {t(zh,en)}
    </button>
  );

  return (
    <div className="space-y-4">
      <div role="note" className="rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm leading-6 text-amber-900">
        {t("仅处理你拥有权利或已获授权的原图、平台官方导出文件。移除他人作品的水印可能侵犯著作权；本工具不会绕过平台访问控制，需要登录或授权的内容请使用原始文件。",
           "Only process originals or official platform exports you have rights to use. Removing watermarks from others' work may infringe copyright. This tool does not bypass platform access controls; for login- or permission-gated content, use your original file.")}
      </div>
      <p className="text-sm leading-6 text-[var(--lx-muted)]">
        {t("免费规则：每个工具每账户每 IP 免费 1 次，管理员每天每工具免费 10 次；超出后开通工具包更划算，100+ 工具一次畅用。",
           "Free rule: 1 free use per tool, account and IP (admins: 10/day per tool). Beyond that, a tools pass is better value across 100+ tools.")}
        {quota&&<span className="font-medium text-[var(--lx-ink)]"> {quota}</span>}
      </p>
      <ol className="list-decimal space-y-1 pl-5 text-sm leading-6 text-[var(--lx-muted)]">
        <li>{t(batch?"一次选择最多 20 张图片（单张 30MB 内）。":"选择一张图片（30MB 内）。",
               batch?"Select up to 20 images (30MB each).":"Select one image (up to 30MB).")}</li>
        <li>{t("点「智能识别」自动框住水印，或手动框选/画笔涂抹；可多框，橡皮擦修正选区。",
               "Auto-detect the watermark, or draw boxes / paint. Multiple boxes and an eraser are supported.")}</li>
        <li>{t(batch?"默认同位置用于整批；点任意一张可解锁单独调整。修复后逐张保存或 ZIP 打包下载。":"修复后拖动对比滑杆检查效果，再保存。",
               batch?"The same position applies to the batch; tap any image to adjust it separately. Save individually or as ZIP."
                     :"Repair, check with the compare slider, then save.")}</li>
      </ol>

      <FileDropzone accept="image/*" multiple={batch} maxFiles={batch?20:1} maxSizeMB={30} files={files}
        onChange={rows=>{
          for(const file of rows)if(!files.includes(file))approvedFiles.current.add(file);
          setFiles(rows);setResults([]);setDraftId("");setActiveIndex(0);
          setOverrides({});history.current={past:[],future:[]};
        }} disabled={busy} kind="image"/>

      {files.length>0&&<>
        {batch&&files.length>1&&(
          <div className="flex flex-wrap gap-2" aria-label={t("选择要编辑的图片","Choose image to edit")}>
            {files.map((f,i)=>(
              <button key={i} type="button" onClick={()=>setActiveIndex(i)}
                className={`min-h-[44px] rounded-xl border px-3 py-2 text-sm ${i===activeIndex?"bg-[var(--lx-soft)] font-medium":""}`}>
                {i+1}. {f.name.length>18?`${f.name.slice(0,18)}…`:f.name}
                {overrides[i]?t("（已单独调整）"," (adjusted)"):""}
              </button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {toolButton("box","框选（可多框）","Boxes")}
          {toolButton("brush","画笔涂抹","Brush")}
          {toolButton("eraser","橡皮擦","Eraser")}
          <button type="button" disabled={busy||detecting} onClick={()=>void autoDetect()}
            className="min-h-[44px] rounded-xl border px-4 py-2 text-sm font-medium">
            {detecting?t("识别中…","Detecting…"):t("智能识别水印","Auto-detect")}
          </button>
          <button type="button" disabled={!history.current.past.length} onClick={undo}
            className="min-h-[44px] rounded-xl border px-3 py-2 text-sm"><ToolUiText text="撤销"/></button>
          <button type="button" disabled={!history.current.future.length} onClick={redo}
            className="min-h-[44px] rounded-xl border px-3 py-2 text-sm"><ToolUiText text="重做"/></button>
          <button type="button" disabled={!selectionReady(activeSelection)}
            onClick={()=>applySelection(emptySelection(),true)}
            className="min-h-[44px] rounded-xl border px-3 py-2 text-sm"><ToolUiText text="清空选区"/></button>
          {batch&&activeIndex>0&&!overrides[activeIndex]&&(
            <span className="text-sm text-[var(--lx-muted)]">
              {t("当前跟随整批位置，开始框选即解锁单独调整。","Following the batch position; start drawing to adjust this image separately.")}
            </span>
          )}
          {batch&&overrides[activeIndex]&&(
            <button type="button" className="min-h-[44px] rounded-xl border px-3 py-2 text-sm"
              onClick={()=>setOverrides(prev=>{const n={...prev};delete n[activeIndex];return n})}>
              {t("恢复整批位置","Use batch position")}
            </button>
          )}
        </div>
        {(tool==="brush"||tool==="eraser")&&(
          <label className="block text-sm">
            <ToolUiText text="画笔大小"/>{" "}
            <input aria-label="Brush size" type="range" min="6" max="60" value={brushSize}
              onChange={e=>setBrushSize(Number(e.target.value))}/>
          </label>
        )}
        <fieldset disabled={busy} className="min-w-0" style={{pointerEvents:busy?"none":undefined}}>
          <SelectionEditor file={files[activeIndex]} selection={activeSelection} tool={tool}
            brushSize={brushSize} onChange={applySelection}/>
        </fieldset>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <label>{t("修复强度","Strength")}{" "}
            <input aria-label="Repair strength" type="range" min="0" max="150" value={strength}
              onChange={e=>setStrength(Number(e.target.value))}/> {strength}%
          </label>
          <label>{t("输出格式","Format")}{" "}
            <select aria-label="Output format" value={format}
              onChange={e=>setFormat(e.target.value as typeof format)} className="rounded-lg border px-2 py-1">
              <option value="png">PNG</option><option value="jpeg">JPG</option><option value="webp">WebP</option>
            </select>
          </label>
          {format!=="png"&&(
            <label>{t("质量","Quality")}{" "}
              <input aria-label="Output quality" type="range" min="60" max="100" value={quality}
                onChange={e=>setQuality(Number(e.target.value))}/> {quality}
            </label>
          )}
        </div>
      </>}

      {files.length>0&&draftReady&&(processAuthorizedInput
        ?<button type="button" disabled={!ready||busy} data-testid="acceptance-image-cleanup"
            onClick={()=>void run().catch(()=>{})}
            className="min-h-[44px] rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-[var(--lx-bg)] disabled:opacity-40">
            {t(batch?`修复整批 ${files.length} 张`:"修复选中区域",
               batch?`Repair all ${files.length}`:"Repair selection")}
          </button>
        :ready&&<PaidActionButton toolId={toolId} quantity={files.length} draftId={draftId} draftReady={draftReady}
            metadata={{mode:"local",boxes:shared.boxes.length,overrides:Object.keys(overrides).length}}
            onPaid={run} label={t("查看本次价格","See price")}/>)}
      {progress&&<p role="status" className="text-sm text-[var(--lx-muted)]">{progress}</p>}
      {error&&<p role="alert" className="text-sm text-[var(--lx-danger)]">{error}</p>}

      {results.length>0&&<>
        {results.length>1&&(
          <button type="button" disabled={busy} onClick={()=>void downloadZip()}
            className="min-h-[44px] rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm font-medium text-[var(--lx-bg)]">
            {t(`ZIP 打包下载全部 ${results.length} 张`,`Download all ${results.length} as ZIP`)}
          </button>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {results.map(r=>(
            <div key={r.name+r.sourceIndex} className="space-y-3 rounded-2xl border p-3">
              <p className="break-all text-sm font-medium">{r.name}</p>
              <CompareSlider original={files[r.sourceIndex]} result={r.blob} label={r.name}/>
              <ResultFileActions blob={r.blob} name={r.name} saveLabel={t("保存结果","Save result")}/>
              <button type="button" disabled={busy} onClick={()=>repairAgain(r)}
                className="min-h-[44px] rounded-xl border px-3 py-2 text-sm">
                {t("二次修复这张","Repair this one again")}
              </button>
            </div>
          ))}
        </div>
      </>}
    </div>
  );
}
