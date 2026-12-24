"use client";
import{useCallback,useEffect,useMemo,useRef,useState,type PointerEvent}from"react";
import ToolUiText,{useToolUiCopy}from"@/components/tools/ToolUiText";
import FileDropzone from"@/components/tools/FileDropzone";
import PaidExportButton from"@/components/tools/PaidExportButton";
import{downloadBlob}from"@/lib/tools/shared/download";
import{ID_PHOTO_PRESETS,PRINT_PAPERS,customPreset,presetById,presetPixels,type IdPhotoPreset}from"@/lib/tools/id-photo/presets";
import{ID_PHOTO_BACKGROUNDS,prepareIdPhoto,renderIdPhoto,renderPrintSheet,type IdPhotoSession}from"@/lib/tools/id-photo/browser-processor";
import type{PhotoCheck}from"@/lib/tools/id-photo/portrait-vision";
import{deletePaidTaskDraft,loadPaidTaskDraft,newPaidTaskDraftId,savePaidTaskDraft}from"@/lib/tools/workspace/paid-task-draft";
import{deliveryText}from"@/lib/tools/commerce/delivery-copy";
import{ALL_TOOLS_PASS_CATALOG}from"@/lib/tools/commerce/all-tools-pass";
import{useLingxiLang}from"@/lib/lingxi-i18n";
import ResultFileActions from"./ResultFileActions";
import{isFreeLocalAcceptanceTool}from"@/lib/tools/commerce/free-acceptance";
import{TOOL_PASS_ENFORCED}from"@/lib/tools/commerce/tool-start-client";

const FREE_ACCEPTANCE=isFreeLocalAcceptanceTool("id-photo-ai");
type Settings={preset:string;background:string;zoom:number;x:number;y:number;beauty:boolean;customW:number;customH:number};
type Drag={pointer:number;x:number;y:number;width:number;height:number;offsetX:number;offsetY:number};

function photoError(error:unknown,lang:string){
 const code=error instanceof Error?error.message:"";
 const zh=lang==="zh";
 if(code==="PHOTO_TOO_SMALL")return zh?"照片分辨率太低，请选择宽和高都至少为 600 像素的原图。":"Choose a photo at least 600 pixels wide and tall.";
 if(code==="ID_PHOTO_NO_FACE")return zh?"未检测到人脸：请上传单人正面照，脸部完整入镜、光线充足。":"No face detected. Upload a front-facing photo with the full face in frame.";
 if(code==="ID_PHOTO_MODEL_UNAVAILABLE")return zh?"检测模型暂时没能加载，请检查网络后重试。":"The detection model could not load. Check your connection and retry.";
 if(code==="ID_PHOTO_FRAMING")return zh?"照片留白不足：请退后一点，保留完整头顶和双肩后重拍。":"Not enough room around the subject. Step back and keep the full head and shoulders in frame.";
 return zh?"这张照片暂时没有处理完成，请换一张清晰的正面照片再试。":"This photo could not be processed. Try another clear, front-facing photo.";
}

