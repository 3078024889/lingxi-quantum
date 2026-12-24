import {isLikelyVideoMediaFile,safeMediaExtension} from "@/lib/tools/autonomous/media-type";
import {createFfmpegRuntime} from "@/lib/tools/media/runtime";
import {fetchFile} from "@ffmpeg/util";

export type LocalSegment={start:number;end:number;text:string;speaker?:number};
export type LocalTranscript={text:string;segments:LocalSegment[];durationSeconds:number;model:string;backend:string};
export type TranscribeTier="fast"|"accurate";
export type TranscribeStage="decode"|"model"|"transcribe"|"done";
export type TranscribeProgress={ratio:number;stage:TranscribeStage;message:string;etaSeconds?:number};
export type TranscribeOptions={
 tier?:TranscribeTier;
 signal?:AbortSignal;
 onPartial?:(segments:LocalSegment[])=>void;
 diarize?:boolean;
};

/** Errors carry a machine code so the UI can tell the user the real reason
 *  instead of the old misleading "换一个较小的文件". */
export class TranscribeError extends Error{
 code:string;
 constructor(code:string,detail?:string){super(detail?`${code}:${detail}`:code);this.code=code}
}

const MODELS:Record<TranscribeTier,{id:string;label:string;approxMB:number;local:boolean}>={
 // Shipped with the site under /models (44MB q8) — no third-party download.
 fast:{id:"onnx-community/whisper-tiny",label:"快速",approxMB:44,local:true},
 // Fetched once from the model CDN, then kept in the browser cache.
 accurate:{id:"onnx-community/whisper-base",label:"准确",approxMB:145,local:false},
};

const pipes=new Map<string,any>();

function throwIfAborted(signal?:AbortSignal){
 if(signal?.aborted)throw new TranscribeError("CANCELLED");
}

async function decodeWithAudioContext(file:File){
 const Ctor=window.AudioContext||(window as any).webkitAudioContext;
 if(!Ctor)throw new TranscribeError("DECODE_UNSUPPORTED");
 const ctx=new Ctor();
 try{
  const buf=await ctx.decodeAudioData(await file.arrayBuffer());
  const offline=new OfflineAudioContext(1,Math.ceil(buf.duration*16000),16000);
  const src=offline.createBufferSource();src.buffer=buf;src.connect(offline.destination);src.start();
  const rendered=await offline.startRendering();
  return new Float32Array(rendered.getChannelData(0));
 }finally{await ctx.close().catch(()=>{})}
}

async function extractWithFfmpeg(file:File){
 const ffmpeg=await createFfmpegRuntime();
 try{
  const ext=safeMediaExtension(file.name),input=`input.${ext}`,output="audio.wav";
  await ffmpeg.writeFile(input,await fetchFile(file));
  const code=await ffmpeg.exec(["-i",input,"-vn","-ac","1","-ar","16000","-f","wav",output]);
  if(code!==0)throw new TranscribeError("DECODE_FAILED",`ffmpeg ${code}`);
  const data=await ffmpeg.readFile(output);
  const bytes=data instanceof Uint8Array?data:new TextEncoder().encode(String(data));
  const copy=new Uint8Array(bytes.byteLength);copy.set(bytes);
  return await decodeWithAudioContext(new File([copy.buffer],"audio.wav",{type:"audio/wav"}));
 }finally{try{ffmpeg.terminate()}catch{}}
}

async function decodeAudio(file:File):Promise<Float32Array>{
 try{return await decodeWithAudioContext(file)}
 catch(e){
  // Browsers refuse some containers/codecs (mkv, opus-in-ogg, odd mp3s).
  // FFmpeg-in-browser is the reliable fallback for audio too, not just video.
  try{return await extractWithFfmpeg(file)}
  catch{throw new TranscribeError("DECODE_FAILED",e instanceof Error?e.message:String(e))}
 }
}

export async function localMediaDuration(file:File){
 return new Promise<number>((resolve,reject)=>{
  const el=document.createElement(isLikelyVideoMediaFile(file)?"video":"audio");
  const url=URL.createObjectURL(file);
  let settled=false;
  const timer=setTimeout(()=>finish(undefined,new Error("MEDIA_METADATA_TIMEOUT")),15000);
  function finish(value?:number,err?:Error){
   if(settled)return;
   settled=true;clearTimeout(timer);
   el.onloadedmetadata=null;el.onerror=null;
   try{el.pause();el.removeAttribute("src");el.load()}catch{}
   URL.revokeObjectURL(url);
   if(err)reject(err);else resolve(value??0);
  }
  el.preload="metadata";
  el.onloadedmetadata=()=>{
   const duration=Number(el.duration);
   if(!Number.isFinite(duration)||duration<=0)finish(undefined,new Error("MEDIA_DURATION_INVALID"));
   else finish(duration);
  };
  el.onerror=()=>finish(undefined,new Error("MEDIA_METADATA_FAILED"));
  el.src=url;
 });
}

