"use client";
import ToolUiText from "@/components/tools/ToolUiText";
import type {ReactNode} from "react";
import ResultFileActions from "./ResultFileActions";
import EditableNumberInput from "@/components/ui/EditableNumberInput";

import {useCallback,useEffect,useMemo,useRef,useState} from "react";

import {useLingxiLang} from "@/lib/lingxi-i18n";
import {tempMailText} from "@/lib/temp-mail-i18n";
import {TOOL_PASS_ENFORCED,claimToolStart,ToolAccessError,toolAccessMessage} from "@/lib/tools/commerce/tool-start-client";
import ToolWorkspaceFrame from "./ToolWorkspaceFrame";
import styles from "./ToolWorkspace.module.css";
import {normalizeStoredMail} from "@/lib/tools/temp-mail-message.client";
import {extractMailLinks,extractVerificationCode} from "@/lib/tools/temp-mail-code";
import {detectMiniPaymentContext} from '@/lib/mini/payment-client';
import {TEMP_MAIL_BATCH_SALES_ENABLED} from '@/lib/tools/temp-mail-policy';

type Box={id:string;address:string;expiresAt:string};
type Attachment={index:number;filename:string;mimeType:string;size:number};
type Msg={id:string;sender:string;subject:string;text_body:string;received_at:string;size_bytes:number;attachments?:Attachment[]};
type OwnedBox=Box&{sourceKind?:string;messageCount:number;latestSender:string;latestSubject:string;latestAt:string;latestCode:string};

