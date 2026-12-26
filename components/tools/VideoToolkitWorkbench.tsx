"use client";
import styles from "./ToolWorkspace.module.css";
import MediaTrimPreview from "./MediaTrimPreview";
import EditableNumberInput from "@/components/ui/EditableNumberInput";

import {plainText,plainMessage} from "@/lib/tools/plain-copy";
import {claimToolStart,ToolAccessError,toolAccessMessage} from "@/lib/tools/commerce/tool-start-client";
import {toolSlugFromPathname} from "@/lib/tools/commerce/tool-route-slug";
import {useEffect,useRef,useState} from "react";
import FileDropzone from "@/components/tools/FileDropzone";
import RemoteMediaImporter from "@/components/tools/RemoteMediaImporter";
import ResultPanel from "@/components/tools/ResultPanel";
import type {ToolResultFile} from "@/lib/tools/types";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import {videoUiText} from "@/lib/tools/media/video-labels";
import {chooseCompressionDelivery} from "@/lib/tools/media/compression-delivery";
import {PRESERVE_VIDEO_FRAME_TIMING} from "@/lib/tools/media/video-frame-timing";
import {workbenchCopy} from "@/lib/tools/workbench-i18n-v1473";
import {safeFilename} from "@/lib/tools/shared/download";

type Mode="compress"|"audio"|"trim"|"mute"|"convert"|"rotate"|"speed";
type CompressPreset="high"|"balanced"|"small";
type Resolution="source"|"1080"|"720"|"480";
const CRF:Record<CompressPreset,number>={high:23,balanced:28,small:33};
const SCALE:Record<Exclude<Resolution,"source">,string>={"1080":"-2:1080","720":"-2:720","480":"-2:480"};

