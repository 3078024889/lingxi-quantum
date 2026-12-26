"use client";
import {TOOL_PASS_ENFORCED} from "@/lib/tools/commerce/tool-start-client";
import {createLocalTranslator,translateWithGlossary} from '@/lib/tools/autonomous/translation-local';
import {synthesizeLocal} from '@/lib/tools/autonomous/speech-local';
import {useLingxiLang} from "@/lib/lingxi-i18n";
import FreeMediaActionButton from "@/components/tools/FreeMediaActionButton";
import{useEffect,useState}from"react";
import ToolUiText from "@/components/tools/ToolUiText";
import FileDropzone from"@/components/tools/FileDropzone";
import PaidActionButton from"@/components/tools/PaidActionButton";
import ResultPanel from"@/components/tools/ResultPanel";
import type{ToolResultFile}from"@/lib/tools/types";
import {parseReviewedSpeech} from "@/lib/tools/shared/subtitle-workspace";
import {subtitleBlocks,rebuildSubtitles} from "@/lib/tools/shared/subtitle-document";
import{localMediaDuration,toSrt,transcribeLocal}from"@/lib/tools/autonomous/transcribe-local";
import {isLikelyVideoMediaFile} from "@/lib/tools/autonomous/media-type";
import {muxTranslatedVideo} from "@/lib/tools/media/video-translate-client";
import{draftFiles,loadPaidTaskDraft,newPaidTaskDraftId,savePaidTaskDraft}from"@/lib/tools/workspace/paid-task-draft";

const LANGS=[["zh","中文"],["en","English"],["ja","日本語"],["ko","한국어"],["fr","Français"],["de","Deutsch"],["es","Español"],["pt","Português"],["ar","العربية"]] as const;