async function copyText(value:string){try{await navigator.clipboard.writeText(value);return}catch{const area=document.createElement("textarea");area.value=value;area.style.position="fixed";area.style.opacity="0";document.body.appendChild(area);area.focus();area.select();document.execCommand("copy");area.remove();}}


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
 const[box,setBox]=useState<Box|null>(null);
 const[messages,setMessages]=useState<Msg[]>([]);
 const[owned,setOwned]=useState<OwnedBox[]>([]);
 const[error,setError]=useState("");
 const[busy,setBusy]=useState(false);
 const[restoring,setRestoring]=useState(true);
 const[now,setNow]=useState(Date.now());
 const[copied,setCopied]=useState("");
 const[freeRemaining,setFreeRemaining]=useState<number|null>(null);
 const[batchCount,setBatchCount]=useState(50);
 const[batchBusy,setBatchBusy]=useState(false);
 const[pendingQuote,setPendingQuote]=useState("");
 const[domains,setDomains]=useState<string[]>(["lingxifield.com"]);
 const[domain,setDomain]=useState("");
 const[customPrefix,setCustomPrefix]=useState("");
 const[ttlMinutes,setTtlMinutes]=useState(10);
 const[signedIn,setSignedIn]=useState<boolean|null>(null);
 const[confirmDestroy,setConfirmDestroy]=useState(false);
 const[destroyedNotice,setDestroyedNotice]=useState("");
 const[soundOn,setSoundOn]=useState(false);
 const[search,setSearch]=useState("");
 const seenMessageIds=useRef(new Set<string>());
 const soundRef=useRef(false);soundRef.current=soundOn;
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
  if(code==="CUSTOM_PREFIX_INVALID")return lang==="zh"?"自定义前缀需以字母开头、3–24 位字母数字或 ._-，且不能用 admin/support 等保留词。":"Custom prefix: start with a letter, 3–24 chars of letters/digits/._-, no reserved words.";
  if(code==="TTL_REQUIRES_PASS")return lang==="zh"?"1 小时 / 1 天有效期为工具包权益；免费先用 10 分钟，或购买工具包更划算。":"1-hour / 1-day lifetimes are a ToolPass benefit; free is 10 minutes.";
  return t(map[code]||"serviceBusy");
 }

 const destroyedBoxIds=useRef(new Set<string>());
 const refresh=useCallback(async (current:Box|null=box)=>{
  if(!current||destroyedBoxIds.current.has(current.id))return;
  const r=await fetch(`/api/tools/temp-mail/inbox?id=${encodeURIComponent(current.id)}`,{cache:"no-store"});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(d.error||"INBOX_READ_FAILED");
  // An in-flight poll must not resurrect a mailbox after the user destroys it.
  if(destroyedBoxIds.current.has(current.id))return;
  if(d.expired){setBox(null);setMessages([]);return}
  const incoming=(d.messages||[]) as Msg[];
  const fresh=incoming.filter(m=>!seenMessageIds.current.has(m.id));
  if(seenMessageIds.current.size&&fresh.length){
   const original=document.title;let flips=0;
   const timer=setInterval(()=>{document.title=flips++%2?original:(lang==="zh"?"【新邮件】临时邮箱":"[New mail] Temp mail");if(flips>7){clearInterval(timer);document.title=original}},700);
   if(soundRef.current){try{const ctx=new AudioContext(),osc=ctx.createOscillator(),gain=ctx.createGain();osc.frequency.value=880;gain.gain.value=0.06;osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+0.18)}catch{}}
  }
  incoming.forEach(m=>seenMessageIds.current.add(m.id));
  setMessages(incoming);
  if(d.expiresAt)setBox({...current,expiresAt:d.expiresAt});
 },[box]);

 const loadOwned=useCallback(async ()=>{
  const r=await fetch("/api/tools/temp-mail/mine",{cache:"no-store"});
  if(r.status===401){setOwned([]);setSignedIn(false);return}
  if(r.ok)setSignedIn(true);
  const d=await r.json().catch(()=>({}));
  if(r.ok)setOwned(d.mailboxes||[]);
 },[]);

 const recover=useCallback(async ()=>{
  setRestoring(true);
  try{
   const r=await fetch("/api/tools/temp-mail/recover",{cache:"no-store"});
   const d=await r.json().catch(()=>({}));
   if(r.ok&&d.box){
     setBox(d.box);
     localStorage.setItem("lingxifield:temp-mail",JSON.stringify(d.box));
     await refresh(d.box).catch(()=>{});
   }else{
     const raw=localStorage.getItem("lingxifield:temp-mail");
     if(raw){
       const saved=JSON.parse(raw) as Box;
       if(saved?.id&&new Date(saved.expiresAt).getTime()>Date.now()){
         setBox(saved);
         await refresh(saved).catch(()=>{});
       }else localStorage.removeItem("lingxifield:temp-mail");
     }
   }
   await loadOwned();
  }finally{setRestoring(false)}
 },[loadOwned,refresh]);
 async function create(){
  setBusy(true);setError("");
  try{
   const ticket=await claimToolStart("temp-mail",1);
   const r=await fetch("/api/tools/temp-mail/create",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({accessRequestId:ticket.requestId,domain:domain||undefined,customPrefix:customPrefix.trim()||undefined,ttlMinutes})});
   const d=await r.json().catch(()=>({}));
   if(!r.ok)throw new Error(d.error||"CREATE_FAILED");
   const next={id:d.id,address:d.address,expiresAt:d.expiresAt};
   setBox(next);setMessages([]);seenMessageIds.current.clear();setDestroyedNotice("");setConfirmDestroy(false);setFreeRemaining(d.freeRemaining==null?null:Number(d.freeRemaining));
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
   const next={...box,expiresAt:d.expiresAt};setBox(next);
   localStorage.setItem("lingxifield:temp-mail",JSON.stringify(next));await loadOwned();
  }catch{setError(t("extendFailed"))}finally{setBusy(false)}
 }

 async function destroy(target=box){
  if(!target)return;
  destroyedBoxIds.current.add(target.id);
  try{
   const response=await fetch("/api/tools/temp-mail/destroy",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({id:target.id})});
   if(!response.ok)throw new Error("TEMP_MAIL_DESTROY_FAILED");
   if(box?.id===target.id){localStorage.removeItem("lingxifield:temp-mail");setBox(null);setMessages([])}
   setOwned(v=>v.filter(x=>x.id!==target.id));setError("");
  }catch{
   destroyedBoxIds.current.delete(target.id);
   setError(lang==="zh"?"暂时无法销毁，请稍后再试。":"Unable to destroy this inbox right now.");
  }
}

 async function destroyConfirmed(){
  const target=box;if(!target)return;
  await destroy(target);
  setConfirmDestroy(false);
  setDestroyedNotice(lang==="zh"?`已销毁 ${target.address}，邮箱与全部邮件已删除，无法恢复。`:`Destroyed ${target.address}. The mailbox and all mail are deleted.`);
 }
 async function switchMailbox(){
  const target=box;if(!target)return;
  await destroy(target);setConfirmDestroy(false);
  await create();
 }
 async function deleteMessage(messageId:string){
  if(!box)return;
  const r=await fetch("/api/tools/temp-mail/delete-message",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({id:box.id,messageId})});
  if(r.ok)setMessages(v=>v.filter(m=>m.id!==messageId));
  else setError(lang==="zh"?"删除这封邮件失败，请重试。":"Could not delete this message.");
 }
 async function copy(value:string,key:string){await copyText(value);setCopied(key);setTimeout(()=>setCopied(""),1400)}

 async function openOwned(item:OwnedBox){
  const next={id:item.id,address:item.address,expiresAt:item.expiresAt};
  setBox(next);setMessages([]);localStorage.setItem("lingxifield:temp-mail",JSON.stringify(next));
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
 const boxRef=useRef<Box|null>(box);boxRef.current=box;

 useEffect(()=>{
  void fetch("/api/tools/temp-mail/config",{cache:"no-store"}).then(r=>r.json()).then(d=>{if(Array.isArray(d.domains)&&d.domains.length)setDomains(d.domains)}).catch(()=>{});
  void recoverRef.current();
  setPendingQuote(sessionStorage.getItem("lingxifield:temp-mail-batch-quote")||"");
 },[]);

 useEffect(()=>{
  const tick=setInterval(()=>setNow(Date.now()),1000);
  return()=>clearInterval(tick);
 },[]);

 useEffect(()=>{
  if(!box)return;
  const current=box;
  void refreshRef.current(current).catch(()=>{});
  const inboxPoll=setInterval(()=>void refreshRef.current(current).catch(()=>{}),5000);
  return()=>clearInterval(inboxPoll);
 },[box]);

 useEffect(()=>{
  const current=boxRef.current;
  if(current&&remaining===0){
   localStorage.removeItem("lingxifield:temp-mail");
   setBox(null);
   setMessages([]);
   void loadOwnedRef.current();
  }
 },[remaining]);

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
     <div><p className="text-sm text-[var(--lx-muted)]">{t("start")}</p><p className="mt-2 text-xs text-[var(--lx-faint)]">{t("freeDaily")}</p></div>
     <button onClick={create} disabled={busy} className="rounded-full bg-[var(--lx-ink)] px-5 py-3 text-sm font-medium text-[var(--lx-bg)] disabled:opacity-50">{busy?t("generating"):t("generate")}</button>
    </div>
    <div className="mt-4 grid gap-3 sm:grid-cols-3">
     <label className="text-xs text-[var(--lx-muted)]">{lang==="zh"?"域名（多域名轮换，不易被拉黑）":"Domain (rotated, harder to block)"}
      <select value={domain} onChange={e=>setDomain(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2 text-sm text-[var(--lx-ink)]">
       <option value="">{lang==="zh"?"自动轮换":"Auto rotate"}</option>
       {domains.map(d=><option key={d} value={d}>@{d}</option>)}
      </select></label>
     <label className="text-xs text-[var(--lx-muted)]">{lang==="zh"?"自定义前缀（可选，如 quiet.river）":"Custom prefix (optional)"}
      <input value={customPrefix} onChange={e=>setCustomPrefix(e.target.value)} placeholder={lang==="zh"?"留空随机自然前缀":"Blank = natural random"} className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2 text-sm text-[var(--lx-ink)]"/></label>
     <label className="text-xs text-[var(--lx-muted)]">{lang==="zh"?"有效期":"Lifetime"}
      <select value={ttlMinutes} onChange={e=>setTtlMinutes(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2 text-sm text-[var(--lx-ink)]">
       <option value={10}>{lang==="zh"?"10 分钟（免费）":"10 minutes (free)"}</option>
       <option value={60}>{lang==="zh"?"1 小时（工具包）":"1 hour (ToolPass)"}</option>
       <option value={1440}>{lang==="zh"?"1 天（工具包）":"1 day (ToolPass)"}</option>
      </select></label>
    </div>
    {destroyedNotice&&<p className="mt-3 rounded-xl bg-[var(--lx-soft)] px-4 py-3 text-sm text-[var(--lx-ink)]">✓ {destroyedNotice}</p>}
    {freeRemaining!=null&&<p className="mt-3 text-xs text-[var(--lx-muted)]">{t("freeLeft",{count:freeRemaining})}</p>}
    {error&&<p className="mt-3 text-sm text-rose-600">{error} <a className="underline" href="/tools/pass">{lang==="zh"?"查看工具包":"See ToolPass"}</a></p>}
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
      <button onClick={()=>setSoundOn(v=>!v)} className="rounded-full border border-[var(--lx-line)] px-4 py-2 text-sm">{soundOn?(lang==="zh"?"到信提醒：开":"Alerts: on"):(lang==="zh"?"到信提醒：关":"Alerts: off")}</button>
      <button onClick={()=>void switchMailbox()} disabled={busy} className="rounded-full border border-[var(--lx-line)] px-4 py-2 text-sm">{lang==="zh"?"一键换号":"New address"}</button>
      <button onClick={()=>setConfirmDestroy(true)} className="rounded-full border border-rose-300 px-4 py-2 text-sm text-rose-600">{t("destroy")}</button>
     </div>
     {remaining>0&&remaining<=120000&&<div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800"><span>{lang==="zh"?`邮箱将在 ${mm}:${ss} 后到期销毁，邮件会一并删除。`:`This inbox self-destructs in ${mm}:${ss}, mail included.`}</span><button onClick={extend} disabled={busy} className="rounded-full bg-amber-600 px-4 py-1.5 text-white">{t("extend")}</button></div>}
     {confirmDestroy&&<div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
      <p>{lang==="zh"?`确认销毁 ${box.address}？邮箱与全部邮件立即删除，无法恢复。`:`Destroy ${box.address}? Mailbox and all mail are deleted immediately.`}</p>
      <div className="mt-3 flex gap-2"><button onClick={()=>void destroyConfirmed()} className="rounded-full bg-rose-600 px-4 py-2 text-white">{lang==="zh"?"确认销毁":"Destroy now"}</button><button onClick={()=>setConfirmDestroy(false)} className="rounded-full border border-rose-200 px-4 py-2">{lang==="zh"?"取消":"Cancel"}</button></div>
     </div>}
    </section>

    <section className="rounded-3xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-6">
     <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold text-[var(--lx-ink)]">{t("inbox")}</h2><span className="text-xs text-[var(--lx-faint)]">{messages.length} {t("messages")} · {t("autoRefresh")}</span></div>
     {messages.length>1&&<input value={search} onChange={e=>setSearch(e.target.value)} placeholder={lang==="zh"?"搜索发件人、主题或正文":"Search sender, subject or body"} className="mt-3 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2 text-sm text-[var(--lx-ink)]"/>}
     {!messages.length?<div className="mt-5 rounded-2xl bg-[var(--lx-soft)] px-4 py-4"><b className="text-sm text-[var(--lx-ink)]"><ToolUiText text={"邮箱已就绪，正在等待新邮件"} /></b><p className="mt-1 text-xs leading-5 text-[var(--lx-muted)]"><ToolUiText text={"验证码或通知到达后会自动显示；无需刷新页面。"} /></p></div>:
      <div className="mt-4 space-y-3">{messages.filter(m=>!search||`${m.sender} ${m.subject} ${m.text_body}`.toLowerCase().includes(search.toLowerCase())).map(m=>{const clean=normalizeStoredMail(m.subject,m.text_body),code=extractVerificationCode(clean.subject,clean.text),links=extractMailLinks(clean.text);return <details key={m.id} className="rounded-2xl border border-[var(--lx-line)] p-4">
       <summary className="cursor-pointer list-none"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><b className="block truncate text-[var(--lx-ink)]">{clean.subject||"—"}</b><span className="mt-1 block truncate text-xs text-[var(--lx-faint)]">{m.sender}</span></div><time className="shrink-0 text-xs text-[var(--lx-faint)]">{new Date(m.received_at).toLocaleTimeString(lang,{hour:"2-digit",minute:"2-digit"})}</time></div></summary>
       {code&&<div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-[var(--lx-soft)] px-4 py-3"><div><span className="block text-xs text-[var(--lx-muted)]">{t("code")}</span><b className="mt-1 block font-mono text-2xl tracking-[.15em] text-[var(--lx-ink)]">{code}</b></div><button onClick={()=>void copy(code,`code-${m.id}`)} className="rounded-full border border-[var(--lx-line)] bg-[var(--lx-panel)] px-4 py-2 text-sm">{copied===`code-${m.id}`?t("copied"):t("copyCode")}</button></div>}
       <pre className="mt-4 whitespace-pre-wrap break-words text-sm leading-6 text-[var(--lx-muted)]">{clean.text||"—"}</pre>
       {links.length>0&&<div className="mt-3 space-y-1">{links.map(url=><a key={url} href={url} target="_blank" rel="noopener noreferrer nofollow" className="block truncate text-xs text-sky-700 underline">{url}</a>)}</div>}
       {(m.attachments||[]).length>0&&<div className="mt-3 flex flex-wrap gap-2">{(m.attachments||[]).map(a=><a key={a.index} href={`/api/tools/temp-mail/attachment?id=${encodeURIComponent(box.id)}&messageId=${encodeURIComponent(m.id)}&index=${a.index}`} className="rounded-full border border-[var(--lx-line)] px-3 py-1.5 text-xs">⬇ {a.filename} · {Math.max(1,Math.round(a.size/1024))}KB</a>)}</div>}
       <div className="mt-3 text-right"><button onClick={()=>void deleteMessage(m.id)} className="text-xs text-rose-600">{lang==="zh"?"删除这封":"Delete"}</button></div>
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
   {!owned.length?<p className="mt-4 text-sm text-[var(--lx-muted)]">{t("noActive")} {signedIn===false&&<span className="block mt-1 text-xs">{t("signInForWorkspace")} <a className="underline" href={`/account?next=${encodeURIComponent("/tools/temp-mail")}`}>{lang==="zh"?"去登录":"Sign in"}</a></span>}{signedIn&&<span className="block mt-1 text-xs">{lang==="zh"?"你已登录，生成的邮箱会自动保存在这里，换设备也能回来。":"Signed in — your inboxes are saved here across devices."}</span>}</p>:
    <div className="mt-4 grid gap-3 md:grid-cols-2">{owned.map(item=><article key={item.id} className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-soft)] p-4">
     <div className="flex items-start justify-between gap-3"><div className="min-w-0"><b className="block truncate text-[var(--lx-ink)]">{item.address}</b><span className="mt-1 block text-xs text-[var(--lx-muted)]">{item.messageCount?t("hasMail",{count:item.messageCount}):t("waitingShort")}</span></div><span className="shrink-0 text-xs text-[var(--lx-faint)]">{Math.max(0,Math.ceil((new Date(item.expiresAt).getTime()-now)/60000))}m</span></div>
     {item.latestSubject&&<div className="mt-3 border-t border-[var(--lx-line)] pt-3 text-xs text-[var(--lx-muted)]"><b className="block truncate text-[var(--lx-ink)]">{item.latestSubject}</b><span className="block truncate">{item.latestSender}</span>{item.latestCode&&<span className="mt-2 inline-block rounded-full bg-[var(--lx-panel)] px-3 py-1 font-mono">{item.latestCode}</span>}</div>}
     <div className="mt-4 flex gap-2"><button onClick={()=>void openOwned(item)} className="rounded-full border border-[var(--lx-line)] px-3 py-2 text-xs">{t("openInbox")}</button><button onClick={()=>void destroy(item)} className="rounded-full border border-rose-300 px-3 py-2 text-xs text-rose-600">{t("destroy")}</button></div>
    </article>)}</div>}
  </section>

  <section className="rounded-3xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-6 text-sm leading-6 text-[var(--lx-muted)]">
   <h2 className="text-lg font-semibold text-[var(--lx-ink)]">{lang==="zh"?"额度与隐私，说清楚":"Quota & privacy, upfront"}</h2>
   {lang==="zh"?<ul className="mt-3 list-disc space-y-1 pl-5">
    <li>免费：每个工具、每个账户、每个 IP 每天免费 1 次；管理员账户每天每工具 10 次（方便测试）。超出后购买<a className="underline" href="/tools/pass">工具包</a>更划算，一个包用 100+ 工具。</li>
    <li>有效期：免费 10 分钟，可延长（免费最长 1 小时）；工具包可选 1 小时 / 1 天。到期或销毁后，邮箱与全部邮件、附件立即删除，无法恢复。</li>
    <li>谁能看：只有持有本浏览器访问凭证或登录的邮箱主人能查看收件箱；地址本身猜不到（自然前缀 + 随机数）。</li>
    <li>附件：单封邮件上限 2MB，附件随邮箱到期一并删除；下载为文件形式，不在站内打开。</li>
    <li>安全渲染：正文只显示纯文本，远程图片与追踪像素不会加载；链接单独列出，点开前请核对域名。</li>
    <li>合规：请勿用于银行、支付等重要账号，也不要用于骚扰、刷量或违法用途；系统对创建与收信都有频率上限，滥用会被限流。</li>
   </ul>:<ul className="mt-3 list-disc space-y-1 pl-5">
    <li>Free: 1 use per tool / account / IP per day; admins get 10 for testing. Beyond that, the <a className="underline" href="/tools/pass">ToolPass</a> covers 100+ tools.</li>
    <li>Lifetime: 10 minutes free (extendable to 1 hour); ToolPass adds 1-hour / 1-day inboxes. On expiry or destroy, mailbox, mail and attachments are deleted for good.</li>
    <li>Visibility: only this browser's credential or the signed-in owner can read the inbox.</li>
    <li>Attachments: 2MB per message cap, deleted with the mailbox, downloaded as files.</li>
    <li>Safe rendering: plain text only — remote images and tracking pixels never load; links are listed separately.</li>
    <li>Fair use: not for banking or important accounts, spam or abuse; creation and receiving are rate-limited.</li>
   </ul>}
   <h3 className="mt-5 font-semibold text-[var(--lx-ink)]">{lang==="zh"?"三步用好临时邮箱":"Three steps"}</h3>
   <ol className="mt-2 list-decimal space-y-1 pl-5">
    {lang==="zh"?<>
     <li>选域名（或自动轮换）、可选自定义前缀与有效期，点「生成临时邮箱」并复制地址。</li>
     <li>把地址填到注册/下载页面，回到这里等邮件自动到达；验证码会大字展示，一键复制。</li>
     <li>用完点「一键换号」换新地址，或「销毁」立即删除；快到期时页面会提醒延长。</li>
    </>:<>
     <li>Pick a domain (or auto-rotate), optional custom prefix and lifetime, create and copy the address.</li>
     <li>Use it on the sign-up page; mail arrives here automatically and codes are shown large with one-tap copy.</li>
     <li>Tap “New address” to rotate, or destroy instantly; extend before the expiry warning runs out.</li>
    </>}
   </ol>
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