export default function VideoToolkitWorkbench({initialMode="compress",standalone=false}:{initialMode?:Mode;standalone?:boolean}){
 const[hydrated,setHydrated]=useState(false);useEffect(()=>setHydrated(true),[]);
 const{lang}=useLingxiLang();const t=(zh:string,en:string)=>videoUiText(lang,zh,en);
 const[files,setFiles]=useState<File[]>([]),[mode,setMode]=useState<Mode>(initialMode),[start,setStart]=useState(0),[duration,setDuration]=useState(30),[preset,setPreset]=useState<CompressPreset>("balanced"),[resolution,setResolution]=useState<Resolution>("source"),[fps,setFps]=useState(0),[rotation,setRotation]=useState<"90"|"180"|"270">("90"),[speed,setSpeed]=useState(1),[busy,setBusy]=useState(false),[stage,setStage]=useState(""),[error,setError]=useState(""),[outputs,setOutputs]=useState<ToolResultFile[]>([]);
 const ff=useRef<any>(null);
 const generation=useRef(0);
 useEffect(()=>()=>{generation.current++;try{ff.current?.terminate()}catch{}ff.current=null},[]);
 const[compressionNotices,setCompressionNotices]=useState({original:false,larger:false});
 useEffect(()=>{
  setOutputs([]);
  setError("");
  setStage("");
  setCompressionNotices({original:false,larger:false});
 },[files,mode,start,duration,preset,resolution,fps,rotation,speed]);

 function videoFilters(extra:string[]=[]){
  const filters=[...extra];
  if(resolution!=="source")filters.push(`scale=${SCALE[resolution]}`);
  if(fps>0)filters.push(`fps=${Math.max(1,Math.min(120,fps))}`);
  return filters;
 }
 async function run(){
  if(!files.length||busy)return;const runId=++generation.current;let running:any=null;const check=()=>{if(generation.current!==runId)throw Error("MEDIA_CANCELLED")};setBusy(true);setError("");setStage(workbenchCopy(lang,"preparingMedia"));setOutputs([]);setCompressionNotices({original:false,larger:false});
  try{
   const [{FFmpeg},{fetchFile}]=await Promise.all([import("@ffmpeg/ffmpeg"),import("@ffmpeg/util")]);
   check();const out:ToolResultFile[]=[];let originalKept=false,largerTransformed=false;
   for(let i=0;i<files.length;i++){
    check();const file=files[i],f=new FFmpeg();running=f;ff.current=f;
    f.on("progress",({progress}:{progress:number})=>{if(generation.current===runId)setStage(`${i+1}/${files.length} · ${Math.max(0,Math.min(100,Math.round(progress*100)))}%`)});
    await f.load({coreURL:new URL("/media/ffmpeg-0.12.10/ffmpeg-core.js",location.origin).href,wasmURL:new URL("/media/ffmpeg-0.12.10/ffmpeg-core.wasm",location.origin).href});
    check();const ext=file.name.split(".").pop()||"mp4",input=`input-${i}.${ext}`;await f.writeFile(input,await fetchFile(file));
    const stem=safeFilename(file.name.replace(/\.[^.]+$/,""),`video-${i+1}`),output=`output-${i}.mp4`;let name=`${stem}-processed.mp4`,args:string[]=[];
    if(mode==="audio"){const o=`output-${i}.mp3`;name=`${stem}.mp3`;args=["-i",input,"-vn","-c:a","libmp3lame","-b:a","192k",o];const code=await f.exec(args);if(code!==0)throw new Error(`FFmpeg exited with code ${code}`);const data=await f.readFile(o),bytes=data instanceof Uint8Array?data:new TextEncoder().encode(String(data)),copy=new Uint8Array(bytes.length);copy.set(bytes);out.push({name,blob:new Blob([copy.buffer],{type:"audio/mpeg"}),mime:"audio/mpeg",size:copy.byteLength});try{await f.deleteFile(input);await f.deleteFile(o)}catch{}f.terminate();if(ff.current===f)ff.current=null;continue}
    const base=["-i",input];
    if(mode==="compress"){
      const filters=videoFilters();args=[...base,...(filters.length?["-vf",filters.join(",")]:[]),"-c:v","libx264","-preset","veryfast","-crf",String(CRF[preset]),"-c:a","aac","-b:a",preset==="small"?"96k":"128k",output];name=`${stem}-compressed.mp4`;
    }
    if(mode==="trim"){
      const filters=videoFilters();args=["-ss",String(Math.max(0,start)),"-i",input,"-t",String(Math.max(.05,duration)),...(filters.length?["-vf",filters.join(",")]:[]),"-c:v","libx264","-preset","veryfast","-c:a","aac",output];name=`${stem}-trimmed.mp4`;
    }
    if(mode==="mute"){
      const filters=videoFilters();args=[...base,...(filters.length?["-vf",filters.join(",")]:[]),"-an","-c:v","libx264","-preset","veryfast",output];name=`${stem}-muted.mp4`;
    }
    if(mode==="convert"){
      const filters=videoFilters();args=[...base,...(filters.length?["-vf",filters.join(",")]:[]),"-c:v","libx264","-preset","veryfast","-crf","24","-c:a","aac","-movflags","+faststart",output];name=`${stem}.mp4`;
    }
    if(mode==="rotate"){
      const rot=rotation==="90"?"transpose=1":rotation==="270"?"transpose=2":"hflip,vflip";const filters=videoFilters([rot]);args=[...base,"-map","0:v:0","-map","0:a?","-vf",filters.join(","),"-c:v","libx264","-preset","veryfast","-crf","20","-pix_fmt","yuv420p","-c:a","aac","-b:a","160k","-movflags","+faststart",output];name=`${stem}-rotate-${rotation}.mp4`;
    }
    if(mode==="speed"){
      const s=Math.max(.5,Math.min(2,speed)),filters=videoFilters([`setpts=${(1/s).toFixed(4)}*PTS`]),atempo=s.toFixed(3);args=[...base,"-vf",filters.join(","),"-filter:a",`atempo=${atempo}`,"-c:v","libx264","-preset","veryfast","-c:a","aac",output];name=`${stem}-${s}x.mp4`;
    }
    if(fps<=0)args.splice(args.length-1,0,...PRESERVE_VIDEO_FRAME_TIMING);
    const code=await f.exec(args);if(code!==0)throw new Error(`FFmpeg exited with code ${code}`);
    const data=await f.readFile(output),bytes=data instanceof Uint8Array?data:new TextEncoder().encode(String(data)),copy=new Uint8Array(bytes.length);copy.set(bytes);const blob=new Blob([copy.buffer],{type:"video/mp4"});
    if(!blob.size)throw new Error("EMPTY_VIDEO_OUTPUT");
    if(mode==="compress"){
     const delivery=chooseCompressionDelivery(file.size,blob.size,resolution!=="source"||fps>0);
     if(delivery==="original"){
      originalKept=true;
      out.push({name:file.name,blob:file,mime:file.type||"application/octet-stream",size:file.size});
     }else{
      if(delivery==="larger-transformed")largerTransformed=true;
      out.push({name,blob,mime:"video/mp4",size:blob.size});
     }
    }else out.push({name,blob,mime:"video/mp4",size:blob.size});
    try{await f.deleteFile(input);await f.deleteFile(output)}catch{}f.terminate();if(ff.current===f)ff.current=null;
   }
   check();setOutputs(out);setCompressionNotices({original:originalKept,larger:largerTransformed});setStage(plainText(lang,"ready"));
  }catch(e){try{running?.terminate()}catch{}if(generation.current===runId){ff.current=null;setStage("");setError(plainText(lang,"fileError"))}}finally{if(generation.current===runId)setBusy(false)}
 }
 function cancel(){generation.current++;try{ff.current?.terminate()}catch{}ff.current=null;setBusy(false);setStage(t("已取消处理","Cancelled"))}
 async function addRemote(file:File){
  try{
   const toolSlug=toolSlugFromPathname(location.pathname);
   if(!toolSlug)throw new ToolAccessError("INVALID_TOOL_USE");
   await claimToolStart(toolSlug,1);
   setFiles(v=>[...v,file].slice(0,10));setOutputs([]);setError("");
  }catch(e){setError(toolAccessMessage(lang,e instanceof ToolAccessError?e.code:"TOOL_ACCESS_UNAVAILABLE"))}
 }
 const modes:[Mode,string][]=[["compress",t("压缩","Compress")],["trim",t("截取","Trim")],["audio",t("提取 MP3","Extract MP3")],["mute",t("静音","Mute")],["convert",t("转 MP4","Convert MP4")],["rotate",t("旋转","Rotate")],["speed",t("变速","Speed")]];
 return <div data-video-toolkit data-hydrated={hydrated ? "true" : "false"} className={styles.split}>
  <div className="space-y-3">
  <FileDropzone accept="video/*,audio/*" multiple maxFiles={10} maxSizeMB={500} files={files} onChange={f=>{setFiles(f);setOutputs([]);setError("")}} disabled={busy||!hydrated} kind="media"/>
  <RemoteMediaImporter acceptKind="video" onImported={addRemote} disabled={busy||!hydrated}/>
  </div><div className={`${styles.settings} space-y-4`}>
  {!standalone&&<div className="flex flex-wrap gap-2">{modes.map(([v,n])=><button type="button" key={v} disabled={busy||!hydrated} aria-pressed={mode===v} onClick={()=>{setMode(v);setOutputs([]);setError("")}} className={`rounded-full border px-4 py-2 text-sm ${mode===v?"border-[var(--lx-line-strong)] bg-[var(--lx-ink)] text-[var(--lx-bg)]":"border-[var(--lx-line)] bg-[var(--lx-panel)] text-[var(--lx-muted)]"}`}>{n}</button>)}</div>}
  {mode==="compress"&&<label className="block text-sm text-[var(--lx-muted)]">{t("压缩强度","Compression")}<select disabled={busy} value={preset} onChange={e=>setPreset(e.target.value as CompressPreset)} className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2"><option value="high">{t("高清","High quality")}</option><option value="balanced">{t("均衡","Balanced")}</option><option value="small">{t("更小体积","Smaller file")}</option></select></label>}
  {mode==="trim"&&<>
   {files.length>1&&<p className="text-sm text-[var(--lx-muted)]">{t("预览第一段视频；所选时段会用于每个文件。","Previewing the first video. The selected time range applies to every file.")}</p>}
   {files[0]&&<MediaTrimPreview file={files[0]} start={start} duration={duration} disabled={busy} lang={lang} onChange={(next,length)=>{setStart(next);setDuration(length);setOutputs([])}}/>}
   <details className="rounded-xl border border-[var(--lx-line)] p-3"><summary className="cursor-pointer text-sm">{t("精确时间（可选）","Precise times (optional)")}</summary>  <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm text-[var(--lx-muted)]">{t("开始秒数","Start second")}<EditableNumberInput type="number" min={0} step={.05} disabled={busy} value={start} onChange={e=>{setStart(Math.max(0,Number(e.target.value)));setOutputs([])}} className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2"/></label><label className="text-sm text-[var(--lx-muted)]">{t("截取时长（秒）","Duration")}<EditableNumberInput type="number" min={.05} step={.05} disabled={busy} value={duration} onChange={e=>{setDuration(Math.max(.05,Number(e.target.value)));setOutputs([])}} className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2"/></label></div></details>
  </>}

  {mode==="rotate"&&<label className="block text-sm text-[var(--lx-muted)]">{t("旋转角度","Rotation")}<select disabled={busy} value={rotation} onChange={e=>setRotation(e.target.value as any)} className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2"><option value="90">{t("顺时针 90°","90° clockwise")}</option><option value="180">{t("旋转 180°","180°")}</option><option value="270">{t("逆时针 90°","90° counterclockwise")}</option></select></label>}
  {mode==="speed"&&<label className="block text-sm text-[var(--lx-muted)]">{t("播放速度","Playback speed")} {speed.toFixed(2)}×<input disabled={busy} className="mt-2 w-full" type="range" min={.5} max={2} step={.05} value={speed} onChange={e=>setSpeed(Number(e.target.value))}/></label>}
  {mode!=="audio"&&<div className="grid gap-3 sm:grid-cols-2"><label className="text-sm text-[var(--lx-muted)]">{t("输出分辨率","Output resolution")}<select disabled={busy} value={resolution} onChange={e=>setResolution(e.target.value as Resolution)} className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2"><option value="source">{t("保持原尺寸","Keep source")}</option><option value="1080">1080p</option><option value="720">720p</option><option value="480">480p</option></select></label><label className="text-sm text-[var(--lx-muted)]">{t("画面流畅度","Frame rate")}<select disabled={busy} value={fps} onChange={e=>{setFps(Number(e.target.value));setOutputs([])}} className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2"><option value={0}>{t("保持原样","Keep original")}</option>{[24,25,30,50,60].map(value=><option key={value} value={value}>{value} FPS</option>)}</select></label></div>}
  <div className="flex gap-3"><button disabled={!files.length||busy} onClick={run} className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm font-medium text-[var(--lx-bg)] disabled:opacity-40">{busy?plainText(lang,"working"):t("开始处理","Start processing")}</button>{busy&&<button onClick={cancel} className="rounded-xl border border-[var(--lx-danger)] px-5 py-2.5 text-sm text-[var(--lx-danger)]">{t("取消","Cancel")}</button>}</div>
  {stage&&!outputs.length&&<p className="text-sm text-[var(--lx-faint)]">{stage}</p>}{error&&<p role="alert" className="rounded-xl border border-[var(--lx-danger)] p-4 text-sm text-[var(--lx-danger)]">{plainMessage(lang,error)}</p>}{outputs.length>0&&compressionNotices.original&&<p role="status" className="text-sm text-[var(--lx-muted)]">{t("压缩后体积没有变小，已保留原文件","The encoded file was not smaller; the original file is provided instead.")}</p>}{outputs.length>0&&compressionNotices.larger&&<p role="status" className="text-sm text-[var(--lx-muted)]">{t("已按指定尺寸或帧率导出，但文件体积比原文件大","The requested size or frame rate was applied, but the resulting file is larger.")}</p>}{outputs.length>0&&<ResultPanel files={outputs} messageZh={plainText(lang,"ready")} messageEn={plainText(lang,"ready")}/>}
 </div></div>
}
