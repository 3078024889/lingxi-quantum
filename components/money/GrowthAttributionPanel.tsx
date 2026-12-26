"use client";
import {useEffect,useState} from "react";
import type {GrowthSnapshot,GrowthToolFunnel} from "@/lib/analytics/growth-attribution";

import type {summarizeToolPassJourney} from "@/lib/analytics/growth-site-report";

type ResponseData=GrowthSnapshot&GrowthToolFunnel&{
 toolPassJourney?:ReturnType<typeof summarizeToolPassJourney>;
 windowDays:number;generatedAt:string;unknownEventHosts:number;siteSampleIncomplete:boolean;
 daily:{date:string;views:number}[];pages:{path:string;views:number;sessions:number}[];
};
const card={border:"1px solid var(--lx-line)",borderRadius:13,padding:"14px 16px",background:"transparent",color:"var(--lx-ink)"} as const;
const tableWrap={overflowX:"auto",border:"1px solid var(--lx-line)",borderRadius:13,background:"transparent"} as const;
const th={padding:"11px 12px",fontWeight:750,background:"color-mix(in srgb,var(--lx-ink) 5%,transparent)",color:"var(--lx-ink)"} as const;
const td={padding:"10px 12px",borderTop:"1px solid var(--lx-line)",color:"var(--lx-ink)"} as const;
const pct=(value:number)=>Number.isFinite(value)?value.toFixed(1)+"%":"—";

