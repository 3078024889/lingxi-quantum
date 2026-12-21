"use client";
import styles from "./ToolWorkspace.module.css";
import LxText from "@/components/LxText";
import {TOOL_PASS_ENFORCED} from "@/lib/tools/commerce/tool-start-client";
import {useEffect,useMemo,useRef,useState} from "react";
import FileDropzone from "@/components/tools/FileDropzone";
import {isFreeLocalAcceptanceTool} from "@/lib/tools/commerce/free-acceptance";
import PaidActionButton from "@/components/tools/PaidActionButton";
import {localMediaDuration,transcribeLocal,type LocalSegment} from "@/lib/tools/autonomous/transcribe-local";
import {editTranscriptSegment,transcriptExports} from '@/lib/tools/autonomous/transcript-edit';
import ResultPanel from './ResultPanel';
import {draftFiles,loadPaidTaskDraft,newPaidTaskDraftId,savePaidTaskDraft} from "@/lib/tools/workspace/paid-task-draft";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import {plainText,type PlainCopyKey} from "@/lib/tools/plain-copy";

const SOURCE_LANGUAGES=[
 ["zh","中文"],["en","English"],["ja","日本語"],["ko","한국어"],["fr","Français"],
 ["de","Deutsch"],["es","Español"],["pt","Português"],["ar","العربية"],
] as const;

