"use client";
/* 视频工具箱极致版：目标大小两遍编码、场景预设、GIF/合并、进度预计、内存保护。
   全部浏览器本地处理（ffmpeg.wasm），文件不上传。额度人话：每天免费 1 次，
   管理员每天 10 次，用完开通全场工具包更划算；无按次/按分钟工程语。 */
import styles from "./ToolWorkspace.module.css";
import MediaTrimPreview from "./MediaTrimPreview";
import EditableNumberInput from "@/components/ui/EditableNumberInput";
import {plainText,plainMessage} from "@/lib/tools/plain-copy";
import {claimToolStart,ToolAccessError,toolAccessMessage} from "@/lib/tools/commerce/tool-start-client";
import {toolSlugFromPathname} from "@/lib/tools/commerce/tool-route-slug";
import {useEffect,useMemo,useRef,useState} from "react";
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
import VideoLongtailQuota from "@/components/tools/VideoLongtailQuota";

type Mode="compress"|"audio"|"trim"|"mute"|"convert"|"rotate"|"speed"|"gif"|"merge"|"reverse"|"loop"|"stop-motion";
type CompressPreset="high"|"balanced"|"small";
type Resolution="source"|"1080"|"720"|"480";
type Codec="h264"|"h265";
type Scene=""|"wechat"|"email"|"douyin"|"kuaishou"|"bilibili";
const CRF:Record<CompressPreset,number>={high:23,balanced:28,small:33};
const SCALE:Record<Exclude<Resolution,"source">,string>={"1080":"-2:1080","720":"-2:720","480":"-2:480"};
const MB=1024*1024;
type Meta={duration:number;width:number;height:number};
const fmtMB=(n:number)=>n>=MB?`${(n/MB).toFixed(1)} MB`:`${Math.max(1,Math.round(n/1024))} KB`;
const fmtTime=(s:number)=>!Number.isFinite(s)||s<0?"—":s<60?`${Math.ceil(s)}s`:`${Math.floor(s/60)}m ${Math.ceil(s%60)}s`;

function probe(file:File):Promise<Meta|null>{
 return new Promise(resolve=>{
  const url=URL.createObjectURL(file),v=document.createElement("video");
  v.preload="metadata";v.muted=true;
  v.onloadedmetadata=()=>{const m={duration:v.duration||0,width:v.videoWidth||0,height:v.videoHeight||0};URL.revokeObjectURL(url);resolve(m.duration>0?m:null)};
  v.onerror=()=>{URL.revokeObjectURL(url);resolve(null)};
  v.src=url;
 });
}

