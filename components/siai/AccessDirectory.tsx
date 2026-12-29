import Link from "next/link";
import {directoryCopy} from "@/lib/siai-directory-copy";
import {SIAI_FACET_WORDS} from "@/lib/siai-home-facet-labels";
import {paymentMatches} from "@/lib/siai-home-facets";
import {languageAlternates,localePath,type SeoLocale} from "@/lib/seo/global-seo";
import {absolutePrimary} from "@/lib/seo/site-domains";
import {getSiaiDirectoryRows} from "@/app/siai/catalog-data";
import {DirectoryFrame,SourceFact,directoryPath,profileValue} from "@/components/siai/DirectoryReference";

export type AccessParams={q?:string;region?:string;payment?:string;verified?:string;channel?:string;page?:string};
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
 const zh=locale==="zh";
 const channel=["web","app","api"].find(value=>value===params.channel);
 const rows=getSiaiDirectoryRows().rows.filter(row=>
  (!query||(row.name+" "+row.company).toLowerCase().includes(query.toLowerCase()))&&
  (!verified||Boolean(!channel&&!region&&row.regionSource&&row.paymentSource&&row.checkedAt&&(!payment||paymentMatches(row,payment))))
 );
 const pages=Math.max(1,Math.ceil(rows.length/20));
 const page=Math.min(pages,Math.max(1,Number.parseInt(params.page??"",10)||1));
 const shown=rows.slice((page-1)*20,page*20);
 const pageHref=(value:number)=>path+"?"+new URLSearchParams({q:query,region,payment:payment??"",channel:channel??"",verified:verified?"1":"",page:String(value)});
 return <DirectoryFrame title={c.access} locale={locale}>
  <p>{c.regionHint}</p>
  <form className="siai-v3-panel flex flex-wrap items-end gap-3" action={path}>
   <label className="grid gap-1">{c.searchProduct}<input name="q" defaultValue={query} className="min-h-11 rounded-lg border bg-[var(--lx-panel)] p-2"/></label>
   <label className="grid gap-1">{c.region}<input name="region" defaultValue={region} className="min-h-11 rounded-lg border bg-[var(--lx-panel)] p-2"/></label>
   <label className="grid gap-1">{c.payment}<select name="payment" defaultValue={payment||""} className="min-h-11 rounded-lg border bg-[var(--lx-panel)] p-2"><option value="">{c.all}</option>{methods.map(([key])=><option key={key} value={key}>{SIAI_FACET_WORDS[locale].paymentLabels[key]}</option>)}</select></label>
   <label className="siai-v3-field">{zh?"产品入口":"Product channel"}<select name="channel" defaultValue={channel??""}><option value="">{c.all}</option><option value="web">Web</option><option value="app">App</option><option value="api">API</option></select></label>
   <label className="py-2"><input type="checkbox" name="verified" value="1" defaultChecked={verified}/> {c.sourced}</label>
   <button className="min-h-11 rounded-xl bg-indigo-600 px-4 text-white">{c.search}</button><Link className="py-2 underline" href={path}>{c.clear}</Link>
  </form>
  {rows.length===0?<p>{c.empty}</p>:<div className="overflow-x-auto" tabIndex={0} role="region" aria-label={c.access}>
   <table className="siai-v3-table"><thead><tr><th>{c.product}</th><th>{c.region}</th><th>{c.channels}</th><th>{c.date}</th></tr></thead>
   <tbody>{shown.map(row=><tr key={row.id} className="border-t border-[var(--lx-line)]"><th scope="row" className="sticky start-0 bg-[var(--lx-panel)] p-3"><Link className="underline" href={directoryPath(row.id,locale)}>{row.name}</Link></th>
    <td className="p-3">{(region||channel)&&<strong className="block">{zh?"所选入口与地区待核实":"Selected channel and region need verification"} {channel&&" · "+channel.toUpperCase()}</strong>}<SourceFact locale={locale} value={profileValue(row,locale,"region")} source={row.regionSource}/></td><td className="p-3">{payment&&<strong className="block">{paymentMatches(row,payment)&&!region&&!channel?(zh?"有此付款方式的公开依据":"Published payment evidence"):(zh?"所选条件待核实":"Selected conditions unverified")}</strong>}<SourceFact locale={locale} value={profileValue(row,locale,"payment")} source={row.paymentSource}/></td><td className="whitespace-nowrap p-3">{row.checkedAt||c.unknown}</td></tr>)}</tbody></table>
  </div>}
  {pages>1&&<nav className="flex flex-wrap gap-2" aria-label={zh?"分页":"Pagination"}>
   {Array.from({length:pages},(_,i)=><Link key={i} className="siai-v3-button" href={pageHref(i+1)} aria-current={page===i+1?"page":undefined}>{i+1}</Link>)}
  </nav>}
 </DirectoryFrame>;
}