export default function GrowthAttributionPanel({days,site=null,showPages=false}:{days:number;site?:string|null;showPages?:boolean}){
 const [data,setData]=useState<ResponseData|null>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const viewScale=Math.max(1,...(data?.daily??[]).map(day=>day.views));
 useEffect(()=>{
  let active=true;const controller=new AbortController();
  setLoading(true);setError("");
  fetch("/api/account/growth-stats?"+new URLSearchParams({days:String(days),...(site?{site}:{})}),{cache:"no-store",signal:controller.signal})
   .then(async r=>{if(!r.ok)throw Error("Request failed");return await r.json() as ResponseData;})
   .then(d=>{if(active)setData(d);})
   .catch(()=>{if(active){setData(null);setError("无法读取渠道归因数据，请刷新后重试。");}})
   .finally(()=>{if(active)setLoading(false);});
  return()=>{active=false;controller.abort();};
 },[days,site]);
 return <section aria-label="推广渠道与工具完成漏斗" style={{marginTop:28,color:"var(--lx-ink)"}}>
  <h2 style={{fontSize:23,fontWeight:780,marginBottom:6}}>推广来源与真实工具完成漏斗</h2>
  <p style={{fontSize:13,lineHeight:1.8,color:"var(--lx-muted)",margin:"0 0 15px"}}>
   最近 {days} 天的渠道访问与工具处理事件。会话不是人数；处理完成不是付款或收入。
  </p>
  {loading&&<p role="status">正在读取推广数据…</p>}
  {error&&<p role="alert">{error}</p>}
  {!loading&&data&&<>
   <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(155px,1fr))",gap:10}}>
    {[
     ["浏览记录",data.totalRecorded],
     ["来源会话",data.sampledSessions],
     ["带推广标签的会话",data.attributedSessions],
     ["工具打开事件",data.toolOpens],
     ["处理开始",data.toolStarts],
     ["处理完成",data.toolCompletions],
     ["完成会话",data.completedSessions],
    ].map(([label,value])=><div key={label} style={card}>
     <div style={{fontSize:12,color:"var(--lx-muted)"}}>{label}</div>
     <strong style={{fontSize:25,fontVariantNumeric:"tabular-nums",display:"block",marginTop:5}}>{Number(value).toLocaleString("zh-CN")}</strong>
    </div>)}
   </div>
   {data.toolPassJourney&&<section style={{...card,marginTop:12}} aria-label="ToolPass 购买前行为">
    <h3 className="mb-2 font-bold">ToolPass 购买前行为</h3>
    <p className="text-sm">页面浏览 {data.toolPassJourney.views} · 体验入口点击 {data.toolPassJourney.toolClicks} · 来自价格对比 {data.toolPassJourney.comparisonClicks} · 发起结账 {data.toolPassJourney.checkoutStarts}</p>
    <ul className="mt-2 flex flex-wrap gap-3 text-sm">{data.toolPassJourney.planSelections.map(plan=><li key={plan.days}>{plan.days} 天套餐选择 {plan.count}</li>)}</ul>
   </section>}
   {site&&data.unknownEventHosts>0&&<p role="status" className="mt-3 text-sm">有 {data.unknownEventHosts} 条历史工具事件无法归属站点，已排除出单站统计。</p>}
   {data.siteSampleIncomplete&&<p role="status" className="mt-3 text-sm">本次查询达到取样上限，单站指标仅覆盖已分析记录。</p>}
   {showPages&&<section className="mt-5 grid gap-4 xl:grid-cols-2">
    <div style={card}>
     <h3 className="mb-2 font-bold">页面浏览趋势</h3>
     <p className="mb-2 text-sm">北京时间按日汇总 · 数据截至 {new Date(data.generatedAt).toLocaleString("zh-CN",{timeZone:"Asia/Shanghai"})}</p>
     <div className="overflow-x-auto">
      <ol className="flex h-32 items-end gap-1 pb-1" aria-label="每日记录浏览量">
       {data.daily.map(day=><li key={day.date} title={day.date+" · "+day.views+" 次"} className="min-w-2 flex-1 rounded-t bg-indigo-500/85" style={{height:Math.max(2,day.views/viewScale*100)+"%"}}><span className="sr-only">{day.date}，{day.views} 次</span></li>)}
      </ol>
     </div>
    </div>
    <div style={card}>
     <h3 className="mb-2 font-bold">浏览量最高的页面</h3>
     <div style={tableWrap}>
      <table className="w-full text-start text-sm"><thead><tr><th className="p-2 text-start">路径</th><th>浏览</th><th>记录会话</th></tr></thead>
       <tbody>{data.pages.map(page=><tr key={page.path}><th scope="row" className="break-all p-2 text-start font-medium">{page.path}</th><td className="p-2 text-center">{page.views}</td><td className="p-2 text-center">{page.sessions}</td></tr>)}</tbody>
      </table>
      {!data.pages.length&&<p className="p-2 text-sm">暂无页面记录。</p>}
     </div>
    </div>
   </section>}
   {(data.truncated||data.toolEventsTruncated)&&<p role="status" style={{fontSize:13,color:"var(--lx-warning,#b56b26)",marginTop:12}}>
    当前记录量超过单次分析上限：浏览样本 {data.analyzed.toLocaleString("zh-CN")} 条，工具事件样本 {data.toolEventsAnalyzed.toLocaleString("zh-CN")} 条。渠道结果仅代表已分析样本。
   </p>}
   <p style={{fontSize:13,lineHeight:1.8,color:"var(--lx-muted)",margin:"14px 0 10px"}}>
    集中访问只作为人工复核线索：同一分钟至少 25 次浏览、15 个会话标识、12 个不同页面；共 {data.flaggedMinutes} 个时段、{data.flaggedViews} 次浏览，不自动判定为机器人。
   </p>
   <h3 style={{fontSize:16,fontWeight:780,margin:"18px 0 9px"}}>渠道访问分布</h3>
   <div style={tableWrap}>
    <table style={{borderCollapse:"collapse",width:"100%",fontSize:12,whiteSpace:"nowrap",textAlign:"left"}}>
     <thead><tr>{["来源","推广活动","合作标识（自报）","浏览","会话","复核线索"].map(x=><th key={x} style={th}>{x}</th>)}</tr></thead>
     <tbody>
      {data.channels.map((v,i)=><tr key={v.source+"|"+v.campaign+"|"+v.partner+"|"+i}>
       <td style={td}>{v.source}</td><td style={td}>{v.campaign}</td><td style={td}>{v.partner}</td>
       <td style={td}>{v.views}</td><td style={td}>{v.sessions}</td><td style={td}>{v.flaggedViews}</td>
      </tr>)}
     </tbody>
    </table>
    {!data.channels.length&&<p style={{padding:14,fontSize:13,color:"var(--lx-muted)"}}>暂无渠道记录。</p>}
   </div>
   <h3 style={{fontSize:16,fontWeight:780,margin:"20px 0 9px"}}>渠道到工具完成漏斗</h3>
   <div style={tableWrap}>
    <table style={{borderCollapse:"collapse",width:"100%",fontSize:12,whiteSpace:"nowrap",textAlign:"left"}}>
     <thead><tr>{["来源","活动","合作标识","来源会话","打开会话","开始会话","完成会话","完成会话率","任务成功率"].map(x=><th key={x} style={th}>{x}</th>)}</tr></thead>
     <tbody>
      {data.toolFunnelChannels.map((v,i)=><tr key={v.source+"|"+v.campaign+"|"+v.partner+"|"+i}>
       <td style={td}>{v.source}</td><td style={td}>{v.campaign}</td><td style={td}>{v.partner}</td>
       <td style={td}>{v.sessions}</td><td style={td}>{v.openedSessions}</td><td style={td}>{v.startedSessions}</td>
       <td style={td}>{v.completedSessions}</td><td style={td}>{pct(v.completionRate)}</td><td style={td}>{pct(v.taskSuccessRate)}</td>
      </tr>)}
     </tbody>
    </table>
    {!data.toolFunnelChannels.length&&<p style={{padding:14,fontSize:13,color:"var(--lx-muted)"}}>暂无工具完成事件；上线后会逐步形成渠道到工具结果的真实数据。</p>}
   </div>
   <p style={{fontSize:12,color:"var(--lx-muted)",marginTop:13,lineHeight:1.8}}>
    会话标识按北京时间日期与站点域名进行 SHA-256 哈希，不是用户身份；不记录 IP、账号或私人文件内容。
    完成会话率 = 有处理完成事件的会话 / 来源会话；任务成功率 = 完成事件 / 开始事件。
    只覆盖已接入埋点的工具，不代表注册率、ToolPass 付费率、SASI 订单收入或真实获客成本。合作标识由安装方填写，未自动证明其站点所有权。
   </p>
  </>}
 </section>;
}