export default function IdPhotoAiWorkbench(){
 const toolUiCopy=useToolUiCopy();
 const{lang}=useLingxiLang();const zh=lang==="zh";
 const[delivered,setDelivered]=useState<Blob|null>(null);
 const[files,setFiles]=useState<File[]>([]);
 const[settings,setSettings]=useState<Settings>({preset:"cn-1inch",background:"white",zoom:1,x:0,y:0,beauty:false,customW:25,customH:35});
 const[busy,setBusy]=useState(false),[error,setError]=useState(""),[draftId,setDraftId]=useState("");
 const[session,setSession]=useState<IdPhotoSession|null>(null);
 const[previewUrl,setPreviewUrl]=useState(""),[previewSize,setPreviewSize]=useState({width:0,height:0});
 const[paper,setPaper]=useState<string>("6inch");
 const[price,setPrice]=useState<{amount:string;available:boolean}|null>(null);
 const[authorizedInput,setAuthorizedInput]=useState(false);
 const localSave=FREE_ACCEPTANCE||(TOOL_PASS_ENFORCED&&authorizedInput);
 const drag=useRef<Drag|null>(null);
 const renderSeq=useRef(0);
 const preset:IdPhotoPreset=settings.preset==="custom"?customPreset(settings.customW,settings.customH):presetById(settings.preset);
 const checks:PhotoCheck[]=session?.checks??[];
 const failCount=checks.filter(c=>c.level==="fail").length;
 const warnCount=checks.filter(c=>c.level==="warn").length;
 const options=useMemo(()=>({background:settings.background,preset,zoom:settings.zoom,offsetX:settings.x,offsetY:settings.y,beauty:settings.beauty}),
  [settings,preset]);
 const pixels=presetPixels(preset);
 const fileBase=`lingxifield-id-photo-${preset.id}-${settings.background}`;

 useEffect(()=>()=>{session?.dispose()},[session]);
 useEffect(()=>()=>{if(previewUrl)URL.revokeObjectURL(previewUrl)},[previewUrl]);
 // 价格透明：从计费接口读真实单价，不写死
 useEffect(()=>{
  let alive=true;
  fetch("/api/tools/pricing?toolId=id-photo-ai&currency=CNY",{cache:"no-store"})
   .then(async r=>r.ok?r.json():null)
   .then(d=>{if(alive&&d)setPrice({amount:`¥${Number(d.display_amount).toFixed(2)}`,available:Boolean(d.available)})})
   .catch(()=>{});
  return()=>{alive=false};
 },[]);

 const renderPreview=useCallback(async(active:IdPhotoSession,opts:typeof options)=>{
  const seq=++renderSeq.current;
  try{
   const r=await renderIdPhoto(active,opts,1);
   if(seq!==renderSeq.current)return;
   setPreviewUrl(URL.createObjectURL(r.blob));
   setPreviewSize({width:r.width,height:r.height});
   setError("");
  }catch(e){if(seq===renderSeq.current)setError(photoError(e,lang))}
 },[lang]);

 // 设置变化即时合成（抠图已缓存，不重新跑模型）
 useEffect(()=>{
  if(!session)return;
  const t=setTimeout(()=>void renderPreview(session,options),60);
  return()=>clearTimeout(t);
 },[session,options,renderPreview]);

 async function acceptFile(file:File,initial:Settings=settings){
  setBusy(true);setError("");setPreviewUrl("");
  try{
   const active=await prepareIdPhoto(file);
   setSession(active);
   await renderPreview(active,{background:initial.background,
    preset:initial.preset==="custom"?customPreset(initial.customW,initial.customH):presetById(initial.preset),
    zoom:initial.zoom,offsetX:initial.x,offsetY:initial.y,beauty:initial.beauty});
   if(!localSave){
    const id=draftId||newPaidTaskDraftId();
    await savePaidTaskDraft({id,toolId:"id-photo-ai",file,fileName:file.name,fileType:file.type,state:initial});
    setDraftId(id);
   }
  }catch(e){
   const withChecks=e as Error&{checks?:PhotoCheck[]};
   setError(photoError(e,lang));
   if(withChecks.checks?.length)setSession(null);
  }finally{setBusy(false)}
 }
 useEffect(()=>{
  const id=new URLSearchParams(location.search).get("resumeDraft");
  if(!id)return;
  void(async()=>{
   try{
    const draft=await loadPaidTaskDraft<Partial<Settings>>(id);
    if(!draft?.file||draft.toolId!=="id-photo-ai")return;
    const file=new File([draft.file],draft.fileName||"photo",{type:draft.fileType||"image/png"});
    const restored={...settings,...draft.state};
    setDraftId(id);setFiles([file]);setSettings(restored);
    await acceptFile(file,restored);
   }catch(e){setError(photoError(e,lang))}
  })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);

 function startDrag(event:PointerEvent<HTMLImageElement>){
  if(busy||!session||!event.isPrimary||event.button!==0)return;
  const bounds=event.currentTarget.getBoundingClientRect();
  drag.current={pointer:event.pointerId,x:event.clientX,y:event.clientY,width:bounds.width,height:bounds.height,offsetX:settings.x,offsetY:settings.y};
  event.currentTarget.setPointerCapture(event.pointerId);
 }
 function moveDrag(event:PointerEvent<HTMLImageElement>){
  const start=drag.current;
  if(!start||start.pointer!==event.pointerId)return;
  const limit=(v:number)=>Math.max(-1,Math.min(1,v));
  setSettings(s=>({...s,
   x:limit(start.offsetX-(event.clientX-start.x)/(start.width*.16)),
   y:limit(start.offsetY-(event.clientY-start.y)/(start.height*.16))}));
 }
 async function saveHd(format:"image/png"|"image/jpeg"){
  if(!session)throw new Error("PHOTO_RESULT_MISSING");
  const hd=await renderIdPhoto(session,options,3,format);
  setDelivered(hd.blob);
  await downloadBlob(hd.blob,`${fileBase}-hd.${format==="image/png"?"png":"jpg"}`);
 }
 async function savePrint(){
  if(!session)return;
  const sheet=PRINT_PAPERS.find(p=>p.id===paper)??PRINT_PAPERS[1];
  const r=await renderPrintSheet(session,options,sheet);
  await downloadBlob(r.blob,`${fileBase}-print-${sheet.id}-${r.count}up.jpg`);
 }
 async function finishPaidSave(){
  const old=draftId;
  setFiles([]);setSession(null);setPreviewUrl("");setDraftId("");
  if(old)await deletePaidTaskDraft(old);
 }
 const patch=(p:Partial<Settings>)=>setSettings(s=>({...s,...p}));
 const groups=[...new Set(ID_PHOTO_PRESETS.map(p=>p.group))];
 const pass7=ALL_TOOLS_PASS_CATALOG[0],pass30=ALL_TOOLS_PASS_CATALOG[1];

 return <div className="space-y-5">
  {delivered&&<section role="status" className="rounded-2xl border p-4 space-y-3"><p>{deliveryText(lang,"ready")}</p>
   <ResultFileActions blob={delivered} name={`${fileBase}-hd.png`}/>
   <button className="rounded-xl border px-4 py-3" onClick={()=>setDelivered(null)}>{deliveryText(lang,"fresh")}</button></section>}

  <div className="rounded-2xl bg-[var(--lx-soft)] px-4 py-3 text-sm leading-6 text-[var(--lx-muted)]">
   {zh?<>上传照片后自动检测是否合格、抠图换底，换底色和尺寸即时预览。照片在浏览器本地处理，不上传服务器。
    <b className="text-[var(--lx-ink)]">免费规则：每工具每账户每 IP 免费 1 次</b>（管理员每天每工具免费 10 次）；
    超出后单次导出{price?` ${price.amount}`:"按页面确认价"}，或开工具包更划算：{pass7.days} 天 ¥{pass7.price} 全场工具不限次，
    {pass30.days} 天 ¥{pass30.price} 平均每天不到 ¥{(pass30.price/pass30.days).toFixed(1)}。</>
   :<>Upload a photo for automatic quality checks and background replacement with instant preview. Processing stays in your browser.
    <b className="text-[var(--lx-ink)]"> Free: 1 use per tool per account/IP</b> (admins: 10/day/tool).
    Beyond that, single exports{price?` cost ${price.amount}`:" are priced before payment"}, or a tools pass is better value.</>}
  </div>

  <FileDropzone accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple={false} maxFiles={1} maxSizeMB={15}
   files={files} disabled={busy} kind="image"
   onChange={z=>{const f=z.slice(0,1);setFiles(f);setAuthorizedInput(Boolean(f[0]));setDraftId("");if(f[0])void acceptFile(f[0]);else{setSession(null);setPreviewUrl("")}}}/>
  <p className="-mt-3 text-xs text-[var(--lx-faint)]">
   {zh?"支持 JPG / PNG / WebP / HEIC，单张不超过 15MB，宽高至少 600 像素。手机可直接拍照或从相册选择；请平视镜头、露出额头双耳与完整头顶。"
       :"JPG / PNG / WebP / HEIC up to 15MB, at least 600px. On mobile, take a photo or pick from your album."}
  </p>
  {busy&&<p role="status" className="text-sm text-[var(--lx-muted)]">{zh?"正在检测照片并抠图…":"Checking the photo and removing the background…"}</p>}
  {error&&<p role="alert" className="text-sm text-[var(--lx-danger)]">{error}</p>}

  {session&&<section aria-label={zh?"照片合格检测":"Photo quality checks"} className="rounded-2xl border border-[var(--lx-line)] p-4">
   <b className="text-sm">{failCount
     ?(zh?`检测发现 ${failCount} 项不合格，建议按提示重拍后再导出`:`${failCount} issue(s) found — retake before exporting`)
     :warnCount?(zh?`检测通过，另有 ${warnCount} 项优化建议`:`Checks passed with ${warnCount} suggestion(s)`)
     :(zh?"检测全部通过，可以放心导出":"All checks passed — ready to export")}</b>
   <ul className="mt-2 grid gap-1.5 text-sm sm:grid-cols-2">
    {checks.map(c=><li key={c.id} className="flex gap-2">
     <span aria-hidden>{c.level==="pass"?"✅":c.level==="warn"?"⚠️":"❌"}</span>
     <span>{zh?c.labelZh:c.labelEn}
      {c.level!=="pass"&&(zh?c.hintZh:c.hintEn)&&<span className="block text-xs text-[var(--lx-muted)]">{zh?c.hintZh:c.hintEn}</span>}
     </span></li>)}
   </ul>
  </section>}

  <div className="grid gap-4 sm:grid-cols-2">
   <label className="block space-y-1 text-sm"><ToolUiText text="尺寸规格"/>
    <select value={settings.preset} onChange={e=>patch({preset:e.target.value})}
     className="w-full rounded-xl border border-[var(--lx-line)] bg-transparent p-3">
     {groups.map(g=><optgroup key={g} label={g}>
      {ID_PHOTO_PRESETS.filter(p=>p.group===g).map(p=><option key={p.id} value={p.id}>{p.label}</option>)}
     </optgroup>)}
     <option value="custom">{zh?"自定义尺寸":"Custom size"}</option>
    </select>
    <span className="block text-xs text-[var(--lx-muted)]">{preset.note} {zh?`电子版 ${pixels.width}×${pixels.height}px，高清版 ${pixels.width*3}×${pixels.height*3}px。`:`${pixels.width}×${pixels.height}px, HD ${pixels.width*3}×${pixels.height*3}px.`}</span>
   </label>
   {settings.preset==="custom"&&<div className="flex items-end gap-2 text-sm">
    <label className="space-y-1">{zh?"宽 mm":"Width mm"}<input type="number" min={10} max={200} value={settings.customW}
     onChange={e=>patch({customW:Number(e.target.value)})} className="w-full rounded-xl border border-[var(--lx-line)] bg-transparent p-3"/></label>
    <label className="space-y-1">{zh?"高 mm":"Height mm"}<input type="number" min={10} max={200} value={settings.customH}
     onChange={e=>patch({customH:Number(e.target.value)})} className="w-full rounded-xl border border-[var(--lx-line)] bg-transparent p-3"/></label>
   </div>}
  </div>

  <div className="flex flex-wrap items-center gap-2">
   {Object.entries(ID_PHOTO_BACKGROUNDS).map(([v,b])=><button type="button" key={v} aria-pressed={settings.background===v}
    onClick={()=>patch({background:v})}
    className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-sm ${settings.background===v?"bg-[var(--lx-ink)] text-[var(--lx-bg)]":"border border-[var(--lx-line)]"}`}>
    <span aria-hidden className="inline-block h-3.5 w-3.5 rounded-full border border-black/20"
     style={{background:`rgb(${b.rgb.join(",")})`}}/>{zh?b.labelZh:b.labelEn}</button>)}
   <label className="ml-2 flex items-center gap-2 text-sm">
    <input type="checkbox" checked={settings.beauty} onChange={e=>patch({beauty:e.target.checked})}/>
    {zh?"轻美颜（磨皮提亮，不改五官）":"Light beauty (soften & brighten)"}
   </label>
  </div>

  <details className="text-sm">
   <summary className="cursor-pointer">{zh?"微调人物位置和大小（已按规范自动构图）":"Adjust position and size (auto-framed to spec)"}</summary>
   <div className="mt-3 grid gap-3 sm:grid-cols-3">
    <label className="space-y-1"><ToolUiText text="人物大小"/><input type="range" min=".8" max="1.8" step=".02" value={settings.zoom} onChange={e=>patch({zoom:Number(e.target.value)})} className="w-full"/></label>
    <label className="space-y-1"><ToolUiText text="左右位置"/><input type="range" min="-1" max="1" step=".02" value={settings.x} onChange={e=>patch({x:Number(e.target.value)})} className="w-full"/></label>
    <label className="space-y-1"><ToolUiText text="上下位置"/><input type="range" min="-1" max="1" step=".02" value={settings.y} onChange={e=>patch({y:Number(e.target.value)})} className="w-full"/></label>
   </div>
   <button type="button" className="mt-2 underline" onClick={()=>patch({zoom:1,x:0,y:0})}>{zh?"恢复规范构图":"Reset to spec framing"}</button>
  </details>

  {previewUrl&&<div className="rounded-2xl border border-[var(--lx-line)] p-4">
   <img src={previewUrl} alt={toolUiCopy("证件照结果")} draggable={false} data-testid="id-photo-position-preview"
    onPointerDown={startDrag} onPointerMove={moveDrag}
    onPointerUp={()=>{drag.current=null}} onLostPointerCapture={()=>{drag.current=null}}
    className="mx-auto max-h-[420px] max-w-full select-none rounded-xl"
    style={{cursor:busy?"default":"grab",touchAction:"none"}}/>
   <p className="mt-3 text-sm text-[var(--lx-muted)]">
    {zh?`预览 ${previewSize.width}×${previewSize.height}px，可直接拖动照片移动人物；换底色/尺寸即时生效。导出高清版 ${pixels.width*3}×${pixels.height*3}px PNG/JPG。`
        :`Preview ${previewSize.width}×${previewSize.height}px. Drag to reposition; colors and sizes apply instantly.`}
   </p>
   {failCount>0&&<p role="alert" className="mt-2 text-sm text-[var(--lx-danger)]">
    {zh?"有不合格项：导出前请按上方检测提示重拍，避免报名/办证被退回。":"Fix the failed checks above before exporting to avoid rejection."}</p>}
   <div className="mt-3 flex flex-wrap items-center gap-3">
    {localSave?<>
     <button type="button" data-testid="acceptance-save-id-photo" disabled={busy||failCount>0}
      onClick={()=>void saveHd("image/png").catch(()=>setError(zh?"保存未完成，请重试。":"Could not save. Try again."))}
      className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-[var(--lx-bg)] disabled:opacity-40">{zh?"保存高清 PNG":"Save HD PNG"}</button>
     <button type="button" disabled={busy||failCount>0}
      onClick={()=>void saveHd("image/jpeg").catch(()=>setError(zh?"保存未完成，请重试。":"Could not save. Try again."))}
      className="rounded-xl border border-[var(--lx-line)] px-5 py-2.5 disabled:opacity-40">{zh?"保存高清 JPG":"Save HD JPG"}</button>
    </>:<PaidExportButton toolId="id-photo-ai" disabled={busy||failCount>0} quantity={1} draftId={draftId}
      metadata={{kind:"id-photo-hd",preset:preset.id,background:settings.background}}
      onUnlocked={()=>saveHd("image/png")} onCompleted={finishPaidSave} label="确认价格并保存高清照片"/>}
    <label className="flex items-center gap-2 text-sm">{zh?"打印排版":"Print sheet"}
     <select value={paper} onChange={e=>setPaper(e.target.value)} className="rounded-xl border border-[var(--lx-line)] bg-transparent p-2">
      {PRINT_PAPERS.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}
     </select></label>
    <button type="button" disabled={busy||failCount>0}
     onClick={()=>void savePrint().catch(()=>setError(zh?"排版导出未完成，请重试。":"Print export failed. Try again."))}
     className="rounded-xl border border-[var(--lx-line)] px-5 py-2.5 disabled:opacity-40">{zh?"导出打印版（一版多张）":"Export print sheet"}</button>
   </div>
   <p className="mt-2 text-xs text-[var(--lx-faint)]">
    {zh?`免费额度：每工具每账户每 IP 免费 1 次，管理员每天每工具 10 次；超出单次${price?` ${price.amount}`:"按确认价"}，工具包 ${pass7.days} 天 ¥${pass7.price} 全场不限次更划算。`
        :"Free: 1 per tool/account/IP (admins 10/day/tool); a tools pass is better value beyond that."}
   </p>
  </div>}
  <p className="text-xs leading-5 text-[var(--lx-faint)]">
   <ToolUiText text="照片在浏览器中处理。正式提交前，请确认尺寸与照片要求符合目标机构的最新规定。"/></p>
 </div>;
}