export default function VideoDubbingWorkbench(){
 const {lang}=useLingxiLang();
 const [authorizedInput,setAuthorizedInput]=useState(false);
 const [sourceSubtitle,setSourceSubtitle]=useState("");
 const reviewLabel=lang==="zh"?"使用已校对的原文字幕（可选）":"Use a reviewed source transcript (optional)";
 const[files,setFiles]=useState<File[]>([]),[source,setSource]=useState("zh"),[target,setTarget]=useState("en"),[minutes,setMinutes]=useState(0),[busy,setBusy]=useState(false),[stage,setStage]=useState(""),[error,setError]=useState(""),[outputs,setOutputs]=useState<ToolResultFile[]>([]),[subtitles,setSubtitles]=useState<ToolResultFile[]>([]),[draftId,setDraftId]=useState(""),[draftReady,setDraftReady]=useState(false);
 useEffect(()=>{let off=false;(async()=>{let total=0;for(const f of files){try{total+=Math.max(1,Math.ceil((await localMediaDuration(f))/60))}catch{total+=1}}if(!off)setMinutes(total)})();return()=>{off=true}},[files]);
 useEffect(()=>{
  const id=new URLSearchParams(location.search).get("resumeDraft");
  if(!id){setDraftReady(true);return;}
  let active=true;
  void loadPaidTaskDraft<{source?:string;target?:string;minutes?:number}>(id).then(draft=>{
   if(!active||draft?.toolId!=="video-dubbing")return;
   setDraftId(id);
   setFiles(draftFiles(draft));
   setSource(draft.state?.source||"zh");
   setTarget(draft.state?.target||"en");
   setMinutes(Number(draft.state?.minutes||0));
  }).catch(()=>{
   if(active)setError(lang==="zh"?"无法恢复草稿。请重新选择文件。":"Could not restore the draft. Please choose the file again.");
  }).finally(()=>{if(active)setDraftReady(true);});
  return()=>{active=false;};
 },[]);
 useEffect(()=>{if(!draftReady||!files.length)return;const id=draftId||newPaidTaskDraftId();if(!draftId)setDraftId(id);const tm=setTimeout(()=>void savePaidTaskDraft({id,toolId:"video-dubbing",files,state:{source,target,minutes}}),150);return()=>clearTimeout(tm)},[files,source,target,minutes,draftId,draftReady]);
 const quantity=Math.max(1,minutes);

 async function run(){
  setBusy(true);setError("");setOutputs([]);setSubtitles([]);
  const media:ToolResultFile[]=[],subs:ToolResultFile[]=[];
  try{
   for(let i=0;i<files.length;i++){
    const f=files[i];setStage(`${i+1}/${files.length} · 正在识别语音…`);
    const durationPromise=localMediaDuration(f).catch(()=>0);
    let duration:number,segments:Awaited<ReturnType<typeof transcribeLocal>>["segments"];
    if(files.length===1&&sourceSubtitle.trim()){
     try{
      duration=await durationPromise;
      segments=parseReviewedSpeech(sourceSubtitle,duration);
     }catch{
      setError(lang==="zh"?"请检查 SRT 的文字、时间顺序及媒体时长。":"Check the SRT text, cue times and media duration.");
      return;
     }
    }else{
     const local=await transcribeLocal(f,(p,m)=>setStage(`${i+1}/${files.length} · ${m} ${Math.round(p*100)}%`),source);
     duration=(await durationPromise)||local.durationSeconds;
     segments=local.segments;
    }
    const srt=toSrt(segments);
    setStage(`${i+1}/${files.length} · 正在翻译…`);
    const blocks=subtitleBlocks(srt),translations=new Map<number,string>();
    const engine=source===target?null:await createLocalTranslator(source,target,segments.map(segment=>segment.text).join(" "));
    try{
     for(const [index,block] of blocks.entries()){
      if(block.text===null)continue;
      const translatedCue=engine?await translateWithGlossary(engine,block.text,[]):block.text;
      if(!translatedCue.trim())throw Error("EMPTY_TRANSLATION_RESULT");
      translations.set(index,translatedCue);
     }
    }finally{engine?.destroy?.()}
    const translatedSrt=rebuildSubtitles(blocks,translations);
    const translated=Array.from(translations.values()).join("\n");
    const name=f.name.replace(/\.[^.]+$/,"");

    setStage(`${i+1}/${files.length} · 正在生成配音…`);
    const voice=await synthesizeLocal(translated,target);
    if(isLikelyVideoMediaFile(f)){
     setStage(`${i+1}/${files.length} · 正在合成视频…`);
     const dubbed=await muxTranslatedVideo({
      video:f,subtitles:translatedSrt,language:target,duration,dubbedAudio:voice,
      onProgress:p=>setStage(`${i+1}/${files.length} · 正在合成 ${Math.round(p*100)}%`)
     });
     media.push({name:`${name}-${target}-dubbed.mp4`,blob:dubbed,mime:dubbed.type,size:dubbed.size});
    }else{
     media.push({name:`${name}-${target}-dubbed.wav`,blob:voice,mime:voice.type,size:voice.size});
    }
    const sb=new Blob([translatedSrt],{type:"text/plain;charset=utf-8"});
    subs.push({name:`${name}-${target}.srt`,blob:sb,mime:sb.type,size:sb.size});
   }
   setOutputs(media);setSubtitles(subs);setStage("处理完成");
  }catch(e){
   if(e instanceof Error&&e.message.endsWith("TRANSCRIPT_EMPTY")){
    setError(lang==="zh"?"未识别到语音，请选择含有清晰语音的文件。":"No speech was recognized. Choose a video or audio file with audible speech.");
    setStage("");
    return;
   }
   setError(lang==="zh"?"配音未完成。请重试。首次使用需要下载模型，目前支持英语配音。": "Dubbing could not finish. Try again. Models download on first use, and dubbing currently supports English.");setStage("");throw e}
  finally{setBusy(false)}
 }

 return <div className="space-y-4">
  <FileDropzone accept="video/*,audio/*" multiple maxFiles={5} maxSizeMB={500} files={files} onChange={f=>{setAuthorizedInput(Boolean(f[0]));setFiles(f);setSourceSubtitle("");setOutputs([]);setSubtitles([]);setError("");setDraftId("")}} disabled={busy||!draftReady} kind="media"/>
  <p className="text-sm">{lang==="zh"?"语音识别、翻译和配音都在你的设备上完成。首次使用需下载模型；目前本地配音支持英语。":"Speech recognition, translation and dubbing run on your device. Models download on first use; local dubbing currently supports English."}</p>
  <div className="grid gap-3 sm:grid-cols-2">
   <label className="text-sm"><ToolUiText text="原始语言" /><select value={source} disabled={busy||!draftReady} onChange={e=>{setSource(e.target.value);setOutputs([]);setSubtitles([]);setError("")}} className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2">{LANGS.map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
   <label className="text-sm"><ToolUiText text="配音语言" /><select value={target} disabled={busy||!draftReady} onChange={e=>setTarget(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2">{LANGS.map(([v,n])=><option key={v} value={v} disabled={v!=="en"}>{n}</option>)}</select></label>
  </div>
  {files.length===1&&<details className="rounded-2xl border border-[var(--lx-line)] p-4">
   <summary className="cursor-pointer text-sm font-medium">{reviewLabel}</summary>
   <p className="mt-2 text-xs text-[var(--lx-muted)]">{lang==="zh"?"粘贴与这个文件对应的纯文本 SRT，再生成配音。":"Paste plain-text SRT for this file before generating the dubbed audio."}</p>
   <textarea aria-label={reviewLabel} value={sourceSubtitle} maxLength={300000} disabled={busy} rows={5} className="mt-2 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-3 text-sm" onChange={e=>{setSourceSubtitle(e.target.value);setOutputs([]);setSubtitles([]);setError("")}}/>
  </details>}
  {files.length>0&&((process.env.NEXT_PUBLIC_TOOL_FREE_ACCEPTANCE==="true"||(TOOL_PASS_ENFORCED&&authorizedInput))?<FreeMediaActionButton disabled={busy} onRun={run}/>: <PaidActionButton toolId="video-dubbing" quantity={quantity} draftId={draftId} draftReady={draftReady} metadata={{minutes:quantity,files:files.length,source,target,export:"dubbed-media"}} onPaid={run} label="查看本次配音成片价格"/>)}
  {busy&&<p className="text-sm text-[var(--lx-muted)]">{stage||"正在处理…"}</p>}
  <p className="text-xs leading-5 text-[var(--lx-faint)]">{lang==="zh"?"视频保存为 MP4，音频保存为 WAV，两者都可下载翻译字幕。配音由 AI 合成。":"Download dubbed video as MP4 or dubbed audio as WAV. Both include downloadable translated subtitles. The voice is AI-generated."}</p>
  {error&&<p role="alert" className="rounded-xl border border-[var(--lx-danger)] p-4 text-sm text-[var(--lx-danger)]">{error}</p>}
  {outputs.length>0&&<ResultPanel sourceSlug="video-dubbing" files={outputs} messageZh="配音已生成，可以保存。" messageEn="Dubbing is ready to save."/>}
  {subtitles.length>0&&<ResultPanel sourceSlug="video-dubbing" files={subtitles} messageZh="翻译字幕也已生成。" messageEn="Translated subtitles are also ready."/>}
 </div>
}
