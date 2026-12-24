"use client";
import styles from "./ToolWorkspace.module.css";
import LxText from "@/components/LxText";
import {TOOL_PASS_ENFORCED} from "@/lib/tools/commerce/tool-start-client";
import {useEffect,useMemo,useRef,useState} from "react";
import FileDropzone from "@/components/tools/FileDropzone";
import {isFreeLocalAcceptanceTool} from "@/lib/tools/commerce/free-acceptance";
import PaidActionButton from "@/components/tools/PaidActionButton";
import {localMediaDuration,transcribeLocal,TranscribeError,type LocalSegment,type TranscribeTier} from "@/lib/tools/autonomous/transcribe-local";
import {editTranscriptSegment,transcriptExports,transcriptParagraphs} from '@/lib/tools/autonomous/transcript-edit';
import ResultPanel from './ResultPanel';
import {draftFiles,loadPaidTaskDraft,newPaidTaskDraftId,savePaidTaskDraft} from "@/lib/tools/workspace/paid-task-draft";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import {plainText,type PlainCopyKey} from "@/lib/tools/plain-copy";

const SOURCE_LANGUAGES=[
 ["zh","中文"],["en","English"],["ja","日本語"],["ko","한국어"],["fr","Français"],
 ["de","Deutsch"],["es","Español"],["pt","Português"],["ar","العربية"],
] as const;

function clock(seconds:number){
 const s=Math.max(0,Math.floor(seconds));
 return `${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`;
}

/** Real failure reasons, in plain words — never blame the file size. */
function errorCopy(code:string,zh:boolean){
 const map:Record<string,[string,string]>={
  DECODE_FAILED:["这个文件的音频轨道读不出来（可能已损坏或编码特殊）。请确认它能在播放器里正常播放，或先转成 MP3/WAV 再试。","The audio track could not be read. Check it plays normally, or convert it to MP3/WAV first."],
  MODEL_LOAD_FAILED:["语音模型下载失败，多半是网络中断。模型只下载一次并保存在浏览器里，请检查网络后点「重试」，已下载部分不会浪费。","The speech model download failed, likely a network break. It downloads once and is cached — check your connection and retry."],
  OUT_OF_MEMORY:["浏览器内存不足，识别被中断。请关闭其他标签页后重试，或改用「快速」模式。","The browser ran out of memory. Close other tabs and retry, or use Fast mode."],
  TOO_LONG:["音频超过 3 小时，请分段上传逐段转写。","Audio is over 3 hours — please split it and transcribe in parts."],
  TRANSCRIPT_EMPTY:["没有识别到语音。请检查原文件是否有声音，或换一段清晰的录音重试。","No speech was recognized. Check the file audio or try a clearer recording."],
  CANCELLED:["已取消转写。","Transcription cancelled."],
 };
 const row=map[code]||["转写失败，原因已记录。请点「重试」；若反复失败，换「快速」模式或更新浏览器再试。","Transcription failed. Retry, or switch to Fast mode / update your browser."];
 return zh?row[0]:row[1];
}

