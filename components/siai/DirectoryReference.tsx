import Link from "next/link";
import {costCalculatorCopy} from "@/lib/siai/cost-calculator-copy";
import {directoryCopy,profileCopy} from "@/lib/siai-directory-copy";
import type {ReactNode} from "react";
import {SEO_LOCALES,localePath,type SeoLocale} from "@/lib/seo/global-seo";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import type {SiaiHomeRow} from "@/components/SiaiRankingHome";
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
export function SourceFact({value,source,locale="zh"}:{value:string;source?:string|null;locale?:SeoLocale}){
 const c=directoryCopy(locale);
 return <><span className="whitespace-pre-line">{value||c.unknown}</span>
  {source?.startsWith("https://")&&<a className="ms-2 underline" href={source} target="_blank" rel="noreferrer">{c.source} ↗</a>}
 </>;
}
export function DirectoryFrame({title,children,icon,locale="zh"}:{title:string;children:ReactNode;icon?:ReactNode;locale?:SeoLocale}){
 return <><Nav/><main lang={SEO_LOCALES[locale].hreflang} dir={SEO_LOCALES[locale].dir} className="lx-page-inset space-y-5 py-8">
  <nav aria-label={locale==="zh"?"AI 资料导航":"AI directory navigation"} className="flex flex-wrap gap-4 text-sm">
   {(locale==="zh"?[["/siai","AI 排行榜"],["/siai/compare","横向对比"],["/siai/cost-calculator","成本计算器"],["/siai/access","地区与付款"],["/solutions","解决方案"]]:[[localePath(locale,"/siai"),"AI ranking"],[localePath(locale,"/siai/cost-calculator"),"Cost calculator"],[localePath(locale,"/siai/compare"),directoryCopy(locale).compare],[localePath(locale,"/siai/access"),directoryCopy(locale).access],[localePath(locale,"/solutions"),"Solutions"]]).map(([href,label])=><Link key={href} className="underline" href={href}>{label}</Link>)}
  </nav><header className="flex items-center gap-4">{icon}<h1 className="text-3xl font-bold md:text-5xl">{title}</h1></header>{children}
 </main><Footer/></>;
}
export function ComparisonTable({rows,onlyDifferences=false,locale="zh"}:{rows:SiaiHomeRow[];onlyDifferences?:boolean;locale?:SeoLocale}){
 const c=directoryCopy(locale);
 const visible=facts.map(([,key,source],i)=>({label:profileCopy[locale][i+1],key,source})).filter(({key})=>!onlyDifferences||new Set(rows.map(row=>profileValue(row,locale,key))).size>1);
 return <div className="overflow-x-auto rounded-2xl border border-[var(--lx-line)]" tabIndex={0} role="region" aria-label={c.compare}>
  <table className="w-full min-w-[640px] border-collapse bg-[var(--lx-panel)] text-start">
   <thead><tr><th className="sticky start-0 bg-[var(--lx-panel)] p-3">{c.criteria}</th>{rows.map(row=><th key={row.id} className="min-w-40 p-3"><div className="siai-v3-identity"><ProductMark id={row.id}/><Link className="underline" href={directoryPath(row.id,locale)}>{row.name}</Link></div><div className="siai-v3-muted">{row.company} · {row.checkedAt??"—"}</div></th>)}</tr></thead>
   <tbody>{visible.map(({label,key,source})=><tr key={key} className="border-t border-[var(--lx-line)]">
    <th scope="row" className="sticky start-0 bg-[var(--lx-panel)] p-3">{label}{(key==="price"||key==="payment")&&<div className="mt-1 text-xs font-normal"><Link className="underline" href={localePath(locale,key==="price"?"/siai/cost-calculator":"/siai/access")}>{key==="price"?costCalculatorCopy(locale).title:c.access}</Link></div>}</th>
    {rows.map(row=><td className={"p-3 align-top "+(key==="price"?"siai-v3-price":"")} key={row.id}><SourceFact locale={locale} value={profileValue(row,locale,key)} source={source?row[source]:null}/></td>)}
   </tr>)}</tbody>
  </table>
 </div>;
}
