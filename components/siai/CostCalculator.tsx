"use client";

import Link from "next/link";
import {useEffect,useRef,useState,type FormEvent, type ReactNode} from "react";
import {usePreferredCurrency} from "@/components/CurrencyPreferenceProvider";
import type {VerifiedSiaiOptions} from "@/lib/siai/verified-spend-options";
import {costCalculatorCopy} from "@/lib/siai/cost-calculator-copy";
import {localePath,type SeoLocale} from "@/lib/seo/global-seo";
import {API_RATES,IMAGE_OUTPUT_RATES,VIDEO_RATES,estimateKnownVideoRate} from "@/lingxifield-ai-market/lib/market-rate-catalog";
import MarketCostEstimator from "../../lingxifield-ai-market/app/market-cost-estimator";

type Mode="video"|"tokens"|"images";
type Estimate={total:number;parts:[string,string][];description:string;currency:string};
const modes:Mode[]=["video","tokens","images"];
const videoDefault=VIDEO_RATES.find(rate=>rate.id==="runway-gen-4-5-web-720p")??VIDEO_RATES[0];
const videos=VIDEO_RATES.filter(rate=>
 !rate.chargesInputVideo&&!rate.extraImage&&!rate.promoEnds&&
 (rate.billing==="per-second"||(rate.billing==="credits"&&rate.planMonthly!==null&&rate.includedCredits!==null)));
function groupRates<Rate extends {provider:string}>(rates:readonly Rate[]) {
 const groups=new Map<string,Rate[]>();
 for(const rate of rates){
  const group=groups.get(rate.provider)??[];
  group.push(rate);
  groups.set(rate.provider,group);
 }
 return [...groups];
}
const videoGroups=groupRates(videos);
const tokenGroups=groupRates(API_RATES);
const numeric=(value:string)=>value.trim()===""?NaN:Number(value);

