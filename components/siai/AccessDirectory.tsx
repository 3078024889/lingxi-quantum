import Link from "next/link";
import {directoryCopy} from "@/lib/siai-directory-copy";
import {SIAI_FACET_WORDS} from "@/lib/siai-home-facet-labels";
import {paymentMatches} from "@/lib/siai-home-facets";
import {languageAlternates,localePath,type SeoLocale} from "@/lib/seo/global-seo";
import {absolutePrimary} from "@/lib/seo/site-domains";
import {getSiaiDirectoryRows} from "@/app/siai/catalog-data";
import {DirectoryFrame,SourceFact,directoryPath,profileValue} from "@/components/siai/DirectoryReference";

export type AccessParams={q?:string;region?:string;payment?:string;verified?:string};
export function accessMetadata(locale:SeoLocale,params:AccessParams){
 const c=directoryCopy(locale);
 return {title:c.access+"｜LINGXIFIELD",description:c.regionHint,
  alternates:{canonical:absolutePrimary(localePath(locale,"/siai/access")),
   languages:Object.fromEntries(Object.entries(languageAlternates("/siai/access")).map(([lang,path])=>[lang,absolutePrimary(path)]))},
  robots:{index:Object.keys(params).length===0,follow:true}};
}
const methods=[["card","银行卡"],["wechat","微信支付"],["alipay","支付宝"],["paypal","PayPal"],["appstore","应用商店"]] as const;
export function AccessDirectory({locale,params}:{locale:SeoLocale;params:AccessParams}){
 const c=directoryCopy(locale);
 const path=localePath(locale,"/siai/access");
 const query=typeof params.q==="string"?params.q.trim().slice(0,100):"";
 const region=typeof params.region==="string"?params.region.trim().slice(0,60):"";
 const payment=methods.find(([key])=>key===params.payment)?.[0];
 const verified=params.verified==="1";
 const rows=getSiaiDirectoryRows().rows.filter(row=>
  (!query||(row.name+" "+row.company).toLowerCase().includes(query.toLowerCase()))&&
  (!region||Boolean(row.regionSource&&row.region.toLowerCase().includes(region.toLowerCase())))&&
  (!payment||paymentMatches(row,payment))&&
  (!verified||Boolean(row.regionSource&&row.paymentSource&&row.checkedAt))
 );
 return <DirectoryFrame title={c.access} locale={locale}>
  <p>{c.regionHint}</p>
  <form className="flex flex-wrap items-end gap-3" action={path}>
   <label className="grid gap-1">{c.searchProduct}<input name="q" defaultValue={query} className="min-h-11 rounded-lg border bg-[var(--lx-panel)] p-2"/></label>
   <label className="grid gap-1">{c.region}<input name="region" defaultValue={region} className="min-h-11 rounded-lg border bg-[var(--lx-panel)] p-2"/></label>
   <label className="grid gap-1">{c.payment}<select name="payment" defaultValue={payment||""} className="min-h-11 rounded-lg border bg-[var(--lx-panel)] p-2"><option value="">{c.all}</option>{methods.map(([key])=><option key={key} value={key}>{SIAI_FACET_WORDS[locale].paymentLabels[key]}</option>)}</select></label>
   <label className="py-2"><input type="checkbox" name="verified" value="1" defaultChecked={verified}/> {c.sourced}</label>
   <button className="min-h-11 rounded-xl bg-indigo-600 px-4 text-white">{c.search}</button><Link className="py-2 underline" href={path}>{c.clear}</Link>
  </form>
  {rows.length===0?<p>{c.empty}</p>:<div className="overflow-x-auto" tabIndex={0} role="region" aria-label={c.access}>
   <table className="w-full min-w-[680px] border-collapse bg-[var(--lx-panel)]"><thead><tr><th>{c.product}</th><th>{c.region}</th><th>{c.channels}</th><th>{c.date}</th></tr></thead>
   <tbody>{rows.map(row=><tr key={row.id} className="border-t border-[var(--lx-line)]"><th scope="row" className="sticky start-0 bg-[var(--lx-panel)] p-3"><Link className="underline" href={directoryPath(row.id,locale)}>{row.name}</Link></th>
    <td className="p-3"><SourceFact locale={locale} value={profileValue(row,locale,"region")} source={row.regionSource}/></td><td className="p-3"><SourceFact locale={locale} value={profileValue(row,locale,"payment")} source={row.paymentSource}/></td><td className="whitespace-nowrap p-3">{row.checkedAt||c.unknown}</td></tr>)}</tbody></table>
  </div>}
 </DirectoryFrame>;
}
