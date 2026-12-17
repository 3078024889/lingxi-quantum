"use client";

import type {VerifiedSiaiOptions} from "@/lib/siai/verified-spend-options";
import {useState} from "react";
import {useLingxiLang} from "@/lib/lingxi-i18n";

type Mode="video"|"tokens"|"images";
const modes:Mode[]=["video","tokens","images"];
const fields={
 video:[["rate","每秒单价","Price per second"],["seconds","单条时长（秒）","Seconds per clip"],["quantity","成片数量","Number of clips"],["attempts","每条生成次数（含首次）","Attempts per clip"]],
 tokens:[["rate","百万输入 Token 单价","Price per million input tokens"],["outRate","百万输出 Token 单价","Price per million output tokens"],["input","输入 Token","Input tokens"],["output","输出 Token","Output tokens"]],
 images:[["rate","每张单价","Price per image"],["quantity","成片数量","Number of images"],["attempts","每张生成次数（含首次）","Attempts per image"]]
} as const;
const modeText={video:["视频生成","Video"],tokens:["API Token","API tokens"],images:["图片生成","Images"]};

export default function CostCalculator({references}:{references:VerifiedSiaiOptions}){
 const {lang}=useLingxiLang();
 const zh=lang==="zh";
 const [mode,setMode]=useState<Mode>("video");
 const [currency,setCurrency]=useState("USD");
 const [inputs,setInputs]=useState<Record<string,string>>({});
 const [copied,setCopied]=useState("");
 const keys=fields[mode];
 const publishedSources=mode==="tokens"?[]:references[mode==="images"?"image":"video"];
 const values=keys.map(([key])=>Number(inputs[mode+key]));
 const valid=keys.every(([key],i)=>{
  const value=values[i];
  if(!inputs[mode+key]?.trim())return false;
  return Number.isFinite(value)&&value>=0&&(!["quantity","attempts","input","output"].includes(key)||Number.isSafeInteger(value))&&(!["quantity","attempts","seconds"].includes(key)||value>0);
 });
 const total=mode==="tokens"?(values[0]*values[2]+values[1]*values[3])/1e6:values.reduce((a,b)=>a*b,1);
 const formula=mode==="tokens"?"("+values[0]+" × "+values[2]+" + "+values[1]+" × "+values[3]+") ÷ 1,000,000":values.join(" × ");
 const ready=valid&&Number.isFinite(total);
 const format=(value:number)=>new Intl.NumberFormat(lang,{style:"currency",currency,maximumFractionDigits:6}).format(value);
 const source=zh?"自定义单价":"User-provided unit prices";
 const panel="space-y-4 rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-5";
 return <div className="space-y-6">
  <h1 className="text-center text-3xl font-bold md:text-5xl">{zh?"AI 生成成本计算器":"AI generation cost calculator"}</h1>
  <div className="flex flex-wrap justify-center gap-2">{modes.map(key=><button className="min-h-11 rounded-xl border border-[var(--lx-line)] px-4 aria-pressed:bg-indigo-600 aria-pressed:text-white" type="button" key={key} aria-pressed={key===mode} onClick={()=>{setMode(key);setCopied("")}}>{modeText[key][zh?0:1]}</button>)}</div>
  <div className="grid gap-4 md:grid-cols-2">
   <section className={panel}>
    <h2 className="text-xl font-semibold">{source}</h2>
    <label className="flex items-center justify-between gap-3">{zh?"币种":"Currency"}<select className="rounded-lg border border-[var(--lx-line)] bg-[var(--lx-panel)] p-2" value={currency} onChange={event=>{setCurrency(event.target.value);setCopied("")}}><option>USD</option><option>CNY</option></select></label>
    {keys.map(([key,cn,en])=><label key={key} className="grid gap-1">{zh?cn:en}<input type="number" inputMode="decimal" min="0" step={["quantity","attempts","input","output"].includes(key)?1:"any"} value={inputs[mode+key]??""} onChange={event=>{const value=event.target.value;setInputs(previous=>({...previous,[mode+key]:value}));setCopied("")}} className="min-h-11 rounded-lg border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3"/></label>)}
   </section>
   <section className={panel}>
    <h2 className="text-xl font-semibold">{zh?"预计总成本":"Estimated total"}</h2>
    <output className="block text-4xl font-bold">{ready?format(total):"—"}</output>
    {ready&&<p>{formula} {currency}</p>}
    {ready&&mode==="video"&&<p>{values[1]*values[2]*values[3]} s · {format(total/values[2])} {zh?"每条成片":"per clip"}</p>}
    <button type="button" disabled={!ready} className="min-h-11 rounded-xl bg-indigo-600 px-4 text-white disabled:opacity-50" onClick={async()=>{try{await navigator.clipboard.writeText(modeText[mode][zh?0:1]+" | "+currency+" | "+formula+" = "+format(total)+" | "+source);setCopied(zh?"已复制":"Copied");}catch{setCopied(zh?"复制失败，请手动复制公式":"Copy failed. Select the formula to copy it.");}}}>{zh?"复制测算结果":"Copy estimate"}</button>
    <p role="status">{copied}</p>
   </section>
  </div>
  {publishedSources.length>0&&<section className={panel}>
   <h2 className="text-xl font-semibold">{zh?"厂商官方定价":"Official pricing sources"}</h2>
   <p>{zh?"查看适用模型和计费单位，再把同一币种的单价填入测算。":"Check the model, billing unit and currency before entering a rate."}</p>
   <ul className="flex flex-wrap gap-3">{publishedSources.map(item=><li key={item.id}><a className="underline" href={item.priceEvidenceUrl} target="_blank" rel="noreferrer">{item.name} ↗</a>{item.checkedAt&&<time className="ms-1 text-sm">{item.checkedAt}</time>}</li>)}</ul>
  </section>}
 </div>;
}
