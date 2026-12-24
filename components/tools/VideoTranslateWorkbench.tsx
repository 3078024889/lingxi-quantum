"use client";
import {createLocalTranslator,translateWithGlossary} from '@/lib/tools/autonomous/translation-local';
import {synthesizeLocal} from '@/lib/tools/autonomous/speech-local';
import {useLingxiLang} from "@/lib/lingxi-i18n";
import {plainText} from "@/lib/tools/plain-copy";
import FreeMediaActionButton from "@/components/tools/FreeMediaActionButton";
import ToolUiText from "@/components/tools/ToolUiText";
import {useEffect,useMemo,useState} from "react";
import FileDropzone from "@/components/tools/FileDropzone";
import {claimToolStart,TOOL_PASS_ENFORCED,ToolAccessError,toolAccessMessage} from "@/lib/tools/commerce/tool-start-client";
import ToolPassUpgradeLink from "./ToolPassUpgradeLink";
import RemoteMediaImporter from "@/components/tools/RemoteMediaImporter";
import PaidActionButton from "@/components/tools/PaidActionButton";
import ResultPanel from "@/components/tools/ResultPanel";
import type {ToolResultFile} from "@/lib/tools/types";
import {localMediaDuration,transcribeLocal} from "@/lib/tools/autonomous/transcribe-local";
import {muxTranslatedVideo,toSrtTimed,toVttTimed,type TimedText} from "@/lib/tools/media/video-translate-client";
import {parseReviewedSpeech} from "@/lib/tools/shared/subtitle-workspace";
import {newPaidTaskDraftId,savePaidTaskDraft} from "@/lib/tools/workspace/paid-task-draft";
import {SUBTITLE_PRESETS,presetStyle,assHeaderForStyle} from "@/lib/tools/media/subtitle-style";
import {serializeSubtitles,bilingualCues} from "@/lib/tools/shared/subtitle-formats";

const LANGS=[
 ["zh","中文"],["en","English"],["ja","日本語"],["ko","한국어"],["fr","Français"],["de","Deutsch"],["es","Español"],["pt","Português"],["ar","العربية"]
] as const;

type Target=typeof LANGS[number][0];
type Mode="subtitle"|"dub";

async function translateTimed(input:TimedText[],source:string,target:string,_quoteId:string){
 const engine=await createLocalTranslator(source,target,input.map(cue=>cue.text).join(' '));
 try{
  const output:TimedText[]=[];
  for(const cue of input){
   const text=(await translateWithGlossary(engine,cue.text,[])).trim();
   if(!text)throw new Error("EMPTY_TRANSLATION_RESULT");
   output.push({...cue,text});
  }
  return output;
 }finally{engine.destroy?.()}
}


async function remoteTts(text:string,target:string,_quoteId:string){
 return synthesizeLocal(text,target);
}
function blobFile(name:string,text:string,mime:string):ToolResultFile{const b=new Blob([text],{type:mime});return{name,blob:b,mime,size:b.size}}

