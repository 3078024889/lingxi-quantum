"use client";
import {useToolUiCopy} from "@/components/tools/ToolUiText";
import {useEffect,useMemo,useRef,useState} from "react";
import {usePreferredCurrency} from "@/components/CurrencyPreferenceProvider";
import {deliveryText} from "@/lib/tools/commerce/delivery-copy";
import {draftFiles,loadPaidTaskDraft,newPaidTaskDraftId,savePaidTaskDraft,deletePaidTaskDraft} from "@/lib/tools/workspace/paid-task-draft";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import {privacyText} from "@/lib/privacy-tools-i18n";

import ToolWorkspaceFrame from "./ToolWorkspaceFrame";
import styles from "./ToolWorkspace.module.css";
import type {ReactNode} from "react";
import {ensureBurnNoteAccess} from '@/lib/tools/commerce/export-access-client';
import {METERED_EXPORT_TOOL_ID} from '@/lib/tools/commerce/metered-catalog';
import {claimToolStart,ToolAccessError,toolAccessMessage,TOOL_PASS_ENFORCED} from '@/lib/tools/commerce/tool-start-client';
import {encryptBurnText} from '@/lib/tools/shared/burn-crypto';

type Mode="once"|"timed"|"limited"|"fast";
type PreparedFile={id:string;name:string;size:number;type:string;uploadUrl:string};
type TextTask={key:string;hasPassword?:boolean;body:{ciphertext:string;iv:string;ttlMinutes:number;mode:Mode;maxViews:number;viewDurationSeconds:number|null}};
type PendingTextTask={id:string;signature:string;blob:Blob;task:TextTask;accessRequestId?:string};