export default function CostCalculator({references,locale,directory,initialMode="video"}:{
 references:VerifiedSiaiOptions;locale:SeoLocale;directory:React.ComponentProps<typeof MarketCostEstimator>["directory"];initialMode?:Mode
}){
 const copy=costCalculatorCopy(locale);
 const {currency:preferredCurrency}=usePreferredCurrency();
 const zh=locale==="zh";
 const text=(hans:string,en:string)=>zh?hans:en;
 const [mode,setMode]=useState<Mode>(initialMode);
 const [ready,setReady]=useState(false);
 const advanced=useRef<HTMLDetailsElement>(null);
 const revealRates=()=>{if(advanced.current)advanced.current.open=true;};
 useEffect(()=>setReady(true),[]);
 const [provider,setProvider]=useState("");
 const [rateQuery,setRateQuery]=useState("");
 const [imageId,setImageId]=useState("");
 const [billableMegapixels,setBillableMegapixels]=useState("");
 const image=IMAGE_OUTPUT_RATES.find(rate=>rate.id===imageId);
 const [videoId,setVideoId]=useState(videoDefault.id);
 const [seconds,setSeconds]=useState("5"),[clips,setClips]=useState("10"),[attempts,setAttempts]=useState("1");
 const video=videos.find(rate=>rate.id===videoId);
 const [apiId,setApiId]=useState("");
 const api=API_RATES.find(rate=>rate.id===apiId);
 const [apiCurrency,setApiCurrency]=useState("USD");
 const [input,setInput]=useState("1"),[output,setOutput]=useState("0.2"),[cached,setCached]=useState("0");
 const [inputRate,setInputRate]=useState(""),[outputRate,setOutputRate]=useState(""),[cacheRate,setCacheRate]=useState(""),[extra,setExtra]=useState("");
 const [cacheWrite,setCacheWrite]=useState("0"),[writeHours,setWriteHours]=useState("0.5");
 const [imageRate,setImageRate]=useState(""),[imageCount,setImageCount]=useState("1"),[imageAttempts,setImageAttempts]=useState("1");
 const [manualVideoRate,setManualVideoRate]=useState("");
 const [result,setResult]=useState<Estimate|null>(null);
 const [status,setStatus]=useState("");
 const [submitted,setSubmitted]=useState(false);
 const base=localePath(locale,"/siai/cost-calculator");
 const path=(key:Mode)=>base+(key==="tokens"?"?mode=api":key==="images"?"?mode=images":"");
 function switchMode(key:Mode){
  setMode(key);setProvider("");setRateQuery("");setSubmitted(false);setResult(null);setStatus("");
  window.history.replaceState(window.history.state,"",path(key)+(window.location.pathname==="/siai/cost-calculator"&&locale==="en"?(key==="video"?"?":"&")+"lang=en":""));
 }
 function selectRate(id:string){
  const rate=API_RATES.find(item=>item.id===id);
  setApiId(id);
  setInputRate(rate?String(rate.inPerMillion):"");
  setOutputRate(rate?String(rate.outPerMillion):"");
  setCacheRate(rate?.cachedInPerMillion===undefined?"":String(rate.cachedInPerMillion));setCacheWrite("0");setWriteHours("0.5");setStatus("");setSubmitted(false);
 }
 const filteredRates=<Rate extends {id:string;provider:string;model:string;region?:string}>(rates:Rate[],selected:string)=>rates.filter(rate=>
  rate.id===selected||(!provider||rate.provider===provider)&&[rate.model,rate.provider,rate.region??""].join(" ").toLowerCase().includes(rateQuery.trim().toLowerCase())
 );
 const providerFilter=(groups:ReadonlyArray<readonly [string,unknown]>)=><>
  <label className="siai-v3-field">{text("服务商","Provider")}<select value={provider} onChange={event=>setProvider(event.target.value)}><option value="">{text("全部服务商","All providers")}</option>{groups.map(([name])=><option key={name}>{name}</option>)}</select></label>
  <label className="siai-v3-field">{text("搜索模型或入口","Search model or channel")}<input type="search" value={rateQuery} onChange={event=>setRateQuery(event.target.value)}/></label>
 </>;
 const chosenCurrency=mode==="tokens"?api?.currency??apiCurrency:mode==="video"?video?.currency??apiCurrency:image?.currency??apiCurrency;
 const money=(amount:number,currency=chosenCurrency)=>new Intl.NumberFormat(locale,{
  style:"currency",currency,currencyDisplay:currency==="USD"?"narrowSymbol":"code",maximumFractionDigits:6
 }).format(amount).replace(/^\$/, "US$");
 const hit=numeric(cached);
 const inputTokens=Math.round(numeric(input)*1e6);
 const outputTokens=Math.round(numeric(output)*1e6);
 const cachedTokens=Math.round(hit*1e6);
 const writeTokens=Math.round(numeric(cacheWrite)*1e6);
 const writePrice=api?.cacheWrites?.find(rate=>rate.hours===Number(writeHours))?.price;
 const cacheWriteCost=writeTokens===0?0:writeTokens/1e6*(writePrice??NaN);
 const cacheCost=cachedTokens===0?0:cachedTokens/1e6*numeric(cacheRate);
 const apiValid=[inputTokens,outputTokens,cachedTokens,writeTokens].every(count=>Number.isSafeInteger(count)&&count>=0)&&
  cachedTokens+writeTokens<=inputTokens&&[numeric(inputRate),numeric(outputRate),cacheCost,cacheWriteCost,Number(extra)].every(value=>Number.isFinite(value)&&value>=0);
 const inCost=(inputTokens-cachedTokens-writeTokens)/1e6*numeric(inputRate);
 const outCost=outputTokens/1e6*numeric(outputRate);
 const videoEstimate=video&&Number.isSafeInteger(numeric(attempts))&&numeric(attempts)>0
  ?estimateKnownVideoRate(video,numeric(seconds),numeric(clips)*numeric(attempts)):null;
 const quantity=numeric(clips),attemptCount=numeric(attempts);
 const videoTotal=video?videoEstimate?.amount??(
  videoEstimate?.credits!=null&&video.planMonthly!=null&&video.includedCredits
   ?videoEstimate.credits*video.planMonthly/video.includedCredits:NaN
 ):numeric(manualVideoRate)*numeric(seconds)*quantity*attemptCount;
 const manualVideoValid=[numeric(manualVideoRate),numeric(seconds),quantity,attemptCount].every(value=>Number.isFinite(value)&&value>=0)&&
  numeric(seconds)>0&&Number.isSafeInteger(quantity)&&quantity>0&&Number.isSafeInteger(attemptCount)&&attemptCount>0;
 const imageUnitPrice=image?.operation==="megapixel"?image.perMegapixel*numeric(billableMegapixels):image?.perImage??numeric(imageRate);
 const imageValid=Number.isFinite(imageUnitPrice)&&imageUnitPrice>=0&&
  (image?.operation!=="megapixel"||numeric(billableMegapixels)>0)&&
  [imageCount,imageAttempts].every(value=>Number.isSafeInteger(numeric(value))&&numeric(value)>0);
 const videoDescription=video?.billing==="credits"?text("按套餐积分摊销","Allocated share of plan credits"):text("按生成时长计费","Billed by generation duration");
 const annual=video?.subscription==="annual-billed";
 const videoRows:[string,string][]= [
  [text("单条预计成本","Estimated cost per clip"),money(videoTotal/quantity)],
  [text("预计消耗积分","Estimated credits used"),videoEstimate?.credits==null?"—":videoEstimate.credits+" / "+video?.includedCredits],
  [text("预计剩余积分","Estimated credits remaining"),videoEstimate?.credits!=null&&video?.includedCredits!=null
   ?String(Math.max(0,video.includedCredits-videoEstimate.credits)):"—"],
  [text("实际支付方式","Billing terms"),annual?text("年度合约，价格为月均参考","Annual billing, monthly equivalent"):video?.billing==="credits"?text("以套餐结账金额为准","See plan checkout price"):text("按实际用量结算","Paid by usage")],
 ];
 const estimateForMode=():Estimate|null=>{
  if(mode==="tokens"){
   const total=inCost+outCost+cacheCost+cacheWriteCost+Number(extra);
   return apiValid&&Number.isFinite(total)?{
    total,parts:[
     [text("输入费用","Input"),money(inCost)],[text("输出费用","Output"),money(outCost)],
     [text("缓存读取费用","Cache reads"),money(cacheCost)],...(api?.cacheWrites?[[text("缓存写入费用","Cache writes"),money(cacheWriteCost)] as [string,string]]:[]),[text("其他工具调用费用","Additional charges"),extra?money(Number(extra)):"—"],
     [text("总费用及记账币种","Total and billing currency"),chosenCurrency+" · "+money(total)]
    ] as [string,string][],
    description:text("按百万 Token 费率计算，缓存命中从输入总量扣除。","Rates are per million tokens. Cache hits are deducted from total input."),
    currency:chosenCurrency,
   }:null;
  }
  if(mode==="video")return Number.isFinite(videoTotal)&&(video?Boolean(videoEstimate):manualVideoValid)?{
   total:videoTotal,parts:videoRows,
   description:videoDescription+" · "+quantity+" × "+numeric(seconds)+"s × "+attemptCount+
    (video?.creditsPerSecond!=null?" × "+video.creditsPerSecond+" "+text("积分/秒","credits/sec"):""),currency:chosenCurrency
  }:null;
  const total=imageUnitPrice*numeric(imageCount)*numeric(imageAttempts);
  return imageValid&&Number.isFinite(total)?{total,parts:[[text("每张单价","Price per image"),money(imageUnitPrice)],[text("计费图片数","Billable images"),String(numeric(imageCount)*numeric(imageAttempts))]],description:[money(imageUnitPrice),imageCount,imageAttempts].join(" × "),currency:chosenCurrency}:null;
 };
 function calculate(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const next=estimateForMode();
  setResult(next);setSubmitted(true);
  setStatus(next?"":text("请检查用量、时长与计费单价。缓存读取与写入合计不能超过输入总量。","Check usage and rates. Cache reads and writes combined cannot exceed total input."));
 }
 const shown=submitted?result:mode==="video"?estimateForMode():null;
 const placeholderRows=mode==="tokens"?[
  text("输入费用","Input"),text("输出费用","Output"),text("缓存费用","Cache"),
  text("其他工具调用费用","Additional charges"),text("总费用及记账币种","Total and billing currency")
 ]:mode==="video"?videoRows.map(([label])=>label):[];
 const numberField=(title:string,value:string,onChange:(value:string)=>void,{step="any",readOnly=false}:{step?:number|"any";readOnly?:boolean}={})=>
  <label className="siai-v3-field">{title}<input type="number" min="0" step={step} value={value} readOnly={readOnly} inputMode="decimal"
   onChange={event=>{onChange(event.target.value);setSubmitted(false);setStatus("");}}/></label>;
 const title=mode==="video"?text("视频 / 短剧成本计算器","Video / short film cost calculator"):mode==="tokens"?text("API Token 成本计算器","API token cost calculator"):copy.title;
 const description=mode==="video"?text("按平台方案、模型、分辨率、时长和生成次数估算项目成本。","Estimate production costs by plan, model, resolution, duration and attempts."):
  mode==="tokens"?text("按模型的输入、输出和缓存费率估算费用。","Estimate charges using documented input, output and cache rates."):copy.description;
 const card=(heading:string,body:string,action:ReactNode)=><article className="siai-v3-panel siai-cost-card"><h3>{heading}</h3><p>{body}</p>{action}</article>;
 const sourceLink=(href:string,label:string)=><a href={href} target="_blank" rel="noreferrer">{label} ↗</a>;
 const freePath=localePath(locale,"/siai/value");
 const videoComparison=videos.filter(rate=>["fal-wan30-720p","wan26-virginia-720p","fal-h3-max-768p","fal-flux3-720p",videoDefault.id,"runway-gen45-developer-api"].includes(rate.id));
 const tokenComparison=API_RATES.filter(rate=>["gpt-6.2-sol-standard-short","gpt-6.1-terra-standard-short","mistral-5-nano-public-preview","mistral-5-flash-public-preview","cohere-command-a-03-2025"].includes(rate.id));
 const comparisons=mode==="video"?videoComparison.map(rate=>{
  const sample=estimateKnownVideoRate(rate,5,1);
  const unit=rate.perSecond!=null?money(rate.perSecond,rate.currency)+text("/秒","/sec"):rate.creditsPerSecond+text(" 积分/秒"," credits/sec");
  const amount=sample?.amount??(sample?.credits!=null&&rate.planMonthly&&rate.includedCredits?sample.credits*rate.planMonthly/rate.includedCredits:null);
  return {id:rate.id,name:rate.model,provider:rate.provider,scope:rate.region+" · "+rate.resolution,unit,
   sample:amount==null?text("此规格不适用","Unavailable for this duration"):money(amount,rate.currency),source:rate.source,checkedAt:rate.checkedAt};
 }):mode==="tokens"?tokenComparison.map(rate=>({id:rate.id,name:rate.model,provider:rate.provider,scope:text("每百万 Token","Per million tokens"),
  unit:text("输入 ","In ")+money(rate.inPerMillion,rate.currency)+text(" · 输出 "," · Out ")+money(rate.outPerMillion,rate.currency)+(rate.cachedInPerMillion==null?"":text(" · 缓存读取 "," · Cache read ")+money(rate.cachedInPerMillion,rate.currency)),
  sample:money(rate.inPerMillion+0.2*rate.outPerMillion,rate.currency),source:rate.source,checkedAt:rate.checkedAt,
 })):IMAGE_OUTPUT_RATES.map(rate=>({id:rate.id,name:rate.model,provider:rate.provider,scope:rate.operation==="megapixel"?text("按计费百万像素","Per billable megapixel"):rate.operation==="generate"?text("生成","Generate"):text("放大","Upscale"),
  unit:rate.operation==="megapixel"?money(rate.perMegapixel,rate.currency)+" / MP":money(rate.perImage,rate.currency)+text("/张","/image"),sample:rate.operation==="megapixel"?text("取决于计费像素","Depends on billable pixels"):money(rate.perImage*40,rate.currency),source:rate.source,checkedAt:rate.checkedAt}));
 const comparisonSample=mode==="video"?text("5 秒单条参考","5-second sample"):mode==="tokens"?text("100 万输入 + 20 万输出","1M input + 0.2M output"):text("40 张参考","40 images");
 return <div className="siai-cost-page">
  <header>
   <nav aria-label={text("面包屑","Breadcrumb")}><Link href={localePath(locale,"/siai")}>{text("全球SIAI百强排行榜","Global SIAI rankings")}</Link> › {title}</nav>
   <h1>{title}</h1><p>{description}</p>
  </header>
  <div className="siai-cost-tabs" role="group" aria-label={text("计算器类型","Calculator type")}>
   {modes.map(key=><button key={key} type="button" aria-pressed={key===mode} className="siai-v3-button" onClick={()=>switchMode(key)}>{key==="video"?text("视频 / 短剧成本","Video / short film"):key==="tokens"?text("API Token 成本","API token costs"):copy.modes.images}</button>)}
  </div>
  <div className="siai-cost-grid">
   <form className="siai-v3-panel siai-cost-inputs" onSubmit={calculate}>
    <h2>{mode==="video"?text("任务与套餐","Task and plan"):mode==="tokens"?text("模型与用量","Model and usage"):copy.source}</h2>
    <fieldset disabled={!ready} data-siai-cost-fields>
     {mode==="video"?<>
      {providerFilter(videoGroups)}
      <label className="siai-v3-field">{text("平台 / 方案","Provider / plan")}<select value={videoId} onChange={event=>{setVideoId(event.target.value);setSubmitted(false);setStatus("");}}>
       {groupRates(filteredRates(videos,videoId)).map(([provider,rates])=><optgroup key={provider} label={provider}>{rates.map(rate=><option key={rate.id} value={rate.id}>{rate.model} · {rate.resolution} · {rate.region}{rate.planMonthly!=null?" · "+money(rate.planMonthly,rate.currency)+text("/月参考","/mo equivalent"):rate.perSecond!=null?" · "+money(rate.perSecond,rate.currency)+text("/秒","/sec"):""}</option>)}</optgroup>)}
       <option value="">{text("自定义每秒单价","Custom per-second rate")}</option></select>
       <small>{text(videoGroups.length+" 个服务商 · "+videos.length+" 条可直接估算的费率",videoGroups.length+" providers · "+videos.length+" estimable rates")}</small></label>
      {video?<label className="siai-v3-field">{text("模型 / 分辨率","Model / resolution")}<input readOnly value={video.model+" · "+video.resolution}/></label>:<>
       <label className="siai-v3-field">{copy.currency}<select value={apiCurrency} onChange={event=>{setApiCurrency(event.target.value);setSubmitted(false);}}><option>USD</option><option>CNY</option></select></label>
       {numberField(copy.fields.video[0],manualVideoRate,setManualVideoRate)}</>}
      {numberField(text("单条时长（秒）","Seconds per clip"),seconds,setSeconds)}
      {numberField(text("计划生成条数","Clips to generate"),clips,setClips,{step:1})}
      {numberField(text("每条生成次数（含首次）","Attempts per clip"),attempts,setAttempts,{step:1})}
      {video&&<label className="siai-v3-field">{text("套餐积分 / 每秒消耗","Plan credits / usage per second")}<input readOnly value={video.creditsPerSecond!=null
       ?video.includedCredits+" "+text("积分","credits")+" / "+video.creditsPerSecond+" "+text("积分/秒","credits per second")
       :money(video.perSecond??0)+text("/秒","/sec")}/></label>}
     </>:mode==="tokens"?<>
      {providerFilter(tokenGroups)}
      <label className="siai-v3-field">{text("厂商 / 模型","Provider / model")}<select value={apiId} onChange={event=>selectRate(event.target.value)}>
       <option value="">{text("选择已核验的 API 模型，或填写单价","Select a verified API model or enter rates")}</option>
       {groupRates(filteredRates([...API_RATES],apiId)).map(([provider,rates])=><optgroup key={provider} label={provider}>{rates.map(rate=><option key={rate.id} value={rate.id}>{rate.model} · {rate.currency}</option>)}</optgroup>)}</select>
       <small>{text(tokenGroups.length+" 个 API 服务商或渠道 · "+API_RATES.length+" 条费率",tokenGroups.length+" API providers or channels · "+API_RATES.length+" rates")}</small></label>
      {numberField(text("输入 Token（百万，含缓存命中）","Input tokens (millions, including cache hits)"),input,setInput)}
      {numberField(text("输出 Token（百万）","Output tokens (millions)"),output,setOutput)}
      {numberField(text("缓存命中 Token（百万）","Cached tokens (millions)"),cached,setCached)}
      {api?.cacheWrites&&<>
       {numberField(text("缓存写入 Token（百万，包含在输入内）","Cache-write tokens (millions, included in input)"),cacheWrite,setCacheWrite)}
       <label className="siai-v3-field">{text("缓存写入时效","Cache-write lifetime")}<select value={writeHours} onChange={event=>{setWriteHours(event.target.value);setSubmitted(false);}}>{api.cacheWrites.map(rate=><option value={rate.hours} key={rate.hours}>{rate.hours} h · {money(rate.price)} / 1M</option>)}</select></label>
      </>}
      {numberField(text("输入价格 / 百万 Token","Input price / million tokens"),inputRate,setInputRate,{readOnly:Boolean(api)})}
      {numberField(text("输出价格 / 百万 Token","Output price / million tokens"),outputRate,setOutputRate,{readOnly:Boolean(api)})}
      <details className="siai-cost-options" open={hit>0||undefined}>
       <summary>{text("缓存单价与附加费用","Cache rate and additional charges")}</summary>
       {!api&&<label className="siai-v3-field">{copy.currency}<select value={apiCurrency} onChange={event=>{setApiCurrency(event.target.value);setSubmitted(false);}}><option>USD</option><option>CNY</option></select></label>}
       {numberField(text("缓存读取价格 / 百万 Token","Cache read rate / million tokens"),cacheRate,setCacheRate,{readOnly:api?.cachedInPerMillion!==undefined})}
       {numberField(text("附加费用（已知合计）","Known additional charges"),extra,setExtra)}
      </details>
     </>:<>
      {!image&&<label className="siai-v3-field">{copy.currency}<select value={apiCurrency} onChange={event=>{setApiCurrency(event.target.value);setSubmitted(false);}}><option>USD</option><option>CNY</option></select></label>}
      <label className="siai-v3-field">{text("服务商 / 图片规格","Provider / image rate")}<select value={imageId} onChange={event=>{setImageId(event.target.value);setSubmitted(false);setStatus("");}}><option value="">{text("自定义每张单价","Custom per-image price")}</option>
       {IMAGE_OUTPUT_RATES.map(rate=><option key={rate.id} value={rate.id}>{rate.provider} · {rate.model} · {rate.operation==="megapixel"?money(rate.perMegapixel,rate.currency)+" / MP":(rate.operation==="generate"?text("生成","Generate"):text("放大","Upscale"))+" · "+money(rate.perImage,rate.currency)}</option>)}
      </select></label>
      {image?.operation==="megapixel"&&numberField(text("单张计费百万像素（按厂商账单口径）","Billable megapixels per image"),billableMegapixels,setBillableMegapixels)}
      {image?<p>{sourceLink(image.source,text("官方图片费率","Official image rates"))} · {image.checkedAt}</p>:numberField(copy.fields.images[0],imageRate,setImageRate)}
      {numberField(copy.fields.images[1],imageCount,setImageCount,{step:1})}
      {numberField(copy.fields.images[2],imageAttempts,setImageAttempts,{step:1})}
     </>}
    </fieldset>
    <button className="siai-v3-button siai-v3-primary" disabled={!ready}>{mode==="tokens"?text("计算 API 成本","Calculate API cost"):text("计算任务成本","Calculate cost")}</button>
    {status&&<p role="status">{status}</p>}
   </form>
   <section className="siai-v3-panel siai-cost-result" aria-live="polite">
    <h2>{mode==="video"?text("本次成本估算","Production cost estimate"):text("预计费用","Estimated charges")}</h2>
    <output>{shown?money(shown.total,shown.currency):"—"}</output>
    <p>{shown?.description??(mode==="tokens"?text("请选择有核验价格的模型，或输入已知费率。","Select a model with verified pricing or enter known rates."):"")}</p>
    <dl>{(shown?.parts??placeholderRows.map(label=>[label,"—"])).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    {videoEstimate?.credits!=null&&video?.includedCredits&&videoEstimate.credits>video.includedCredits&&mode==="video"&&<p>{text("预计超出套餐积分，补购及升级费用另计。","Estimated usage exceeds plan credits. Top-ups or upgrades may cost extra.")}</p>}
    <p className="siai-cost-disclaimer">{mode==="tokens"?text("额外费用留空时只计算已知项目。","The estimate includes known costs when additional charges are left blank."):
     video?.billing==="credits"?text("积分摊销金额仅用于估算，结算以厂商套餐为准。","Credit allocation is an estimate. Providers bill for the plan."):
     text("税费及其他服务费用另计。","Taxes and other services are charged separately.")}</p>
    {shown&&<button type="button" className="siai-v3-button" onClick={async()=>{try{await navigator.clipboard.writeText(title+" · "+money(shown.total,shown.currency)+" · "+shown.description);setStatus(text("已复制","Copied"));}catch{setStatus(text("请手动复制测算结果","Select the estimate to copy it"));}}}>{copy.copy}</button>}
   </section>
  </div>
  <section className="siai-cost-sources">
   <h2>{mode==="tokens"?text("模型 API 价格资料","Model API pricing"):mode==="video"?text("同类平台费用对比","Video platform pricing comparison"):text("图片生成价格资料","Image generation pricing")}</h2>
   <div className="siai-v3-table-wrap" role="region" aria-label={text("官方费率对比","Official rate comparison")} tabIndex={0}>
    <table className="siai-v3-table"><thead><tr>{[text("模型","Model"),text("服务商","Provider"),text("入口 / 规格","Channel / specification"),text("官方单价","Official rate"),comparisonSample,text("证据","Evidence")].map(title=><th key={title} scope="col">{title}</th>)}</tr></thead>
     <tbody>{comparisons.map(rate=><tr key={rate.id}><th scope="row">{rate.name}</th><td>{rate.provider}</td><td>{rate.scope}</td><td>{rate.unit}</td><td className="siai-v3-price">{rate.sample}</td><td>{sourceLink(rate.source,text("官方来源","Official source"))}<small className="block">{rate.checkedAt}</small></td></tr>)}</tbody>
    </table>
   </div>
   <p className="siai-cost-disclaimer">{text("对比统一按表头的用量计算，积分方案展示理论摊销，按量费率不含税。","Samples use the same usage shown in the heading. Credit estimates allocate plan cost; usage rates exclude tax.")}</p>
   <div className="siai-cost-source-grid">
    {mode==="tokens"?<>
     {card(text("模型价格来源","Model price source"),api?api.model+" · "+api.checkedAt:text("官方资料列出输入、输出和缓存的计费单位。","Official rates list the billing units for input, output and cache."),api?sourceLink(api.source,text("官方资料","Official source")):<a href="#official-rates" onClick={revealRates}>{text("查看已核验费率","Browse verified rates")} →</a>)}
     {card(text("模型成本对比","Compare model costs"),text("同一任务用量按各模型费率分别估算。","Compare different models for the same workload."),<Link href={localePath(locale,"/siai/compare")}>{text("打开产品对比","Compare products")} →</Link>)}
     {card(text("价格与授权","Pricing and licensing"),text("查看各平台方案与商业使用条款。","Review plans and commercial use terms."),<Link href={freePath}>{text("查阅完整资料","Browse pricing records")} →</Link>)}
    </>:<>
     {video&&mode==="video"?card(video.provider,video.notes,sourceLink(video.source,text("查看原资料","View source"))):
      references[mode==="images"?"image":"video"][0]&&card(text("厂商官方价格","Official pricing"),text("核对模型、计费单位与适用范围。","Check the model, billing unit and scope."),sourceLink(references[mode==="images"?"image":"video"][0].priceEvidenceUrl,text("查看原资料","View source")))}
     {card(text("其他平台","Other providers"),text("查看平台单价、积分、分辨率和生成时长。","Review rates, credits, resolutions and durations."),<a href="#official-rates" onClick={revealRates}>{text("查看平台资料","View platform pricing")} →</a>)}
     {card(text("免费试用","Free trials"),text("核对试用次数、周期和生成限制。","Check trial attempts, renewal and usage limits."),<Link href={freePath}>{text("查看免费方案","View free plans")} →</Link>)}
    </>}
   </div>
  </section>
  <details ref={advanced} id="official-rates" className="siai-v3-panel siai-cost-advanced">
   <summary>{text("高级计费选项与官方费率目录","Advanced billing and official rate directory")}</summary>
   <MarketCostEstimator key={mode} language={locale} currency={preferredCurrency} directory={directory} initialMode={mode==="tokens"?"api":"video"}/>
  </details>
 </div>;
}
