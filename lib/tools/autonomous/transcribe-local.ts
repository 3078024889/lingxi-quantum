import {isLikelyVideoMediaFile,safeMediaExtension} from "@/lib/tools/autonomous/media-type";
import {createFfmpegRuntime} from "@/lib/tools/media/runtime";
import {fetchFile} from "@ffmpeg/util";

export type LocalSegment={start:number;end:number;text:string};
export type LocalTranscript={text:string;segments:LocalSegment[];durationSeconds:number;model:string;backend:string};

let wasmPipe:any=null;
let gpuPipe:any=null;

async function decodeWithAudioContext(file:File){
 const ctx=new AudioContext();
 try{
  const buf=await ctx.decodeAudioData(await file.arrayBuffer());
  const offline=new OfflineAudioContext(1,Math.ceil(buf.duration*16000),16000);
  const src=offline.createBufferSource();src.buffer=buf;src.connect(offline.destination);src.start();
  const rendered=await offline.startRendering();
  return new Float32Array(rendered.getChannelData(0));
 }finally{await ctx.close()}
}

async function extractVideoAudio(file:File){
 const ffmpeg=await createFfmpegRuntime();
 try{
  const ext=safeMediaExtension(file.name),input=`input.${ext}`,output="audio.wav";
  await ffmpeg.writeFile(input,await fetchFile(file));
  const code=await ffmpeg.exec(["-i",input,"-vn","-ac","1","-ar","16000","-f","wav",output]);
  if(code!==0)throw new Error(`FFMPEG_AUDIO_EXTRACT_${code}`);
  const data=await ffmpeg.readFile(output);
  const bytes=data instanceof Uint8Array?data:new TextEncoder().encode(String(data));
  const copy=new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return await decodeWithAudioContext(new File([copy.buffer],"audio.wav",{type:"audio/wav"}));
 }finally{try{ffmpeg.terminate()}catch{}}
}

async function audio(file:File){
 try{return await decodeWithAudioContext(file)}
 catch(e){if(isLikelyVideoMediaFile(file))return await extractVideoAudio(file);throw e}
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

async function pipelineFor(device:"webgpu"|"wasm",onProgress?:(p:number,msg:string)=>void){
 const mod:any=await import("@huggingface/transformers");
 mod.env.allowLocalModels=true;
 mod.env.allowRemoteModels=true;
 mod.env.localModelPath="/models/";
 mod.env.useBrowserCache=true;
 const wasm=mod.env.backends?.onnx?.wasm;
 if(wasm){
  // Use the same pinned ONNX Runtime assets as the on-device food recognition workflow.
  wasm.numThreads=1;
  wasm.wasmPaths={
   mjs:"/runtime/food-onnx/ort-wasm-simd-threaded.asyncify.mjs",
   wasm:"/runtime/food-onnx/ort-wasm-simd-threaded.asyncify.wasm",
  };
 }
 const cached=device==="webgpu"?gpuPipe:wasmPipe;
 if(cached)return cached;
 const pipe=await mod.pipeline(
  "automatic-speech-recognition",
  "onnx-community/whisper-tiny",
  // Match the quantized Whisper files shipped with the site on either backend.
  {device,dtype:"q8",progress_callback:(x:any)=>{
   if(typeof x?.progress==="number")onProgress?.(Math.max(0,Math.min(1,x.progress/100)),"正在准备语音识别能力…");
  }}
 );
 if(device==="webgpu")gpuPipe=pipe;else wasmPipe=pipe;
 return pipe;
}

export async function transcribeLocal(file:File,onProgress?:(p:number,msg:string)=>void,sourceLanguage="auto"):Promise<LocalTranscript>{
 const pcm=await audio(file);
 // Digital silence can otherwise produce plausible but invented subtitles.
 if(!pcm.some(value=>Number.isFinite(value)&&Math.abs(value)>1e-6))throw Error("TRANSCRIPT_EMPTY");
 onProgress?.(.08,"正在准备语音识别…");
 const preferred:(("webgpu"|"wasm"))[]=Boolean((navigator as any).gpu)?["webgpu","wasm"]:["wasm"];
 let last:unknown=null;
 for(const device of preferred){
  try{
   const pipe=await pipelineFor(device,(p,m)=>onProgress?.(.08+.32*p,m));
   onProgress?.(.45,device==="webgpu"?"正在使用图形加速识别…":"正在使用兼容模式识别…");
   const result:any=await pipe(pcm,{
    chunk_length_s:30,stride_length_s:5,return_timestamps:true,task:"transcribe",
    ...(sourceLanguage==="auto"?{}:{language:sourceLanguage}),
   });
   const chunks=Array.isArray(result?.chunks)?result.chunks:[];
   const duration=pcm.length/16000;
   const segments:LocalSegment[]=chunks.flatMap((chunk:any,index:number)=>{
    const text=String(chunk?.text||"").trim();
    const start=Number(chunk?.timestamp?.[0]??0);
    if(!text||!Number.isFinite(start)||start<0||start>=duration)return [];
    // Whisper can leave the final timestamp open when audio ends mid-segment.
    const candidateEnd=Number(chunk?.timestamp?.[1]??chunks[index+1]?.timestamp?.[0]??duration);
    const end=Number.isFinite(candidateEnd)&&candidateEnd>start?Math.min(candidateEnd,duration):duration;
    return [{start,end,text}];
   });
   const text=String(result?.text||segments.map(x=>x.text).join(" ")).trim();
   if(!text)throw new Error("TRANSCRIPT_EMPTY");
   // Some ASR backends return a transcript without per-word timestamps. In that
   // case produce one full-clip cue instead of delivering empty subtitle files.
   if(!segments.length)segments.push({start:0,end:pcm.length/16000,text});
   onProgress?.(1,"识别完成");
   return{text,segments,durationSeconds:duration,model:"onnx-community/whisper-tiny",backend:device};
  }catch(e){last=e}
 }
 throw new Error(`LOCAL_ASR_UNAVAILABLE:${last instanceof Error?last.message:String(last||"unknown")}`);
}

export {toSrt,toVtt} from "@/lib/tools/autonomous/subtitle-format";