export default function TranscriptionWorkbench({video=false}:{video?:boolean}){
 const {lang}=useLingxiLang();
 const zh=lang==="zh";
 const toolId=video?"video-transcription":"audio-transcription";
 const [authorizedInput,setAuthorizedInput]=useState(false);
 const [source,setSource]=useState("auto");
 const [tier,setTier]=useState<TranscribeTier>("fast");
 const [diarize,setDiarize]=useState(true);
 const freeAcceptance=isFreeLocalAcceptanceTool(toolId)||(TOOL_PASS_ENFORCED&&authorizedInput);
 const [files,setFiles]=useState<File[]>([]),[minutes,setMinutes]=useState(0),[busy,setBusy]=useState(false),[progress,setProgress]=useState(0),[stage,setStage]=useState(""),[eta,setEta]=useState<number|undefined>(undefined),[segments,setSegments]=useState<LocalSegment[]>([]),[error,setError]=useState<PlainCopyKey|string|null>(null),[draftId,setDraftId]=useState(""),[draftReady,setDraftReady]=useState(false),[restored,setRestored]=useState(false),[copied,setCopied]=useState(false),[playhead,setPlayhead]=useState(0);
 const running=useRef(false),original=useRef<LocalSegment[]>([]),generation=useRef(0),abortRef=useRef<AbortController|null>(null),playerRef=useRef<HTMLMediaElement|null>(null);
 const mediaUrl=useMemo(()=>files[0]?URL.createObjectURL(files[0]):"",[files]);
 useEffect(()=>()=>{if(mediaUrl)URL.revokeObjectURL(mediaUrl)},[mediaUrl]);
 useEffect(()=>()=>{generation.current++;abortRef.current?.abort()},[]);
 useEffect(()=>{let active=true;const f=files[0];setMinutes(0);if(!f)return;void localMediaDuration(f).then(d=>{if(active){if(!Number.isFinite(d)||d<=0){setError("fileError");return}setMinutes(Math.max(1,Math.ceil(d/60)))}}).catch(()=>{if(active)setError("fileError")});return()=>{active=false}},[files]);
 useEffect(()=>{let active=true;const id=new URLSearchParams(location.search).get("resumeDraft")||"";if(!id){setRestored(true);return}void loadPaidTaskDraft<any>(id).then(d=>{if(!active)return;const saved=draftFiles(d);if(d?.toolId===toolId&&saved.length){setDraftId(id);setFiles(saved.slice(0,1));setSource(SOURCE_LANGUAGES.find(([code])=>code===d.state?.source)?.[0]??"auto")}else setError("restoreError")}).catch(()=>{if(active)setError("restoreError")}).finally(()=>{if(active)setRestored(true)});return()=>{active=false}},[toolId]);
 useEffect(()=>{setDraftReady(false);if(!restored||!files[0]||!draftId||minutes<=0)return;let active=true;const timer=setTimeout(()=>void savePaidTaskDraft({id:draftId,toolId,files:files.slice(0,1),state:{minutes,source}}).then(()=>{if(active){setDraftReady(true);setError(e=>e==="draftError"?null:e)}}).catch(()=>{if(active)setError("draftError")}),120);return()=>{active=false;clearTimeout(timer)}},[files,minutes,source,draftId,restored,toolId]);
 async function persistDraft(){setDraftReady(false);try{if(!files[0]||!draftId||minutes<=0)throw new Error("NO_DRAFT");await savePaidTaskDraft({id:draftId,toolId,files:files.slice(0,1),state:{minutes,source}});setDraftReady(true)}catch(e){setError("draftError");throw e}}
 async function run(){
  const f=files[0];if(!f||running.current)return;
  running.current=true;const current=++generation.current;
  const controller=new AbortController();abortRef.current=controller;
  setBusy(true);setError(null);setSegments([]);original.current=[];setProgress(0);setEta(undefined);
  try{
   const r=await transcribeLocal(f,(p,m)=>{if(current===generation.current){setProgress(Math.round(p*100));setStage(m)}},source,{
    tier,diarize,signal:controller.signal,
    onPartial:rows=>{if(current===generation.current)setSegments(rows)},
    // @ts-expect-error internal stage channel with ETA
    onStage:(s:{etaSeconds?:number})=>{if(current===generation.current)setEta(s.etaSeconds)},
   });
   if(current!==generation.current)return;
   original.current=r.segments.map(segment=>({...segment}));setSegments(r.segments);
  }catch(e){
   if(current===generation.current)setError(e instanceof TranscribeError?e.code:"ASR_FAILED");
   throw e;
  }finally{running.current=false;if(current===generation.current){setBusy(false);setEta(undefined)}}
 }
 const baseName=(files[0]?.name||"lingxifield-transcript").replace(/\.[^.]+$/,"")+"-转写稿";
 const exports=useMemo(()=>transcriptExports(segments,baseName),[segments,baseName]);
 const paragraphs=useMemo(()=>transcriptParagraphs(segments),[segments]);
 const text=paragraphs.map(p=>p.text).join("\n\n");
 const activeIndex=segments.findIndex(s=>playhead>=s.start&&playhead<s.end);
 function seek(seconds:number){
  const el=playerRef.current;if(!el)return;
  el.currentTime=seconds;void el.play().catch(()=>{});
 }
 async function copyAll(){
  try{await navigator.clipboard.writeText(text);setCopied(true);setTimeout(()=>setCopied(false),1600)}catch{}
 }
 return <div className={styles.split}><div>
  <p className="mb-3 rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] px-4 py-3 text-sm leading-6 text-[var(--lx-muted)]">
   {zh
    ?`免费额度：每个工具每账户每 IP 免费 1 次，管理员每天每工具免费 10 次；超出后购买工具包更划算。支持 MP3、WAV、M4A、AAC、OGG、OPUS、FLAC${video?"，以及 MP4、MOV 等视频":""}，单文件上限 250MB、时长建议不超过 3 小时。全部在你的浏览器里识别，录音不上传。首次使用需下载语音模型（快速模式约 44MB），之后保存在浏览器中秒开。`
    :`Free: 1 use per tool per account/IP (admins 10/day per tool); beyond that a ToolPass is better value. MP3, WAV, M4A, AAC, OGG, OPUS, FLAC${video?", plus MP4/MOV video":""}, up to 250MB and about 3 hours. Recognition runs in your browser — recordings are never uploaded. First use downloads the speech model (~44MB in Fast mode), then it is cached.`}
  </p>
  <FileDropzone accept={video?"video/*,audio/*,.mp4,.mov,.m4v,.mkv,.webm,.wav,.mp3,.m4a,.aac,.ogg,.opus,.flac":"audio/*,.wav,.mp3,.m4a,.aac,.ogg,.opus,.flac"} files={files} onChange={f=>{setAuthorizedInput(Boolean(f[0]));generation.current++;abortRef.current?.abort();setDraftReady(false);setFiles(f);setSegments([]);original.current=[];setError(null);setDraftId(f[0]?newPaidTaskDraftId():"")}} disabled={busy||!restored} kind="media" maxSizeMB={250}/>
  <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-[var(--lx-muted)]">
   <li>{zh?"上传录音（会议、采访、课堂、播客都可以）":"Upload a recording (meeting, interview, lecture, podcast)"}</li>
   <li>{zh?"选原始语言与模式：快速适合长录音，准确适合重要稿件":"Pick the language and mode: Fast for long audio, Accurate for important transcripts"}</li>
   <li>{zh?"点「开始转文字」，文字逐段出现，可随时取消":"Tap Transcribe — text appears segment by segment, cancel anytime"}</li>
   <li>{zh?"点时间轴跳转原声校对，导出 TXT / Word / SRT / VTT":"Tap a timestamp to check against the audio, then export TXT / Word / SRT / VTT"}</li>
  </ol>
  </div><div className={`${styles.settings} space-y-4`}>
  {(!files.length || !restored) && <p className="text-sm text-[var(--lx-muted)]"><LxText zh="请选择音频或视频文件" en="Choose a media file to continue" ja="メディアファイルを選択" ko="미디어 파일을 선택하세요" fr="Sélectionnez un fichier multimédia" de="Mediendatei auswählen" es="Selecciona un archivo multimedia" pt="Selecione um arquivo de mídia" ar="اختر ملف وسائط للمتابعة" /></p>}
  {files.length>0&&<div className="flex flex-wrap items-end gap-3">
   <label className="flex max-w-xs flex-col gap-1.5 text-sm">
    {zh?"原始语言":"Original language"}
    <select value={source} disabled={busy} onChange={event=>setSource(event.target.value)} className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2">
     <option value="auto">{zh?"自动识别":"Auto detect"}</option>
     {SOURCE_LANGUAGES.map(([code,name])=><option key={code} value={code}>{name}</option>)}
    </select>
   </label>
   <label className="flex max-w-xs flex-col gap-1.5 text-sm">
    {zh?"识别模式":"Mode"}
    <select value={tier} disabled={busy} onChange={event=>setTier(event.target.value as TranscribeTier)} className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2">
     <option value="fast">{zh?"快速（模型约 44MB）":"Fast (~44MB model)"}</option>
     <option value="accurate">{zh?"准确（模型约 145MB，专有名词更准）":"Accurate (~145MB model)"}</option>
    </select>
   </label>
   <label className="flex items-center gap-2 pb-2 text-sm">
    <input type="checkbox" checked={diarize} disabled={busy} onChange={e=>setDiarize(e.target.checked)}/>
    {zh?"区分说话人（估算）":"Label speakers (estimated)"}
   </label>
  </div>}
  {files.length>0&&restored&&!busy&&(freeAcceptance?<button type="button" data-testid="acceptance-start-transcription" disabled={minutes<=0} onClick={()=>void run().catch(()=>{})} className="min-h-11 rounded-xl bg-[var(--lx-fg)] px-4 py-2 font-semibold text-[var(--lx-bg)] disabled:opacity-50">{segments.length?(zh?"重新转写":"Transcribe again"):(zh?"开始转文字":"Transcribe")}</button>:<PaidActionButton toolId={toolId} quantity={minutes} draftId={draftId} draftReady={draftReady} beforePayment={persistDraft} metadata={{minutes,mode:"local-open-model"}} onPaid={run} label={plainText(lang,"price")}/>)}
  {busy&&<div className="space-y-2" role="status">
   <div className="h-2 overflow-hidden rounded-full bg-[var(--lx-soft)]"><div className="h-full rounded-full bg-[var(--lx-fg)] transition-all" style={{width:`${progress}%`}}/></div>
   <p className="text-sm text-[var(--lx-muted)]">{stage||plainText(lang,"working")} {progress}%{eta!==undefined&&eta>3?(zh?` · 预计还需约 ${eta} 秒`:` · about ${eta}s left`):""}</p>
   <button type="button" onClick={()=>abortRef.current?.abort()} className="min-h-11 rounded-xl border border-[var(--lx-line)] px-4 text-sm">{zh?"取消转写":"Cancel"}</button>
  </div>}
  {draftReady&&<p role="status" data-testid="draft-saved" className="text-xs text-[var(--lx-muted)]">{plainText(lang,"draftSaved")}</p>}
  {error&&!busy&&<div role="alert" className="space-y-2">
   <p className="text-sm text-[var(--lx-danger)]">{["fileError","draftError","restoreError"].includes(error)?plainText(lang,error as PlainCopyKey):errorCopy(error,zh)}</p>
   {files.length>0&&!["fileError","restoreError"].includes(error)&&<button type="button" onClick={()=>void run().catch(()=>{})} className="min-h-11 rounded-xl border border-[var(--lx-line)] px-4 text-sm">{zh?"重试":"Retry"}</button>}
  </div>}
  {segments.length>0&&<div className="space-y-3">
   {mediaUrl&&(video
    ?<video ref={playerRef as any} src={mediaUrl} controls className="w-full rounded-xl" onTimeUpdate={e=>setPlayhead((e.target as HTMLVideoElement).currentTime)}/>
    :<audio ref={playerRef as any} src={mediaUrl} controls className="w-full" onTimeUpdate={e=>setPlayhead((e.target as HTMLAudioElement).currentTime)}/>)}
   <div className="flex flex-wrap items-center gap-2">
    <button type="button" onClick={()=>void copyAll()} className="min-h-11 rounded-xl border border-[var(--lx-line)] px-4 text-sm">{copied?(zh?"已复制":"Copied"):(zh?"复制全文":"Copy all")}</button>
    <a href="/tools/subtitle-translate" className="inline-flex min-h-11 items-center rounded-xl border border-[var(--lx-line)] px-4 text-sm">{zh?"翻译字幕 →":"Translate subtitles →"}</a>
    <span className="text-xs text-[var(--lx-muted)]">{zh?"点时间跳转原声；文字可直接校对，导出同步更新。":"Tap a time to jump to the audio; edits flow into exports."}</span>
   </div>
   <details open className="rounded-2xl border border-[var(--lx-line)] p-4"><summary className="cursor-pointer font-medium">{zh?'校对文字':'Review text'}</summary><div className="mt-4 space-y-3">{segments.map((segment,index)=><label key={index} className={`block rounded-xl p-2 ${index===activeIndex?"bg-[var(--lx-soft)]":""}`}><button type="button" onClick={()=>seek(segment.start)} className="text-xs tabular-nums text-[var(--lx-muted)] underline">{segment.speaker?`${zh?"说话人":"Speaker"}${segment.speaker} · `:""}{clock(segment.start)}–{clock(segment.end)}</button><textarea aria-label={`${zh?'字幕':'Subtitle'} ${index+1}`} value={segment.text} onChange={event=>setSegments(previous=>editTranscriptSegment(previous,index,event.target.value))} rows={2} className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] p-3"/></label>)}</div><button type="button" onClick={()=>setSegments(original.current.map(segment=>({...segment})))} className="mt-3 min-h-11 rounded-xl border border-[var(--lx-line)] px-4 text-sm">{zh?'恢复识别原文':'Restore recognized text'}</button></details>
   {text&&!busy&&<ResultPanel files={exports} sourceSlug={toolId}/>}
  </div>}
 </div></div>;
}
