"use client";
import {useEffect,useState} from "react";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import {plainText} from "@/lib/tools/plain-copy";
import {deliveryFile,downloadBlob,miniLikeEnvironment,privateMobilePreview,shareFileReady} from "@/lib/tools/shared/download";
import {ensureToolExportAccess,isExportAccessGranted} from "@/lib/tools/commerce/export-access-client";
import {fileDeliveryCopy} from "@/lib/tools/shared/file-delivery-copy";
import {readTextResultPreview} from "@/lib/tools/shared/text-result-preview";

export default function ResultFileActions({blob,name,saveLabel}:{blob:Blob;name:string;saveLabel?:string}) {
 const {lang}=useLingxiLang(),c=fileDeliveryCopy(lang);
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState<number|null>(null),[help,setHelp]=useState(false),[audio,setAudio]=useState(""),[image,setImage]=useState(""),[sharePrepared,setSharePrepared]=useState(false);
 const [textPreview,setTextPreview]=useState<{text:string;truncated:boolean}|null>(null);
 useEffect(()=>{
  let active=true;setTextPreview(null);
  void readTextResultPreview(blob,name).then(preview=>{if(active)setTextPreview(preview)},()=>{});
  return()=>{active=false};
 },[blob,name]);
 useEffect(()=>{
  setNotice(null);setHelp(false);setSharePrepared(false);setAudio("");setImage("");
  const file=deliveryFile(blob,name),isAudio=file.type.startsWith("audio/"),isImage=/^image\/(png|jpeg|webp|gif|avif|bmp)$/.test(file.type);
  if(!isAudio&&!isImage)return;
  const url=URL.createObjectURL(file);if(isAudio)setAudio(url);else setImage(url);
  return()=>URL.revokeObjectURL(url);
 },[blob,name]);
 async function save(){setBusy(true);try{await downloadBlob(blob,name);setNotice(5);if(miniLikeEnvironment())setHelp(true)}catch{setNotice(4);setHelp(true)}finally{setBusy(false)}}
 async function send(){
 setBusy(true);
 try{
  const payload={files:[deliveryFile(blob,name)]};
  if(!navigator.share||!navigator.canShare||!navigator.canShare(payload)){setNotice(3);setHelp(true);return}
  if(!isExportAccessGranted(blob)){
   // Authorization may involve network/payment and can consume transient activation.
   // Never call native share after this await. Require one more explicit user tap.
   await ensureToolExportAccess(blob,name,"save");
   setSharePrepared(true);setNotice(11);return;
  }
  const outcome=await shareFileReady(blob,name);
  setNotice(outcome==="shared"?1:outcome==="cancelled"?2:outcome==="unsupported"?3:4);
  if(outcome!=="shared")setHelp(true);
 }catch(error){setNotice(error instanceof Error&&error.message==="EXPORT_CANCELLED"?2:4);setHelp(true)}finally{setBusy(false)}
}
 async function temporary(){setBusy(true);try{await privateMobilePreview(blob,name)}catch{setNotice(10)}finally{setBusy(false)}}
 return <div className="min-w-0 w-full space-y-3" data-testid="result-file-actions">
  {image&&<img src={image} alt={name} loading="lazy" decoding="async" className="max-h-80 max-w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] object-contain"/>}
  {textPreview!==null&&<details className="rounded-xl border border-[var(--lx-line)] p-3"><summary className="cursor-pointer text-sm">{lang==='zh'?'预览文字':'Preview text'}</summary><pre dir="auto" className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap break-words text-sm">{textPreview.text}</pre>{textPreview.truncated&&<p className="mt-2 text-xs text-[var(--lx-muted)]">{lang==='zh'?'这里只显示开头部分，保存文件可查看完整内容。':'This preview shows the beginning. Save the file for the complete content.'}</p>}</details>}
  {audio&&<audio aria-label={name} className="block w-full max-w-full" controls preload="metadata" src={audio}/>}
  <div className="flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={save} className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm font-medium text-[var(--lx-bg)]">{busy?plainText(lang,"working"):(saveLabel||plainText(lang,"save"))}</button><button type="button" disabled={busy} onClick={send} className="rounded-xl border border-[var(--lx-line)] px-5 py-2.5 text-sm">{sharePrepared?c[12]:c[0]}</button></div>
  {notice!==null&&<p role="status" className="break-words text-sm leading-6 text-[var(--lx-muted)]">{c[notice]}</p>}
  <details open={help} onToggle={e=>setHelp(e.currentTarget.open)} className="text-sm leading-6 text-[var(--lx-muted)]"><summary className="cursor-pointer">{c[6]}</summary><p className="mt-2">{c[7]}</p><p className="mt-3">{c[8]}</p><button type="button" disabled={busy} onClick={temporary} className="mt-2 rounded-xl border px-3 py-2 text-left">{c[9]}</button></details>
 </div>;
}
