"use client";
import styles from "./ToolWorkspace.module.css";
import {parseSubtitleWorkspace,buildSubtitleWorkspace} from '@/lib/tools/shared/subtitle-workspace';
import ToolUiText from "@/components/tools/ToolUiText";
import EditableNumberInput from "@/components/ui/EditableNumberInput";

import {useMemo,useRef,useState} from "react";
import {claimToolStart,ToolAccessError,toolAccessMessage} from "@/lib/tools/commerce/tool-start-client";
import ResultPanel from "@/components/tools/ResultPanel";
import {useLingxiLang,type LingxiLang} from "@/lib/lingxi-i18n";
import type {ToolResultFile} from "@/lib/tools/types";
type C={load:string;paste:string;shift:string;prepare:string;ready:string;error:string};
const D:Record<LingxiLang,C>={zh:{load:"载入字幕（SRT / VTT / ASS / SSA / SBV）",paste:"也可以直接粘贴字幕文本。",shift:"整体时间偏移（毫秒）",prepare:"生成字幕文件",ready:"字幕已经校正并生成三种导出格式。",error:"字幕处理没有完成"},en:{load:"Load subtitles (SRT / VTT / ASS / SSA / SBV)",paste:"You can also paste subtitle text.",shift:"Global shift (ms)",prepare:"Create subtitle files",ready:"Subtitle timeline corrected and export files are ready.",error:"Subtitle processing failed"},ja:{load:"字幕を読み込む (SRT/VTT/ASS/SSA/SBV)",paste:"字幕を直接貼り付けできます。",shift:"全体オフセット（ms）",prepare:"字幕ファイルを生成",ready:"字幕を校正しました。",error:"字幕処理失敗"},ko:{load:"자막 불러오기 (SRT/VTT/ASS/SSA/SBV)",paste:"자막을 붙여넣을 수 있습니다.",shift:"전체 이동(ms)",prepare:"자막 파일 생성",ready:"자막이 보정되었습니다.",error:"자막 처리 실패"},fr:{load:"Charger des sous-titres (SRT/VTT/ASS/SSA/SBV)",paste:"Vous pouvez coller le texte.",shift:"Décalage global (ms)",prepare:"Créer les fichiers",ready:"Sous-titres corrigés.",error:"Échec"},de:{load:"Untertitel laden (SRT/VTT/ASS/SSA/SBV)",paste:"Text kann eingefügt werden.",shift:"Globale Verschiebung (ms)",prepare:"Dateien erstellen",ready:"Untertitel korrigiert.",error:"Fehler"},es:{load:"Cargar subtítulos (SRT/VTT/ASS/SSA/SBV)",paste:"También puedes pegar texto.",shift:"Desplazamiento global (ms)",prepare:"Crear archivos",ready:"Subtítulos corregidos.",error:"Error"},pt:{load:"Carregar legendas (SRT/VTT/ASS/SSA/SBV)",paste:"Também pode colar texto.",shift:"Deslocamento global (ms)",prepare:"Criar arquivos",ready:"Legendas corrigidas.",error:"Erro"},ar:{load:"تحميل الترجمة (SRT/VTT/ASS/SSA/SBV)",paste:"يمكن لصق النص.",shift:"إزاحة عامة (ms)",prepare:"إنشاء الملفات",ready:"تم تصحيح الترجمة.",error:"خطأ"}};
const SIMPLE:Record<LingxiLang,readonly [string,string,string,string,string]>={
 zh:['提前 0.5 秒','延后 0.5 秒','恢复原时间','精细调整（可选）','先检查字幕文件的时间与文字，再重新生成。'],
 en:['0.5 seconds earlier','0.5 seconds later','Reset timing','Fine adjustment (optional)','Check the subtitle timing and text, then try again.'],
 ja:['0.5秒早く','0.5秒遅く','元の時間に戻す','詳細調整（任意）','字幕の時間と文字を確認して再試行してください。'],
 ko:['0.5초 빠르게','0.5초 늦게','시간 초기화','세부 조정 (선택)','자막 시간과 텍스트를 확인하고 다시 시도하세요.'],
 fr:['Avancer de 0,5 s','Retarder de 0,5 s','Réinitialiser','Réglages précis (facultatif)','Vérifiez les horaires et le texte, puis réessayez.'],
 de:['0,5 s früher','0,5 s später','Zurücksetzen','Feineinstellung (optional)','Prüfe Zeiten und Text und versuche es erneut.'],
 es:['0,5 s antes','0,5 s después','Restablecer tiempos','Ajuste preciso (opcional)','Revisa los tiempos y el texto y vuelve a intentarlo.'],
 pt:['0,5 s antes','0,5 s depois','Redefinir tempos','Ajuste preciso (opcional)','Confira os tempos e o texto e tente novamente.'],
 ar:['تقديم 0.5 ثانية','تأخير 0.5 ثانية','إعادة ضبط التوقيت','ضبط دقيق (اختياري)','تحقق من توقيت الترجمة والنص ثم أعد المحاولة.'],
};
export default function SubtitleWorkbench(){
 const {lang}=useLingxiLang(),c=D[lang]??D.en,simple=SIMPLE[lang]??SIMPLE.en;
 const [raw,setRaw]=useState(''),[shift,setShift]=useState(0),[scale,setScale]=useState(1),[fromFps,setFromFps]=useState(0),[toFps,setToFps]=useState(0),[trimLines,setTrimLines]=useState(true),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [output,setOutput]=useState<{key:string;files:ToolResultFile[]}>();
 const lock=useRef(false),request=useRef<string|null>(null),fileVersion=useRef(0);
 const [batch,setBatch]=useState<{name:string;raw:string}[]>([]);
 const key=JSON.stringify([raw,batch.map(item=>item.name+item.raw.length),shift,scale,fromFps,toFps,trimLines]);
 const results=output?.key===key?output.files:[];
 const count=useMemo(()=>{try{return parseSubtitleWorkspace(raw).length}catch{return 0}},[raw]);
 async function acceptFiles(files:File[]){
  if(lock.current)return;
  lock.current=true;setBusy(true);
  const current=++fileVersion.current;setOutput(undefined);setError('');
  try{
   const picked=files.slice(0,20);
   if(picked.some(file=>file.size>5*1024*1024))throw Error('FILE_TOO_LARGE');
   const loaded=await Promise.all(picked.map(async file=>({name:file.name,raw:await file.text()})));
   if(current!==fileVersion.current)return;
   setBatch(loaded);setRaw(loaded[0]?.raw||'');
  }catch{if(current===fileVersion.current)setError(simple[4])}
  finally{lock.current=false;setBusy(false)}
 }
 async function prepare(){
  if(lock.current)return;
  lock.current=true;setBusy(true);setError('');setOutput(undefined);
  try{
   // Validate the entire input before consuming an allowance. Never omit a broken cue silently.
   const sources=batch.length>1?batch:[{name:'subtitle',raw}];
   const builtAll=sources.map(item=>({name:item.name.replace(/\.[^.]+$/,''),built:buildSubtitleWorkspace(item.raw,{shift,scale,fromFps,toFps,trimLines})}));
   request.current??=crypto.randomUUID();await claimToolStart('subtitle-tools',1,request.current);
   const file=(name:string,text:string,mime:string):ToolResultFile=>{const blob=new Blob([text],{type:mime});return{name,blob,mime,size:blob.size}};
   const files=builtAll.flatMap(({name,built})=>[
    file(`${name}.srt`,built.srt,'application/x-subrip;charset=utf-8'),
    file(`${name}.vtt`,built.vtt,'text/vtt;charset=utf-8'),
    file(`${name}.ass`,built.ass,'text/plain;charset=utf-8'),
    file(`${name}.sbv`,built.sbv,'text/plain;charset=utf-8'),
    file(`${name}.txt`,built.txt,'text/plain;charset=utf-8'),
   ]);
   setOutput({key,files});request.current=null;
  }catch(e){setError(e instanceof ToolAccessError?toolAccessMessage(lang,e.code):simple[4])}
  finally{lock.current=false;setBusy(false)}
 }
 return <div className={styles.split}><div className="space-y-3">
  <label onDragOver={event=>event.preventDefault()} onDrop={event=>{event.preventDefault();const files=Array.from(event.dataTransfer.files||[]);if(files.length)void acceptFiles(files)}} className="block cursor-pointer rounded-2xl border border-dashed border-[var(--lx-line)] bg-[var(--lx-soft)] p-7 text-center"><input disabled={busy} type="file" accept=".srt,.vtt,.ass,.ssa,.sbv,text/plain,text/vtt" multiple className="hidden" onChange={event=>{const files=Array.from(event.target.files||[]);event.target.value='';if(files.length)void acceptFiles(files)}}/><b>{c.load}</b><p className="mt-1 text-sm text-[var(--lx-muted)]">{c.paste}</p></label>
  {batch.length>1&&<p className="text-sm text-[var(--lx-muted)]">{batch.length} × {batch.map(item=>item.name).join('、')}</p>}
  <p className="text-sm text-[var(--lx-muted)]">{lang==='zh'?'每天免费校对 1 次（管理员每天 10 次），用完开通全场工具包更划算。字幕只在你的设备上处理，不上传。支持 SRT、VTT、ASS、SSA、SBV 互转，可批量添加多个文件；下方文本框可直接改字校对。':'One free proofread a day (admins: 10); after that the all-tools pass is better value. Subtitles are processed only on your device. Converts between SRT, VTT, ASS, SSA and SBV, in batches; edit the text below to proofread.'}</p>
  <textarea aria-label={c.load} disabled={busy} rows={14} value={raw} onChange={event=>{fileVersion.current++;setRaw(event.target.value);setBatch(prev=>prev.length===1?[{...prev[0],raw:event.target.value}]:prev);setError('')}} className="w-full rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-4 font-mono text-sm"/>
  </div><div className={`${styles.settings} space-y-4`}>
  <fieldset disabled={busy} className="space-y-4">
   <div className="flex flex-wrap items-center gap-2"><button type="button" onClick={()=>setShift(value=>value-500)} className="min-h-11 rounded-xl border border-[var(--lx-line)] px-4">{simple[0]}</button><button type="button" onClick={()=>setShift(value=>value+500)} className="min-h-11 rounded-xl border border-[var(--lx-line)] px-4">{simple[1]}</button><button type="button" onClick={()=>{setShift(0);setScale(1);setFromFps(0);setToFps(0)}} className="min-h-11 rounded-xl border border-[var(--lx-line)] px-4">{simple[2]}</button><output aria-live="polite" className="text-sm tabular-nums">{shift>0?'+':''}{shift/1000} s</output></div>
   <details className="rounded-xl border border-[var(--lx-line)] p-4"><summary className="cursor-pointer text-sm">{simple[3]}</summary><div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <label className="text-sm text-[var(--lx-muted)]">{c.shift}<EditableNumberInput type="number" value={shift} onChange={event=>setShift(Number(event.target.value))} className="mt-1 w-full rounded-lg border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2"/></label>
    <label className="text-sm text-[var(--lx-muted)]"><ToolUiText text="时间缩放 ×"/><EditableNumberInput type="number" min=".1" max="10" step=".001" value={scale} onChange={event=>setScale(Number(event.target.value))} className="mt-1 w-full rounded-lg border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2"/></label>
    <label className="text-sm text-[var(--lx-muted)]"><ToolUiText text="原 FPS"/><EditableNumberInput type="number" min="0" step=".001" value={fromFps} onChange={event=>setFromFps(Number(event.target.value))} className="mt-1 w-full rounded-lg border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2"/></label>
    <label className="text-sm text-[var(--lx-muted)]"><ToolUiText text="目标 FPS"/><EditableNumberInput type="number" min="0" step=".001" value={toFps} onChange={event=>setToFps(Number(event.target.value))} className="mt-1 w-full rounded-lg border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2"/></label>
   </div></details>
   <label className="flex items-center gap-2 text-sm text-[var(--lx-muted)]"><input type="checkbox" checked={trimLines} onChange={event=>setTrimLines(event.target.checked)}/><ToolUiText text="清理每条字幕首尾空格与空行"/></label>
  </fieldset>
  <button disabled={busy||!raw.trim()} aria-busy={busy} onClick={()=>void prepare()} className="min-h-11 rounded-xl bg-[var(--lx-ink)] px-4 py-2.5 text-sm text-[var(--lx-bg)] disabled:opacity-40">{c.prepare}{count?` · ${count}`:''}</button>
  {!!results.length&&<ResultPanel files={results} messageZh={c.ready} messageEn={c.ready}/>}
  {error&&<p role="alert" className="text-sm text-[var(--lx-danger)]">{error}</p>}
 </div></div>
}
