import {getSiaiDirectoryRows} from "@/app/siai/catalog-data";
import {TASK_FACETS,taskMatches} from "@/lib/siai-home-facets";
import {interestSite} from "@/lib/siai/interest";

export const dynamic="force-dynamic";
const escapeXml=(v:string)=>v.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
const safeDate=(v:string|null):Date|null=>{
 if(!v)return null;
 const d=new Date(v);
 return Number.isFinite(d.valueOf())?d:null;
};

export async function GET(req:Request){
 const query=new URL(req.url).searchParams;
 const task=TASK_FACETS.find(facet=>facet===query.get("task"))??"all";
 const zh=query.get("lang")==="zh";
 const {curated}=getSiaiDirectoryRows();
 const origin="https://"+await interestSite();
 // Reviewed ≠ newly added; never describe a review timestamp as a new listing.
 const entries=curated.filter(row=>taskMatches(row,task)).flatMap(row=>{
  const checked=safeDate(row.checkedAt);
  return checked?[{id:row.id,name:row.name,category:row.category,date:checked}]:[];
 }).sort((a,b)=>b.date.getTime()-a.date.getTime()).slice(0,40);
 const items=entries.map(row=>
  `<item><title>${escapeXml(row.name)} · ${zh?"SIAI 已核验资料":"SIAI reviewed profile"}</title><link>${origin}/siai/product/${encodeURIComponent(row.id)}</link><guid isPermaLink="false">urn:lingxifield:siai:${escapeXml(row.id)}:${row.date.toISOString()}</guid><pubDate>${row.date.toUTCString()}</pubDate><description>${escapeXml(row.category)} · ${zh?"官方资料核验":"Official source review"}</description></item>`
 ).join("");
 const xml=`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${zh?"灵犀场全球 SIAI · 已核验资料":"LINGXIFIELD Global SIAI · Reviewed Profiles"}</title><link>${origin}/siai</link><description>${zh?"SI/AI 产品的官方资料核验更新。":"Updates to reviewed SI/AI product profiles."}</description><language>${zh?"zh-CN":"en"}</language>${items}</channel></rss>`;
 return new Response(xml,{headers:{
  "Content-Type":"application/rss+xml; charset=utf-8",
  "Cache-Control":"public, max-age=300, s-maxage=900",
  "X-Content-Type-Options":"nosniff"
 }});
}
