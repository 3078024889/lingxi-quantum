import Link from "next/link";
import {notFound} from "next/navigation";
import {getSiaiCatalog} from "@/app/siai/catalog-data";
import {rankSiaiDirectoryRows} from "@/app/siai/capital-ranking";
import {numericPlans,priceLabel,vendorKey} from "@/lib/siai/directory-v3";
import {apiServiceOffer} from "@/lingxifield-ai-market/lib/market-api-service-catalog";
import {interestSite} from "@/lib/siai/interest";
import {DirectoryFrame,SourceFact,facts,profileValue} from "@/components/siai/DirectoryReference";
import {SIAI_ICON_BY_ID} from "@/lib/siai-brand-icon-ids";

import {languageAlternates,localePath,type SeoLocale} from "@/lib/seo/global-seo";
import {absolutePrimary,CHINA_SITE} from "@/lib/seo/site-domains";
import {siaiLandingShouldIndex} from "@/lib/siai-seo-policy";
import {profileCopy as text} from "@/lib/siai-directory-copy";

export function profilePath(id:string,locale:SeoLocale="zh"){
 return localePath(locale,"/siai/product/"+encodeURIComponent(id));
}
function profileRow(id:string){return getSiaiCatalog().rows.find(row=>row.id===id);}

export async function profileMetadata(id:string,locale:SeoLocale){
 const row=profileRow(id);
 if(!row)return {robots:{index:false,follow:true}};
 const canonical=locale==="zh"?"https://"+await interestSite()+profilePath(id,locale):absolutePrimary(profilePath(id,locale));
 const languages={...Object.fromEntries(Object.entries(languageAlternates(profilePath(id))).map(([language,path])=>[language,absolutePrimary(path)])),"zh-CN":CHINA_SITE+profilePath(id),"zh":absolutePrimary(profilePath(id))};
 return {title:row.name+"｜"+text[locale][0]+"｜LINGXIFIELD",description:profileValue(row,locale,"strength"),
  robots:{index:siaiLandingShouldIndex()&&row.recordStatus!=="source_preview",follow:true},alternates:{canonical,languages},openGraph:{title:row.name,url:canonical}};
}