async function webgpuUsable():Promise<boolean>{
 try{
  const gpu=(navigator as any).gpu;
  if(!gpu?.requestAdapter)return false;
  // navigator.gpu existing is not enough: many laptops expose it but return
  // no adapter, and the old code then burned minutes failing before retry.
  const adapter=await Promise.race([
   gpu.requestAdapter(),
   new Promise<null>(r=>setTimeout(()=>r(null),3000)),
  ]);
  return Boolean(adapter);
 }catch{return false}
}

async function pipelineFor(tier:TranscribeTier,device:"webgpu"|"wasm",onModel:(ratio:number,mb:number)=>void){
 const key=`${tier}:${device}`;
 if(pipes.has(key))return pipes.get(key);
 const mod:any=await import("@huggingface/transformers");
 mod.env.allowLocalModels=true;
 mod.env.allowRemoteModels=true;
 mod.env.localModelPath="/models/";
 mod.env.useBrowserCache=true;
 const wasm=mod.env.backends?.onnx?.wasm;
 if(wasm){
  // Single-threaded WASM was a core reason a 37s clip took ~2 minutes.
  // Multi-threading needs cross-origin isolation (COOP/COEP headers);
  // use it when the page has it, stay correct when it does not.
  const isolated=typeof crossOriginIsolated!=="undefined"&&crossOriginIsolated;
  wasm.numThreads=isolated?Math.min(4,navigator.hardwareConcurrency||2):1;
  wasm.wasmPaths={
   mjs:"/runtime/food-onnx/ort-wasm-simd-threaded.asyncify.mjs",
   wasm:"/runtime/food-onnx/ort-wasm-simd-threaded.asyncify.wasm",
  };
 }
 const loaded=new Map<string,number>();
 const pipe=await mod.pipeline("automatic-speech-recognition",MODELS[tier].id,{
  device,dtype:"q8",
  progress_callback:(x:any)=>{
   if(x?.status==="progress"&&x.file){
    loaded.set(x.file,Number(x.loaded)||0);
    const mb=[...loaded.values()].reduce((a,b)=>a+b,0)/1048576;
    onModel(Math.min(1,mb/MODELS[tier].approxMB),mb);
   }
  },
 });
 pipes.set(key,pipe);
 return pipe;
}

function windowRms(pcm:Float32Array,from:number,to:number){
 let sum=0;const step=Math.max(1,Math.floor((to-from)/4000));
 let n=0;
 for(let i=from;i<to;i+=step){sum+=pcm[i]*pcm[i];n++}
 return n?Math.sqrt(sum/n):0;
}

function normalize(pcm:Float32Array){
 let peak=0;
 for(let i=0;i<pcm.length;i+=7)peak=Math.max(peak,Math.abs(pcm[i]));
 if(peak>0.01&&peak<0.5){
  const gain=Math.min(4,0.9/peak);
  for(let i=0;i<pcm.length;i++)pcm[i]*=gain;
 }
 return pcm;
}

/** Lightweight two-speaker guess from pause + voice brightness (spectral
 *  centroid proxy). Approximate by design; the UI labels it as such and
 *  lets the user rename speakers. Not a substitute for real diarization. */
function diarize(segments:LocalSegment[],pcm:Float32Array){
 if(segments.length<4)return segments;
 const feats=segments.map(s=>{
  const from=Math.floor(s.start*16000),to=Math.min(pcm.length,Math.floor(s.end*16000));
  let crossings=0,energy=0;
  for(let i=from+1;i<to;i+=3){if((pcm[i]>=0)!==(pcm[i-3]>=0))crossings++;energy+=Math.abs(pcm[i])}
  const seconds=Math.max(.1,(to-from)/16000);
  return crossings/seconds/1000+Math.min(2,energy/Math.max(1,(to-from)/3)*4);
 });
 let c0=Math.min(...feats),c1=Math.max(...feats);
 if(c1-c0<.35)return segments; // voices too alike — do not invent speakers
 let assign=feats.map(()=>0);
 for(let iter=0;iter<12;iter++){
  assign=feats.map(f=>Math.abs(f-c0)<=Math.abs(f-c1)?0:1);
  const mean=(k:number)=>{const rows=feats.filter((_,i)=>assign[i]===k);return rows.length?rows.reduce((a,b)=>a+b,0)/rows.length:(k?c1:c0)};
  c0=mean(0);c1=mean(1);
 }
 const counts=[assign.filter(a=>a===0).length,assign.filter(a=>a===1).length];
 if(Math.min(...counts)<2)return segments;
 return segments.map((s,i)=>({...s,speaker:assign[i]+1}));
}

