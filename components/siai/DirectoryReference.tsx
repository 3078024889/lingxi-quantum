import Link from "next/link";
import type {ReactNode} from "react";
import {SEO_LOCALES,localePath,type SeoLocale} from "@/lib/seo/global-seo";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import type {SiaiHomeRow} from "@/components/SiaiRankingHome";

export const facts=[
 ["擅长任务","strength",null],["免费额度","free","freeSource"],["价格","price","priceSource"],
 ["地区可用","region","regionSource"],["付款方式","payment","paymentSource"],
 ["代表模型","models","modelsSource"],["商用条件","commercial","commercialSource"]
] as const;
export function directoryPath(id:string){return "/siai/product/"+encodeURIComponent(id)}
export function SourceFact({value,source}:{value:string;source?:string|null}){
 return <><span className="whitespace-pre-line">{value||"待核验"}</span>
  {source?.startsWith("https://")&&<a className="ms-2 underline" href={source} target="_blank" rel="noreferrer">官方来源 ↗</a>}
 </>;
}
export function DirectoryFrame({title,children,icon,locale="zh"}:{title:string;children:ReactNode;icon?:ReactNode;locale?:SeoLocale}){
 return <><Nav/><main lang={SEO_LOCALES[locale].hreflang} dir={SEO_LOCALES[locale].dir} className="mx-auto max-w-[1280px] space-y-5 px-4 py-8">
  <nav aria-label={locale==="zh"?"AI 资料导航":"AI directory navigation"} className="flex flex-wrap gap-4 text-sm">
   {(locale==="zh"?[["/siai","AI 排行榜"],["/siai/compare","横向对比"],["/siai/cost-calculator","成本计算器"],["/siai/access","地区与付款"],["/solutions","解决方案"]]:[[localePath(locale,"/siai"),"AI ranking"],[localePath(locale,"/siai/cost-calculator"),"Cost calculator"],["/siai/compare?lang="+locale,"Comparison"]]).map(([href,label])=><Link key={href} className="underline" href={href}>{label}</Link>)}
  </nav><header className="flex items-center gap-4">{icon}<h1 className="text-3xl font-bold md:text-5xl">{title}</h1></header>{children}
 </main><Footer compact/></>;
}
export function ComparisonTable({rows,onlyDifferences=false}:{rows:SiaiHomeRow[];onlyDifferences?:boolean}){
 const visible=facts.filter(([,key])=>!onlyDifferences||new Set(rows.map(row=>row[key])).size>1);
 return <div className="overflow-x-auto rounded-2xl border border-[var(--lx-line)]" tabIndex={0} role="region" aria-label="AI 资料对比">
  <table className="w-full min-w-[640px] border-collapse bg-[var(--lx-panel)] text-start">
   <thead><tr><th className="sticky start-0 bg-[var(--lx-panel)] p-3">比较维度</th>{rows.map(row=><th key={row.id} className="min-w-40 p-3"><Link className="underline" href={directoryPath(row.id)}>{row.name}</Link></th>)}</tr></thead>
   <tbody>{visible.map(([label,key,source])=><tr key={key} className="border-t border-[var(--lx-line)]">
    <th scope="row" className="sticky start-0 bg-[var(--lx-panel)] p-3">{label}</th>
    {rows.map(row=><td className="p-3 align-top" key={row.id}><SourceFact value={row[key]} source={source?row[source]:null}/></td>)}
   </tr>)}</tbody>
  </table>
 </div>;
}