export function ProductProfile({id,locale}:{id:string;locale:SeoLocale}){
 const catalog=rankSiaiDirectoryRows(getSiaiCatalog().rows);
 const row=catalog.find(item=>item.id===id);
 if(!row)notFound();
 const words=text[locale];
 const zh=locale==="zh", plans=numericPlans(row), api=apiServiceOffer(id);
 const icon=SIAI_ICON_BY_ID[id];
 const related=catalog.filter(item=>item.id!==id&&item.category===row.category&&item.recordStatus!=="source_preview").slice(0,3);
 const compare=(ids:string[])=>localePath(locale,"/siai/compare")+"?"+new URLSearchParams({compare:ids.join(",")});
 const sources=facts.flatMap(([,key,source],i)=>{
  const href=source?row[source]:null;
  return href?.startsWith("https://")?[{key,href,label:words[i+1]}]:[];
 });
 const panel="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-5";
 return <DirectoryFrame title={row.name} locale={locale} icon={icon&&<img className="size-14 rounded-xl bg-white p-2 md:size-20" src={"/siai-brand-icons/"+icon+".svg"} alt=""/>}>
  <section className="flex flex-wrap items-center gap-4">
   <Link className="underline text-lg" href={"/siai/vendors/"+vendorKey(row)+(zh?"":"?lang=en")}>{row.company}</Link>
   {row.recordStatus==="source_preview"&&<span>{words[14]}</span>}
   <Link className="rounded-xl border border-[var(--lx-line)] px-4 py-2 font-semibold" href={compare([id])}>{words[11]}</Link>
   <a className="underline" href={row.website} target="_blank" rel="noreferrer">{words[12]} ↗</a>
  </section>
  <nav className="flex flex-wrap gap-2" aria-label={zh?"资料目录":"Profile sections"}>
   <a className="siai-v3-button" href="#pricing">{zh?"真实价格与额度":"Pricing and quotas"}</a>
   <a className="siai-v3-button" href="#models">{zh?"模型与条件":"Models and conditions"}</a>
   <a className="siai-v3-button" href="#official-evidence">{words[8]}</a>
   <Link className="siai-v3-button" href={"/siai/claim?"+new URLSearchParams({product:row.id,name:row.name,lang:locale})}>{zh?"提交资料纠错":"Suggest a correction"}</Link>
  </nav>
  <section id="pricing" className="siai-v3-panel space-y-3">
   <h2 className="text-xl font-bold">{zh?"订阅价格与免费额度":"Subscription pricing and free quotas"}</h2>
   <p className="siai-v3-price">{profileValue(row,locale,"price")}</p>
   <SourceFact locale={locale} value={profileValue(row,locale,"free")} source={row.freeSource}/>
   {plans.length>0&&<ul>{plans.map(([name,cycle,currency,cents])=><li key={name+cycle}>{name} · <strong>{priceLabel(currency,cents,locale)}</strong> / {cycle==="monthly"?(zh?"月":"month"):(zh?"年":"year")}</li>)}</ul>}
   <div><SourceFact value={row.checkedAt??""} source={row.priceSource} locale={locale}/></div>
   <details><summary>{zh?"历史价格":"Price history"}</summary><p>{zh?"暂无可展示的历史价格快照。":"No verified historical price snapshots are available."}</p></details>
  </section>
  {api.tokenRates.length>0&&<section className="siai-v3-panel space-y-3"><h2 className="text-xl font-bold">{zh?"模型 API 价格记录":"Model API pricing records"}</h2>
   <div className="siai-v3-table-wrap"><table className="siai-v3-table"><thead><tr><th>{zh?"模型":"Model"}</th><th>{zh?"输入 / 百万 Token":"Input / 1M tokens"}</th><th>{zh?"输出 / 百万 Token":"Output / 1M tokens"}</th><th>{words[8]}</th></tr></thead>
    <tbody>{api.tokenRates.map(rate=><tr key={rate.id}><td>{rate.model}</td><td>{rate.currency} {rate.inPerMillion}</td><td>{rate.currency} {rate.outPerMillion}</td><td><SourceFact value={rate.checkedAt} source={rate.source} locale={locale}/></td></tr>)}</tbody></table></div></section>}
  <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)]">
   <dl id="models" className="grid gap-4 sm:grid-cols-2">{facts.map(([,key],i)=><div key={key} className={panel+(key==="strength"?" sm:col-span-2":"")}>
    <dt className="mb-2 font-bold">{words[i+1]}</dt><dd className="whitespace-pre-line break-words">{profileValue(row,locale,key)||words[10]}</dd>
   </div>)}</dl>
   <aside className="space-y-4">
    <section id="official-evidence" className={panel}><h2 className="text-xl font-bold">{words[8]}</h2>
     <p className="my-2 text-sm">{words[9]} · {row.checkedAt?<time dateTime={row.checkedAt}>{row.checkedAt}</time>:words[10]}</p>
     {sources.length?<ul className="grid gap-2">{sources.map(source=><li key={source.key}><a className="underline" href={source.href} target="_blank" rel="noreferrer">{source.label} ↗</a></li>)}</ul>:<p>{words[10]}</p>}
    </section>
    {related.length>0&&<section className={panel}><h2 className="text-xl font-bold">{words[13]}</h2>
     <ul className="mt-3 grid gap-2">{related.map(item=><li key={item.id} className="flex flex-wrap items-center justify-between gap-2">
      <Link className="underline" href={profilePath(item.id,locale)}>{item.name}</Link>
      <Link className="text-sm underline" href={compare([id,item.id])}>{words[11]}</Link>
     </li>)}</ul>
    </section>}
   </aside>
  </div>
 </DirectoryFrame>;
}
