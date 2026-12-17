import Link from "next/link";
import {notFound} from "next/navigation";
import {getSiaiDirectoryRows} from "@/app/siai/catalog-data";
import {DirectoryFrame,facts,profileValue} from "@/components/siai/DirectoryReference";
import {SIAI_ICON_BY_ID} from "@/lib/siai-brand-icon-ids";

import {languageAlternates,localePath,type SeoLocale} from "@/lib/seo/global-seo";
import {absolutePrimary} from "@/lib/seo/site-domains";
import {siaiLandingShouldIndex} from "@/lib/siai-seo-policy";
import {profileCopy as text} from "@/lib/siai-directory-copy";

export function profilePath(id:string,locale:SeoLocale="zh"){
 return localePath(locale,"/siai/product/"+encodeURIComponent(id));
}
function profileRow(id:string){return getSiaiDirectoryRows().rows.find(row=>row.id===id);}

export function profileMetadata(id:string,locale:SeoLocale){
 const row=profileRow(id);
 if(!row)return {robots:{index:false,follow:true}};
 const canonical=absolutePrimary(profilePath(id,locale));
 const languages=Object.fromEntries(Object.entries(languageAlternates(profilePath(id))).map(([language,path])=>[language,absolutePrimary(path)]));
 return {title:row.name+"｜"+text[locale][0]+"｜LINGXIFIELD",description:profileValue(row,locale,"strength"),
  robots:{index:siaiLandingShouldIndex()&&row.recordStatus!=="source_preview",follow:true},alternates:{canonical,languages}};
}

export function ProductProfile({id,locale}:{id:string;locale:SeoLocale}){
 const catalog=getSiaiDirectoryRows().rows;
 const row=catalog.find(item=>item.id===id);
 if(!row)notFound();
 const words=text[locale];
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
   <p className="text-lg text-[var(--lx-muted)]">{row.company}{row.recordStatus==="source_preview"?" · "+words[14]:""}</p>
   <Link className="rounded-xl border border-[var(--lx-line)] px-4 py-2 font-semibold" href={compare([id])}>{words[11]}</Link>
   <a className="underline" href={row.website} target="_blank" rel="noreferrer">{words[12]} ↗</a>
  </section>
  <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)]">
   <dl className="grid gap-4 sm:grid-cols-2">{facts.map(([,key],i)=><div key={key} className={panel+(key==="strength"?" sm:col-span-2":"")}>
    <dt className="mb-2 font-bold">{words[i+1]}</dt><dd className="whitespace-pre-line break-words">{profileValue(row,locale,key)||words[10]}</dd>
   </div>)}</dl>
   <aside className="space-y-4">
    <section className={panel}><h2 className="text-xl font-bold">{words[8]}</h2>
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
