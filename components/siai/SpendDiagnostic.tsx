"use client";
import {useMemo,useRef,useState} from "react";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import Link from "next/link";
import {DIAGNOSTIC_COPY,DIAGNOSIS_RESULT_COPY} from "@/lib/siai/spend-diagnostic-i18n";
import {diagnoseAiSpend} from "@/lib/siai/free-spend-diagnostic";
import type {SpendItem} from "@/lib/siai/free-spend-diagnostic";
import type {SpendTask,VerifiedSiaiOptions} from "@/lib/siai/verified-spend-options";
import {SPEND_OPTION_COPY} from "@/lib/siai/verified-spend-options-i18n";
type DraftItem={id:number;name:string;monthlyPrice:string;usedPerMonth:string;expectedPerMonth:string;monthlyQuota:string;alternativeMonthlyPrice:string;essential:boolean};
const initial=(id=0):DraftItem=>({id,name:"",monthlyPrice:"",usedPerMonth:"",expectedPerMonth:"",monthlyQuota:"",alternativeMonthlyPrice:"",essential:false});
const parseMoney=(value:string):number=>{
 if(!/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(value))throw new Error("INVALID_MONEY");
 return Number(value);
};
const parseCount=(value:string):number=>{
 if(!/^(?:0|[1-9]\d*)$/.test(value))throw new Error("INVALID_COUNT");
 return Number(value);
};
const intoItem=(draft:DraftItem):SpendItem=>({
 name:draft.name,monthlyPrice:parseMoney(draft.monthlyPrice),usedPerMonth:parseCount(draft.usedPerMonth),
 ...(draft.expectedPerMonth!==""?{expectedPerMonth:parseCount(draft.expectedPerMonth)}:{}),
 ...(draft.monthlyQuota!==""?{monthlyQuota:parseCount(draft.monthlyQuota)}:{}),
 ...(draft.alternativeMonthlyPrice!==""?{alternativeMonthlyPrice:parseMoney(draft.alternativeMonthlyPrice)}:{}),
 essential:draft.essential
});
const field="siai-spend-field";
export default function SpendDiagnostic({candidates}:{candidates:VerifiedSiaiOptions}){
 const {lang}=useLingxiLang(),t=DIAGNOSTIC_COPY[lang],r=DIAGNOSIS_RESULT_COPY[lang];
 const ids=useRef(1);
 const zh=lang==="zh";
 const text=(cn:string,en:string)=>zh?cn:en;
 const [currency,setCurrency]=useState<"CNY"|"USD">("CNY");
 const [items,setItems]=useState<DraftItem[]>([initial()]);
 const [submitted,setSubmitted]=useState(false);
 const [copyStatus,setCopyStatus]=useState(false);
 const [task,setTask]=useState<SpendTask|"">("");
 const c=SPEND_OPTION_COPY[lang];
 const money=(n:number)=>new Intl.NumberFormat(lang==="zh"?"zh-CN":lang,{style:"currency",currency}).format(n);
 const update=(i:number,patch:Partial<Omit<DraftItem,"id">>)=>{setItems(v=>v.map((x,j)=>i===j?{...x,...patch}:x));setSubmitted(false);};
 const calculation=useMemo(()=>{try{return {result:diagnoseAiSpend({currency,items:items.map(intoItem)}),error:""};}catch(e){return {result:null,error:e instanceof Error?e.message:t.error};}},[currency,items,t.error]);
 const loadExample=()=>{setItems([{id:ids.current++,name:r.exampleName,monthlyPrice:"99",usedPerMonth:"0",expectedPerMonth:"0",monthlyQuota:"",alternativeMonthlyPrice:"",essential:false},{id:ids.current++,name:"AI B",monthlyPrice:"49",usedPerMonth:"12",expectedPerMonth:"12",monthlyQuota:"",alternativeMonthlyPrice:"",essential:false}]);setSubmitted(true);};
 const share=async()=>{if(!calculation.result)return;const v=calculation.result;const text=t.title+"\n"+t.current+": "+money(v.monthlySpend)+"\n"+t.potential+": "+money(v.potentialMonthlySavings)+"\n"+r.disclaimer+"\n" + window.location.origin + (lang === "zh" ? "/siai/spend-diagnostic" : `/${lang}/siai/spend-diagnostic`) + "";try{await navigator.clipboard.writeText(text);setCopyStatus(true);}catch{setCopyStatus(false);}};
 return <main className="lx-page-inset siai-directory-shell" dir={lang==="ar"?"rtl":"ltr"} lang={zh?"zh-CN":lang}>
  <nav className="siai-directory-crumb" aria-label={text("面包屑","Breadcrumb")}><Link href={zh?"/siai":"/"+lang+"/siai"}>{text("全球SIAI百强排行榜","Global SIAI rankings")}</Link> › {t.title}</nav>
  <header><h1>{t.title}</h1><p>{t.pageIntro}</p></header>
  <section className="siai-v3-panel siai-spend-editor">
  <h2>{text("现有 AI 订阅","Current AI subscriptions")}</h2>
  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
   <label className="w-48 text-sm font-semibold text-slate-700">{t.currency}<select className={field} value={currency} onChange={e=>{setCurrency(e.target.value as "CNY"|"USD");setSubmitted(false);}}><option value="CNY">CNY ¥</option><option value="USD">USD $</option></select></label>
   <label className="min-w-0 flex-1 text-sm font-semibold text-slate-700 sm:max-w-xs">{c.prompt}
    <select value={task} onChange={e=>setTask(e.target.value as SpendTask|"")} className={field}>
     <option value="">{c.none}</option>
     {(["video","image","code","audio","research"] as const).map(k=><option value={k} key={k}>{c[k]}</option>)}
    </select>
   </label>
   <button type="button" onClick={loadExample} className="min-h-11 rounded-xl border border-emerald-200 bg-white px-4 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">{r.exampleLabel}</button>
  </div>
  <div className="space-y-3">{items.map((item,i)=><section key={item.id} className="siai-spend-subscription">
    <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-lg font-bold">{i+1}. {t.name}</h2>{items.length>1&&<button type="button" className="rounded-lg px-2 py-2 text-sm text-rose-700 hover:bg-rose-50" onClick={()=>{setItems(v=>v.filter((_,j)=>j!==i));setSubmitted(false);}}>{t.remove}</button>}</div>
    <div className="siai-directory-filter">
     <label className="text-sm font-medium text-slate-700">{t.name}<input className={field} maxLength={100} value={item.name} placeholder={r.exampleName} onChange={e=>update(i,{name:e.target.value})}/></label>
     <label className="text-sm font-medium text-slate-700">{t.price}<input className={field} type="number" min="0" max="1000000" step="0.01" value={item.monthlyPrice} onChange={e=>update(i,{monthlyPrice:e.target.value})}/></label>
     <label className="text-sm font-medium text-slate-700">{t.usage}<input className={field} type="number" min="0" max="1000000" step="1" value={item.usedPerMonth} onChange={e=>update(i,{usedPerMonth:e.target.value})}/></label>
    </div>
    <details className="mt-3 rounded-xl bg-slate-50 p-3"><summary className="cursor-pointer text-sm font-semibold text-emerald-800">{t.compare} · {t.expected}</summary>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
       <label className="text-sm font-medium text-slate-700">{t.expected}<input className={field} type="number" min="0" max="1000000" step="1" placeholder={item.usedPerMonth} value={item.expectedPerMonth} onChange={e=>update(i,{expectedPerMonth:e.target.value})}/></label>
       <label className="text-sm font-medium text-slate-700">{t.quotaMonthly}<input className={field} type="number" min="0" max="1000000" step="1" placeholder="—" value={item.monthlyQuota} onChange={e=>update(i,{monthlyQuota:e.target.value})}/></label>
       <label className="text-sm font-medium text-slate-700">{t.alternate}<input className={field} type="number" min="0" max="1000000" step="0.01" placeholder="—" value={item.alternativeMonthlyPrice} onChange={e=>update(i,{alternativeMonthlyPrice:e.target.value})}/></label>
      </div>
    </details>
    <label className="mt-4 inline-flex min-h-9 items-center gap-3 text-sm text-slate-700"><input type="checkbox" className="h-4 w-4 accent-emerald-700" checked={!!item.essential} onChange={e=>update(i,{essential:e.target.checked})}/>{t.essential}</label>
   </section>)}</div>
  <div className="mt-5 flex flex-wrap gap-3"><button type="button" disabled={items.length>=30} onClick={()=>{const id=ids.current++;setItems(v=>[...v,initial(id)]);setSubmitted(false);}} className="min-h-12 rounded-xl border border-slate-300 bg-white px-5 text-base font-semibold text-slate-800 disabled:opacity-50">+ {t.add}</button><button type="button" onClick={()=>setSubmitted(true)} className="siai-v3-button siai-v3-primary">{t.run} →</button></div>
  </section>
  {!submitted&&<section>
   <h2>{t.outcome}</h2>
   <div className="siai-directory-cards">
    <article className="siai-v3-panel"><h3>{text("重复订阅检查","Subscription overlap")}</h3><p>{text("按实际用途比较各订阅的覆盖范围。","Compare the services you use for the same tasks.")}</p><Link href={zh?"/siai/compare":"/"+lang+"/siai/compare"}>{t.compare} →</Link></article>
    <article className="siai-v3-panel"><h3>{text("免费额度检查","Free quota check")}</h3><p>{text("根据使用量核对免费额度、地区与使用限制。","Check usage against free quotas, regions and restrictions.")}</p><Link href={"/siai/value?billing=free"+(zh?"":"&lang=en")}>{text("查看免费方案","See free plans")} →</Link></article>
    <article className="siai-v3-panel"><h3>{text("预计节省","Estimated savings")}</h3><p>{text("填入订阅价格、使用量和替代方案后估算。","Enter your subscription price, usage and alternatives to estimate savings.")}</p><Link href={zh?"/siai/cost-calculator":"/"+lang+"/siai/cost-calculator"}>{text("查看详细成本","Open cost calculator")} →</Link></article>
   </div>
  </section>}
  {submitted&&(calculation.result?<section className="siai-v3-panel" aria-live="polite">
   <h2 className="text-xl font-bold">{t.outcome}</h2>
   <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">{[[t.current,calculation.result.monthlySpend],[t.potential,calculation.result.potentialMonthlySavings],[t.annual,calculation.result.annualizedPotentialSavings]].map(([k,v])=><div key={String(k)} className="siai-v3-panel"><div className="text-sm text-slate-600">{k}</div><div className="siai-v3-price">{money(Number(v))}</div></div>)}</div>
   <div className="mt-4 space-y-2">{calculation.result.findings.map((f,index)=><article className="rounded-xl border border-emerald-100 bg-white p-4" key={items[index]?.id??index}><h3 className="font-semibold">{f.name}</h3><p className="mt-1 text-sm leading-relaxed text-slate-700">{f.status==="review"?r.review:f.status==="downgrade_candidate"?r.downgrade:r.keep}</p><p className="mt-2 text-sm text-slate-600">{r.perUse}: {f.costPerUse===null?"—":money(f.costPerUse)}</p>{f.quotaShortfall!==null&&<p className="mt-2 text-sm font-medium text-amber-800">{t.quotaShortfall}: {f.quotaShortfall} · {t.quotaNote}</p>}</article>)}</div>
   {task&&candidates[task]?.length>0&&<section className="mt-5 rounded-xl border border-sky-200 bg-white p-4" aria-label={c.title}>
     <h3 className="text-lg font-bold text-slate-900">{c.title}</h3>
     <p className="mt-2 text-sm leading-relaxed text-slate-600">{c.disclaimer}</p>
     <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
      {candidates[task].map(option=><li key={option.id} className="rounded-xl border border-slate-200 p-3">
       <Link className="text-base font-semibold text-emerald-800 underline underline-offset-2" href={(lang==="zh"?"/siai":"/"+lang+"/siai")+"?q="+encodeURIComponent(option.name)}>{option.name}</Link>
       {option.checkedAt&&/^\d{4}-\d{2}-\d{2}/.test(option.checkedAt)&&<p className="mt-1 text-xs text-slate-500">{c.reviewed}: {option.checkedAt.slice(0,10)}</p>}
       <div className="mt-2 flex flex-wrap gap-3 text-sm">
        <a href={option.priceEvidenceUrl} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline underline-offset-2">{c.price}</a>
        {option.freeEvidenceUrl&&<a href={option.freeEvidenceUrl} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline underline-offset-2">{c.free}</a>}
        {option.regionEvidenceUrl&&<a href={option.regionEvidenceUrl} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline underline-offset-2">{c.region}</a>}
       </div>
      </li>)}
     </ul>
    </section>}
   <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-white p-4">
    <p className="max-w-xl text-sm leading-relaxed text-slate-700">{r.disclaimer}</p>
    <Link href={lang==="zh"?"/siai":"/"+lang+"/siai"} className="inline-flex min-h-11 items-center rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white no-underline hover:bg-emerald-800">{t.compare} →</Link>
   </div>
   <button type="button" onClick={share} className="min-h-11 rounded-xl border border-emerald-600 bg-white px-4 text-sm font-semibold text-emerald-800">{t.share}</button>{copyStatus&&<span role="status" className="ms-3 text-sm text-emerald-800">✓</span>}
  </section>:<p role="alert" className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-800">{t.error}</p>)}
  <p className="mt-6 text-sm leading-relaxed text-slate-500">{t.privacy}</p>
 </main>;
}
