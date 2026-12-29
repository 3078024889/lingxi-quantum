"use client";

import type {VerifiedSiaiOptions} from "@/lib/siai/verified-spend-options";
import MarketCostEstimator from "../../lingxifield-ai-market/app/market-cost-estimator";
import {usePreferredCurrency} from "@/components/CurrencyPreferenceProvider";
import {useEffect,useState} from "react";
import {costCalculatorCopy} from "@/lib/siai/cost-calculator-copy";
import type {SeoLocale} from "@/lib/seo/global-seo";
import {API_RATES} from "@/lingxifield-ai-market/lib/market-rate-catalog";

type Mode="video"|"tokens"|"images";
const modes:Mode[]=["video","tokens","images"];
const fields={video:["rate","seconds","quantity","attempts"],tokens:["rate","outRate","input","output"],images:["rate","quantity","attempts"]} as const;

export default function CostCalculator({references,locale:lang,directory,initialMode="video"}:{references:VerifiedSiaiOptions;locale:SeoLocale;directory:React.ComponentProps<typeof MarketCostEstimator>["directory"];initialMode?:Mode}){
 const copy=costCalculatorCopy(lang);
 const {currency:preferredCurrency}=usePreferredCurrency();
 const zh=lang==="zh";
 const [mode,setMode]=useState<Mode>(initialMode);
 const [currencies,setCurrencies]=useState<Record<Mode,string>>({video:"USD",tokens:"USD",images:"USD"});
 const [inputs,setInputs]=useState<Record<string,string>>({});
 const [copied,setCopied]=useState("");
 const [controlsReady,setControlsReady]=useState(false);
 useEffect(()=>setControlsReady(true),[]);
 const [rateId,setRateId]=useState("");
 const [cached,setCached]=useState("");
 const [cacheRate,setCacheRate]=useState("");
 const [extra,setExtra]=useState("");
 const rate=API_RATES.find(item=>item.id===rateId);
 const officialRate=mode==="tokens"?rate:undefined;
 const currency=officialRate?.currency??currencies[mode];
 function selectApiRate(id:string){
  const item=API_RATES.find(entry=>entry.id===id);
  setRateId(id);
  setInputs(previous=>({...previous,tokensrate:item?String(item.inPerMillion):"",tokensoutRate:item?String(item.outPerMillion):""}));
  setCacheRate("");
  setExtra("");
  setCopied("");
 }
 function changeCurrency(value:string){
  setCurrencies(previous=>({...previous,[mode]:value}));
  if(mode==="tokens"){
   selectApiRate("");
  }else{
   setInputs(previous=>({...previous,[mode+"rate"]:""}));
   setCopied("");
  }
 }
 const keys=fields[mode];
 const publishedSources=mode==="tokens"?[]:references[mode==="images"?"image":"video"];
 const values=keys.map(key=>Number(inputs[mode+key]));
 const valid=keys.every((key,i)=>{
  const value=values[i];
  if(!inputs[mode+key]?.trim())return false;
  return Number.isFinite(value)&&value>=0&&(!["quantity","attempts","input","output"].includes(key)||Number.isSafeInteger(value))&&(!["quantity","attempts","seconds"].includes(key)||value>0);
 });
 const cacheTokens=Number(cached||0), pricedCache=cacheTokens===0||cacheRate!==""&&Number.isFinite(Number(cacheRate))&&Number(cacheRate)>=0;
 const cacheValid=Number.isSafeInteger(cacheTokens)&&cacheTokens>=0&&cacheTokens<=values[2];
 const inputCost=(values[0]*(values[2]-cacheTokens))/1e6;
 const outputCost=values[1]*values[3]/1e6;
 const cacheCost=cacheTokens*Number(cacheRate)/1e6;
 const total=mode==="tokens"?inputCost+outputCost+cacheCost+Number(extra||0):values.reduce((a,b)=>a*b,1);
 const formula=mode==="tokens"?(zh?"非缓存输入 + 输出 + 缓存读取 + 附加费用":"Uncached input + output + cache reads + additional charges"):values.join(" × ");
 const ready=valid&&Number.isFinite(total)&&(mode!=="tokens"||cacheValid&&pricedCache&&Number(extra||0)>=0);
 const format=(value:number)=>new Intl.NumberFormat(lang,{style:"currency",currency,maximumFractionDigits:6}).format(value);
 const source=copy.source;
 const panel="space-y-4 rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-5";
 return <div className="space-y-6">
  <h1 className="text-3xl font-bold md:text-5xl">{mode==="tokens"?(zh?"API Token 成本计算器":"API token cost calculator"):mode==="video"?(zh?"视频／短剧成本计算器":"Video cost calculator"):copy.title}</h1>
  <div className="flex flex-wrap justify-center gap-2">{modes.map(key=><button className="min-h-11 rounded-xl border border-[var(--lx-line)] px-4 aria-pressed:bg-indigo-600 aria-pressed:text-white" type="button" key={key} aria-pressed={key===mode} onClick={()=>{setMode(key);setCopied("")}}>{copy.modes[key]}</button>)}</div>
  <div className="grid gap-4 md:grid-cols-2">
   <fieldset disabled={!controlsReady} className={panel} data-siai-cost-fields>
    <h2 className="text-xl font-semibold">{source}</h2>
    <label className="flex items-center justify-between gap-3">{copy.currency}<select className="rounded-lg border border-[var(--lx-line)] bg-[var(--lx-panel)] p-2" value={currency} disabled={Boolean(officialRate)} onChange={event=>changeCurrency(event.target.value)}><option>USD</option><option>CNY</option></select></label>
    {mode==="tokens"&&<label className="siai-v3-field">{zh?"官方模型价格记录":"Documented model rates"}<select value={rateId} onChange={event=>selectApiRate(event.target.value)}><option value="">{zh?"手填已核对单价":"Enter a checked rate manually"}</option>{API_RATES.map(item=><option key={item.id} value={item.id}>{item.model} · {item.currency}</option>)}</select></label>}
    {rate&&mode==="tokens"&&<p className="siai-v3-muted">{rate.notes} · <a href={rate.source} target="_blank" rel="noreferrer">{rate.checkedAt} ↗</a></p>}
    {keys.map((key,index)=><label key={key} className="grid gap-1">{mode==="tokens"&&key==="input"?(zh?"输入 Token 总量（含缓存命中）":"Total input tokens, including cache hits"):copy.fields[mode][index]}<input type="number" inputMode="decimal" min="0" step={["quantity","attempts","input","output"].includes(key)?1:"any"} value={inputs[mode+key]??""} readOnly={Boolean(officialRate)&&(key==="rate"||key==="outRate")} onChange={event=>{const value=event.target.value;setInputs(previous=>({...previous,[mode+key]:value}));setCopied("")}} className="min-h-11 rounded-lg border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3"/></label>)}
    {mode==="tokens"&&<>
     <label className="siai-v3-field">{zh?"缓存命中 Token":"Cache-hit tokens"}<input type="number" min="0" step="1" value={cached} onChange={e=>setCached(e.target.value)}/></label>
     <label className="siai-v3-field">{zh?"缓存读取单价 / 百万 Token":"Cache read rate / million tokens"}<input type="number" min="0" step="any" value={cacheRate} onChange={e=>setCacheRate(e.target.value)}/></label>
     <label className="siai-v3-field">{zh?"额外工具调用和缓存写入费用（已知合计）":"Known tool-call and cache-write charges"}<input type="number" min="0" step="any" value={extra} onChange={e=>setExtra(e.target.value)}/></label>
    </>}
   </fieldset>
   <section className={panel}>
    <h2 className="text-xl font-semibold">{copy.total}</h2>
    <output className="block text-4xl font-bold">{ready?format(total):"—"}</output>
    {ready&&<p>{formula} {currency}</p>}
    {mode==="tokens"&&valid&&cacheValid&&<p>{zh?"输入":"Input"} {format(inputCost)} · {zh?"输出":"Output"} {format(outputCost)} · {zh?"缓存":"Cache"} {pricedCache?format(cacheCost):(zh?"待核实":"Unknown")}</p>}
    {mode==="tokens"&&<p className="siai-v3-muted">{zh?"按所选上下文档的输入输出费率估算。额外费用留空时只计算已知项目。":"Use the input and output rates for the applicable context tier. An empty additional-charge field yields a known-cost subtotal."}</p>}
    {ready&&mode==="video"&&<p>{values[1]*values[2]*values[3]} s · {format(total/values[2])} {zh?"每条成片":"per clip"}</p>}
    <button type="button" disabled={!ready} className="min-h-11 rounded-xl bg-indigo-600 px-4 text-white disabled:opacity-50" onClick={async()=>{try{await navigator.clipboard.writeText(copy.modes[mode]+" | "+currency+" | "+formula+" = "+format(total)+" | "+source);setCopied(zh?"已复制":"Copied");}catch{setCopied(zh?"复制失败，请手动复制公式":"Copy failed. Select the formula to copy it.");}}}>{copy.copy}</button>
    <p role="status">{copied}</p>
   </section>
  </div>
  <div id="official-rates" className="siai-home-cost-inner"><MarketCostEstimator language={lang} currency={preferredCurrency} directory={directory}/></div>
  {publishedSources.length>0&&<section className={panel}>
   <h2 className="text-xl font-semibold">{zh?"厂商官方定价":"Official pricing sources"}</h2>
   <p>{zh?"查看适用模型和计费单位，再把同一币种的单价填入测算。":"Check the model, billing unit and currency before entering a rate."}</p>
   <ul className="flex flex-wrap gap-3">{publishedSources.map(item=><li key={item.id}><a className="underline" href={item.priceEvidenceUrl} target="_blank" rel="noreferrer">{item.name} ↗</a>{item.checkedAt&&<time className="ms-1 text-sm">{item.checkedAt}</time>}</li>)}</ul>
  </section>}
 </div>;
}
