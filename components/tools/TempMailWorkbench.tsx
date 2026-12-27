"use client";
import ToolUiText from "@/components/tools/ToolUiText";
import type {ReactNode} from "react";
import ResultFileActions from "./ResultFileActions";
import EditableNumberInput from "@/components/ui/EditableNumberInput";

import {useCallback,useEffect,useMemo,useRef,useState} from "react";

import {useLingxiLang} from "@/lib/lingxi-i18n";
import {tempMailText} from "@/lib/temp-mail-i18n";
import {TOOL_PASS_ENFORCED,claimToolStart,ToolAccessError,toolAccessMessage} from "@/lib/tools/commerce/tool-start-client";
import {toolPassUsageNotice} from "@/lib/tools/commerce/acceptance-copy";
import ToolWorkspaceFrame from "./ToolWorkspaceFrame";
import styles from "./ToolWorkspace.module.css";
import {normalizeStoredMail} from "@/lib/tools/temp-mail-message.client";
import {detectMiniPaymentContext} from '@/lib/mini/payment-client';
import {TEMP_MAIL_BATCH_SALES_ENABLED} from '@/lib/tools/temp-mail-policy';
import {safeFilename} from '@/lib/tools/shared/download';

type Box={id:string;address:string;expiresAt:string};
type Msg={id:string;sender:string;subject:string;text_body:string;received_at:string;size_bytes:number;attachment_list?:{name:string;size:number}[]};
type OwnedBox=Box&{sourceKind?:string;messageCount:number;latestSender:string;latestSubject:string;latestAt:string;latestCode:string};

async function copyText(value:string){try{await navigator.clipboard.writeText(value);return}catch{const area=document.createElement("textarea");area.value=value;area.style.position="fixed";area.style.opacity="0";document.body.appendChild(area);area.focus();area.select();document.execCommand("copy");area.remove();}}

function extractCode(subject:string,body:string){
 return [...`${subject}\n${body}`.matchAll(/(?:^|\D)(\d{4,8})(?!\d)/g)].map(x=>x[1])[0]||"";
}

async function openCheckout(payUrl:string){
 if(await detectMiniPaymentContext()){location.href=payUrl+'&mini=1';return}
 const popup=window.open(payUrl,'lingxi-pay','width=620,height=820');if(!popup)location.href=payUrl;
}

const PASS_MAIL_BATCH_COPY:Record<string,{button:string;detail:string}>={
 zh:{button:"使用通用包批量创建",detail:"按邮箱数量核验通用包权益，每个账户每天最多创建100个批量邮箱。"},
 en:{button:"Create with tools pass",detail:"Your tools pass covers the selected mailbox count. Up to 100 batch mailboxes per account each day."},
 ja:{button:"共通パスで一括作成",detail:"作成数に応じて共通パスを確認します。1アカウントにつき1日最大100件です。"},
 ko:{button:"도구 이용권으로 일괄 생성",detail:"선택한 메일함 수만큼 이용권을 확인합니다. 계정당 하루 최대 100개입니다."},
 fr:{button:"Créer avec le forfait",detail:"Le forfait couvre la quantité choisie, jusqu'à 100 boîtes par compte et par jour."},
 de:{button:"Mit Werkzeugpaket erstellen",detail:"Das Paket gilt für die gewählte Anzahl, maximal 100 Postfächer pro Konto und Tag."},
 es:{button:"Crear con el paquete",detail:"Se verifica la cantidad elegida con tu paquete, hasta 100 buzones por cuenta al día."},
 pt:{button:"Criar com o pacote",detail:"A quantidade escolhida é validada no pacote, até 100 caixas por conta por dia."},
 ar:{button:"إنشاء دفعة بالباقة",detail:"يُتحقق من العدد ضمن الباقة، بحد أقصى 100 صندوق لكل حساب يوميًا."}
};