export default function VideoToolkitWorkbench({initialMode="compress",standalone=false}:{initialMode?:Mode;standalone?:boolean}){
 const[hydrated,setHydrated]=useState(false);useEffect(()=>setHydrated(true),[]);
 const{lang}=useLingxiLang();const t=(zh:string,en:string)=>videoUiText(lang,zh,en);
 const[files,setFiles]=useState<File[]>([]),[mode,setMode]=useState<Mode>(initialMode),[start,setStart]=useState(0),[duration,setDuration]=useState(30),[preset,setPreset]=useState<CompressPreset>("balanced"),[resolution,setResolution]=useState<Resolution>("source"),[fps,setFps]=useState(0),[rotation,setRotation]=useState<"90"|"180"|"270">("90"),[speed,setSpeed]=useState(1),[busy,setBusy]=useState(false),[stage,setStage]=useState(""),[error,setError]=useState(""),[outputs,setOutputs]=useState<ToolResultFile[]>([]);
 const[targetMB,setTargetMB]=useState(0),[codec,setCodec]=useState<Codec>("h264"),[audioKbps,setAudioKbps]=useState(128),[scene,setScene]=useState<Scene>(""),[canvas,setCanvas]=useState("");
 const[gifFps,setGifFps]=useState(12),[gifWidth,setGifWidth]=useState(480);
 const[reverseMute,setReverseMute]=useState(false),[loops,setLoops]=useState(2),[frameInterval,setFrameInterval]=useState(.4),[playbackFps,setPlaybackFps]=useState(12),[boomerang,setBoomerang]=useState(false);
 const[metas,setMetas]=useState<(Meta|null)[]>([]),[progress,setProgress]=useState(-1),[eta,setEta]=useState(-1),[notice,setNotice]=useState("");
 const ff=useRef<any>(null),generation=useRef(0),startedAt=useRef(0);
 useEffect(()=>()=>{generation.current++;try{ff.current?.terminate()}catch{}ff.current=null},[]);
 const[compressionNotices,setCompressionNotices]=useState({original:false,larger:false});
 useEffect(()=>{let live=true;Promise.all(files.map(probe)).then(m=>{if(live)setMetas(m)});return()=>{live=false}},[files]);

 const totalSize=files.reduce((a,f)=>a+f.size,0);
 const deviceGB=typeof navigator!=="undefined"?(navigator as any).deviceMemory as number|undefined:undefined;
 const memoryRisk=files.some(f=>f.size>300*MB)||totalSize>600*MB||(deviceGB!==undefined&&deviceGB<=2&&totalSize>150*MB);
 /* 目标大小 → 视频码率（预留 3% 容器开销）；低于 120kbps 画质不可用，给出诚实提示 */
 const targetPlan=useMemo(()=>{
  if(mode!=="compress"||targetMB<=0||!metas[0])return null;
  const dur=metas[0].duration,budgetKbps=targetMB*8*1024*0.97/dur,videoKbps=Math.floor(budgetKbps-audioKbps);
  return{dur,videoKbps,tooSmall:videoKbps<120,alreadySmall:files[0]!==undefined&&files[0].size<=targetMB*MB};
 },[mode,targetMB,metas,audioKbps,files]);
 const estimate=useMemo(()=>{
  if(mode!=="compress"||!files[0])return "";
  if(targetMB>0)return t(`预计输出约 ${targetMB} MB（两遍编码贴合目标）`,`Estimated output ≈ ${targetMB} MB (two-pass)`);
  const ratio=preset==="high"?0.55:preset==="balanced"?0.35:0.18;
  return t(`预计输出约 ${fmtMB(files[0].size*ratio)}（估算，实际以结果为准）`,`Estimated output ≈ ${fmtMB(files[0].size*ratio)} (rough estimate)`);
 },[mode,files,targetMB,preset,lang]);

 function applyScene(s:Scene){
  setScene(s);setOutputs([]);setError("");
  if(s==="wechat"){setMode("compress");setTargetMB(25);setResolution("720");setCanvas("");setAudioKbps(96)}
  if(s==="email"){setMode("compress");setTargetMB(10);setResolution("480");setCanvas("");setAudioKbps(64)}
  if(s==="douyin"||s==="kuaishou"){setMode("convert");setCanvas("1080:1920");setTargetMB(0)}
  if(s==="bilibili"){setMode("convert");setCanvas("1920:1080");setTargetMB(0)}
 }
 function videoFilters(extra:string[]=[]){
  const filters=[...extra];
  if(canvas){const[w,h]=canvas.split(":");filters.push(`scale=${w}:${h}:force_original_aspect_ratio=decrease`,`pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2`)}
  else if(resolution!=="source")filters.push(`scale=${SCALE[resolution]}`);
  if(fps>0)filters.push(`fps=${Math.max(1,Math.min(120,fps))}`);
  return filters;
 }
 const vcodec=codec==="h265"?"libx265":"libx264";
 const codecArgs=codec==="h265"?["-tag:v","hvc1"]:[];

 async function run(){
  if(!files.length||busy)return;
  if(mode==="merge"&&files.length<2){setError(t("合并至少需要 2 个视频","Merging needs at least 2 videos"));return}
  const runId=++generation.current;let running:any=null;const check=()=>{if(generation.current!==runId)throw Error("MEDIA_CANCELLED")};
  setBusy(true);setError("");setNotice("");setStage(workbenchCopy(lang,"preparingMedia"));setOutputs([]);setCompressionNotices({original:false,larger:false});setProgress(0);setEta(-1);startedAt.current=Date.now();
  const onProgress=(fileIndex:number,fileCount:number)=>({progress:p}:{progress:number})=>{
   if(generation.current!==runId)return;
   const overall=Math.max(0,Math.min(1,(fileIndex+Math.max(0,Math.min(1,p)))/fileCount));
   setProgress(overall);
   const elapsed=(Date.now()-startedAt.current)/1000;
   setEta(overall>0.03?elapsed*(1-overall)/overall:-1);
   setStage(`${fileIndex+1}/${fileCount} · ${Math.round(overall*100)}%`);
  };
  try{
   const [{FFmpeg},{fetchFile}]=await Promise.all([import("@ffmpeg/ffmpeg"),import("@ffmpeg/util")]);
   check();const out:ToolResultFile[]=[];let originalKept=false,largerTransformed=false;
   const loadCore=async(f:any)=>f.load({coreURL:new URL("/media/ffmpeg-0.12.10/ffmpeg-core.js",location.origin).href,wasmURL:new URL("/media/ffmpeg-0.12.10/ffmpeg-core.wasm",location.origin).href});
   const readOut=async(f:any,name:string,mime:string,label:string)=>{
    const data=await f.readFile(name),bytes=data instanceof Uint8Array?data:new TextEncoder().encode(String(data)),copy=new Uint8Array(bytes.length);copy.set(bytes);
    if(!copy.byteLength)throw new Error("EMPTY_VIDEO_OUTPUT");
    return{name:label,blob:new Blob([copy.buffer],{type:mime}),mime,size:copy.byteLength} as ToolResultFile;
   };
   if(mode==="merge"){
    const f=new FFmpeg();running=f;ff.current=f;f.on("progress",onProgress(0,1));await loadCore(f);check();
    const inputs:string[]=[];
    for(let i=0;i<files.length;i++){const ext=files[i].name.split(".").pop()||"mp4",name=`merge-${i}.${ext}`;await f.writeFile(name,await fetchFile(files[i]));inputs.push(name)}
    /* 统一缩放/帧率/采样率后 concat 滤镜重编码，不同来源也能拼 */
    const norm=inputs.map((_,i)=>`[${i}:v]scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30[v${i}];[${i}:a]aresample=44100[a${i}]`).join(";");
    const chain=inputs.map((_,i)=>`[v${i}][a${i}]`).join("");
    const args=[...inputs.flatMap(n=>["-i",n]),"-filter_complex",`${norm};${chain}concat=n=${inputs.length}:v=1:a=1[v][a]`,"-map","[v]","-map","[a]","-c:v",vcodec,...codecArgs,"-preset","veryfast","-crf","23","-c:a","aac","-b:a",`${audioKbps}k`,"-movflags","+faststart","merged.mp4"];
    let code=await f.exec(args);
    if(code!==0&&codec==="h265"){setNotice(t("当前浏览器不支持 H.265 编码，已自动改用 H.264","H.265 encoding is unavailable here; switched to H.264"));args[args.indexOf("libx265")]="libx264";code=await f.exec(args.filter(a=>a!=="hvc1"&&a!=="-tag:v"))}
    if(code!==0)throw new Error(`FFmpeg exited with code ${code}`);
    out.push(await readOut(f,"merged.mp4","video/mp4","merged-video.mp4"));
    f.terminate();if(ff.current===f)ff.current=null;
   }else for(let i=0;i<files.length;i++){
    check();const file=files[i],f=new FFmpeg();running=f;ff.current=f;
    f.on("progress",onProgress(i,files.length));
    await loadCore(f);check();
    const ext=file.name.split(".").pop()||"mp4",input=`input-${i}.${ext}`;await f.writeFile(input,await fetchFile(file));
    const stem=safeFilename(file.name.replace(/\.[^.]+$/,""),`video-${i+1}`),output=`output-${i}.mp4`;let name=`${stem}-processed.mp4`;
    const execOrThrow=async(args:string[])=>{
     let code=await f.exec(args);
     if(code!==0&&args.includes("libx265")){setNotice(t("当前浏览器不支持 H.265 编码，已自动改用 H.264","H.265 encoding is unavailable here; switched to H.264"));code=await f.exec(args.map(a=>a==="libx265"?"libx264":a).filter(a=>a!=="hvc1"&&a!=="-tag:v"))}
     if(code!==0)throw new Error(`FFmpeg exited with code ${code}`);
    };
    if(mode==="audio"){
     const o=`output-${i}.mp3`;await execOrThrow(["-i",input,"-vn","-c:a","libmp3lame","-b:a",`${audioKbps}k`,o]);
     out.push(await readOut(f,o,"audio/mpeg",`${stem}.mp3`));
    }else if(mode==="gif"){
     const filters=[`fps=${gifFps}`,`scale=${gifWidth}:-1:flags=lanczos`];
     const trimArgs=start>0||duration>0?["-ss",String(Math.max(0,start)),"-t",String(Math.max(.1,Math.min(duration||10,30)))]:[];
     await execOrThrow([...trimArgs,"-i",input,"-vf",`${filters.join(",")},split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse`,"-loop","0",`output-${i}.gif`]);
     out.push(await readOut(f,`output-${i}.gif`,"image/gif",`${stem}.gif`));
    }else if(mode==="reverse"||mode==="loop"||mode==="stop-motion"){
     /* 长尾收敛：原 VideoEffectsWorkbench 三模式并入工具箱，参数与旧单页一致 */
     let args:string[]=[];
     if(mode==="reverse"){const sp=Math.max(.5,Math.min(2,speed)),vf=sp===1?"reverse":`reverse,setpts=${(1/sp).toFixed(4)}*PTS`;args=reverseMute?["-i",input,"-vf",vf,"-an","-c:v",vcodec,...codecArgs,"-preset","veryfast","-crf","21","-movflags","+faststart",output]:["-i",input,"-vf",vf,"-filter:a",sp===1?"areverse":`areverse,atempo=${sp.toFixed(3)}`,"-c:v",vcodec,...codecArgs,"-preset","veryfast","-crf","21","-c:a","aac","-b:a",`${audioKbps}k`,"-movflags","+faststart",output];name=`${stem}-reverse.mp4`}
     if(mode==="loop"){const count=Math.max(2,Math.min(20,loops));args=["-stream_loop",String(count-1),"-i",input,"-c:v",vcodec,...codecArgs,"-preset","veryfast","-crf","21","-c:a","aac","-b:a",`${audioKbps}k`,"-movflags","+faststart",output];name=`${stem}-loop-${count}x.mp4`}
     if(mode==="stop-motion"){const interval=Math.max(.1,Math.min(5,frameInterval)),pfps=Math.max(2,Math.min(30,playbackFps));const sample=`fps=1/${interval},setpts=N*${interval}/TB`;args=boomerang?["-i",input,"-filter_complex",`[0:v]${sample},split[v1][v2];[v2]reverse[v2r];[v1][v2r]concat=n=2:v=1:a=0[v]`,"-map","[v]","-an","-r",String(pfps),"-c:v",vcodec,...codecArgs,"-preset","veryfast","-crf","21","-pix_fmt","yuv420p","-movflags","+faststart",output]:["-i",input,"-vf",sample,"-an","-r",String(pfps),"-c:v",vcodec,...codecArgs,"-preset","veryfast","-crf","21","-pix_fmt","yuv420p","-movflags","+faststart",output];name=`${stem}-stop-motion.mp4`}
     if(mode!=="stop-motion")args.splice(args.length-1,0,...PRESERVE_VIDEO_FRAME_TIMING);
     await execOrThrow(args);
     out.push(await readOut(f,output,"video/mp4",name));
    }else if(mode==="compress"&&targetMB>0&&metas[i]){
     /* 目标大小：算码率 → 两遍编码 → 超标自动降码率迭代一次 */
     name=`${stem}-${targetMB}mb.mp4`;
     let videoKbps=Math.max(80,Math.floor(targetMB*8*1024*0.97/metas[i].duration-audioKbps));
     const filters=videoFilters();
     for(let attempt=0;attempt<2;attempt++){
      const common=[...(filters.length?["-vf",filters.join(",")]:[]),"-c:v",vcodec,...codecArgs,"-preset","veryfast","-b:v",`${videoKbps}k`,"-maxrate",`${Math.round(videoKbps*1.2)}k`,"-bufsize",`${videoKbps*2}k`];
      await execOrThrow(["-i",input,...common,"-pass","1","-passlogfile",`pass-${i}`,"-an","-f","null","/dev/null"]);
      check();
      await execOrThrow(["-i",input,...common,"-pass","2","-passlogfile",`pass-${i}`,"-c:a","aac","-b:a",`${audioKbps}k`,"-movflags","+faststart",output]);
      const result=await readOut(f,output,"video/mp4",name);
      if(result.size<=targetMB*MB*1.02||attempt===1){out.push(result);if(result.size>targetMB*MB*1.02)setNotice(t(`已尽力贴合，实际 ${fmtMB(result.size)}，略高于目标 ${targetMB} MB`,`Closest achievable size is ${fmtMB(result.size)}, slightly above ${targetMB} MB`));break}
      videoKbps=Math.max(60,Math.floor(videoKbps*targetMB*MB/result.size*0.97));
      setStage(t("超出目标，自动降低码率重试…","Above target; retrying at a lower bitrate…"));
     }
    }else{
     let args:string[]=[];
     if(mode==="compress"){const filters=videoFilters();args=["-i",input,...(filters.length?["-vf",filters.join(",")]:[]),"-c:v",vcodec,...codecArgs,"-preset","veryfast","-crf",String(CRF[preset]),"-c:a","aac","-b:a",`${audioKbps}k`,output];name=`${stem}-compressed.mp4`}
     if(mode==="trim"){const filters=videoFilters();args=["-ss",String(Math.max(0,start)),"-i",input,"-t",String(Math.max(.05,duration)),...(filters.length?["-vf",filters.join(",")]:[]),"-c:v",vcodec,...codecArgs,"-preset","veryfast","-c:a","aac","-b:a",`${audioKbps}k`,output];name=`${stem}-trimmed.mp4`}
     if(mode==="mute"){const filters=videoFilters();args=["-i",input,...(filters.length?["-vf",filters.join(",")]:[]),"-an","-c:v",vcodec,...codecArgs,"-preset","veryfast",output];name=`${stem}-muted.mp4`}
     if(mode==="convert"){const filters=videoFilters();args=["-i",input,...(filters.length?["-vf",filters.join(",")]:[]),"-c:v",vcodec,...codecArgs,"-preset","veryfast","-crf","24","-c:a","aac","-b:a",`${audioKbps}k`,"-movflags","+faststart",output];name=canvas?`${stem}-${canvas.replace(":","x")}.mp4`:`${stem}.mp4`}
     if(mode==="rotate"){const rot=rotation==="90"?"transpose=1":rotation==="270"?"transpose=2":"hflip,vflip";const filters=videoFilters([rot]);args=["-i",input,"-map","0:v:0","-map","0:a?","-vf",filters.join(","),"-c:v",vcodec,...codecArgs,"-preset","veryfast","-crf","20","-pix_fmt","yuv420p","-c:a","aac","-b:a",`${audioKbps}k`,"-movflags","+faststart",output];name=`${stem}-rotate-${rotation}.mp4`}
     if(mode==="speed"){const s=Math.max(.5,Math.min(2,speed)),filters=videoFilters([`setpts=${(1/s).toFixed(4)}*PTS`]);args=["-i",input,"-vf",filters.join(","),"-filter:a",`atempo=${s.toFixed(3)}`,"-c:v",vcodec,...codecArgs,"-preset","veryfast","-c:a","aac","-b:a",`${audioKbps}k`,output];name=`${stem}-${s}x.mp4`}
     if(fps<=0)args.splice(args.length-1,0,...PRESERVE_VIDEO_FRAME_TIMING);
     await execOrThrow(args);
     const result=await readOut(f,output,"video/mp4",name);
     if(mode==="compress"){
      const delivery=chooseCompressionDelivery(file.size,result.size,resolution!=="source"||fps>0||!!canvas);
      if(delivery==="original"){originalKept=true;out.push({name:file.name,blob:file,mime:file.type||"application/octet-stream",size:file.size})}
      else{if(delivery==="larger-transformed")largerTransformed=true;out.push(result)}
     }else out.push(result);
    }
    try{await f.deleteFile(input)}catch{}f.terminate();if(ff.current===f)ff.current=null;
   }
   check();setOutputs(out);setCompressionNotices({original:originalKept,larger:largerTransformed});setProgress(1);setEta(0);setStage(plainText(lang,"ready"));
  }catch(e){try{running?.terminate()}catch{}if(generation.current===runId){ff.current=null;setStage("");setProgress(-1);setError(plainText(lang,"fileError"))}}finally{if(generation.current===runId)setBusy(false)}
 }
 function cancel(){generation.current++;try{ff.current?.terminate()}catch{}ff.current=null;setBusy(false);setProgress(-1);setStage(t("已取消处理","Cancelled"))}
 async function addRemote(file:File){
  try{
   const toolSlug=toolSlugFromPathname(location.pathname);
   if(!toolSlug)throw new ToolAccessError("INVALID_TOOL_USE");
   await claimToolStart(toolSlug,1);
   setFiles(v=>[...v,file].slice(0,10));setOutputs([]);setError("");
  }catch(e){setError(toolAccessMessage(lang,e instanceof ToolAccessError?e.code:"TOOL_ACCESS_UNAVAILABLE"))}
 }
 const modes:[Mode,string][]=[["compress",t("压缩","Compress")],["trim",t("截取","Trim")],["audio",t("提取 MP3","Extract MP3")],["mute",t("静音","Mute")],["convert",t("转 MP4","Convert MP4")],["rotate",t("旋转","Rotate")],["speed",t("变速","Speed")],["gif",t("转 GIF","Make GIF")],["merge",t("合并拼接","Merge clips")],["reverse",t("倒放","Reverse")],["loop",t("循环","Loop")],["stop-motion",t("定格","Stop motion")]];
 const scenes:[Scene,string][]=[["wechat",t("发微信 ≤25MB","WeChat ≤25MB")],["email",t("发邮箱 ≤10MB","Email ≤10MB")],["douyin",t("抖音 1080×1920","Douyin 1080×1920")],["kuaishou",t("快手 1080×1920","Kuaishou 1080×1920")],["bilibili",t("B站 1920×1080","Bilibili 1920×1080")]];
 const selectCls="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2";
 return <div data-video-toolkit data-hydrated={hydrated ? "true" : "false"} className={styles.split}>
  <div className="space-y-3">
  <p className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] p-3 text-sm text-[var(--lx-muted)]">
   {t("在你的浏览器里本地处理，视频不上传。","Processed locally in your browser; videos are never uploaded.")}
   <br/>{t("支持 MP4、MOV、MKV、WebM、AVI、WMV、FLV、M4V、3GP 等常见格式，单文件最大 500MB，最多 10 个。","Supports MP4, MOV, MKV, WebM, AVI, WMV, FLV, M4V, 3GP and more. Up to 500MB each, 10 files.")}
  </p>
  <VideoLongtailQuota/>
  <FileDropzone accept="video/*,audio/*" multiple maxFiles={10} maxSizeMB={500} files={files} onChange={f=>{setFiles(f);setOutputs([]);setError("")}} disabled={busy||!hydrated} kind="media"/>
  <RemoteMediaImporter acceptKind="video" onImported={addRemote} disabled={busy||!hydrated}/>
  {files.length>0&&<ul className="space-y-1 text-sm text-[var(--lx-muted)]">{files.map((f,i)=><li key={i}>{f.name} · {fmtMB(f.size)}{metas[i]?` · ${fmtTime(metas[i]!.duration)}${metas[i]!.width?` · ${metas[i]!.width}×${metas[i]!.height}`:""}`:""}</li>)}</ul>}
  {memoryRisk&&<p role="alert" className="rounded-xl border border-[var(--lx-danger)] p-3 text-sm text-[var(--lx-danger)]">{t("文件较大，浏览器内存可能不够。建议先截取片段、降低分辨率，或分批处理；处理中请勿关闭页面。","These files are large and may exceed browser memory. Trim first, lower the resolution, or process in batches. Keep this page open.")}</p>}
  </div><div className={`${styles.settings} space-y-4`}>
  {<div className="flex flex-wrap gap-2">{modes.map(([v,n])=><button type="button" key={v} disabled={busy||!hydrated} aria-pressed={mode===v} onClick={()=>{setMode(v);setScene("");setOutputs([]);setError("")}} className={`rounded-full border px-4 py-2 text-sm ${mode===v?"border-[var(--lx-line-strong)] bg-[var(--lx-ink)] text-[var(--lx-bg)]":"border-[var(--lx-line)] bg-[var(--lx-panel)] text-[var(--lx-muted)]"}`}>{n}</button>)}</div>}
  <div>
   <p className="mb-2 text-sm text-[var(--lx-muted)]">{t("场景预设，一键套用","Scene presets")}</p>
   <div className="flex flex-wrap gap-2">{scenes.map(([v,n])=><button type="button" key={v} disabled={busy} aria-pressed={scene===v} onClick={()=>applyScene(v)} className={`rounded-full border px-3 py-1.5 text-sm ${scene===v?"border-[var(--lx-line-strong)] bg-[var(--lx-ink)] text-[var(--lx-bg)]":"border-[var(--lx-line)] bg-[var(--lx-panel)] text-[var(--lx-muted)]"}`}>{n}</button>)}
   <a href="/tools/audio-transcription" className="rounded-full border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-1.5 text-sm text-[var(--lx-muted)]">{t("提取音频转文字 →","Audio to text →")}</a></div>
  </div>
  {mode==="compress"&&<>
   <div className="flex flex-wrap gap-2">{[[0,t("按画质压缩","By quality")],[25,t("压到 25MB","Fit 25MB")],[10,t("压到 10MB","Fit 10MB")]].map(([v,n])=><button type="button" key={String(v)} disabled={busy} aria-pressed={targetMB===v} onClick={()=>setTargetMB(Number(v))} className={`rounded-full border px-3 py-1.5 text-sm ${targetMB===v?"border-[var(--lx-line-strong)] bg-[var(--lx-ink)] text-[var(--lx-bg)]":"border-[var(--lx-line)] bg-[var(--lx-panel)] text-[var(--lx-muted)]"}`}>{n}</button>)}</div>
   {targetMB>0
    ?<label className="block text-sm text-[var(--lx-muted)]">{t("目标大小（MB）","Target size (MB)")}<EditableNumberInput type="number" min={1} max={500} step={1} disabled={busy} value={targetMB} onChange={e=>setTargetMB(Math.max(1,Number(e.target.value)||1))} className={selectCls}/></label>
    :<label className="block text-sm text-[var(--lx-muted)]">{t("压缩强度","Compression")}<select value={preset} onChange={e=>setPreset(e.target.value as CompressPreset)} className={selectCls}><option value="high">{t("高清","High quality")}</option><option value="balanced">{t("均衡","Balanced")}</option><option value="small">{t("更小体积","Smaller file")}</option></select></label>}
   {targetPlan&&<p role="status" className="text-sm text-[var(--lx-muted)]">
    {targetPlan.alreadySmall?t(`原文件已小于 ${targetMB} MB，无需压缩，可直接发送。`,`Already under ${targetMB} MB; no compression needed.`)
     :targetPlan.tooSmall?t(`时长 ${fmtTime(targetPlan.dur)} 压到 ${targetMB} MB 画质会很差，建议先截取片段或放宽目标。`,`Fitting ${fmtTime(targetPlan.dur)} into ${targetMB} MB will look poor. Trim first or raise the target.`)
     :t(`将按约 ${targetPlan.videoKbps} kbps 视频码率两遍编码，贴合 ${targetMB} MB。`,`Two-pass encoding at ≈${targetPlan.videoKbps} kbps video bitrate to fit ${targetMB} MB.`)}
   </p>}
   {estimate&&<p className="text-sm text-[var(--lx-faint)]">{estimate}</p>}
  </>}
  {(mode==="trim"||mode==="gif")&&<>
   {files.length>1&&<p className="text-sm text-[var(--lx-muted)]">{t("预览第一段视频；所选时段会用于每个文件。","Previewing the first video. The selected time range applies to every file.")}</p>}
   {files[0]&&<MediaTrimPreview file={files[0]} start={start} duration={duration} disabled={busy} lang={lang} onChange={(next,length)=>{setStart(next);setDuration(length);setOutputs([])}}/>}
   <details className="rounded-xl border border-[var(--lx-line)] p-3"><summary className="cursor-pointer text-sm">{t("精确时间（可选）","Precise times (optional)")}</summary><div className="grid gap-3 sm:grid-cols-2"><label className="text-sm text-[var(--lx-muted)]">{t("开始秒数","Start second")}<EditableNumberInput type="number" min={0} step={.05} disabled={busy} value={start} onChange={e=>{setStart(Math.max(0,Number(e.target.value)));setOutputs([])}} className={selectCls}/></label><label className="text-sm text-[var(--lx-muted)]">{t("截取时长（秒）","Duration")}<EditableNumberInput type="number" min={.05} step={.05} disabled={busy} value={duration} onChange={e=>{setDuration(Math.max(.05,Number(e.target.value)));setOutputs([])}} className={selectCls}/></label></div></details>
  </>}
  {mode==="gif"&&<div className="grid gap-3 sm:grid-cols-2">
   <label className="text-sm text-[var(--lx-muted)]">{t("GIF 流畅度","GIF frame rate")}<select value={gifFps} onChange={e=>setGifFps(Number(e.target.value))} className={selectCls}>{[8,10,12,15,20].map(v=><option key={v} value={v}>{v} FPS</option>)}</select></label>
   <label className="text-sm text-[var(--lx-muted)]">{t("GIF 宽度","GIF width")}<select value={gifWidth} onChange={e=>setGifWidth(Number(e.target.value))} className={selectCls}>{[320,480,640,800].map(v=><option key={v} value={v}>{v}px</option>)}</select></label>
   <p className="text-sm text-[var(--lx-faint)] sm:col-span-2">{t("GIF 最长取 30 秒，片段越短文件越小。","GIF uses at most 30 seconds; shorter clips stay smaller.")}</p>
  </div>}
  {mode==="merge"&&<p className="text-sm text-[var(--lx-muted)]">{t("按添加顺序拼接，统一为 1280×720、30 FPS 后合并，不同来源也能拼。至少 2 个视频。","Clips are joined in order, normalized to 1280×720 at 30 FPS. At least 2 videos.")}</p>}
  {mode==="reverse"&&<div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm text-[var(--lx-muted)]">{t("倒放速度","Reverse speed")} {speed.toFixed(2)}×<input className="mt-2 w-full" type="range" min={.5} max={2} step={.05} value={speed} onChange={e=>setSpeed(Number(e.target.value))}/></label><label className="mt-6 flex items-center gap-2 text-sm"><input type="checkbox" checked={reverseMute} onChange={e=>setReverseMute(e.target.checked)}/>{t("静音输出","Mute output")}</label></div>}
  {mode==="loop"&&<label className="block text-sm text-[var(--lx-muted)]">{t("循环次数（2–20 次）","Loop count (2–20)")}<EditableNumberInput type="number" min={2} max={20} value={loops} onChange={e=>setLoops(Number(e.target.value))} className={selectCls}/></label>}
  {mode==="stop-motion"&&<div className="grid gap-3 sm:grid-cols-3"><label className="text-sm text-[var(--lx-muted)]">{t("每隔多少秒取一帧","Take one frame every")}<select value={frameInterval} onChange={e=>setFrameInterval(Number(e.target.value))} className={selectCls}>{[.2,.4,.6,.8,1,1.5,2,3].map(v=><option key={v} value={v}>{v} {t("秒","sec")}</option>)}</select></label><label className="text-sm text-[var(--lx-muted)]">{t("播放帧率","Playback rate")}<select value={playbackFps} onChange={e=>setPlaybackFps(Number(e.target.value))} className={selectCls}>{[6,8,10,12,15,20,24].map(v=><option key={v} value={v}>{v} fps</option>)}</select></label><label className="mt-7 flex items-center gap-2 text-sm"><input type="checkbox" checked={boomerang} onChange={e=>setBoomerang(e.target.checked)}/>{t("加上倒放，做成往返效果","Add a reverse pass (boomerang)")}</label></div>}
  {mode==="stop-motion"&&<div className="space-y-2">
   <div className="flex flex-wrap gap-2">{([[t("乐高/手办动画","Toy animation"),.4,12],[t("手绘逐帧","Hand-drawn frames"),.2,8],[t("云朵延时","Cloud timelapse"),2,15],[t("美食快闪","Food flash"),.6,20]] as [string,number,number][]).map(([label,iv,pf])=><button key={label} type="button" onClick={()=>{setFrameInterval(iv);setPlaybackFps(pf)}} className="rounded-full border px-3 py-1.5 text-sm">{label}</button>)}</div>
   {metas[0]&&<p className="text-sm text-[var(--lx-muted)]">{t(`预计抽取约 ${Math.max(1,Math.floor(metas[0].duration/frameInterval))} 帧，成片约 ${fmtTime(Math.max(1,Math.floor(metas[0].duration/frameInterval))/playbackFps*(boomerang?2:1))}（无声）。帧数太少会跳帧，太密就不像定格了。`,`About ${Math.max(1,Math.floor(metas[0].duration/frameInterval))} frames, roughly ${fmtTime(Math.max(1,Math.floor(metas[0].duration/frameInterval))/playbackFps*(boomerang?2:1))} of silent video. Too few frames looks jumpy; too many stops looking like stop motion.`)}</p>}
   <p className="text-sm text-[var(--lx-faint)]">{t("小技巧：固定机位、光线不变，定格效果最好；想发抖音/小红书，先在压缩里套竖屏预设再做定格。","Tip: a fixed camera and steady light give the best stop-motion look. For vertical feeds, apply a portrait preset under Compress first.")}</p>
  </div>}
  {mode==="rotate"&&<label className="block text-sm text-[var(--lx-muted)]">{t("旋转角度","Rotation")}<select value={rotation} onChange={e=>setRotation(e.target.value as any)} className={selectCls}><option value="90">{t("顺时针 90°","90° clockwise")}</option><option value="180">{t("旋转 180°","180°")}</option><option value="270">{t("逆时针 90°","90° counterclockwise")}</option></select></label>}
  {mode==="speed"&&<label className="block text-sm text-[var(--lx-muted)]">{t("播放速度","Playback speed")} {speed.toFixed(2)}×<input className="mt-2 w-full" type="range" min={.5} max={2} step={.05} value={speed} onChange={e=>setSpeed(Number(e.target.value))}/></label>}
  {mode!=="audio"&&mode!=="gif"&&mode!=="merge"&&mode!=="reverse"&&mode!=="loop"&&mode!=="stop-motion"&&<div className="grid gap-3 sm:grid-cols-2"><label className="text-sm text-[var(--lx-muted)]">{t("输出分辨率","Output resolution")}<select value={canvas||resolution} onChange={e=>{const v=e.target.value;if(v.includes(":")){setCanvas(v)}else{setCanvas("");setResolution(v as Resolution)}}} className={selectCls}><option value="source">{t("保持原尺寸","Keep source")}</option><option value="1080">1080p</option><option value="720">720p</option><option value="480">480p</option><option value="1080:1920">{t("竖屏 1080×1920","Portrait 1080×1920")}</option><option value="1920:1080">{t("横屏 1920×1080","Landscape 1920×1080")}</option><option value="1080:1080">{t("方形 1080×1080","Square 1080×1080")}</option></select></label><label className="text-sm text-[var(--lx-muted)]">{t("画面流畅度","Frame rate")}<select disabled={busy} value={fps} onChange={e=>{setFps(Number(e.target.value));setOutputs([])}} className={selectCls}><option value={0}>{t("保持原样","Keep original")}</option>{[24,25,30,50,60].map(value=><option key={value} value={value}>{value} FPS</option>)}</select></label></div>}
  {mode!=="gif"&&<div className="grid gap-3 sm:grid-cols-2">
   <label className="text-sm text-[var(--lx-muted)]">{t("视频编码","Video codec")}<select value={codec} onChange={e=>setCodec(e.target.value as Codec)} className={selectCls}><option value="h264">{t("H.264（兼容最好）","H.264 (most compatible)")}</option><option value="h265">{t("H.265（更小，老设备可能播不了）","H.265 (smaller, older devices may not play)")}</option></select></label>
   <label className="text-sm text-[var(--lx-muted)]">{t("音频清晰度","Audio bitrate")}<select value={audioKbps} onChange={e=>setAudioKbps(Number(e.target.value))} className={selectCls}>{[64,96,128,192,256].map(v=><option key={v} value={v}>{v} kbps</option>)}</select></label>
  </div>}
  <div className="flex gap-3"><button disabled={!files.length||busy} onClick={run} className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm font-medium text-[var(--lx-bg)] disabled:opacity-40">{busy?plainText(lang,"working"):t("开始处理","Start processing")}</button>{busy&&<button onClick={cancel} className="rounded-xl border border-[var(--lx-danger)] px-5 py-2.5 text-sm text-[var(--lx-danger)]">{t("取消","Cancel")}</button>}</div>
  {busy&&progress>=0&&<div>
   <div className="h-2 overflow-hidden rounded-full bg-[var(--lx-soft)]" role="progressbar" aria-valuenow={Math.round(progress*100)} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-[var(--lx-ink)] transition-all" style={{width:`${Math.round(progress*100)}%`}}/></div>
   <p className="mt-1 text-sm text-[var(--lx-faint)]">{stage}{eta>0?` · ${t(`预计还需 ${fmtTime(eta)}`,`about ${fmtTime(eta)} left`)}`:""} · {t("请勿关闭页面","Keep this page open")}</p>
  </div>}
  {stage&&!busy&&!outputs.length&&<p className="text-sm text-[var(--lx-faint)]">{stage}</p>}
  {notice&&<p role="status" className="text-sm text-[var(--lx-muted)]">{notice}</p>}
  {error&&<p role="alert" className="rounded-xl border border-[var(--lx-danger)] p-4 text-sm text-[var(--lx-danger)]">{plainMessage(lang,error)}</p>}
  {outputs.length>0&&compressionNotices.original&&<p role="status" className="text-sm text-[var(--lx-muted)]">{t("压缩后体积没有变小，已保留原文件","The encoded file was not smaller; the original file is provided instead.")}</p>}
  {outputs.length>0&&compressionNotices.larger&&<p role="status" className="text-sm text-[var(--lx-muted)]">{t("已按指定尺寸或帧率导出，但文件体积比原文件大","The requested size or frame rate was applied, but the resulting file is larger.")}</p>}
  {outputs.length>0&&<ResultPanel files={outputs} messageZh={plainText(lang,"ready")} messageEn={plainText(lang,"ready")}/>}
  {outputs.length>0&&mode==="audio"&&<p className="text-sm"><a className="underline" href="/tools/audio-transcription">{t("把这段音频转成文字 →","Transcribe this audio →")}</a></p>}
 </div></div>
}