export default function TranscriptionWorkbench({video=false}:{video?:boolean}){
 const {lang}=useLingxiLang();
 const toolId=video?"video-transcription":"audio-transcription";
 const [authorizedInput,setAuthorizedInput]=useState(false);
 const [source,setSource]=useState("auto");
 const freeAcceptance=isFreeLocalAcceptanceTool(toolId)||(TOOL_PASS_ENFORCED&&authorizedInput);
 const [files,setFiles]=useState<File[]>([]),[minutes,setMinutes]=useState(0),[busy,setBusy]=useState(false),[progress,setProgress]=useState(0),[segments,setSegments]=useState<LocalSegment[]>([]),[error,setError]=useState<PlainCopyKey|"emptyTranscript"|null>(null),[draftId,setDraftId]=useState(""),[draftReady,setDraftReady]=useState(false),[restored,setRestored]=useState(false);
 const running=useRef(false),original=useRef<LocalSegment[]>([]),generation=useRef(0);
 useEffect(()=>()=>{generation.current++},[]);
 useEffect(()=>{let active=true;const f=files[0];setMinutes(0);if(!f)return;void localMediaDuration(f).then(d=>{if(active){if(!Number.isFinite(d)||d<=0){setError("fileError");return}setMinutes(Math.max(1,Math.ceil(d/60)))}}).catch(()=>{if(active)setError("fileError")});return()=>{active=false}},[files]);
 useEffect(()=>{let active=true;const id=new URLSearchParams(location.search).get("resumeDraft")||"";if(!id){setRestored(true);return}void loadPaidTaskDraft<any>(id).then(d=>{if(!active)return;const saved=draftFiles(d);if(d?.toolId===toolId&&saved.length){setDraftId(id);setFiles(saved.slice(0,1));setSource(SOURCE_LANGUAGES.find(([code])=>code===d.state?.source)?.[0]??"auto")}else setError("restoreError")}).catch(()=>{if(active)setError("restoreError")}).finally(()=>{if(active)setRestored(true)});return()=>{active=false}},[toolId]);
 useEffect(()=>{setDraftReady(false);if(!restored||!files[0]||!draftId||minutes<=0)return;let active=true;const timer=setTimeout(()=>void savePaidTaskDraft({id:draftId,toolId,files:files.slice(0,1),state:{minutes,source}}).then(()=>{if(active){setDraftReady(true);setError(e=>e==="draftError"?null:e)}}).catch(()=>{if(active)setError("draftError")}),120);return()=>{active=false;clearTimeout(timer)}},[files,minutes,source,draftId,restored,toolId]);
 async function persistDraft(){setDraftReady(false);try{if(!files[0]||!draftId||minutes<=0)throw new Error("NO_DRAFT");await savePaidTaskDraft({id:draftId,toolId,files:files.slice(0,1),state:{minutes,source}});setDraftReady(true)}catch(e){setError("draftError");throw e}}
 async function run(){const f=files[0];if(!f||running.current)return;running.current=true;const current=++generation.current;setBusy(true);setError(null);setSegments([]);original.current=[];setProgress(0);try{const r=await transcribeLocal(f,p=>{if(current===generation.current)setProgress(Math.round(p*100))},source);if(current!==generation.current)return;original.current=r.segments.map(segment=>({...segment}));setSegments(r.segments)}catch(e){if(current===generation.current)setError(e instanceof Error&&e.message.endsWith("TRANSCRIPT_EMPTY")?"emptyTranscript":"fileError");throw e}finally{running.current=false;if(current===generation.current)setBusy(false)}}
 const exports=useMemo(()=>transcriptExports(segments),[segments]);
 const text=segments.map(segment=>segment.text.trim()).filter(Boolean).join('\n');
 return <div className={styles.split}><div>
  <FileDropzone accept={video?"video/*,audio/*,.mp4,.mov,.m4v,.mkv,.webm,.wav,.mp3,.m4a,.aac,.ogg,.opus,.flac":"audio/*,.wav,.mp3,.m4a,.aac,.ogg,.opus,.flac"} files={files} onChange={f=>{setAuthorizedInput(Boolean(f[0]));generation.current++;setDraftReady(false);setFiles(f);setSegments([]);original.current=[];setError(null);setDraftId(f[0]?newPaidTaskDraftId():"")}} disabled={busy||!restored} kind="media" maxSizeMB={250}/>
  </div><div className={`${styles.settings} space-y-4`}>
  {(!files.length || !restored) && <p className="text-sm text-[var(--lx-muted)]"><LxText zh="请选择音频或视频文件" en="Choose a media file to continue" ja="メディアファイルを選択" ko="미디어 파일을 선택하세요" fr="Sélectionnez un fichier multimédia" de="Mediendatei auswählen" es="Selecciona un archivo multimedia" pt="Selecione um arquivo de mídia" ar="اختر ملف وسائط للمتابعة" /></p>}
  {files.length>0&&<label className="flex max-w-xs flex-col gap-1.5 text-sm">
   {lang==="zh"?"原始语言":"Original language"}
   <select value={source} disabled={busy} onChange={event=>setSource(event.target.value)} className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2">
    <option value="auto">{lang==="zh"?"自动识别":"Auto detect"}</option>
    {SOURCE_LANGUAGES.map(([code,name])=><option key={code} value={code}>{name}</option>)}
   </select>
  </label>}
  {files.length>0&&restored&&(freeAcceptance?<button type="button" data-testid="acceptance-start-transcription" disabled={busy||minutes<=0} onClick={()=>void run().catch(()=>{})} className="min-h-11 rounded-xl bg-[var(--lx-fg)] px-4 py-2 font-semibold text-[var(--lx-bg)] disabled:opacity-50">{lang==="zh"?"开始转文字":"Transcribe"}</button>:<PaidActionButton toolId={toolId} quantity={minutes} draftId={draftId} draftReady={draftReady} beforePayment={persistDraft} metadata={{minutes,mode:"local-open-model"}} onPaid={run} label={plainText(lang,"price")}/>)}
  {busy&&<p className="text-sm text-[var(--lx-muted)]">{plainText(lang,"working")} {progress}%</p>}
  {draftReady&&<p role="status" data-testid="draft-saved" className="text-xs text-[var(--lx-muted)]">{plainText(lang,"draftSaved")}</p>}
  {error&&<p role="alert" className="text-sm text-[var(--lx-danger)]">{error==="emptyTranscript"
   ?<LxText zh="没有识别到语音。请检查原文件是否有声音，或换一段清晰的录音重试。" en="No speech was recognized. Check the file audio or try a clearer recording." ja="音声を認識できませんでした。音声を確認するか、より明瞭な録音をお試しください。" ko="음성을 인식하지 못했습니다. 파일의 소리를 확인하거나 더 선명한 녹음으로 다시 시도하세요." fr="Aucune parole reconnue. Vérifiez le son du fichier ou essayez un enregistrement plus clair." de="Keine Sprache erkannt. Prüfen Sie den Ton oder versuchen Sie eine klarere Aufnahme." es="No se reconoció voz. Comprueba el audio o prueba con una grabación más clara." pt="Não foi reconhecida fala. Verifique o áudio ou tente uma gravação mais clara." ar="لم يتم التعرف على كلام. تحقق من صوت الملف أو جرّب تسجيلاً أوضح."/>
   :plainText(lang,error)}</p>}
  {segments.length>0&&<div className="space-y-3">
   <p className="text-sm text-[var(--lx-muted)]">{lang==='zh'?'点一下文字就能校对，文字稿和字幕会一起更新。':'Tap the words to correct them. The transcript and subtitles update together.'}</p>
   <details open className="rounded-2xl border border-[var(--lx-line)] p-4"><summary className="cursor-pointer font-medium">{lang==='zh'?'校对文字':'Review text'}</summary><div className="mt-4 space-y-3">{segments.map((segment,index)=><label key={index} className="block"><span className="text-xs tabular-nums text-[var(--lx-muted)]">{index+1} · {segment.start.toFixed(1)}–{segment.end.toFixed(1)} s</span><textarea aria-label={`${lang==='zh'?'字幕':'Subtitle'} ${index+1}`} value={segment.text} onChange={event=>setSegments(previous=>editTranscriptSegment(previous,index,event.target.value))} rows={2} className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] p-3"/></label>)}</div><button type="button" onClick={()=>setSegments(original.current.map(segment=>({...segment})))} className="mt-3 min-h-11 rounded-xl border border-[var(--lx-line)] px-4 text-sm">{lang==='zh'?'恢复识别原文':'Restore recognized text'}</button></details>
   {text&&<ResultPanel files={exports} sourceSlug={toolId}/>}
  </div>}
 </div></div>;
}