export async function transcribeLocal(
 file:File,
 onProgress?:(p:number,msg:string)=>void,
 sourceLanguage="auto",
 options:TranscribeOptions={},
):Promise<LocalTranscript>{
 const tier=options.tier??"fast";
 const emit=(ratio:number,stage:TranscribeStage,message:string,etaSeconds?:number)=>{
  onProgress?.(Math.max(0,Math.min(1,ratio)),message);
  (options as any).onStage?.({ratio,stage,message,etaSeconds} satisfies TranscribeProgress);
 };
 throwIfAborted(options.signal);
 emit(.02,"decode","正在读取音频…");
 const pcm=normalize(await decodeAudio(file));
 const duration=pcm.length/16000;
 if(!pcm.some(v=>Number.isFinite(v)&&Math.abs(v)>1e-6))throw new TranscribeError("TRANSCRIPT_EMPTY");
 if(duration>3*3600)throw new TranscribeError("TOO_LONG","超过 3 小时，请分段上传");

 const devices:(("webgpu"|"wasm"))[]=(await webgpuUsable())?["webgpu","wasm"]:["wasm"];
 let lastError:unknown=null;
 for(const device of devices){
  try{
   emit(.06,"model",tier==="fast"?"正在准备语音模型（首次需下载约 44MB，之后秒开）…":"正在准备高精度模型（首次需下载约 145MB，之后秒开）…");
   const pipe=await pipelineFor(tier,device,(r,mb)=>{
    emit(.06+.24*r,"model",`正在下载语音模型 ${mb.toFixed(0)}/${MODELS[tier].approxMB}MB（仅首次，之后使用缓存）…`);
   });
   throwIfAborted(options.signal);

   // Manual 30s windows (5s overlap): real per-window progress, cancel
   // between windows, partial results, silent windows skipped. The old
   // single pipe() call reported nothing between 45% and done/failure.
   const WIN=30*16000,HOP=25*16000;
   const windows=Math.max(1,Math.ceil(pcm.length/HOP));
   const segments:LocalSegment[]=[];
   const started=Date.now();
   for(let w=0;w<windows;w++){
    throwIfAborted(options.signal);
    const from=w*HOP,to=Math.min(pcm.length,from+WIN);
    const doneRatio=.3+.68*(w/windows);
    const elapsed=(Date.now()-started)/1000;
    const eta=w>0?Math.round(elapsed/w*(windows-w)):undefined;
    emit(doneRatio,"transcribe",`正在转写 ${Math.min(duration,from/16000).toFixed(0)}/${duration.toFixed(0)} 秒…`,eta);
    if(windowRms(pcm,from,to)<0.002)continue; // silence: nothing to hear
    const result:any=await pipe(pcm.slice(from,to),{
     return_timestamps:true,task:"transcribe",
     ...(sourceLanguage==="auto"?{}:{language:sourceLanguage}),
    });
    const offset=from/16000;
    const chunks=Array.isArray(result?.chunks)?result.chunks:[];
    const rows:LocalSegment[]=chunks.flatMap((chunk:any,index:number)=>{
     const text=String(chunk?.text||"").trim();
     const start=offset+Number(chunk?.timestamp?.[0]??0);
     if(!text||!Number.isFinite(start)||start<0||start>=duration)return [];
     // Drop the overlapped head of later windows to avoid duplicated lines.
     if(w>0&&start<offset+2.5)return [];
     const candidateEnd=offset+Number(chunk?.timestamp?.[1]??chunks[index+1]?.timestamp?.[0]??(to/16000-offset));
     const end=Number.isFinite(candidateEnd)&&candidateEnd>start?Math.min(candidateEnd,duration):Math.min(to/16000,duration);
     return [{start,end,text}];
    });
    if(!rows.length&&String(result?.text||"").trim()&&w===0){
     segments.push({start:0,end:Math.min(duration,30),text:String(result.text).trim()});
    }else segments.push(...rows);
    segments.sort((a,b)=>a.start-b.start);
    options.onPartial?.([...segments]);
   }
   const finalSegments=options.diarize?diarize(segments,pcm):segments;
   const text=finalSegments.map(s=>s.text.trim()).filter(Boolean).join(" ");
   if(!text)throw new TranscribeError("TRANSCRIPT_EMPTY");
   emit(1,"done","转写完成");
   return{text,segments:finalSegments,durationSeconds:duration,model:MODELS[tier].id,backend:device};
  }catch(e){
   if(e instanceof TranscribeError&&(e.code==="CANCELLED"||e.code==="TRANSCRIPT_EMPTY"||e.code==="TOO_LONG"))throw e;
   lastError=e;
   pipes.delete(`${tier}:${device}`); // a half-loaded pipeline must not be reused
  }
 }
 const detail=lastError instanceof Error?lastError.message:String(lastError||"unknown");
 if(/memory|allocation|out of/i.test(detail))throw new TranscribeError("OUT_OF_MEMORY",detail);
 if(/fetch|network|404|load/i.test(detail))throw new TranscribeError("MODEL_LOAD_FAILED",detail);
 throw new TranscribeError("ASR_FAILED",detail);
}

export {toSrt,toVtt} from "@/lib/tools/autonomous/subtitle-format";