export default function VideoTranslateWorkbench(){
 const {lang}=useLingxiLang();
 const[bilingual,setBilingual]=useState(false),[styleId,setStyleId]=useState("douyin"),[files,setFiles]=useState<File[]>([]),[source,setSource]=useState("auto"),[targets,setTargets]=useState<Target[]>(["en"]),[mode,setMode]=useState<Mode>("subtitle"),[durations,setDurations]=useState<number[]>([]),[busy,setBusy]=useState(false),[stage,setStage]=useState(""),[error,setError]=useState(""),[videos,setVideos]=useState<ToolResultFile[]>([]),[subs,setSubs]=useState<ToolResultFile[]>([]),[draftId,setDraftId]=useState("");
 useEffect(()=>{let off=false;(async()=>{const ds=[] as number[];for(const f of files)ds.push(await localMediaDuration(f).catch(()=>60));if(!off)setDurations(ds)})();return()=>{off=true}},[files]);
 const startedMinutes=useMemo(()=>durations.reduce((n,d)=>n+Math.max(1,Math.ceil(d/60)),0),[durations]);
 const quantity=Math.max(1,startedMinutes*Math.max(1,targets.length));
 const totalBytes=useMemo(()=>files.reduce((n,f)=>n+f.size,0),[files]);
 const persistFiles=totalBytes<=250*1024*1024;
 useEffect(()=>{if(!files.length){setDraftId("");return}if(!draftId)setDraftId(newPaidTaskDraftId())},[files.length,draftId]);

 function addTarget(v:Target){
  const next=targets.includes(v)?targets.filter(x=>x!==v):[...targets,v];
  if(next.length>3)return;
  setTargets(next);
  if(next.some(target=>target!=="en"))setMode("subtitle");
  setVideos([]);setSubs([]);setError("");
 }
 const [remotePassRequired,setRemotePassRequired]=useState(false);
 const [sourceSubtitle,setSourceSubtitle]=useState("");
 const subtitleReview=lang==="zh"?{label:"使用已校对的原文字幕（可选）",hint:"粘贴与这个视频对应的纯文本 SRT，保留已有时码并跳过语音识别。",invalid:"请检查 SRT 的文字、时间顺序及视频时长。"}:{label:"Use a reviewed source transcript (optional)",hint:"Paste plain-text SRT for this video to keep its timecodes and skip speech recognition.",invalid:"Check the SRT text, cue times and video duration."};
 async function addRemote(file:File){
  setRemotePassRequired(false);
  try{await claimToolStart("video-translate")}
  catch(error){
   if(error instanceof ToolAccessError){
    setRemotePassRequired(["DAILY_TOOL_FREE_USED","TOOL_PASS_REQUIRED"].includes(error.code));
    setError(toolAccessMessage(lang,error.code));
   }
   throw error;
  }
  setFiles(cur=>[...cur,file].slice(0,20));setSourceSubtitle("");setVideos([]);setSubs([]);setError("");
 }
 async function saveDraft(){
  if(!draftId)return;
  await savePaidTaskDraft({id:draftId,toolId:"video-translate",files:persistFiles?files:undefined,state:{source,targets,mode,startedMinutes,fileNames:files.map(f=>f.name),largeBatch:!persistFiles}});
 }
 async function run(quoteId:string){
  if(mode==="dub"&&targets.some(target=>target!=="en")){setError(lang==="zh"?"本地配音目前支持英语，请选择英语或导出翻译字幕。":"Local dubbing supports English. Choose English or export translated subtitles.");return}
  setBusy(true);setStage("");setError("");setVideos([]);setSubs([]);
  const vo:ToolResultFile[]=[],so:ToolResultFile[]=[];
  try{
   for(let fi=0;fi<files.length;fi++){
    const file=files[fi],stem=file.name.replace(/\.[^.]+$/,"");
    const containerDuration=localMediaDuration(file).catch(()=>0);
    let duration:number;
    let original:TimedText[];
    if(files.length===1&&sourceSubtitle.trim()){
      try{
        duration=await containerDuration;
        original=parseReviewedSpeech(sourceSubtitle,duration);
      }catch{
        setError(subtitleReview.invalid);
        return;
      }
    }else{
      setStage(`${fi+1}/${files.length} · 正在识别语音…`);
      const local=await transcribeLocal(file,(p,m)=>setStage(`${fi+1}/${files.length} · ${m} ${Math.round(p*100)}%`),source);
      duration=(await containerDuration)||local.durationSeconds;
      original=local.segments;
      if(!original.length)throw new Error("TRANSCRIPT_EMPTY");
    }

    for(let ti=0;ti<targets.length;ti++){
      const target=targets[ti];
      setStage(`${fi+1}/${files.length} · ${ti+1}/${targets.length} · 正在翻译字幕…`);
      const translated=source===target?original:await translateTimed(original,source,target,quoteId);
      const finalCues=bilingual&&source!==target?bilingualCues(original,translated,"translated-first"):translated;
      const srt=toSrtTimed(finalCues),vtt=toVttTimed(finalCues),txt=translated.map(x=>x.text).join("\n");
      so.push(blobFile(`${stem}-${target}.ass`,serializeSubtitles(finalCues,"ass",{assHeader:assHeaderForStyle(presetStyle(styleId))}),"text/x-ssa;charset=utf-8"));
      so.push(blobFile(`${stem}-${target}.srt`,srt,"application/x-subrip;charset=utf-8"));
      so.push(blobFile(`${stem}-${target}.vtt`,vtt,"text/vtt;charset=utf-8"));
      so.push(blobFile(`${stem}-${target}.txt`,txt,"text/plain;charset=utf-8"));

      let dubbed:Blob|null=null;
      if(mode==="dub"){
       setStage(`${fi+1}/${files.length} · ${ti+1}/${targets.length} · 正在生成 AI 配音…`);
       dubbed=await remoteTts(txt,target,quoteId);
      }
      setStage(`${fi+1}/${files.length} · ${ti+1}/${targets.length} · 正在生成高质量 MP4…`);
      const translatedVideo=await muxTranslatedVideo({video:file,subtitles:srt,language:target,duration,dubbedAudio:dubbed,onProgress:p=>setStage(`${fi+1}/${files.length} · 视频合成 ${Math.round(p*100)}%`)});
      vo.push({name:`${stem}-${target}-${mode==="dub"?"translated-dubbed":"translated"}.mp4`,blob:translatedVideo,mime:"video/mp4",size:translatedVideo.size});
    }
   }
   setVideos(vo);setSubs(so);setStage("全部视频翻译完成");
  }catch(e){
   if(e instanceof Error&&e.message.endsWith("TRANSCRIPT_EMPTY")){
    setError(lang==="zh"?"未识别到语音，请选择含有清晰语音的文件。":"No speech was recognized. Choose a video with audible speech.");
    setStage("");
    return;
   }
   setError(lang==="zh"?"本地处理未完成。首次使用需下载模型；当前本地配音仅支持英语，不会转用收费服务。": "Local processing did not finish. Download models first. Local dubbing currently supports English only; no paid fallback is used.");setStage("");throw e}
  finally{setBusy(false)}
 }
 return <div className="space-y-5">
  <FileDropzone accept="video/*" multiple append maxFiles={20} maxSizeMB={500} files={files} onChange={f=>{setFiles(f);setSourceSubtitle("");setVideos([]);setSubs([]);setError("")}} disabled={busy} kind="media"/>
  <p className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-soft)] p-4 text-sm leading-6"><ToolUiText text="免费规则：每个工具每账户每 IP 免费 1 次（管理员每天每工具 10 次）；超出后开通全场工具包更划算，7 天 29 元 / 30 天 99 元，100+ 工具随便用。视频只在你的浏览器里处理，不上传服务器。只想给中文视频加中文字幕（不翻译），请用「视频加字幕」工具，可烧录抖音/小红书样式。" /> <a className="underline" href="/tools/video-subtitle"><ToolUiText text="去视频加字幕" /></a></p>
  <RemoteMediaImporter acceptKind="video" onImported={addRemote} disabled={busy}/>
  {remotePassRequired&&<ToolPassUpgradeLink/>}
  <p className="text-xs leading-5 text-[var(--lx-faint)]"><ToolUiText text="支持本地视频、直接公开 HTTPS 媒体地址，以及当前解析器支持的抖音、TikTok、小红书、快手公开分享链接。不会绕过登录、DRM、私有权限或平台访问控制。" /></p>

  <div className="grid gap-3 sm:grid-cols-2">
   <label className="text-sm"><ToolUiText text="原始语言" />
    <select value={source} disabled={busy} onChange={e=>{setSource(e.target.value);setVideos([]);setSubs([]);setError("")}} className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2">
     <option value="auto"><ToolUiText text="自动识别" /></option>{LANGS.map(([v,n])=><option key={v} value={v}><ToolUiText text={n}/></option>)}
    </select>
   </label>
   <label className="text-sm"><ToolUiText text="输出方式" />
    <select value={mode} disabled={busy} onChange={e=>{setMode(e.target.value as Mode);setVideos([]);setSubs([]);setError("")}} className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2">
     <option value="subtitle"><ToolUiText text="翻译字幕 + 原音高质量 MP4" /></option>
     <option value="dub" disabled={targets.some(target=>target!=="en")}><ToolUiText text="翻译字幕 + 英语本地配音 MP4" /></option>
    </select>
   </label>
  </div>

  <section className="grid gap-3 rounded-2xl border border-[var(--lx-line)] p-4 sm:grid-cols-2">
   <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={bilingual} disabled={busy} onChange={e=>{setBilingual(e.target.checked);setVideos([]);setSubs([])}}/><ToolUiText text="双语字幕（译文在上、原文在下）" /></label>
   <label className="text-sm"><ToolUiText text="字幕样式（写入 ASS 字幕文件）" />
    <select value={styleId} disabled={busy} onChange={e=>setStyleId(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2">
     {Object.entries(SUBTITLE_PRESETS).map(([id,p])=><option key={id} value={id}><ToolUiText text={p.label}/></option>)}
    </select></label>
   <p className="text-xs leading-5 text-[var(--lx-faint)] sm:col-span-2"><ToolUiText text="MP4 里是可开关的字幕轨；要把样式字幕直接烧进画面（发抖音/小红书不丢字幕），导出字幕后到「视频加字幕」导入烧录。" /></p>
  </section>

  <section className="rounded-2xl border border-[var(--lx-line)] p-4">
   <div className="text-sm font-medium"><ToolUiText text="目标语言" /> <span className="text-xs font-normal text-[var(--lx-faint)]"><ToolUiText text="最多同时 3 种。在设备上处理，不调用收费翻译服务。" /></span></div>
   <div className="mt-3 flex flex-wrap gap-2">{LANGS.map(([v,n])=><button type="button" key={v} aria-pressed={targets.includes(v)} disabled={busy||(!targets.includes(v)&&targets.length>=3)} onClick={()=>addTarget(v)} className={`rounded-full border px-4 py-2 text-sm ${targets.includes(v)?"bg-[var(--lx-ink)] text-[var(--lx-bg)]":"border-[var(--lx-line)]"}`}><ToolUiText text={n}/></button>)}</div>
  </section>

  {files.length>0&&<section className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-soft)] p-4 text-sm">
   <b>{files.length} <ToolUiText text="个视频 ·" /> {startedMinutes} <ToolUiText text="个起始分钟 ·" /> {targets.length} <ToolUiText text="个目标语言" /></b>
   <p className="mt-1 text-[var(--lx-muted)]"><ToolUiText text="处理时长：" />{startedMinutes} × {targets.length} = {quantity} <ToolUiText text="分钟。文件在本设备处理。" /></p>
   {!persistFiles&&<p className="mt-2 text-xs text-[var(--lx-faint)]"><ToolUiText text="这批视频较大，为避免浏览器数据库保存超大文件，处理期间请保持当前页面打开。" /></p>}
  </section>}

  {files.length===1&&<details className="rounded-2xl border border-[var(--lx-line)] p-4">
   <summary className="cursor-pointer text-sm font-medium">{subtitleReview.label}</summary>
   <p className="mt-2 text-xs text-[var(--lx-muted)]">{subtitleReview.hint}</p>
   <textarea aria-label={subtitleReview.label} value={sourceSubtitle} maxLength={300000} disabled={busy} rows={5} className="mt-2 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-3 text-sm" onChange={e=>{setSourceSubtitle(e.target.value);setVideos([]);setSubs([]);setError("")}}/>
  </details>}

  {files.length>0&&targets.length>0&&((TOOL_PASS_ENFORCED||process.env.NEXT_PUBLIC_TOOL_FREE_ACCEPTANCE==="true")?<FreeMediaActionButton disabled={busy} onRun={()=>run("")}/>: <PaidActionButton toolId="video-translate" quantity={quantity} draftId={persistFiles?draftId:undefined} draftReady={true} beforePayment={persistFiles?saveDraft:undefined} metadata={{startedMinutes,targetCount:targets.length,mode,files:files.length}} onPaid={run} label="查看本次视频翻译价格"/>)}
  {busy&&<p className="text-sm text-[var(--lx-muted)]"><ToolUiText text={stage||"正在处理…"}/></p>}
  <p className="text-xs leading-5 text-[var(--lx-faint)]"><ToolUiText text="高质量模式优先保留原视频码流，只新增翻译字幕轨；需要兼容重编码时使用 H.264 高质量参数。AI 配音为整轨合成语音，不宣称口型同步、原声克隆或逐句声纹复刻。" /></p>
  {error&&<p role="alert" className="rounded-xl border border-[var(--lx-danger)] p-4 text-sm text-[var(--lx-danger)]">{error}</p>}
  {videos.length>0&&<ResultPanel sourceSlug="video-translate" files={videos} messageZh="翻译视频已生成，可以保存。" messageEn="Translated videos are ready to save."/>}
  {subs.length>0&&<ResultPanel sourceSlug="video-translate" files={subs} messageZh="SRT / VTT / TXT 翻译字幕也已生成。" messageEn="Translated SRT / VTT / TXT files are also ready."/>}
 </div>;
}
