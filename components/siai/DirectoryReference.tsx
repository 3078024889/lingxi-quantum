import Link from "next/link";
import {costCalculatorCopy} from "@/lib/siai/cost-calculator-copy";
import {directoryCopy,profileCopy} from "@/lib/siai-directory-copy";
import type {ReactNode} from "react";
import {SEO_LOCALES,localePath,type SeoLocale} from "@/lib/seo/global-seo";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import type {SiaiHomeRow} from "@/components/SiaiRankingHome";
import {documentedPlanSource,numericPlans,planPriceLabel} from "@/lib/siai/directory-v3";
import {ProductMark} from "./ProductMark";

import {localizedProductSummary} from "../../lingxifield-ai-market/lib/market-product-locale";
import {localizedCatalogFact} from "../../lingxifield-ai-market/lib/market-fact-locale";

export const facts=[
 ["擅长任务","strength",null],["免费额度","free","freeSource"],["价格","price","priceSource"],
 ["地区可用","region","regionSource"],["付款方式","payment","paymentSource"],
 ["代表模型","models","modelsSource"],["商用条件","commercial","commercialSource"]
] as const;
export function profileValue(row:SiaiHomeRow,locale:SeoLocale,key:(typeof facts)[number][1]){
 if(locale==="zh")return row[key];
 if(key==="strength")return localizedProductSummary(row.id,locale)||row.strength;
 const evidence=row.previewEnglish?.[key];
 if(evidence)return evidence;
 return key==="free"||key==="models"||key==="price"?localizedCatalogFact(row.id,locale,key,row[key]):row[key];
}

export function directoryPath(id:string,locale:SeoLocale="zh"){return localePath(locale,"/siai/product/"+encodeURIComponent(id))}
export function SourceFact({value,source,locale="zh",showUnknown=true}:{value:string;source?:string|null;locale?:SeoLocale;showUnknown?:boolean}){
 const c=directoryCopy(locale);
 return <>{(value||showUnknown)&&<span className="whitespace-pre-line">{value||c.unknown}</span>}
  {source?.startsWith("https://")&&<a className="ms-2 underline" href={source} target="_blank" rel="noreferrer">{c.source} ↗</a>}
 </>;
}
export function DirectoryFrame({title,children,icon,description,locale="zh"}:{title:string;children:ReactNode;icon?:ReactNode;description?:string;locale?:SeoLocale}){
 const zh=locale==="zh";
 return <><Nav/><main lang={SEO_LOCALES[locale].hreflang} dir={SEO_LOCALES[locale].dir} className="lx-page-inset siai-directory-shell">
  <nav aria-label={zh?"面包屑":"Breadcrumb"} className="siai-directory-crumb">
   <Link href={localePath(locale,"/siai")}>{zh?"全球SIAI百强排行榜":"Global SIAI rankings"}</Link> › {title}
  </nav>
  <header><div className="siai-v3-identity">{icon}<h1>{title}</h1></div>{description&&<p>{description}</p>}</header>
  {children}
 </main><Footer/></>;
}
export function ComparisonTable({rows,onlyDifferences=false,locale="zh"}:{rows:SiaiHomeRow[];onlyDifferences?:boolean;locale?:SeoLocale}){
 const c=directoryCopy(locale);
 const zh=locale==="zh";
 const comparablePrice=(row:SiaiHomeRow)=>numericPlans(row).map(plan=>plan[0]+" · "+planPriceLabel(plan,locale)+" ("+plan[5]+")").join("\n");
 const visible=facts.map(([,key,source],i)=>({label:profileCopy[locale][i+1],key,source})).filter(({key})=>!onlyDifferences||new Set(rows.map(row=>(key==="price"?comparablePrice(row):"")+profileValue(row,locale,key))).size>1);
 return <div className="overflow-x-auto rounded-2xl border border-[var(--lx-line)]" tabIndex={0} role="region" aria-label={c.compare}>
  <table className="siai-v4-comparison w-full min-w-[640px] border-collapse bg-[var(--lx-panel)] text-start">
   <thead><tr><th scope="col" className="sticky start-0 bg-[var(--lx-panel)] p-3">{c.criteria}</th>{rows.map(row=><th scope="col" key={row.id} className="min-w-40 p-3"><div className="siai-v3-identity"><ProductMark id={row.id}/><Link className="underline" href={directoryPath(row.id,locale)}>{row.name}</Link></div><div className="siai-v3-muted">{row.company} · {row.checkedAt??"—"}</div><a className="siai-v3-button mt-2" href={row.website} target="_blank" rel="noreferrer">{zh?"访问官网":"Official site"} ↗</a></th>)}</tr></thead>
   <tbody>{!onlyDifferences&&<tr><th scope="row" className="p-3">{zh?"所属厂商":"Vendor"}</th>{rows.map(row=><td key={row.id} className="p-3"><SourceFact value={row.company} source={row.companySource} locale={locale}/></td>)}</tr>}{visible.map(({label,key,source})=><tr key={key} className="border-t border-[var(--lx-line)]">
    <th scope="row" className="sticky start-0 bg-[var(--lx-panel)] p-3">{label}{(key==="price"||key==="payment")&&<div className="mt-1 text-xs font-normal"><Link className="underline" href={localePath(locale,key==="price"?"/siai/cost-calculator":"/siai/access")}>{key==="price"?costCalculatorCopy(locale).title:c.access}</Link></div>}</th>
    {rows.map(row=><td className={"p-3 align-top "+(key==="price"?"siai-v3-price":"")} key={row.id}>{key==="price"&&comparablePrice(row)&&<div className="mb-2 whitespace-pre-line font-semibold"><SourceFact locale={locale} value={comparablePrice(row)} source={documentedPlanSource(row).href}/></div>}<SourceFact locale={locale} value={profileValue(row,locale,key)} source={source?row[source]:null}/></td>)}
   </tr>)}<tr><th scope="row" className="p-3">{zh?"完整官方证据":"Complete evidence"}</th>{rows.map(row=><td key={row.id} className="p-3"><Link className="siai-v3-button" href={directoryPath(row.id,locale)}>{zh?"查看产品详情":"View product details"}</Link></td>)}</tr></tbody>
  </table>
 </div>;
}