export default function TempMailWorkbench({guide}: {guide?: ReactNode}){
 const{lang}=useLingxiLang();
 const t=(key:Parameters<typeof tempMailText>[1],vars:Record<string,string|number>={})=>tempMailText(lang,key,vars);
 const[box,setActiveBox]=useState<Box|null>(null);
 const boxRef=useRef<Box|null>(null);
 const setBox=useCallback((value:Box|null)=>{
  boxRef.current=value;
  setActiveBox(value);
 },[]);
 const[messages,setMessages]=useState<Msg[]>([]);
 const[owned,setOwned]=useState<OwnedBox[]>([]);
 const[error,setError]=useState("");
 const[attachmentError,setAttachmentError]=useState("");
 const[busy,setBusy]=useState(false);
 const[restoring,setRestoring]=useState(true);
 const[now,setNow]=useState(Date.now());
 const[copied,setCopied]=useState("");
 const[freeRemaining,setFreeRemaining]=useState<number|null>(null);
 const[batchCount,setBatchCount]=useState(50);
 const[batchBusy,setBatchBusy]=useState(false);
 const[pendingQuote,setPendingQuote]=useState("");
 const batchProcessing=useRef(false);
 const completedBatches=useRef(new Set<string>());
const remaining=useMemo(()=>box?Math.max(0,new Date(box.expiresAt).getTime()-now):0,[box,now]);
 const price=(batchCount*0.05).toFixed(2);
 const mm=String(Math.floor(remaining/60000)).padStart(2,"0");
 const ss=String(Math.floor((remaining%60000)/1000)).padStart(2,"0");

 function friendly(code:string){
  const map:Record<string,Parameters<typeof tempMailText>[1]>={
   SERVICE_BUSY:"serviceBusy",TOO_MANY_REQUESTS:"tooMany",FREE_DAILY_LIMIT_REACHED:"freeLimit",
   SIGN_IN_REQUIRED:"signInRequired",PAID_BATCH_REQUIRED:"paidBatchRequired",BATCH_ALREADY_USED:"batchAlreadyUsed",
   BATCH_SIZE_INVALID:"batchSizeInvalid",BATCH_CREATE_FAILED:"batchCreateFailed",CREATE_FAILED:"createFailed",
  };
  return t(map[code]||"serviceBusy");
 }

 const destroyedBoxIds=useRef(new Set<string>());
 const refreshVersion=useRef(0);
 const refresh=useCallback(async (current:Box|null=boxRef.current)=>{
  if(!current||boxRef.current!==current||destroyedBoxIds.current.has(current.id))return;
  const version=++refreshVersion.current;
  const r=await fetch(`/api/tools/temp-mail/inbox?id=${encodeURIComponent(current.id)}`,{cache:"no-store"}).catch(()=>null);
  const d=await r?.json().catch(()=>({}));
  // An in-flight poll must not resurrect a mailbox after the user destroys it.
  if(version!==refreshVersion.current||boxRef.current!==current||destroyedBoxIds.current.has(current.id))return;
  if(!r?.ok)throw new Error(d?.error||"INBOX_READ_FAILED");
  if(d.expired){localStorage.removeItem("lingxifield:temp-mail");setBox(null);setMessages([]);return}
  setMessages(d.messages||[]);
  if(d.expiresAt&&d.expiresAt!==current.expiresAt){
   const next={...current,expiresAt:d.expiresAt};
   setBox(next);
   localStorage.setItem("lingxifield:temp-mail",JSON.stringify(next));
  }
 },[setBox]);

 const loadOwned=useCallback(async ()=>{
  const r=await fetch("/api/tools/temp-mail/mine",{cache:"no-store"});
  if(r.status===401){setOwned([]);return}
  const d=await r.json().catch(()=>({}));
  if(r.ok)setOwned(d.mailboxes||[]);
 },[]);

 const recover=useCallback(async ()=>{
  setRestoring(true);
  try{
   const r=await fetch("/api/tools/temp-mail/recover",{cache:"no-store"}).catch(()=>null);
   const d=await r?.json().catch(()=>({}));
   if(r?.ok&&d.box){
     setBox(d.box);
     localStorage.setItem("lingxifield:temp-mail",JSON.stringify(d.box));
     await refresh(d.box).catch(()=>{});
   }else{
     const raw=localStorage.getItem("lingxifield:temp-mail");
     if(raw){
       let saved:Box|null=null;
       try{saved=JSON.parse(raw)}catch{localStorage.removeItem("lingxifield:temp-mail")}
       if(saved?.id&&new Date(saved.expiresAt).getTime()>Date.now()){
         setBox(saved);
         await refresh(saved).catch(()=>{});
       }else localStorage.removeItem("lingxifield:temp-mail");
     }
   }
   await loadOwned().catch(()=>{});
  }finally{setRestoring(false)}
 },[loadOwned,refresh,setBox]);
 async function create(){
  setBusy(true);setError("");
  try{
   const ticket=await claimToolStart("temp-mail",1);
   const r=await fetch("/api/tools/temp-mail/create",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({accessRequestId:ticket.requestId})});
   const d=await r.json().catch(()=>({}));
   if(!r.ok)throw new Error(d.error||"CREATE_FAILED");
   const next={id:d.id,address:d.address,expiresAt:d.expiresAt};
   setBox(next);setMessages([]);setFreeRemaining(d.freeRemaining==null?null:Number(d.freeRemaining));
   localStorage.setItem("lingxifield:temp-mail",JSON.stringify(next));
   await loadOwned();
  }catch(e){setError(e instanceof ToolAccessError?toolAccessMessage(lang,e.code):friendly(e instanceof Error?e.message:String(e)))}finally{setBusy(false)}
 }

 async function extend(){
  if(!box)return;setBusy(true);setError("");
  try{
   const r=await fetch("/api/tools/temp-mail/extend",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({id:box.id})});
   const d=await r.json().catch(()=>({}));
   if(!r.ok)throw new Error(d.error||"EXTEND_FAILED");
   if(boxRef.current?.id===box.id){
    const next={...boxRef.current,expiresAt:d.expiresAt};setBox(next);
    localStorage.setItem("lingxifield:temp-mail",JSON.stringify(next));
   }
   await loadOwned();
  }catch{setError(t("extendFailed"))}finally{setBusy(false)}
 }

 async function destroy(target=box){
  if(!target)return;
  destroyedBoxIds.current.add(target.id);
  try{
   const response=await fetch("/api/tools/temp-mail/destroy",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({id:target.id})});
   if(!response.ok)throw new Error("TEMP_MAIL_DESTROY_FAILED");
   if(boxRef.current?.id===target.id){localStorage.removeItem("lingxifield:temp-mail");setBox(null);setMessages([])}
   setOwned(v=>v.filter(x=>x.id!==target.id));setError("");
  }catch{
   destroyedBoxIds.current.delete(target.id);
   setError(lang==="zh"?"暂时无法销毁，请稍后再试。":"Unable to destroy this inbox right now.");
  }
}

 async function copy(value:string,key:string){await copyText(value);setCopied(key);setTimeout(()=>setCopied(""),1400)}

 async function downloadAttachment(current:Box,messageId:string,index:number,name:string){
  setAttachmentError("");
  try{
   const query=new URLSearchParams({id:current.id,message:messageId,index:String(index)});
   const response=await fetch(`/api/tools/temp-mail/attachment?${query}`,{cache:"no-store"});
   if(!response.ok)throw Error("ATTACHMENT_UNAVAILABLE");
   const blob=await response.blob();
   if(boxRef.current?.id!==current.id||Date.parse(boxRef.current.expiresAt)<=Date.now())return;
   const url=URL.createObjectURL(blob);
   const link=document.createElement("a");
   link.href=url;link.download=safeFilename(name,"attachment");
   document.body.appendChild(link);link.click();link.remove();
   setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch{
   if(boxRef.current?.id===current.id)setAttachmentError(lang==="zh"?"附件暂时无法下载，请确认邮箱仍有效后重试。":"The attachment could not be downloaded. Check the inbox is still active and try again.");
  }
 }

 async function openOwned(item:OwnedBox){
  const next={id:item.id,address:item.address,expiresAt:item.expiresAt};
  setBox(next);setMessages([]);setAttachmentError("");localStorage.setItem("lingxifield:temp-mail",JSON.stringify(next));
  await refresh(next).catch(()=>setError(t("refreshFailed")));
  window.scrollTo({top:0,behavior:"smooth"});
 }

 async function startBatchPayment(){
  if(!TEMP_MAIL_BATCH_SALES_ENABLED||TOOL_PASS_ENFORCED)return;
  if(batchBusy)return;
  setBatchBusy(true);setError("");
  try{
   if(pendingQuote){
    const status=await fetch(`/api/tools/pay/status?quoteId=${encodeURIComponent(pendingQuote)}`,{cache:"no-store"});
    const current=await status.json();
    if(!status.ok)throw new Error("PAYMENT_STATUS_UNAVAILABLE");
    if(current.paid){await createPaidBatch(pendingQuote);return}
    const payUrl=`/tools/pay?quoteId=${encodeURIComponent(pendingQuote)}&return=${encodeURIComponent('/tools/temp-mail')}`;
    await openCheckout(payUrl);return;
   }
   const r=await fetch("/api/tools/quote",{method:"POST",headers:{"content-type":"application/json"},
     body:JSON.stringify({toolId:"temp-mail-batch",quantity:batchCount,metadata:{source:"temp-mail",count:batchCount}})});
   const d=await r.json().catch(()=>({}));
   if(r.status===401){location.href=`/account?next=${encodeURIComponent("/tools/temp-mail")}`;return}
   if(!r.ok)throw new Error(d.error||"QUOTE_FAILED");
   setPendingQuote(d.id);sessionStorage.setItem("lingxifield:temp-mail-batch-quote",d.id);
   sessionStorage.setItem("lingxifield:temp-mail-batch-count",String(batchCount));
   const payUrl=`/tools/pay?quoteId=${encodeURIComponent(d.id)}&return=${encodeURIComponent('/tools/temp-mail')}`;
   await openCheckout(payUrl);
  }catch{setError(t("paymentFailed"))}finally{setBatchBusy(false)}
 }

 async function createPaidBatch(quoteId:string){
  if(batchProcessing.current||completedBatches.current.has(quoteId))return;
  batchProcessing.current=true;
  setBatchBusy(true);setError("");
  try{
   const savedCount=Number(sessionStorage.getItem("lingxifield:temp-mail-batch-count"))||batchCount;
   const r=await fetch("/api/tools/temp-mail/batch",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({count:savedCount,quoteId})});
   const d=await r.json().catch(()=>({}));
   if(!r.ok)throw new Error(d.error||"BATCH_CREATE_FAILED");
   completedBatches.current.add(quoteId);
   setPendingQuote("");sessionStorage.removeItem("lingxifield:temp-mail-batch-quote");
   await loadOwned();
   const first=(d.mailboxes||[])[0] as Box|undefined;if(first)await openOwned({...first,messageCount:0,latestSender:"",latestSubject:"",latestAt:"",latestCode:""});
  }catch(e){setError(friendly(e instanceof Error?e.message:String(e)))}finally{batchProcessing.current=false;setBatchBusy(false)}
 }

 async function createPassBatch(){
  if(batchProcessing.current||batchBusy)return;
  batchProcessing.current=true;setBatchBusy(true);setError("");
  const key="lingxifield:temp-mail-pass-batch";
  try{
   let stored:{requestId?:string;operationId?:string;count?:number}|null=null;
   try{stored=JSON.parse(sessionStorage.getItem(key)||"null")}catch{}
   const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
   const same=stored?.count===batchCount&&uuid.test(stored.requestId||"")&&uuid.test(stored.operationId||"");
   const requestId=same?stored!.requestId!:crypto.randomUUID();
   const operationId=same?stored!.operationId!:crypto.randomUUID();
   sessionStorage.setItem(key,JSON.stringify({requestId,operationId,count:batchCount}));
   const claim=await claimToolStart("temp-mail",batchCount,requestId);
   const response=await fetch("/api/tools/temp-mail/batch",{
    method:"POST",credentials:"same-origin",
    headers:{"content-type":"application/json"},
    body:JSON.stringify({count:batchCount,accessRequestId:claim.requestId||requestId,operationId})
   });
   const data=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(String(data.error||"BATCH_CREATE_FAILED"));
   if(!Array.isArray(data.mailboxes)||data.mailboxes.length!==batchCount)
    throw new Error("BATCH_INCOMPLETE");
   sessionStorage.removeItem(key);
   await loadOwned();
   const first=data.mailboxes[0] as Box|undefined;
   if(first)await openOwned({...first,messageCount:0,latestSender:"",latestSubject:"",latestAt:"",latestCode:""});
  }catch(e){
   const message=e instanceof ToolAccessError?toolAccessMessage(lang,e.code):
     friendly(e instanceof Error?e.message:String(e));
   setError(message);
  }finally{batchProcessing.current=false;setBatchBusy(false)}
 }

 const csvFile=useMemo(()=>new Blob(["email,expires_at,messages\n"+owned.map(x=>`${x.address},${x.expiresAt},${x.messageCount}`).join("\n")],{type:"text/csv;charset=utf-8"}),[owned]);
 const recoverRef=useRef(recover);recoverRef.current=recover;
 const refreshRef=useRef(refresh);refreshRef.current=refresh;
 const loadOwnedRef=useRef(loadOwned);loadOwnedRef.current=loadOwned;
 const createPaidBatchRef=useRef(createPaidBatch);createPaidBatchRef.current=createPaidBatch;

 useEffect(()=>{
  void recoverRef.current();
  setPendingQuote(sessionStorage.getItem("lingxifield:temp-mail-batch-quote")||"");
 },[]);

 useEffect(()=>{
  const tick=setInterval(()=>setNow(Date.now()),1000);
  return()=>clearInterval(tick);
 },[]);

 useEffect(()=>{
  if(!box?.id)return;
  let polling=false;
  const poll=async()=>{
   if(document.hidden||polling)return;
   polling=true;
   try{await refreshRef.current()}catch{}finally{polling=false}
  };
  const inboxPoll=setInterval(()=>void poll(),5000);
  document.addEventListener("visibilitychange",poll);
  return()=>{clearInterval(inboxPoll);document.removeEventListener("visibilitychange",poll)};
 },[box?.id]);

 useEffect(()=>{
  const current=boxRef.current;
  if(current&&remaining===0){
   localStorage.removeItem("lingxifield:temp-mail");
   setBox(null);
   setMessages([]);
   void loadOwnedRef.current();
  }
 },[remaining,setBox]);

 useEffect(()=>{
  if(!pendingQuote)return;
  let alive=true;
  const check=async()=>{try{const r=await fetch(`/api/tools/pay/status?quoteId=${encodeURIComponent(pendingQuote)}`,{cache:"no-store"});const d=await r.json();if(alive&&r.ok&&d.paid)await createPaidBatchRef.current(pendingQuote)}catch{}};
  void check();const timer=setInterval(()=>void check(),2500);
  return()=>{alive=false;clearInterval(timer)};
 },[pendingQuote]);

 useEffect(()=>{
  const h=(e:MessageEvent)=>{const d=e.data as {type?:string;quoteId?:string};if(e.origin===location.origin&&d?.type==="LINGXIFIELD_TOOL_PAYMENT_CONFIRMED"&&d.quoteId===pendingQuote)void createPaidBatchRef.current(d.quoteId)};
  window.addEventListener("message",h);return()=>window.removeEventListener("message",h);
 },[pendingQuote]);

 return <ToolWorkspaceFrame title={t("title")} intro={t("lead")} note={t("usageHint")} guide={guide}><div className={styles.split}><div className="space-y-3">




  {restoring?
   <section className="rounded-3xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-6 text-sm text-[var(--lx-muted)]">{t("restoring")}</section>
  :!box?
   <section className="rounded-3xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-6">
    <div className="flex flex-wrap items-center justify-between gap-4">
     <div><p className="text-sm text-[var(--lx-muted)]">{t("start")}</p><p className="mt-2 text-xs text-[var(--lx-faint)]">{TOOL_PASS_ENFORCED?toolPassUsageNotice(lang):t("freeDaily")}</p></div>
     <button onClick={create} disabled={busy} className="rounded-full bg-[var(--lx-ink)] px-5 py-3 text-sm font-medium text-[var(--lx-bg)] disabled:opacity-50">{busy?t("generating"):t("generate")}</button>
    </div>
    {freeRemaining!=null&&<p className="mt-3 text-xs text-[var(--lx-muted)]">{t("freeLeft",{count:freeRemaining})}</p>}
    {error&&<p className="mt-3 text-sm text-rose-600">{error}</p>}
   </section>
  :
   <>
    <section className="rounded-3xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-6">
     <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 flex-1"><div className="text-xs text-[var(--lx-muted)]">{t("address")}</div><div className="mt-1 break-all text-xl font-semibold text-[var(--lx-ink)]">{box.address}</div></div>
      <div className="text-right"><div className="text-xs text-[var(--lx-muted)]">{t("expires")}</div><div className="mt-1 rounded-full bg-[var(--lx-soft)] px-4 py-2 font-mono text-lg text-[var(--lx-ink)]">{mm}:{ss}</div></div>
     </div>
     <div className="mt-5 flex flex-wrap gap-2">
      <button onClick={()=>void copy(box.address,"address")} className="rounded-full border border-[var(--lx-line)] px-4 py-2 text-sm">{copied==="address"?t("copied"):t("copyEmail")}</button>
      <button onClick={()=>void refresh().catch(()=>setError(t("refreshFailed")))} className="rounded-full border border-[var(--lx-line)] px-4 py-2 text-sm">{t("refresh")}</button>
      <button onClick={extend} disabled={busy} className="rounded-full border border-[var(--lx-line)] px-4 py-2 text-sm">{t("extend")}</button>
      <button onClick={()=>void destroy()} className="rounded-full border border-rose-300 px-4 py-2 text-sm text-rose-600">{t("destroy")}</button>
     </div>
    </section>

    <section className="rounded-3xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-6">
     <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-semibold text-[var(--lx-ink)]">{t("inbox")}</h2><span className="text-xs text-[var(--lx-faint)]">{messages.length} {t("messages")} · {t("autoRefresh")}</span></div>
     {attachmentError&&<p role="alert" className="mt-3 text-sm text-[var(--lx-danger)]">{attachmentError}</p>}
     {!messages.length?<div className="mt-5 rounded-2xl bg-[var(--lx-soft)] px-4 py-4"><b className="text-sm text-[var(--lx-ink)]"><ToolUiText text={"邮箱已就绪，正在等待新邮件"} /></b><p className="mt-1 text-xs leading-5 text-[var(--lx-muted)]"><ToolUiText text={"验证码或通知到达后会自动显示；无需刷新页面。"} /></p></div>:
      <div className="mt-4 space-y-3">{messages.map(m=>{const clean=normalizeStoredMail(m.subject,m.text_body),code=extractCode(clean.subject,clean.text);return <details key={m.id} className="rounded-2xl border border-[var(--lx-line)] p-4">
       <summary className="cursor-pointer list-none"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><b className="block truncate text-[var(--lx-ink)]">{clean.subject||"—"}</b><span className="mt-1 block truncate text-xs text-[var(--lx-faint)]">{m.sender}</span></div><time className="shrink-0 text-xs text-[var(--lx-faint)]">{new Date(m.received_at).toLocaleTimeString(lang,{hour:"2-digit",minute:"2-digit"})}</time></div></summary>
       {code&&<div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-[var(--lx-soft)] px-4 py-3"><div><span className="block text-xs text-[var(--lx-muted)]">{t("code")}</span><b className="mt-1 block font-mono text-2xl tracking-[.15em] text-[var(--lx-ink)]">{code}</b></div><button onClick={()=>void copy(code,`code-${m.id}`)} className="rounded-full border border-[var(--lx-line)] bg-[var(--lx-panel)] px-4 py-2 text-sm">{copied===`code-${m.id}`?t("copied"):t("copyCode")}</button></div>}
       <pre className="mt-4 whitespace-pre-wrap break-words text-sm leading-6 text-[var(--lx-muted)]">{clean.text||"—"}</pre>
       {!!m.attachment_list?.length&&<ul className="mt-4 space-y-2">{m.attachment_list.map((item,index)=><li key={index}>
        <button type="button" onClick={()=>void downloadAttachment(box,m.id,index,item.name)} className="break-all text-start text-sm underline underline-offset-4">
         {item.name} · {new Intl.NumberFormat(lang,{style:"unit",unit:"kilobyte",maximumFractionDigits:1}).format(item.size/1000)}
        </button>
       </li>)}</ul>}
      </details>})}</div>}
    </section>
   </>
  }

  </div><div className="space-y-3">
  <section className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-4">
   <div className="flex flex-wrap items-end justify-between gap-4">
    <div><h2 className="text-lg font-semibold text-[var(--lx-ink)]">{t("myMailboxes")}</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--lx-muted)]">{t("myMailboxesLead")}</p></div>
    <button onClick={()=>void loadOwnedRef.current()} className="rounded-full border border-[var(--lx-line)] px-4 py-2 text-sm">{t("refreshAll")}</button>
   </div>
   {!owned.length?<p className="mt-4 text-sm text-[var(--lx-muted)]">{t("noActive")} <span className="block mt-1 text-xs">{t("signInForWorkspace")}</span></p>:
    <div className="mt-4 grid gap-3 md:grid-cols-2">{owned.map(item=><article key={item.id} className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-soft)] p-4">
     <div className="flex items-start justify-between gap-3"><div className="min-w-0"><b className="block truncate text-[var(--lx-ink)]">{item.address}</b><span className="mt-1 block text-xs text-[var(--lx-muted)]">{item.messageCount?t("hasMail",{count:item.messageCount}):t("waitingShort")}</span></div><span className="shrink-0 text-xs text-[var(--lx-faint)]">{Math.max(0,Math.ceil((new Date(item.expiresAt).getTime()-now)/60000))}m</span></div>
     {item.latestSubject&&<div className="mt-3 border-t border-[var(--lx-line)] pt-3 text-xs text-[var(--lx-muted)]"><b className="block truncate text-[var(--lx-ink)]">{item.latestSubject}</b><span className="block truncate">{item.latestSender}</span>{item.latestCode&&<span className="mt-2 inline-block rounded-full bg-[var(--lx-panel)] px-3 py-1 font-mono">{item.latestCode}</span>}</div>}
     <div className="mt-4 flex gap-2"><button onClick={()=>void openOwned(item)} className="rounded-full border border-[var(--lx-line)] px-3 py-2 text-xs">{t("openInbox")}</button><button onClick={()=>void destroy(item)} className="rounded-full border border-rose-300 px-3 py-2 text-xs text-rose-600">{t("destroy")}</button></div>
    </article>)}</div>}
  </section>

  <section className="rounded-3xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-6">
   <div className="flex flex-wrap items-end justify-between gap-4">
    <div><h2 className="text-lg font-semibold text-[var(--lx-ink)]">{t("batchTitle")}</h2><p className="mt-2 text-sm text-[var(--lx-muted)]">{TOOL_PASS_ENFORCED?(PASS_MAIL_BATCH_COPY[lang]||PASS_MAIL_BATCH_COPY.en).detail:t("batchLead")}</p>{!TOOL_PASS_ENFORCED&&<p className="mt-1 text-xs text-[var(--lx-faint)]">{t("paidAfterFree")}</p>}</div>
    <div className="flex items-center gap-2"><EditableNumberInput type="number" min={11} max={100} value={batchCount} onChange={e=>setBatchCount(Math.max(11,Math.min(100,Number(e.target.value))))} className="w-24 rounded-full border border-[var(--lx-line)] bg-[var(--lx-panel)] px-4 py-2 text-sm"/>
     <button onClick={TOOL_PASS_ENFORCED?()=>void createPassBatch():startBatchPayment} disabled={batchBusy||(!TOOL_PASS_ENFORCED&&!TEMP_MAIL_BATCH_SALES_ENABLED)} className="rounded-full bg-[var(--lx-ink)] px-5 py-2.5 text-sm font-medium text-[var(--lx-bg)] disabled:opacity-50">{batchBusy?t("working"):TOOL_PASS_ENFORCED?(PASS_MAIL_BATCH_COPY[lang]||PASS_MAIL_BATCH_COPY.en).button:!TEMP_MAIL_BATCH_SALES_ENABLED?t('batchPaused'):t("generateCount",{count:batchCount,price})}</button></div>
   </div>
   <div className="mt-4 flex flex-wrap items-center gap-3"><span className="text-xs text-[var(--lx-faint)]">{TOOL_PASS_ENFORCED?(PASS_MAIL_BATCH_COPY[lang]||PASS_MAIL_BATCH_COPY.en).detail:TEMP_MAIL_BATCH_SALES_ENABLED?t("unitPrice"):t('batchPausedBody')}</span>{owned.length>0&&<><button onClick={()=>void copy(owned.map(x=>x.address).join("\n"),"all")} className="rounded-full border border-[var(--lx-line)] px-4 py-2 text-xs">{copied==="all"?t("copied"):t("copyAll")}</button><ResultFileActions blob={csvFile} name="lingxifield-temp-mail.csv" saveLabel={t("exportCsv")}/></>}</div>
   {error&&<p className="mt-3 text-sm text-rose-600">{error}</p>}
  </section>
 </div></div></ToolWorkspaceFrame>;
}
