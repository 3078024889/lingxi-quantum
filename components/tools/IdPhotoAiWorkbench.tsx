"use client";
import{useEffect,useRef,useState,type PointerEvent}from"react";import ToolUiText,{useToolUiCopy} from "@/components/tools/ToolUiText";
import FileDropzone from"@/components/tools/FileDropzone";import PaidExportButton from"@/components/tools/PaidExportButton";import{downloadBlob}from"@/lib/tools/shared/download";import{ID_PHOTO_PRESETS,presetById}from"@/lib/tools/id-photo/presets";import{processIdPhoto,type IdPhotoProcessResult}from"@/lib/tools/id-photo/browser-processor";import{deletePaidTaskDraft,loadPaidTaskDraft,newPaidTaskDraftId,savePaidTaskDraft}from"@/lib/tools/workspace/paid-task-draft";
import {deliveryText} from "@/lib/tools/commerce/delivery-copy";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import ResultFileActions from './ResultFileActions';
import {isFreeLocalAcceptanceTool} from "@/lib/tools/commerce/free-acceptance";
import {TOOL_PASS_ENFORCED} from "@/lib/tools/commerce/tool-start-client";
const FREE_ACCEPTANCE=isFreeLocalAcceptanceTool("id-photo-ai");
type PreviewSettings={preset:string;background:string;zoom:number;x:number;y:number};
type PortraitDrag={pointer:number;x:number;y:number;width:number;height:number;offsetX:number;offsetY:number};
type R=IdPhotoProcessResult&{url:string;hdUrl:string};
function photoError(error:unknown,lang:string){
 const code=error instanceof Error?error.message:"";
 if(code==="PHOTO_TOO_SMALL")return lang==="zh"?"照片分辨率太低，请选择宽和高都至少为 600 像素的原图。":"Choose a photo at least 600 pixels wide and 600 pixels tall.";
 if(code==="ID_PHOTO_SINGLE_FACE")return lang==="zh"?"请上传只包含一张清晰人脸的正面照。":"Choose a clear, front-facing photo of one person.";
 if(code==="ID_PHOTO_FACE_FORWARD")return lang==="zh"?"请把头摆正，平视镜头后重拍。":"Hold your head upright, look straight at the camera and retake the photo.";
 if(code==="ID_PHOTO_FACE_TOO_SMALL")return lang==="zh"?"人脸太小，请靠近一些，保留完整头顶和双肩。":"Move closer and keep the top of your head and both shoulders in the picture.";
 if(code==="ID_PHOTO_EXPRESSION")return lang==="zh"?"请睁开双眼、自然闭嘴后重拍。":"Retake the photo with your eyes open and your mouth naturally closed.";
 if(code==="ID_PHOTO_FRAMING")return lang==="zh"?"请让头部居中，留出头顶和双肩，或调小人物后重试。":"Center your head, leave room above it and at both shoulders, or zoom out and try again.";
 if(code==="ID_PHOTO_MATTE_REJECTED")return lang==="zh"?"人物边缘有遮挡或杂物，请换浅色纯背景，移开杂物后重拍。":"Retake the photo against a plain, light background with a clear face and no objects in the frame.";
 if(code==="ID_PHOTO_MODEL_UNAVAILABLE")return lang==="zh"?"换底色所需文件暂时没能加载，请检查网络后重新生成预览。":"The background tool could not load. Check your connection and generate the preview again.";
 return lang==="zh"?"这张照片暂时没有处理完成，请换一张清晰的正面照片再试。":"This photo could not be processed. Try another clear, front-facing photo.";
}
export default function IdPhotoAiWorkbench(){
 const toolUiCopy=useToolUiCopy();

 const {lang}=useLingxiLang();const [delivered,setDelivered]=useState<Blob|null>(null);
 const[files,setFiles]=useState<File[]>([]),[preset,setPreset]=useState("cn-1inch"),[background,setBackground]=useState("white"),[zoom,setZoom]=useState(1.15),[x,setX]=useState(0),[y,setY]=useState(0),[busy,setBusy]=useState(false),[result,setResult]=useState<R|null>(null),[error,setError]=useState(""),[draftId,setDraftId]=useState("");
 const [previewSettings,setPreviewSettings]=useState<PreviewSettings|null>(null);
 const [reviewed,setReviewed]=useState(false);
 const [authorizedInput,setAuthorizedInput]=useState(false);
 const localSave=FREE_ACCEPTANCE||(TOOL_PASS_ENFORCED&&authorizedInput);
 const portraitDrag=useRef<PortraitDrag|null>(null);
 const previewCurrent=previewSettings?.preset===preset&&previewSettings.background===background&&
  previewSettings.zoom===zoom&&previewSettings.x===x&&previewSettings.y===y;
 useEffect(()=>()=>{if(result){URL.revokeObjectURL(result.url);URL.revokeObjectURL(result.hdUrl)}},[result]);
 async function build(file:File,opts={preset,background,zoom,x,y}){setReviewed(false);const r=await processIdPhoto(file,{background:opts.background,preset:presetById(opts.preset),zoom:opts.zoom,offsetX:opts.x,offsetY:opts.y});setResult({...r,url:URL.createObjectURL(r.blob),hdUrl:URL.createObjectURL(r.hdBlob)});setPreviewSettings(opts);return r}
 async function run(next:PreviewSettings={preset,background,zoom,x,y}){
  const file=files[0];
  if(!file||busy)return;
  setBusy(true);setError("");
  try{
   await build(file,next);
   if(!localSave){
    const id=draftId||newPaidTaskDraftId();
    await savePaidTaskDraft({id,toolId:"id-photo-ai",file,fileName:file.name,fileType:file.type,state:next});
    setDraftId(id);
   }
  }catch(error){setError(photoError(error,lang))}finally{setBusy(false)}
 }
 useEffect(()=>{
  const id=new URLSearchParams(location.search).get("resumeDraft");
  if(!id)return;
  setBusy(true);
  void(async()=>{
   try{
    const draft=await loadPaidTaskDraft<Partial<PreviewSettings>>(id);
    if(!draft?.file || draft.toolId!=="id-photo-ai")return;
    const file=new File([draft.file],draft.fileName||"photo",{type:draft.fileType||"image/png"});
    const {preset="cn-1inch",background="white",zoom=1.15,x=0,y=0}=draft.state||{};
    setDraftId(id);setFiles([file]);setPreset(preset);setBackground(background);setZoom(zoom);setX(x);setY(y);
    await build(file,{preset,background,zoom,x,y});
   }catch(error){setError(photoError(error,lang))}finally{setBusy(false)}
  })();
 },[]);
 function startPortraitDrag(event:PointerEvent<HTMLImageElement>){
  if(busy||!previewCurrent||!event.isPrimary||event.button!==0)return;
  const bounds=event.currentTarget.getBoundingClientRect();
  portraitDrag.current={pointer:event.pointerId,x:event.clientX,y:event.clientY,
   width:bounds.width,height:bounds.height,offsetX:x,offsetY:y};
  event.currentTarget.setPointerCapture(event.pointerId);
 }
 function finishPortraitDrag(event:PointerEvent<HTMLImageElement>){
  const start=portraitDrag.current;
  if(!start||start.pointer!==event.pointerId)return;
  portraitDrag.current=null;
  const dx=event.clientX-start.x,dy=event.clientY-start.y;
  if(Math.hypot(dx,dy)<4)return;
  const limit=(value:number)=>Math.max(-1,Math.min(1,value));
  const nextX=limit(start.offsetX-dx/(start.width*.16));
  const nextY=limit(start.offsetY-dy/(start.height*.16));
  if(nextX===x&&nextY===y)return;
  setX(nextX);
  setY(nextY);
  void run({preset,background,zoom,x:nextX,y:nextY});
 }
 async function paidSave(){if(!result)throw new Error("PHOTO_RESULT_MISSING");setDelivered(result.hdBlob);await downloadBlob(result.hdBlob,"lingxifield-id-photo-hd.png")} async function finishPaidSave(){const old=draftId;if(result){URL.revokeObjectURL(result.url);URL.revokeObjectURL(result.hdUrl)}setFiles([]);setResult(null);setDraftId("");if(old)await deletePaidTaskDraft(old)}
 return <div className="space-y-5">{delivered&&<section role="status" className="rounded-2xl border p-4 space-y-3"><p>{deliveryText(lang,"ready")}</p><ResultFileActions blob={delivered} name="lingxifield-id-photo-hd.png"/><button className="rounded-xl border px-4 py-3" onClick={()=>setDelivered(null)}>{deliveryText(lang,"fresh")}</button></section>}<div className="rounded-2xl bg-[var(--lx-soft)] px-4 py-3 text-sm leading-6 text-[var(--lx-muted)]">{FREE_ACCEPTANCE?(lang==="zh"?"上传照片，调整背景和位置，然后保存高清照片。":"Upload a photo, adjust the background and position, then save in HD."):<ToolUiText text="生成、换底色、尺寸和位置调整可以先免费预览；确认满意后再导出高清照片。" />}</div>
  <FileDropzone accept="image/*" multiple={false} maxFiles={1} maxSizeMB={15} files={files} onChange={z=>{setFiles(z.slice(0,1));setAuthorizedInput(Boolean(z[0]));setResult(null);setDraftId("");setError("");setReviewed(false)}} disabled={busy} kind="image"/>
  <label className="block max-w-md space-y-1 text-sm"><ToolUiText text="尺寸" /><select value={preset} onChange={e=>setPreset(e.target.value)} className="w-full rounded-xl border border-[var(--lx-line)] bg-transparent p-3">{ID_PHOTO_PRESETS.map(z=><option key={z.id} value={z.id}><ToolUiText text={z.label}/></option>)}</select></label>
  <div className="flex flex-wrap gap-2">{[["white","白底"],["blue","蓝底"],["red","红底"],["gray","灰底"]].map(([v,n])=><button type="button" key={v} aria-pressed={background===v} onClick={()=>setBackground(v)} className={`rounded-full px-4 py-2 text-sm ${background===v?"bg-[var(--lx-ink)] text-[var(--lx-bg)]":"border border-[var(--lx-line)]"}`}><ToolUiText text={n}/></button>)}</div>
  <details className="text-sm">
   <summary className="cursor-pointer">{lang==="zh"?"微调人物位置和大小":"Adjust position and size"}</summary>
   <div className="mt-3 grid gap-3 sm:grid-cols-3">
    <label className="space-y-1"><ToolUiText text="人物大小" /><input type="range" min=".85" max="1.8" step=".03" value={zoom} onChange={e=>setZoom(Number(e.target.value))} className="w-full"/></label>
    <label className="space-y-1"><ToolUiText text="左右位置" /><input type="range" min="-1" max="1" step=".02" value={x} onChange={e=>setX(Number(e.target.value))} className="w-full"/></label>
    <label className="space-y-1"><ToolUiText text="上下位置" /><input type="range" min="-1" max="1" step=".02" value={y} onChange={e=>setY(Number(e.target.value))} className="w-full"/></label>
   </div>
  </details>
  {files[0]&&<button type="button" onClick={()=>void run()} disabled={busy} className="rounded-xl border border-[var(--lx-line)] px-5 py-2.5 text-sm font-medium"><ToolUiText text={busy?"正在整理照片…":"免费生成预览"} /></button>}
  {error&&<p role="alert" className="text-sm text-[var(--lx-danger)]">{error}</p>}
  {result&&<div className="rounded-2xl border border-[var(--lx-line)] p-4"><img src={result.url} alt={toolUiCopy("证件照结果")} draggable={false}
   data-testid="id-photo-position-preview" onPointerDown={startPortraitDrag} onPointerUp={finishPortraitDrag}
   onLostPointerCapture={()=>{portraitDrag.current=null}}
   className="mx-auto max-h-[560px] max-w-full select-none rounded-xl"
   style={{cursor:previewCurrent&&!busy?"grab":"default",touchAction:previewCurrent&&!busy?"none":"pan-y"}}
  /><div className="mt-3"><b className="text-sm"><ToolUiText text="证件照预览已生成" /></b><p className="mt-1 text-sm text-[var(--lx-muted)]">{previewCurrent
    ?lang==="zh"?"直接拖动照片移动人物。":"Drag the photo to reposition the subject."
    :lang==="zh"?"设置已调整，请重新生成预览。":"Settings changed. Generate the preview again."}</p></div>
   <label className="mt-3 flex items-start gap-2 text-sm">
    <input type="checkbox" checked={reviewed} disabled={busy||!previewCurrent} onChange={event=>setReviewed(event.target.checked)}/>
    {lang==="zh"?"我已检查：人脸清晰，头顶完整，边缘干净，画面里没有杂物。":"I checked that the face is clear, the full head is visible, and there are no stray edges or objects."}
   </label>
   <div className="mt-3">{localSave?<button type="button" data-testid="acceptance-save-id-photo" disabled={busy||!previewCurrent||!reviewed}
   onClick={()=>void downloadBlob(result.hdBlob,"lingxifield-id-photo-hd.png").catch(()=>setError(lang==="zh"?"保存未完成，请重试。":"Could not save the photo. Try again."))}
   className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-[var(--lx-bg)] disabled:opacity-40">{lang==="zh"?"保存高清照片":"Save HD photo"}</button>
   :<PaidExportButton toolId="id-photo-ai" disabled={busy||!previewCurrent||!reviewed} quantity={1} draftId={draftId} metadata={{kind:"id-photo-hd"}} onUnlocked={paidSave} onCompleted={finishPaidSave} label="确认价格并保存高清照片"/>}</div></div>}
  <p className="text-xs leading-5 text-[var(--lx-faint)]"><ToolUiText text="照片在浏览器中处理。正式提交前，请确认尺寸与照片要求符合目标机构的最新规定。" /></p></div>
}
