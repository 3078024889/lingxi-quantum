"use client";
import {configureBundledOnnxRuntime} from "@/lib/tools/autonomous/bundled-onnx-runtime";
import ToolUiText from "@/components/tools/ToolUiText";
import {useState} from "react";
import type {LingxiLang} from "@/lib/lingxi-i18n";

const MODEL="ai8shiro/deepfake-audio-wav2vec2-ONNX";
type Prediction={label:string;score:number};
type Classifier=(wave:Float32Array)=>Promise<Prediction[]|Prediction>;
let loading:Promise<Classifier>|null=null;
function getModel():Promise<Classifier>{
 if(!loading)loading=import("@huggingface/transformers").then(async ({env,pipeline})=>{
   configureBundledOnnxRuntime(env.backends?.onnx?.wasm);
   env.allowLocalModels=true;
   env.localModelPath="/models/";
   return await pipeline("audio-classification",MODEL,{dtype:"q4",device:"wasm",revision:"78a7991b7f413bd6ce15efd7cb27000736acc78a"}) as unknown as Classifier;
 }).catch(e=>{loading=null;throw e});
 return loading;
}
async function extractSpeechSegment(file:File):Promise<Float32Array>{
 if(file.size>40*1024*1024)throw Error("Audio file exceeds 40 MB browser-analysis limit");
 const ctx=new AudioContext();
 let decoded:AudioBuffer;
 try{decoded=await ctx.decodeAudioData(await file.arrayBuffer())}
 finally{await ctx.close().catch(()=>{})}
 if(!Number.isFinite(decoded.duration)||decoded.duration<0.2)throw Error("Audio is empty or too short");
 const sampleRate=16000;
 const samples=Math.max(1,Math.floor(Math.min(decoded.duration,12)*sampleRate));
 const originalFrames=Math.min(decoded.length,Math.ceil(12*decoded.sampleRate));
 const offline=new OfflineAudioContext(1,samples,sampleRate);
 const input=offline.createBuffer(1,originalFrames,decoded.sampleRate);
 const mono=input.getChannelData(0);
 for(let ch=0;ch<decoded.numberOfChannels;ch++){
  const data=decoded.getChannelData(ch);
  for(let i=0;i<originalFrames;i++)mono[i]+=data[i]/decoded.numberOfChannels;
 }
 const source=offline.createBufferSource();
 source.buffer=input;source.connect(offline.destination);source.start();
 const rendered=await offline.startRendering();
 return new Float32Array(rendered.getChannelData(0));
}
export default function OptionalAIVoiceAnalysis({file,lang}:{file:File;lang:LingxiLang}){
 const zh=lang==="zh";
 const [state,setState]=useState<"idle"|"busy"|"done"|"silent"|"error">("idle");
 const [syntheticIndicator,setSyntheticIndicator]=useState(false);
 const [message,setMessage]=useState("");
 async function run(){
  setState("busy");setMessage("");setSyntheticIndicator(false);
  try{
   const samples=await extractSpeechSegment(file);
   if(!samples.some(value=>Math.abs(value)>1e-6)){setState("silent");return;}
   const model=await getModel();
   const raw=await model(samples);
   const list=(Array.isArray(raw)?raw:[raw]).filter(x=>x&&typeof x.label==="string"&&Number.isFinite(x.score)&&x.score>=0&&x.score<=1);
   const top=list.reduce<Prediction|undefined>((best,current)=>!best||current.score>best.score?current:best,undefined);
   if(!top||!["fake","real"].includes(top.label.toLowerCase()))throw Error("The model returned no supported class");
   setSyntheticIndicator(top.label.toLowerCase()==="fake");setState("done");
  }catch(e){setMessage(e instanceof Error?e.message:String(e));setState("error")}
 }
 return <div className="mt-3 space-y-2 border-t pt-3 text-sm">
  <p className="font-semibold"><ToolUiText text={zh?"人声 AI 合成痕迹分析":"AI-speech indicator analysis"} /></p>
  <p className="opacity-80"><ToolUiText text={zh?"检查音频开头最多12秒的人声，寻找可能的 AI 合成痕迹。不适用于纯音乐。首次使用需要联网准备检测资源。":"Checks up to the first 12 seconds for synthesized-speech indicators. Not intended for music."} /></p>
  <button type="button" disabled={state==="busy"} onClick={()=>void run()} className="rounded-lg border px-3 py-2 disabled:opacity-60">{state==="busy"?(zh?"分析中…":"Analyzing…"):(zh?"分析人声":"Analyze speech")}</button>
  {state==="error"&&<p role="alert"><ToolUiText text={zh?"暂时无法分析：":"Analysis unavailable: "} />{message}</p>}
  {state==="silent"&&<p role="status">{zh?"这段样本没有可分析的声音。":"This sample has no audible signal to analyze."}</p>}
  {state==="done"&&<div aria-live="polite">
   <p>{syntheticIndicator?(zh?"样本有疑似合成的人声特征。":"Possible signs of synthesized speech in this sample."):(zh?"结果不确定：这段样本不足以判断人声来源。":"Inconclusive: this sample does not establish the origin of the voice.")}</p>
   <p className="opacity-75"><ToolUiText text={zh?"语音克隆、背景噪声和音频编辑可能影响判断。请结合来源信息核对。":"Voice cloning, noise and editing can affect this result. Check the recording’s provenance as well."} /></p>
  </div>}
 </div>;
}