export default function BurnAfterReadWorkbench({guide}: {guide?: ReactNode}){
 const toolUiCopy=useToolUiCopy();
 const{lang}=useLingxiLang();const t=(k:string)=>privacyText(lang,k);
 const[text,setText]=useState(""),[mode,setMode]=useState<Mode>("once"),[ttl,setTtl]=useState(1440),[views,setViews]=useState(1),[duration,setDuration]=useState(30);
 const[password,setPassword]=useState(""),[noteId,setNoteId]=useState(""),[noteStatus,setNoteStatus]=useState("");
 const[files,setFiles]=useState<File[]>([]),[link,setLink]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[copied,setCopied]=useState(false);
 const total=useMemo(()=>files.reduce((n,f)=>n+f.size,0),[files]);
 const totalMb=Math.max(1,Math.ceil(total/1024/1024));
 const {currency}=usePreferredCurrency();
 const [pendingQuote,setPendingQuote]=useState("");
 const [draftId,setDraftId]=useState("");
 const filesClaimed=useRef(false);
 const passReceipt=useRef<string>("");
 const passEncryption=useRef<{signature:string;value:{key:string;iv:string;ciphertext:string}}|null>(null);
 const processing=useRef(false),finished=useRef(new Set<string>()),pollTimer=useRef<ReturnType<typeof setInterval>|null>(null);
 const textTask=useRef<PendingTextTask|null>(null),[recoverText,setRecoverText]=useState<PendingTextTask|null>(null);
 const stopPoll=()=>{if(pollTimer.current){clearInterval(pollTimer.current);pollTimer.current=null}};
 useEffect(()=>()=>stopPoll(),[]);
 useEffect(()=>{const id=new URLSearchParams(location.search).get('resumeDraft');if(!id)return;void loadPaidTaskDraft<any>(id).then(d=>{if(d?.toolId!=='burn-after-read-file')return;setFiles(draftFiles(d));setDraftId(id);setText(d.state.text||'');setMode(d.state.mode||'once');setTtl(d.state.ttl||1440);setViews(d.state.views||1);setDuration(d.state.duration||30);setPendingQuote(d.state.quoteId||'')}).catch(()=>setError(deliveryText(lang,'failed')))},[]);
 useEffect(()=>{const id=new URLSearchParams(location.search).get('resumeDraft');if(!id)return;void loadPaidTaskDraft<any>(id).then(async d=>{if(d?.toolId!==METERED_EXPORT_TOOL_ID||d.state?.operation!=='burn-note'||d.state?.toolId!=='burn-after-read'||!d.file)return;const task=JSON.parse(await d.file.text()) as TextTask;await deliverText({id,blob:d.file,task,signature:''})}).catch(()=>setError(deliveryText(lang,'failed')))},[]);

 async function encryptedText(){
   return encryptBurnText(text,password);
 }
 function linkFor(id:string,token:string,key:string,hasPassword:boolean){
   return `${location.origin}/tools/burn-after-read/${id}#k=${key}&t=${encodeURIComponent(token)}${hasPassword?"&pw=1":""}`;
 }
 async function manage(action:"status"|"destroy"){
   if(!noteId)return;
   if(action==="destroy"&&!window.confirm(t("destroyConfirm")))return;
   try{
     const r=await fetch("/api/tools/burn-after-read/manage",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"content-type":"application/json"},body:JSON.stringify({id:noteId,action})});
     const d=await r.json().catch(()=>({}));
     if(!r.ok){setNoteStatus(t("statusUnknown"));return}
     if(action==="destroy"){setNoteStatus(t("destroyed"));setLink("");return}
     setNoteStatus(d.state==="waiting"?t("statusWaiting"):d.state==="viewed"?`${t("statusViewed")} · ${t("viewsUsed")} ${d.viewsUsed}/${d.maxViews} ${t("times")}`:d.state==="consumed"?t("statusConsumed"):t("statusExpired"));
   }catch{setNoteStatus(t("statusUnknown"))}
 }

 async function createText(){
   if(!text.trim()&&recoverText){await deliverText(recoverText);return}
   if(!text.trim())return;
   const signature=JSON.stringify({text,ttl,mode,views,duration,password});
   if(textTask.current?.signature===signature){await deliverText(textTask.current);return}
   setBusy(true);setError('');
   try{
    const accessRequestId=process.env.NEXT_PUBLIC_TOOL_FREE_ACCEPTANCE==="true"
      ?undefined
      :(await claimToolStart('burn-after-read',1)).requestId;
    const enc=await encryptedText();
    const task:TextTask={key:enc.key,hasPassword:enc.hasPassword,body:{ciphertext:enc.ciphertext,iv:enc.iv,ttlMinutes:ttl,mode,maxViews:mode==='limited'?views:1,viewDurationSeconds:mode==='fast'?duration:null}};
    const pending:PendingTextTask={id:crypto.randomUUID(),signature,task,blob:new Blob([JSON.stringify(task)],{type:'application/json'}),accessRequestId};textTask.current=pending;
    await deliverText(pending);
   }catch(e){setError(e instanceof ToolAccessError?toolAccessMessage(lang,e.code):deliveryText(lang,'failed'))}finally{setBusy(false)}
 }
 async function deliverText(pending:PendingTextTask){
   setBusy(true);setError('');setLink('');setRecoverText(pending);
   try{
    if(process.env.NEXT_PUBLIC_TOOL_FREE_ACCEPTANCE!=="true")await ensureBurnNoteAccess(pending.blob,pending.id);
    const r=await fetch("/api/tools/burn-after-read/create",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({...pending.task.body,exportRequestId:pending.id,accessRequestId:pending.accessRequestId})});
    const d=await r.json().catch(()=>({}));
    if(r.status===401){setError(deliveryText(lang,"login"));return}
    if(!r.ok)throw new Error(d.error||"CREATE_FAILED");
    if(!d.token)throw new Error("REVEAL_TOKEN_MISSING");
    setLink(linkFor(d.id,String(d.token),pending.task.key,Boolean((pending.task as any).hasPassword)));setNoteId(d.id);setNoteStatus('');setText('');textTask.current=null;setRecoverText(null);await deletePaidTaskDraft(pending.id);
   }catch{setError(lang==="zh"?"暂时无法生成，请稍后再试。":"Unable to create the link right now.")}
   finally{setBusy(false)}
 }

 async function uploadPrepared(items:PreparedFile[]){
   for(let i=0;i<items.length;i++){
     const meta=items[i],file=files[i];
     const r=await fetch(meta.uploadUrl,{method:"PUT",headers:{"content-type":file.type||"application/octet-stream"},body:file});
     if(!r.ok)throw new Error("UPLOAD_FAILED");
   }
 }

 async function preparePaidShare(quoteId:string){
   if(processing.current||finished.current.has(quoteId))return;
   processing.current=true;setBusy(true);stopPoll();
   try{
   const saved=sessionStorage.getItem(`lingxifield:burn-encryption:${quoteId}`);
   const enc=saved?JSON.parse(saved):await encryptedText();
   sessionStorage.setItem(`lingxifield:burn-encryption:${quoteId}`,JSON.stringify(enc));
   const r=await fetch("/api/tools/burn-after-read/file/prepare",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({
     quoteId,ciphertext:enc.ciphertext,iv:enc.iv,ttlMinutes:ttl,mode,maxViews:mode==="limited"?views:1,viewDurationSeconds:mode==="fast"?duration:null,
     files:files.map(f=>({name:f.name,size:f.size,type:f.type||"application/octet-stream"}))
   })});
   const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"PREPARE_FAILED");
   if(!d.alreadyReady)await uploadPrepared(d.files||[]);
   const done=await fetch("/api/tools/burn-after-read/file/complete",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({id:d.id})});
   if(!done.ok)throw new Error("UPLOAD_INCOMPLETE");
   if(!d.token)throw new Error("REVEAL_TOKEN_MISSING");
   finished.current.add(quoteId);setPendingQuote("");sessionStorage.removeItem("lingxifield:burn-file-quote");sessionStorage.removeItem("lingxifield:burn-file-state");
   setLink(linkFor(d.id,String(d.token),enc.key,Boolean((enc as any).hasPassword)));setNoteId(d.id);setNoteStatus('');setText("");setFiles([]);
   if(draftId)await deletePaidTaskDraft(draftId);setDraftId("");
   const clean=new URL(location.href);clean.searchParams.delete('resumeDraft');clean.searchParams.delete('resumeQuote');history.replaceState(null,'',clean.pathname+clean.search);
   }finally{processing.current=false;setBusy(false)}
 }

 async function uploadPassShare(){
   if(processing.current||!files.length)return;
   processing.current=true;setBusy(true);setError("");setLink("");
   try{
     let receiptId=passReceipt.current;
     if(!receiptId){
       const ticket=await claimToolStart("burn-after-read",files.length);
       receiptId=String(ticket.requestId||"");
       if(!receiptId)throw new Error("TOOL_USE_RECEIPT_REQUIRED");
       passReceipt.current=receiptId;
       filesClaimed.current=true;
     }
     const signature=JSON.stringify({
       text,ttl,mode,views,duration,password,
       files:files.map(f=>({name:f.name,size:f.size,type:f.type}))
     });
     let enc=passEncryption.current?.signature===signature?passEncryption.current.value:null;
     if(!enc){
       enc=await encryptedText();
       passEncryption.current={signature,value:enc};
     }
     const prepare=await fetch("/api/tools/burn-after-read/file/prepare",{
       method:"POST",credentials:"same-origin",cache:"no-store",
       headers:{"content-type":"application/json"},
       body:JSON.stringify({
         accessRequestId:receiptId,operationId:receiptId,
         ciphertext:enc.ciphertext,iv:enc.iv,ttlMinutes:ttl,
         mode,maxViews:mode==="limited"?views:1,
         viewDurationSeconds:mode==="fast"?duration:null,
         files:files.map(f=>({name:f.name,size:f.size,type:f.type||"application/octet-stream"}))
       })
     });
     const d=await prepare.json().catch(()=>({}));
     if(!prepare.ok)throw new Error(String(d.error||"PREPARE_FAILED"));
     if(!d.alreadyReady)await uploadPrepared(d.files||[]);
     const complete=await fetch("/api/tools/burn-after-read/file/complete",{
       method:"POST",credentials:"same-origin",cache:"no-store",
       headers:{"content-type":"application/json"},body:JSON.stringify({id:d.id})
     });
     if(!complete.ok)throw new Error("UPLOAD_INCOMPLETE");
     if(!d.token)throw new Error("REVEAL_TOKEN_MISSING");
     setLink(linkFor(d.id,String(d.token),enc.key,Boolean((enc as any).hasPassword)));setNoteId(d.id);setNoteStatus('');
     setText("");setFiles([]);filesClaimed.current=false;
     passReceipt.current="";passEncryption.current=null;
   }catch(error){
     setError(error instanceof ToolAccessError?toolAccessMessage(lang,error.code):
       lang==="zh"?"加密文件暂时未能完成，当前任务可以重试。":"The encrypted file could not be completed. This task can be retried.");
   }finally{processing.current=false;setBusy(false);}
 }

 async function payAndUpload(){
   if(!files.length)return;
   setBusy(true);setError("");setLink("");
   try{
     if(!filesClaimed.current){await claimToolStart("burn-after-read",files.length);filesClaimed.current=true;}
     const taskId=draftId||newPaidTaskDraftId();
     await savePaidTaskDraft({id:taskId,toolId:'burn-after-read-file',files,state:{text,mode,ttl,views,duration,quoteId:pendingQuote}});setDraftId(taskId);
     let id=pendingQuote;
     if(id){const status=await fetch(`/api/tools/pay/status?quoteId=${encodeURIComponent(id)}`,{cache:"no-store"});const state=await status.json();if(!status.ok)throw new Error("PAYMENT_STATUS_UNAVAILABLE");if(state.paid){await preparePaidShare(id);return}}
     else{
      const q=await fetch("/api/tools/quote",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({toolId:"burn-after-read-file",quantity:totalMb,currency,metadata:{bytes:total,fileCount:files.length,draftId:taskId}})});
      const result=await q.json().catch(()=>({}));
      if(!q.ok)throw new Error(result.error||"QUOTE_FAILED");
      id=result.id;setPendingQuote(id);
     }
     const d={id};
     await savePaidTaskDraft({id:taskId,toolId:'burn-after-read-file',files,state:{text,mode,ttl,views,duration,quoteId:id}});
     sessionStorage.setItem("lingxifield:burn-file-quote",d.id);
     sessionStorage.setItem("lingxifield:burn-file-state",JSON.stringify({text,mode,ttl,views,duration}));
     const returnPath=`/tools/burn-after-read?resumeDraft=${encodeURIComponent(taskId)}&resumeQuote=${encodeURIComponent(id)}`;
     const payUrl=`/tools/pay?quoteId=${encodeURIComponent(d.id)}&return=${encodeURIComponent(returnPath)}`;
     const w=window.open(payUrl,"lingxi-pay","width=620,height=820");
     if(!w){location.assign(payUrl);return}
     stopPoll();let checking=false;
     pollTimer.current=setInterval(async()=>{if(checking)return;checking=true;try{const r=await fetch(`/api/tools/pay/status?quoteId=${encodeURIComponent(d.id)}`,{cache:"no-store"});const state=await r.json();if(r.ok&&state.paid)await preparePaidShare(d.id)}catch{setError(deliveryText(lang,'failed'))}finally{checking=false}},2000);
     setBusy(false);
   }catch{
     setBusy(false);setError(lang==="zh"?"暂时无法开始上传，请稍后再试。":"Unable to start the upload right now.");
   }
 }

 async function copy(){if(!link)return;await navigator.clipboard.writeText(link);setCopied(true);setTimeout(()=>setCopied(false),1500)}
 async function share(){if(!link)return;if(navigator.share)await navigator.share({title:t("burnTitle"),text:link}).catch(()=>{});else await copy()}
 function email(){if(link)location.href=`mailto:?subject=${encodeURIComponent(t("burnTitle"))}&body=${encodeURIComponent(link)}`}

 const modes:[Mode,string,string][]=[["once",t("once"),t("onceD")],["timed",t("timed"),t("timedD")],["limited",t("limited"),t("limitedD")],["fast",t("fast"),t("fastD")]];
 return <ToolWorkspaceFrame title={t("burnTitle")} intro={t("burnLead")} guide={guide}>
  <div className="mb-4 rounded-2xl bg-[var(--lx-soft)] p-4 text-sm leading-6 text-[var(--lx-ink)]">
   <p>{t("quota")}</p>
   <p className="mt-2"><b>{t("encTitle")}</b></p>
   <p>{t("encText")}</p>
   <p className="mt-1">{t("encFiles")}</p>
   <p className="mt-1 text-[var(--lx-muted)]">{t("encWarn")}</p>
  </div>


  <div className={styles.split}><div>
   <textarea aria-label={toolUiCopy("输入要分享的私密内容，也可以只上传文件…")} value={text} onChange={e=>setText(e.target.value)} maxLength={120000} rows={7} placeholder={toolUiCopy("输入要分享的私密内容，也可以只上传文件…")} className="w-full rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-soft)] p-4 text-[var(--lx-ink)] outline-none focus:border-[var(--lx-line-strong)]"/>
   <div className="mt-4 rounded-2xl border border-dashed border-[var(--lx-line)] p-4">
    <label className="cursor-pointer font-medium text-[var(--lx-ink)]">{t("addFiles")}<input className="hidden" type="file" multiple onChange={e=>{const x=Array.from(e.target.files||[]).slice(0,20);e.target.value="";if(x.reduce((n,f)=>n+f.size,0)>2*1024*1024*1024){setError(t("fileLimit"));return;}void (async()=>{try{const ticket=await claimToolStart("burn-after-read",x.length);passReceipt.current=String(ticket.requestId||"");passEncryption.current=null;filesClaimed.current=true;setFiles(x);setError("");}catch(err){setError(err instanceof ToolAccessError?toolAccessMessage(lang,err.code):deliveryText(lang,"failed"))}})()}}/></label>
    <p className="mt-1 text-xs text-[var(--lx-muted)]">{t("fileLimit")} {t("filePaid")}</p>
    {!!files.length&&<div className="mt-3 space-y-1 text-sm text-[var(--lx-ink)]">{files.map((f,i)=><div key={`${f.name}-${i}`} className="flex justify-between gap-3"><span className="truncate">{f.name}</span><span>{(f.size/1024/1024).toFixed(1)} MB</span></div>)}</div>}
   </div>
   </div><div className={styles.settings}>
   <div className="grid gap-2 sm:grid-cols-2">{modes.map(([id,title,desc])=><button type="button" key={id} onClick={()=>setMode(id)} className={`rounded-2xl border p-4 text-left ${mode===id?"border-[var(--lx-line-strong)] bg-[var(--lx-soft)]":"border-[var(--lx-line)] bg-[var(--lx-panel)]"}`}><b className="block text-sm text-[var(--lx-ink)]">{title}</b><span className="mt-1 block text-xs leading-5 text-[var(--lx-muted)]">{desc}</span></button>)}</div>
   <div className="mt-4 flex flex-wrap gap-3">
    <label className="text-xs text-[var(--lx-muted)]">{t("valid")}<select value={ttl} onChange={e=>setTtl(Number(e.target.value))} className="ml-2 rounded-lg border bg-[var(--lx-panel)] border-[var(--lx-line)] px-4 py-2 text-sm text-[var(--lx-ink)]"><option value={10}>{t("m10")}</option><option value={60}>{t("h1")}</option><option value={1440}>{t("h24")}</option><option value={4320}>{t("d3")}</option><option value={10080}>{t("d7")}</option></select></label>
    {mode==="limited"&&<label className="text-xs text-[var(--lx-muted)]">{t("views")}<select value={views} onChange={e=>setViews(Number(e.target.value))} className="ml-2 rounded-lg border bg-[var(--lx-panel)] border-[var(--lx-line)] px-4 py-2 text-sm text-[var(--lx-ink)]"><option value={1}>{t("v1")}</option><option value={3}>{t("v3")}</option><option value={5}>{t("v5")}</option></select></label>}
    {mode==="fast"&&<label className="text-xs text-[var(--lx-muted)]">{t("timer")}<select value={duration} onChange={e=>setDuration(Number(e.target.value))} className="ml-2 rounded-lg border bg-[var(--lx-panel)] border-[var(--lx-line)] px-4 py-2 text-sm text-[var(--lx-ink)]"><option value={5}>{t("s5")}</option><option value={10}>{t("s10")}</option><option value={30}>{t("s30")}</option><option value={60}>{t("s60")}</option></select></label>}
   </div>
   <label className="mt-4 block text-xs text-[var(--lx-muted)]">{t("password")}
    <input type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder={t("passwordPh")} className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2 text-sm text-[var(--lx-ink)] outline-none"/>
    <span className="mt-1 block leading-5">{t("passwordHint")}</span>
   </label>
   <button onClick={files.length?(TOOL_PASS_ENFORCED?uploadPassShare:payAndUpload):createText} disabled={busy||(!text.trim()&&!files.length&&!recoverText)} className="mt-4 rounded-full bg-[var(--lx-ink)] px-5 py-2.5 text-sm font-medium text-[var(--lx-bg)] disabled:opacity-40">{busy?t("uploading"):(files.length?(TOOL_PASS_ENFORCED?t("generate"):t("payUpload")):t("generate"))}</button>
   {files.length>0&&<p className="mt-2 text-xs text-[var(--lx-muted)]">{TOOL_PASS_ENFORCED?(lang==="zh"?`本次共 ${files.length} 个文件，合计 ${totalMb} MB。按工具包或每日免费次数处理。`:`${files.length} files, ${totalMb} MB total. Uses the tools pass or the daily free allowance.`):(lang==="zh"?`本次共 ${totalMb} MB。确认价格后按你选择的支付币种继续。`:`${totalMb} MB total. Continue in your selected payment currency after confirming the price.`)}</p>}
   {link&&<div className="mt-5 rounded-2xl bg-[var(--lx-soft)] p-4"><p className="text-sm font-semibold text-[var(--lx-ink)]">{t("ready")}</p><div className="mt-2 break-all rounded-xl bg-[var(--lx-panel)] p-3 text-sm text-[var(--lx-ink)]">{link}</div><div className="mt-3 flex flex-wrap gap-2"><button onClick={()=>void copy()} className="rounded-full border border-[var(--lx-line)] bg-[var(--lx-panel)] px-4 py-2 text-sm">{copied?t("copied"):t("copy")}</button><button onClick={()=>void share()} className="rounded-full border border-[var(--lx-line)] bg-[var(--lx-panel)] px-4 py-2 text-sm">{t("share")}</button><button onClick={email} className="rounded-full border border-[var(--lx-line)] bg-[var(--lx-panel)] px-4 py-2 text-sm">{t("email")}</button><button onClick={()=>void manage("status")} className="rounded-full border border-[var(--lx-line)] bg-[var(--lx-panel)] px-4 py-2 text-sm">{t("checkStatus")}</button><button onClick={()=>void manage("destroy")} className="rounded-full border border-[var(--lx-line)] bg-[var(--lx-panel)] px-4 py-2 text-sm text-rose-600">{t("destroyNow")}</button></div>{noteStatus&&<p className="mt-2 text-sm text-[var(--lx-muted)]">{noteStatus}</p>}</div>}
   {error&&<p className="mt-3 text-sm text-rose-600">{error}</p>}
  </div></div>
 </ToolWorkspaceFrame>;
}
