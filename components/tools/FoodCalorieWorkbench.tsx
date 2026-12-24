"use client";
import {useEffect,useRef,useState} from "react";
import PaidActionButton from "@/components/tools/PaidActionButton";
import ToolPassUpgradeLink from "./ToolPassUpgradeLink";
import {claimToolStart,TOOL_PASS_ENFORCED,ToolAccessError,toolAccessMessage} from "@/lib/tools/commerce/tool-start-client";
import {useLingxiLang,type LingxiLang} from "@/lib/lingxi-i18n";
import {recognizeFoodImage,type FoodVisionPrediction} from "@/lib/tools/food/image-recognition-local";
import {foodLabel} from "@/lib/tools/food/vision-labels";
import {foodText} from "@/lib/tools/food/workbench-copy";
import {extraText} from "@/lib/tools/food/workbench-extra-copy";
import {mealInsight} from "@/lib/tools/food/meal-insights";
import {createFoodImageSession} from "@/lib/tools/food/session-client";
import {calculateReferences,portionValue,type FoodChoice,type MealResult} from "@/lib/tools/food/meal-calculation";
import {foodBillingText} from '@/lib/tools/food/billing-copy';
import {COOKING_METHODS,OIL_LEVELS,adjustForCooking,stateLabel,type CookingMethod,type OilLevel} from '@/lib/tools/food/cooking';
const t=(l:LingxiLang,k:string)=>extraText(l,k)||foodText(l,k);
const field="min-w-0 rounded-xl border border-[var(--lx-line)] bg-[var(--lx-bg)] px-3 py-3";
const button="rounded-xl border border-[var(--lx-line)] px-4 py-3 text-sm disabled:opacity-40";
const FREE_ACCEPTANCE=process.env.NEXT_PUBLIC_TOOL_FREE_ACCEPTANCE==="true";
const needsToolPass=(error:unknown)=>error instanceof ToolAccessError&&["DAILY_TOOL_FREE_USED","TOOL_PASS_REQUIRED"].includes(error.code);
const needsLogin=(error:unknown)=>error instanceof ToolAccessError&&error.code==='LOGIN_REQUIRED';
const primary=button+" bg-[var(--lx-ink)] text-[var(--lx-bg)]";
type Selection={food:FoodChoice;grams:string;method?:CookingMethod;oil?:OilLevel};
// 做法/油量与条目自带做法不同时，把修正后的营养作为自定义条目提交，后台按此计算
function effectiveFood(x:Selection):FoodChoice{
 const base=(x.food.cooking as CookingMethod)||'raw';const method=x.method||base;const oil=x.oil||'normal';
 if(!x.food.per100||(method===base&&oil==='normal'))return x.food;
 const m=COOKING_METHODS.find(v=>v.id===method);const o=OIL_LEVELS.find(v=>v.id===oil);
 return {...x.food,food_id:0,manualOnly:true,
  name_zh:`${x.food.name_zh}（${m?.zh||method}${oil!=='normal'?'·'+(o?.zh||oil):''}）`,
  per100:adjustForCooking(x.food.per100,method,oil,base,'normal')};
}
const name=(f:FoodChoice,l:LingxiLang)=>f.displayNames?.[l]||(l==="zh"?f.name_zh:(f.name_en||f.name_zh));
async function search(q:string,signal?:AbortSignal):Promise<FoodChoice[]>{
 const r=await fetch(`/api/tools/food/search?q=${encodeURIComponent(q)}`,{signal});
 if(!r.ok)throw new Error('SEARCH_FAILED');const d=await r.json();return Array.isArray(d.items)?d.items:[];
}
// Browser WASM models share a session: don't run twenty inferences at once.
let visionQueue:Promise<unknown>=Promise.resolve();
function queuedVision(file:File,active:()=>boolean,onPreview:(rows:FoodVisionPrediction[])=>void){const work=visionQueue.then(()=>active()?recognizeFoodImage(file,undefined,onPreview):[]);visionQueue=work.catch(()=>[]);return work;}
export default function FoodCalorieWorkbench(){
 const[hydrated,setHydrated]=useState(false);useEffect(()=>setHydrated(true),[]);
 const {lang}=useLingxiLang();const[mode,setMode]=useState<'single'|'batch'|'custom'>('single');const[files,setFiles]=useState<File[]>([]);const[revision,setRevision]=useState(0);const[error,setError]=useState('');
 const startClaimed=useRef(false);
 const startClaimRequestId=useRef("");
 const [passRequired,setPassRequired]=useState(false);
 const [loginFiles,setLoginFiles]=useState<File[]>([]);
 const [checkingAccess,setCheckingAccess]=useState(false);
 async function load(input:File[]){
  if(!hydrated||checkingAccess||!input.length)return;
  setPassRequired(false);setLoginFiles([]);
  if(input.length>20||input.some(f=>!f.type.startsWith('image/')||f.size>15*1024*1024)){setError(t(lang,'fileError'));return;}
  const accepted=input.slice(0,mode==='single'?1:20);
  setCheckingAccess(true);
  try{
   const ticket=await claimToolStart('food-calorie',accepted.length);
   startClaimRequestId.current=ticket.requestId||"";startClaimed.current=true;
   setError('');setFiles(accepted);setRevision(n=>n+1);
  }catch(e){
   if(needsLogin(e))setLoginFiles(accepted);
   setPassRequired(needsToolPass(e));setError(e instanceof ToolAccessError?toolAccessMessage(lang,e.code):t(lang,'fileError'));
  }finally{setCheckingAccess(false)}
 }
 return <section dir={lang==='ar'?'rtl':'ltr'} className="space-y-5"><p className="text-sm leading-7 text-[var(--lx-muted)]">{FREE_ACCEPTANCE?t(lang,'drop2'):foodBillingText(lang,'pricing')}</p><RecoveredFoodAnalysis lang={lang}/><nav aria-label={t(lang,'custom')} className="grid grid-cols-3 gap-2">{(['single','batch','custom'] as const).map((m,i)=><button type="button" key={m} disabled={!hydrated||checkingAccess} aria-pressed={mode===m} className={mode===m?primary:button} onClick={()=>{setMode(m);startClaimed.current=false;startClaimRequestId.current="";setFiles([]);setLoginFiles([]);setRevision(n=>n+1);setError('')}}>{t(lang,['upload','batch','custom'][i])}</button>)}</nav>
 {mode!=='custom'&&<label onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void load(Array.from(e.dataTransfer.files))}} className="flex min-h-40 cursor-pointer flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-[var(--lx-line)] bg-[var(--lx-soft)] p-6 text-center"><span aria-hidden="true" className="text-3xl">＋</span><b>{t(lang,'drop')}</b><span className="text-sm text-[var(--lx-muted)]">{t(lang,'confirmed')}</span><input aria-label={t(lang,'upload')} type="file" accept="image/*" multiple={mode==='batch'} disabled={!hydrated||checkingAccess} className="max-w-full text-sm" onChange={e=>{void load(Array.from(e.target.files||[]));e.target.value=''}}/></label>}
 {loginFiles.length>0&&<div className="flex flex-wrap gap-2"><a className={button} href="/account?next=%2Ftools%2Ffood-calorie" target="_blank" rel="noopener noreferrer">{foodBillingText(lang,'photoSignIn')}</a><button type="button" className={button} onClick={()=>void load(loginFiles)}>{foodBillingText(lang,'photoRetry')}</button></div>}
 {error&&<p role="alert">{error}</p>}{passRequired&&error&&<ToolPassUpgradeLink/>}<DailyGoalPanel lang={lang}/>{(mode==='custom'||files.length>0)&&<MealWorkspace key={`${mode}-${revision}`} lang={lang} files={files} manual={mode==='custom'} hasUploadClaim={startClaimed.current} initialAccessRequestId={startClaimRequestId.current}/>}
 </section>;
}
type Prepared={id:string;quantity:number;mode:'image'|'custom';freeEligible:boolean;completed?:boolean;accessRequestId?:string};
const savedAnalysis='lingxifield:food-analysis:v19';
function MealWorkspace({lang,files,manual,hasUploadClaim,initialAccessRequestId}:{lang:LingxiLang;files:File[];manual:boolean;hasUploadClaim:boolean;initialAccessRequestId:string}){
  const claimed=useRef(hasUploadClaim);
  const accessRequestId=useRef(initialAccessRequestId);
 const[groups,setGroups]=useState<Selection[][]>(()=>Array.from({length:Math.max(1,files.length)},()=>[]));
 const[prepared,setPrepared]=useState<Prepared|null>(null),[busy,setBusy]=useState(false),[msg,setMsg]=useState('');
 const [passRequired,setPassRequired]=useState(false);
 const requestId=useRef('');
 const[acceptanceResult,setAcceptanceResult]=useState<MealResult|null>(null);
 const all=groups.flat(),valid=all.length>0&&all.length<=30&&all.every(x=>portionValue(x.grams)!==null)&&groups.every(x=>x.length>0);
 function change(i:number,next:Selection[]){if(manual){claimed.current=false;accessRequestId.current="";}requestId.current='';setAcceptanceResult(null);setGroups(xs=>xs.map((x,j)=>j===i?next:x));setMsg('');}
 async function prepare(){
  setPassRequired(false);
  try{if(!claimed.current){const ticket=await claimToolStart("food-calorie",1);accessRequestId.current=ticket.requestId||"";claimed.current=true;}}catch(e){setPassRequired(needsToolPass(e));setMsg(e instanceof ToolAccessError?toolAccessMessage(lang,e.code):t(lang,"fileError"));return;}
  if(!valid||busy)return;setBusy(true);setMsg('');
  try{
   if(FREE_ACCEPTANCE){
    const r=await fetch('/api/tools/food/acceptance',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({groups:groups.map(g=>g.map(x=>{const food=effectiveFood(x);return {food_id:food.food_id,grams:portionValue(x.grams),...(food.food_id===0?{label:food.name_zh,per100:food.per100}:{})}}))})});
    const result=await r.json();if(!r.ok)throw Error('FOOD_ANALYSIS_FAILED');setAcceptanceResult(result);return;
   }
   const id=crypto.randomUUID();requestId.current=id;
   const session=manual?null:await createFoodImageSession(files,{accessRequestId:accessRequestId.current,operationId:id});
   // Retrying the same immutable request is safe; image sessions are recreated only before preparation.
   const r=await fetch('/api/tools/food/analysis',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({requestId:id,accessRequestId:accessRequestId.current,mode:manual?'custom':'image',sessionId:session?.sessionId,groups:groups.map(g=>g.map(x=>{const food=effectiveFood(x);return {food_id:food.food_id,grams:portionValue(x.grams),...(food.food_id===0?{label:food.name_zh,per100:food.per100}:{})}}))})});
   const d=await r.json();if(!r.ok)throw new Error(d.error);
   try{localStorage.setItem(savedAnalysis,d.id)}catch{}
   setPrepared({...d,accessRequestId:accessRequestId.current});
  }catch{setMsg(t(lang,'failed'))}finally{setBusy(false)}
 }
 return <div className="space-y-5"><div className={files.length>1?'grid gap-4 xl:grid-cols-2':'space-y-4'}>{groups.map((selected,i)=><article key={i} className="min-w-0 rounded-3xl border border-[var(--lx-line)] p-4 sm:p-5"><FoodEntry lang={lang} file={files[i]} selected={selected} setSelected={next=>change(i,next)} disabled={busy||!!prepared}/></article>)}</div>
 {acceptanceResult&&<ResultCard lang={lang} result={acceptanceResult}/>}
 {prepared?<><AnalysisCheckout key={prepared.id} lang={lang} prepared={prepared}/><button type="button" className={button} onClick={()=>setPrepared(null)}>{foodBillingText(lang,'edit')}</button></>:all.length>0&&<button type="button" className={primary} disabled={!valid||busy} onClick={()=>void prepare()}>{t(lang,busy?'working':'view')}</button>}
 {msg&&<p role="alert">{msg}</p>}{passRequired&&msg&&<ToolPassUpgradeLink/>}</div>;
}
function RecoveredFoodAnalysis({lang}:{lang:LingxiLang}){
 const[prepared,setPrepared]=useState<Prepared|null>(null);
 useEffect(()=>{let active=true;let id=new URLSearchParams(location.search).get('resumeDraft');try{id=id||localStorage.getItem(savedAnalysis)}catch{}if(!id)return;void fetch(`/api/tools/food/analysis/${encodeURIComponent(id)}`,{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(active&&d)setPrepared(d)}).catch(()=>{});return()=>{active=false}},[]);
 return prepared?<section className="space-y-3 rounded-2xl border border-[var(--lx-line)] p-4"><h3>{foodBillingText(lang,'saved')}</h3><AnalysisCheckout lang={lang} prepared={prepared}/></section>:null;
}
function AnalysisCheckout({lang,prepared}:{lang:LingxiLang;prepared:Prepared}){
 const[free,setFree]=useState<boolean|null>(null),[result,setResult]=useState<MealResult|null>(null),[busy,setBusy]=useState(false),[msg,setMsg]=useState('');
 const lastQuote=useRef<string|undefined>(undefined);
 async function calculate(quoteId?:string){
  setBusy(true);setMsg('');if(quoteId)lastQuote.current=quoteId;
  try{
   const r=await fetch(`/api/tools/food/analysis/${prepared.id}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({quoteId,accessRequestId:prepared.accessRequestId})});const d=await r.json();
   if(!r.ok){if(d.freeUsed){setFree(false);setMsg(foodBillingText(lang,'used'))}else {if(d.error==='PAYMENT_REQUIRED')setFree(false);setMsg(foodBillingText(lang,d.error==='REQUEST_EXPIRED'?'expired':'unavailable'));}throw new Error('ANALYSIS_FAILED');}
   setResult(d);setFree(false);
  }catch(e){setMsg(current=>current||foodBillingText(lang,'unavailable'));throw e;}finally{setBusy(false)}
 }
 useEffect(()=>{if(TOOL_PASS_ENFORCED){setFree(true);return;}let live=true;void fetch('/api/tools/food/free-status',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(live)setFree(d?.available===true)}).catch(()=>{if(live)setFree(false)});return()=>{live=false}},[]);
 return <div className="space-y-4" aria-live="polite">{result?<ResultCard lang={lang} result={result}/>:<>
 {prepared.completed?<button type="button" className={primary} disabled={busy} onClick={()=>void calculate().catch(()=>{})}>{foodBillingText(lang,'retry')}</button>:free===null?<p>{t(lang,'working')}</p>:free&&prepared.freeEligible?<button type="button" className={primary} disabled={busy} onClick={()=>void calculate().catch(()=>{})}>{t(lang,busy?'working':'view')} · {foodBillingText(lang,'freeNow')}</button>:<PaidActionButton toolId="food-calorie" quantity={prepared.quantity} metadata={{foodRequestId:prepared.id,mode:prepared.mode}} draftId={prepared.id} onPaid={calculate} label={foodBillingText(lang,'ready')}/>}
 {msg&&<p role="alert">{msg}</p>}{lastQuote.current&&msg&&<button type="button" className={button} disabled={busy} onClick={()=>void calculate(lastQuote.current).catch(()=>{})}>{foodBillingText(lang,'retry')}</button>}
 </>}</div>;
}
function FoodEntry({lang,file,selected,setSelected,disabled}:{lang:LingxiLang;file?:File;selected:Selection[];setSelected:(v:Selection[])=>void;disabled:boolean}){
 const[q,setQ]=useState(''),[grams,setGrams]=useState(file?'':'100'),[hits,setHits]=useState<FoodChoice[]>([]),[message,setMessage]=useState(''),[searching,setSearching]=useState(false),[preview,setPreview]=useState(''),[predictions,setPredictions]=useState<string[]>([]),[recognizing,setRecognizing]=useState(Boolean(file)),[visionSlow,setVisionSlow]=useState(false);const request=useRef<AbortController|null>(null);
 useEffect(()=>{
  if(!file)return;
  let live=true;
  const url=URL.createObjectURL(file);
  setPreview(url);setRecognizing(true);setVisionSlow(false);setPredictions([]);
  const timer=window.setTimeout(()=>setVisionSlow(true),12_000);
  const show=(rows:FoodVisionPrediction[])=>{
   const candidates=rows.filter(row=>row.score>=.08).slice(0,8).map(row=>row.label);
   if(live&&candidates.length)setPredictions(candidates);
  };
  void queuedVision(file,()=>live,show).then(show).catch(()=>{}).finally(()=>{if(live)setRecognizing(false)});
  return()=>{live=false;URL.revokeObjectURL(url)};
 },[file]);
 useEffect(()=>()=>request.current?.abort(),[]);
 async function find(value=q){request.current?.abort();if(!value.trim()){setHits([]);return;}const controller=new AbortController();request.current=controller;setSearching(true);setMessage('');try{const list=await search(value,controller.signal);if(!controller.signal.aborted){setHits(list);setMessage(list.length?'':t(lang,'noMatch'))}}catch{if(!controller.signal.aborted){setHits([]);setMessage(t(lang,'failed'))}}finally{if(!controller.signal.aborted)setSearching(false)}}
 function add(food:FoodChoice){
  if(grams.trim()&&portionValue(grams)===null){setMessage(t(lang,'amountError'));return;}
  if(selected.length>=30)return;
  setSelected([...selected,{food,grams}]);setHits([]);setQ('');setMessage('');
  if(file)setGrams('');
 }
 const needsCookingEstimate=selected.some(x=>x.food.preparationMatch==='reference-only');
 const estimate=calculateReferences(selected.map(x=>({food:effectiveFood(x),grams:x.grams})));
 const additions=[
  {query:'canola oil',label:lang==='zh'?'菜籽油':'Canola oil'},
  {query:'cornstarch',label:lang==='zh'?'玉米淀粉':'Cornstarch'},
  {query:'barbecue sauce',label:lang==='zh'?'烧烤酱':'Barbecue sauce'},
 ];
 const ribsCandidate=predictions.some(p=>/ribs/i.test(p));
 const portionNeeded=lang==='zh'?'请填写实际份量，或选择有来源的份量。':lang==='en'?'Enter the amount you ate or choose a listed serving.':t(lang,'amountError');
 const reviewCandidates=lang==='zh'?'请确认食物和做法。外形相似的菜品可能同时出现在候选中。':lang==='en'?'Confirm the food and preparation. Similar-looking dishes can appear together in these suggestions.':t(lang,'confirmed');

 const relatedPreparation=lang==='zh'?'按炸排骨查找参考':'Find references for fried pork ribs';
 const preparationNote=lang==='zh'
  ?'没有这道炸菜的直接营养记录。下方为可选参考，裹粉、吸油和酱汁请按实际用量分别加入。'
  :'No direct nutrition record for this fried dish. These are reference cuts. Add the actual breading, retained oil and sauce separately.';
 const ediblePortionNote=lang==='zh'?'请填实际吃下的可食重量，扣除骨头。':'Use the edible weight you ate, excluding bones.';
 const [favorites,setFavorites]=useState<FoodChoice[]>([]);
 useEffect(()=>{try{setFavorites(JSON.parse(localStorage.getItem(FAV_KEY)||'[]'))}catch{}},[]);
 function toggleFavorite(food:FoodChoice){
  setFavorites(prev=>{const exists=prev.some(x=>x.food_id===food.food_id&&x.name_zh===food.name_zh);
   const next=exists?prev.filter(x=>!(x.food_id===food.food_id&&x.name_zh===food.name_zh)):[food,...prev].slice(0,20);
   try{localStorage.setItem(FAV_KEY,JSON.stringify(next))}catch{}return next;});
 }
 return <div className="space-y-4">{favorites.length>0&&<div className="flex flex-wrap items-center gap-2 text-sm"><span className="text-[var(--lx-muted)]">{lang==='zh'?'常用':'Favorites'}</span>{favorites.map((food,i)=><button type="button" key={i} className={button} disabled={disabled} onClick={()=>add(food)}>★ {name(food,lang)}</button>)}</div>}{file&&<><img src={preview||undefined} alt={file.name} className="max-h-72 w-full rounded-2xl object-contain bg-[var(--lx-soft)]"/><p role="status" className="text-sm text-[var(--lx-muted)]">{predictions.length?reviewCandidates:t(lang,recognizing?(visionSlow?'visionSlow':'checking'):'visionFail')}</p><div className="flex flex-wrap gap-2">{predictions.map(p=><button type="button" key={p} className={button} disabled={disabled} onClick={()=>{setQ(p);void find(p)}}>{foodLabel(p,lang)}</button>)}{ribsCandidate&&<button type="button" className={button} disabled={disabled} onClick={()=>{const query=lang==='zh'?'炸猪排骨':'fried pork ribs';setQ(query);void find(query)}}>{relatedPreparation}</button>}</div></>}
 <form onSubmit={e=>{e.preventDefault();void find()}} className="space-y-2"><label className="block text-sm font-medium">{t(lang,'search')}<input value={q} maxLength={120} onChange={e=>{setQ(e.target.value);request.current?.abort();setSearching(false);setHits([]);setMessage('')}} placeholder={t(lang,'input')} className={field+' mt-2 w-full'} disabled={disabled}/></label><p className="text-xs text-[var(--lx-muted)]">{t(lang,'searchHint')}</p><div className="flex items-end gap-2"><label className="min-w-0 flex-1 text-xs">{t(lang,'portion')}<input type="text" inputMode="decimal" autoComplete="off" value={grams} onChange={e=>setGrams(e.target.value)} className={field+' mt-1 w-full'} disabled={disabled}/></label><button className={button} disabled={searching||disabled||!q.trim()}>{t(lang,searching?'working':'search')}</button></div></form>
 {message&&<p role="status" className="text-sm leading-6">{message}</p>}{hits.some(food=>food.preparationMatch==='reference-only')&&<p role="status" className="text-sm text-[var(--lx-muted)]">{preparationNote}</p>}
 {hits.some(food=>food.portionBasis)&&<p className="text-xs text-[var(--lx-muted)]">{ediblePortionNote}</p>}
 {hits.length>0&&<ul className="max-h-80 overflow-y-auto rounded-xl border border-[var(--lx-line)]">{hits.map(food=><li key={food.food_id} className="border-b border-[var(--lx-line)] last:border-b-0"><button type="button" disabled={disabled} onClick={()=>add(food)} className="flex w-full items-center justify-between gap-3 p-3 text-start hover:bg-[var(--lx-soft)]"><span className="min-w-0"><span className="block text-sm">{name(food,lang)}</span><small className="text-[var(--lx-muted)]">{food.state?stateLabel(food.state,lang)+' · ':''}{food.estimated?(lang==='zh'?'按常见配方估算':'Recipe estimate'):food.source}{food.per100?.kcal!=null?` · ${food.per100.kcal} kcal / 100 g`:''}</small></span><span aria-label={t(lang,'add')}>＋</span></button>{food.source_url&&<a href={food.source_url} target="_blank" rel="noreferrer" className="inline-block px-3 pb-3 text-xs underline underline-offset-4">{t(lang,'source')} ↗</a>}</li>)}</ul>}
 {selected.some(x=>x.food.per100)&&<details open={needsCookingEstimate||undefined} className="space-y-2 rounded-xl border border-[var(--lx-line)] p-3">
  <summary className="cursor-pointer text-sm font-medium">{lang==='zh'?'按做法补充食材':'Adjust for preparation'}</summary>
  <p className="text-sm">{lang==='zh'?'补入实际吃下的油、裹粉与酱汁重量。主食材的可食重量单独填写，避免重复计入。':'Add the oil, coating and sauce actually eaten. Enter the edible weight of the main ingredient separately to avoid counting ingredients twice.'}</p>
  <div className="flex flex-wrap gap-2">{additions.map(({query,label})=><button type="button" key={query} className={button} disabled={disabled} onClick={()=>{setQ(query);setGrams('');void find(query)}}>{label}</button>)}</div>
  {estimate?.total.kcal!=null&&<p role="status" className="text-sm font-medium">{lang==='zh'?'已录入食材估算':'Estimate for entered ingredients'} · {new Intl.NumberFormat(lang,{maximumFractionDigits:0}).format(estimate.total.kcal)} kcal</p>}
 </details>}
 <LabelEntry lang={lang} add={add} disabled={disabled}/>
 {selected.length>0&&<div className="rounded-2xl bg-[var(--lx-soft)] p-3"><h3 className="font-semibold">{t(lang,'meal')}</h3>{selected.map((x,i)=><div key={i} className="mt-3 border-t border-[var(--lx-line)] pt-3"><p className="text-sm leading-6">{name(x.food,lang)}</p>{!x.grams&&<p className="text-xs text-[var(--lx-muted)]">{portionNeeded}</p>}{x.food.portionBasis&&<p className="text-xs text-[var(--lx-muted)]">{ediblePortionNote}</p>}{x.food.preparationMatch==='reference-only'&&<p className="text-xs text-[var(--lx-muted)]">{preparationNote}</p>}<div className="mt-2 flex flex-wrap items-center gap-2"><label className="flex items-center gap-2"><input aria-label={`${name(x.food,lang)} · ${t(lang,'portion')}`} className={field+' w-24'} type="text" inputMode="decimal" value={x.grams} disabled={disabled} onChange={e=>setSelected(selected.map((v,j)=>j===i?{...v,grams:e.target.value}:v))}/><span>g</span></label><input type="range" min="5" max="1000" step="5" aria-label={`${name(x.food,lang)} · ${t(lang,'portion')}`} value={Math.min(1000,Math.max(5,portionValue(x.grams)||100))} disabled={disabled} className="min-h-11 w-40 touch-pan-x" onChange={e=>setSelected(selected.map((v,j)=>j===i?{...v,grams:e.target.value}:v))}/><button type="button" disabled={disabled} aria-label={lang==='zh'?'收藏为常用':'Save as favorite'} className="text-sm" onClick={()=>toggleFavorite(x.food)}>☆</button><button type="button" disabled={disabled} className="text-sm underline underline-offset-4" onClick={()=>setSelected(selected.filter((_,j)=>i!==j))}>{t(lang,'remove')}</button></div>{x.food.per100&&<div className="mt-2 flex flex-wrap items-center gap-2 text-xs"><span>{lang==='zh'?'做法':'Cooking'}</span><select aria-label={lang==='zh'?'烹饪方式':'Cooking method'} className="rounded-lg border border-[var(--lx-line)] bg-[var(--lx-bg)] px-2 py-1" disabled={disabled} value={x.method||x.food.cooking||'raw'} onChange={e=>setSelected(selected.map((v,j)=>j===i?{...v,method:e.target.value as CookingMethod}:v))}>{COOKING_METHODS.map(m=><option key={m.id} value={m.id}>{lang==='zh'?m.zh:m.en}</option>)}</select><select aria-label={lang==='zh'?'油量':'Oil level'} className="rounded-lg border border-[var(--lx-line)] bg-[var(--lx-bg)] px-2 py-1" disabled={disabled} value={x.oil||'normal'} onChange={e=>setSelected(selected.map((v,j)=>j===i?{...v,oil:e.target.value as OilLevel}:v))}>{OIL_LEVELS.map(o=><option key={o.id} value={o.id}>{lang==='zh'?o.zh:o.en}</option>)}</select><span className="text-[var(--lx-muted)]">{lang==='zh'?'油量会自动修正热量':'Oil level adjusts calories'}</span></div>}
{x.food.portions?.length?<div className="mt-2 flex flex-wrap gap-2">{x.food.portions.slice(0,6).map((p,j)=><button type="button" disabled={disabled} key={j} className="rounded-full border border-[var(--lx-line)] px-2 py-1 text-xs" onClick={()=>setSelected(selected.map((v,k)=>k===i?{...v,grams:String(p.grams)}:v))}>{p.label} · {p.grams} g</button>)}</div>:null}</div>)}</div>}
 </div>;
}
function LabelEntry({lang,add,disabled}:{lang:LingxiLang;add:(f:FoodChoice)=>void;disabled:boolean}){
 const[label,setLabel]=useState('');const[values,setValues]=useState(['','','','']);const[error,setError]=useState(false);
 function submit(){const nums=values.map(x=>x.trim()===''?NaN:Number(x.replace(',','.')));if(!label.trim()||nums.some(n=>!Number.isFinite(n)||n<0)||nums[0]>900||nums.slice(1).some(n=>n>100)){setError(true);return;}add({food_id:0,name_zh:label.trim(),name_en:label.trim(),manualOnly:true,source:t(lang,'labelSource'),per100:{kcal:nums[0],protein_g:nums[1],carbs_g:nums[2],fat_g:nums[3]}});setError(false)}
 return <details className="text-sm"><summary className="cursor-pointer underline underline-offset-4">{t(lang,'labelEntry')}</summary><div className="mt-3 space-y-3 rounded-xl border border-[var(--lx-line)] p-3"><label className="block">{t(lang,'input')}<input className={field+' mt-1 w-full'} value={label} maxLength={100} onChange={e=>setLabel(e.target.value)} disabled={disabled}/></label><p>{t(lang,'per100')}</p><div className="grid grid-cols-2 gap-2">{['energy','protein','carbs','fat'].map((key,i)=><label key={key} className="text-xs">{t(lang,key)} ({i===0?'kcal':'g'})<input className={field+' mt-1 w-full'} inputMode="decimal" value={values[i]} disabled={disabled} onChange={e=>setValues(xs=>xs.map((x,j)=>i===j?e.target.value:x))}/></label>)}</div>{error&&<p role="alert">{t(lang,'failed')}</p>}<button type="button" className={button} disabled={disabled} onClick={submit}>{t(lang,'add')}</button></div></details>;
}
function ResultCard({lang,result}:{lang:LingxiLang;result:MealResult}){const [savedMeal,setSavedMeal]=useState('');
 const x=result.total,ins=mealInsight(x),format=(n:unknown,d=1)=>typeof n==='number'&&Number.isFinite(n)?new Intl.NumberFormat(lang,{maximumFractionDigits:d}).format(n):'—';
 return <section className="space-y-5 rounded-3xl border border-[var(--lx-line)] p-5 sm:p-7"><div><p className="text-sm text-[var(--lx-muted)]">{t(lang,'result')}</p><p className="mt-2 text-4xl font-semibold">{format(x.kcal,0)} <span className="text-base font-normal">kcal</span></p></div><h3 className="font-semibold">{t(lang,'nutrition')}</h3><div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{(['protein','carbs','fat','fiber','sugar','sodium'] as const).map(k=><div key={k} className="rounded-2xl bg-[var(--lx-soft)] p-4"><p className="text-xs text-[var(--lx-muted)]">{t(lang,k)}</p><p className="mt-2 text-xl font-semibold">{format(x[`${k}_${k==='sodium'?'mg':'g'}` as keyof typeof x])} <small>{k==='sodium'?'mg':'g'}</small></p></div>)}</div>{(['calcium_mg','iron_mg','potassium_mg','vitamin_c_mg'] as const).some(k=>typeof x[k]==='number')&&<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{([['calcium_mg',lang==='zh'?'钙':'Calcium'],['iron_mg',lang==='zh'?'铁':'Iron'],['potassium_mg',lang==='zh'?'钾':'Potassium'],['vitamin_c_mg',lang==='zh'?'维生素C':'Vitamin C']] as const).map(([k,label])=><div key={k} className="rounded-2xl bg-[var(--lx-soft)] p-4"><p className="text-xs text-[var(--lx-muted)]">{label}</p><p className="mt-2 text-xl font-semibold">{format(x[k])} <small>mg</small></p></div>)}</div>}
<p className="text-xs text-[var(--lx-muted)]">{t(lang,'unknown')}</p>
<div className="flex flex-wrap items-center gap-2 text-sm"><span>{lang==='zh'?'记入今日':'Log to today'}</span>{(['breakfast','lunch','dinner','snack'] as const).map(slot=><button type="button" key={slot} className={button} onClick={()=>{saveMealLog(slot,Math.round(x.kcal||0),result.items.map(v=>name(v,lang)).join('、'));setSavedMeal(slot);window.dispatchEvent(new Event('lingxi-food-log'));}}>{lang==='zh'?{breakfast:'早餐',lunch:'午餐',dinner:'晚餐',snack:'加餐'}[slot]:slot}</button>)}{savedMeal&&<span role="status">{lang==='zh'?'已记录 ✓':'Saved ✓'}</span>}</div>
 <div className="rounded-2xl bg-[var(--lx-soft)] p-5"><h3 className="font-semibold">{t(lang,'next')}</h3><p className="mt-3 leading-7">{t(lang,ins.summaryKey)} {t(lang,ins.nextMealKey)}</p><p className="mt-3 leading-7">{t(lang,'mealIdea')}</p><p className="mt-3 text-xs leading-6 text-[var(--lx-muted)]">{t(lang,'adviceNote')}</p></div>
 <h3 className="font-semibold">{t(lang,'foods')}</h3><ul className="space-y-3">{result.items.map((v,i)=><li key={i} className="flex flex-wrap justify-between gap-2 border-b border-[var(--lx-line)] pb-3 text-sm"><span className="min-w-0">{name(v,lang)}</span><span>{format(v.grams)} g · {format(v.kcal,0)} kcal</span></li>)}</ul><details><summary className="cursor-pointer text-sm">{t(lang,'source')}</summary><ul className="mt-3 space-y-2 text-xs text-[var(--lx-muted)]">{result.items.map((v,i)=><li key={i}>{v.source_url?<a href={v.source_url} target="_blank" rel="noreferrer" className="underline">{name(v,lang)} · {v.source}</a>:<span>{name(v,lang)} · {v.source||result.sources?.join(' · ')}</span>}</li>)}</ul></details></section>;
}

// ===== 每日目标与三餐记录（本地保存，不上传）=====
const LOG_KEY='lingxifield:food-log:v1',PROFILE_KEY='lingxifield:food-profile:v1',FAV_KEY='lingxifield:food-favorites:v1';
type MealLog={date:string;slot:string;kcal:number;label:string};
function readJson<T>(key:string,fallback:T):T{try{const v=localStorage.getItem(key);return v?JSON.parse(v) as T:fallback}catch{return fallback}}
function saveMealLog(slot:string,kcal:number,label:string){
 const today=new Date();const date=`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
 const logs=readJson<MealLog[]>(LOG_KEY,[]);logs.push({date,slot,kcal,label});
 try{localStorage.setItem(LOG_KEY,JSON.stringify(logs.slice(-500)))}catch{}
}
function DailyGoalPanel({lang}:{lang:LingxiLang}){
 const zh=lang==='zh';
 const [profile,setProfile]=useState(()=>({sex:'female',age:'30',height:'165',weight:'60',activity:'1.375',goal:'0'}));
 const [logs,setLogs]=useState<MealLog[]>([]);
 useEffect(()=>{setProfile(p=>({...p,...readJson(PROFILE_KEY,{})}));const load=()=>setLogs(readJson<MealLog[]>(LOG_KEY,[]));load();
  window.addEventListener('lingxi-food-log',load);return()=>window.removeEventListener('lingxi-food-log',load)},[]);
 const num=(v:string)=>Number(v)||0;
 const bmr=Math.round(10*num(profile.weight)+6.25*num(profile.height)-5*num(profile.age)+(profile.sex==='male'?5:-161));
 const target=Math.max(1000,Math.round(bmr*num(profile.activity)+num(profile.goal)));
 const dayKey=(offset:number)=>{const d=new Date();d.setDate(d.getDate()-offset);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
 const todayTotal=logs.filter(l=>l.date===dayKey(0)).reduce((s,l)=>s+l.kcal,0);
 const week=Array.from({length:7},(_,i)=>logs.filter(l=>l.date===dayKey(6-i)).reduce((s,l)=>s+l.kcal,0));
 const set=(k:string,v:string)=>{const next={...profile,[k]:v};setProfile(next);try{localStorage.setItem(PROFILE_KEY,JSON.stringify(next))}catch{}};
 const fieldCls="w-20 rounded-lg border border-[var(--lx-line)] bg-[var(--lx-bg)] px-2 py-1";
 return <details className="rounded-3xl border border-[var(--lx-line)] p-4 sm:p-5">
  <summary className="cursor-pointer font-semibold">{zh?'我的每日目标与三餐记录':'Daily goal & meal log'} · {zh?`今日已记 ${todayTotal} / 目标 ${target} kcal`:`Today ${todayTotal} / ${target} kcal`}</summary>
  <div className="mt-4 space-y-4 text-sm">
   <div className="h-3 overflow-hidden rounded-full bg-[var(--lx-soft)]"><div className="h-full bg-[var(--lx-ink)]" style={{width:`${Math.min(100,target?todayTotal/target*100:0)}%`}}/></div>
   <div className="flex flex-wrap items-center gap-3">
    <label>{zh?'性别':'Sex'} <select className={fieldCls} value={profile.sex} onChange={e=>set('sex',e.target.value)}><option value="female">{zh?'女':'Female'}</option><option value="male">{zh?'男':'Male'}</option></select></label>
    <label>{zh?'年龄':'Age'} <input className={fieldCls} inputMode="numeric" value={profile.age} onChange={e=>set('age',e.target.value)}/></label>
    <label>{zh?'身高cm':'Height cm'} <input className={fieldCls} inputMode="numeric" value={profile.height} onChange={e=>set('height',e.target.value)}/></label>
    <label>{zh?'体重kg':'Weight kg'} <input className={fieldCls} inputMode="decimal" value={profile.weight} onChange={e=>set('weight',e.target.value)}/></label>
    <label>{zh?'活动量':'Activity'} <select className={fieldCls} value={profile.activity} onChange={e=>set('activity',e.target.value)}>
     <option value="1.2">{zh?'久坐':'Sedentary'}</option><option value="1.375">{zh?'轻度活动':'Light'}</option>
     <option value="1.55">{zh?'中度活动':'Moderate'}</option><option value="1.725">{zh?'高度活动':'Active'}</option></select></label>
    <label>{zh?'目标':'Goal'} <select className={fieldCls} value={profile.goal} onChange={e=>set('goal',e.target.value)}>
     <option value="-400">{zh?'减脂 -400':'Lose -400'}</option><option value="0">{zh?'保持':'Maintain'}</option>
     <option value="300">{zh?'增肌 +300':'Gain +300'}</option></select></label>
   </div>
   <p className="text-[var(--lx-muted)]">{zh?`基础代谢约 ${bmr} kcal/天，每日目标约 ${target} kcal（Mifflin-St Jeor 公式估算，仅供日常参考）。`:`BMR ≈ ${bmr} kcal/day, target ≈ ${target} kcal (Mifflin-St Jeor estimate, for everyday reference).`}</p>
   <div className="flex items-end gap-2" aria-label={zh?'近7天记录':'Last 7 days'}>
    {week.map((v,i)=><div key={i} className="flex flex-1 flex-col items-center gap-1"><span className="text-xs">{v||''}</span>
     <div className="w-full rounded-t bg-[var(--lx-ink)]" style={{height:`${Math.max(4,Math.min(80,target?v/target*80:0))}px`,opacity:i===6?1:.45}}/>
     <span className="text-xs text-[var(--lx-muted)]">{dayKey(6-i).slice(5)}</span></div>)}
   </div>
   {logs.filter(l=>l.date===dayKey(0)).length>0&&<ul className="space-y-1">{logs.filter(l=>l.date===dayKey(0)).map((l,i)=>
    <li key={i} className="flex justify-between gap-2"><span className="min-w-0 truncate">{zh?{breakfast:'早餐',lunch:'午餐',dinner:'晚餐',snack:'加餐'}[l.slot]||l.slot:l.slot} · {l.label}</span><span>{l.kcal} kcal</span></li>)}</ul>}
   <p className="text-xs text-[var(--lx-muted)]">{zh?'记录只保存在这台设备上。菜品热量按常见配方估算，做法和油量不同会有出入；搜不到的菜可以按食材逐个添加，或用包装上的营养成分表录入。':'Logs stay on this device. Dish calories are recipe estimates; cooking method and oil change the result. For unlisted dishes, add ingredients one by one or enter the package label.'}</p>
  </div>
 </details>;
}
