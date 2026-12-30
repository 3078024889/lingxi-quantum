"use client";

import Link from "next/link";
import {useEffect,useState} from "react";

export function RankingShareTools({path,english}:{path:string;english:boolean}) {
 const [url,setUrl]=useState(path);
 const [status,setStatus]=useState("");
 const copy=(zh:string,en:string)=>english?en:zh;
 useEffect(()=>{setUrl(new URL(path,location.origin).href);},[path]);
 const full=new URL(path,"https://lingxifield.com");
 full.searchParams.set("view","full");

 async function copyUrl(){
  try{
   await navigator.clipboard.writeText(new URL(path,location.origin).href);
   setStatus(copy("已复制分享链接","Link copied"));
  }catch{
   setStatus(copy("请选择上方链接手动复制","Select the link above to copy it"));
  }
 }

 function downloadCard(){
  const canvas=document.createElement("canvas");
  canvas.width=1200;
  canvas.height=630;
  const context=canvas.getContext("2d");
  if(!context)return;
  context.fillStyle="#eff5fc";
  context.fillRect(0,0,1200,630);
  context.fillStyle="#1264ba";
  context.fillRect(0,0,1200,14);
  context.font="600 28px system-ui,sans-serif";
  context.fillText("LINGXIFIELD",75,120);
  context.fillStyle="#182b3e";
  context.font="700 54px system-ui,sans-serif";
  context.fillText(copy("全球 SIAI 百强排行榜","Global SIAI Top 100"),75,255,1050);
  context.font="30px system-ui,sans-serif";
  context.fillText(copy("功能 · 免费额度 · 官方价格 · 地区与付款","Capabilities · Free quotas · Pricing · Regions and payment"),75,335,1050);
  context.font="24px system-ui,sans-serif";
  context.fillText(new URL(path,location.origin).origin+full.pathname,75,520,1050);
  canvas.toBlob(blob=>{
   if(!blob){
    setStatus(copy("分享卡片生成失败","Unable to create the share card"));
    return;
   }
   const fileUrl=URL.createObjectURL(blob);
   const link=document.createElement("a");
   link.download="lingxifield-siai.png";
   link.href=fileUrl;
   link.click();
   setTimeout(()=>URL.revokeObjectURL(fileUrl),1000);
   setStatus(copy("分享卡片已生成","Share card generated"));
  },"image/png");
 }

 return <section className="space-y-3"><h2 className="text-xl font-bold">{copy("分享当前筛选与对比","Share filters and comparisons")}</h2>
  <div className="siai-v3-panel space-y-3">
   <label className="siai-v3-field">{copy("可分享链接","Share link")}<input value={url} readOnly onFocus={event=>event.target.select()}/></label>
   <div className="flex flex-wrap gap-2">
    <button className="siai-v3-button" type="button" onClick={copyUrl}>{copy("复制分享链接","Copy link")}</button>
    <button className="siai-v3-button" type="button" onClick={downloadCard}>{copy("生成分享卡片","Download share card")}</button>
    <Link className="siai-v3-button" href={full.pathname+full.search}>{copy("全屏查看榜单","View full-width ranking")}</Link>
   </div>
   <p role="status">{status}</p>
  </div>
 </section>;
}
