import {directoryCopy} from "@/lib/siai-directory-copy";
import {SIAI_FACET_WORDS} from "@/lib/siai-home-facet-labels";
import {localePath,type SeoLocale} from "@/lib/seo/global-seo";
import Link from "next/link";
import {getSiaiCatalog} from "@/app/siai/catalog-data";
import {ComparisonTable,DirectoryFrame} from "@/components/siai/DirectoryReference";
import {taskMatches,type TaskFacet} from "@/lib/siai-home-facets";
import {readSiaiShareState} from "@/lib/siai-share-state";

const taskFilters:readonly TaskFacet[]=["all","code","research","image","video","audio"];
export type CompareParams={compare?:string|string[];differences?:string;task?:string};
export function compareMetadata(locale:SeoLocale){return {title:directoryCopy(locale).compare+"｜LINGXIFIELD",robots:{index:false,follow:true}};}
export function CompareDirectory({locale,params}:{locale:SeoLocale;params:CompareParams}){
 const c=directoryCopy(locale);
 const catalog=getSiaiCatalog().rows;
 const task=taskFilters.find(value=>value===params.task)??"all";
 const comparison=typeof params.compare==="string"?params.compare:Array.isArray(params.compare)?params.compare.join(","):"";
 const defaultIds=catalog.filter(row=>/^(ChatGPT|Claude|Gemini)$/i.test(row.name)).map(row=>row.id).join(",");
 const ids=readSiaiShareState("compare="+encodeURIComponent(params.compare===undefined?defaultIds:comparison),catalog.map(row=>row.id),[]).compareIds;
 const rows=ids.flatMap(id=>catalog.filter(row=>row.id===id));
 const href=(selection:string[])=>localePath(locale,"/siai/compare")+"?"+new URLSearchParams({compare:selection.join(","),task,...(params.differences==="1"?{differences:"1"}:{})});
 return <DirectoryFrame title={c.compare} locale={locale}>
  <form className="flex flex-wrap items-end gap-3" action={localePath(locale,"/siai/compare")}>
   <label className="grid gap-1">{c.task}<select name="task" defaultValue={task} className="min-h-11 rounded-lg border bg-[var(--lx-panel)] p-2">{taskFilters.map(value=><option key={value} value={value}>{SIAI_FACET_WORDS[locale].taskLabels[value]}</option>)}</select></label>
   {[0,1,2,3].map(index=><label key={index} className="siai-v3-field">{c.product} {index+1}
    <select name="compare" defaultValue={ids[index]||""} className="min-h-11 rounded-lg border bg-[var(--lx-panel)] p-2"><option value="">{c.select}</option>{catalog.filter(row=>ids.includes(row.id)||taskMatches(row,task)).map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select>
   </label>)}
   <label className="py-2"><input name="differences" value="1" type="checkbox" defaultChecked={params.differences==="1"}/> {c.differences}</label>
   <button className="min-h-11 rounded-xl bg-indigo-600 px-4 text-white">{c.update}</button>
  </form>
  {rows.length>0&&<nav className="siai-v3-panel flex flex-wrap gap-2" aria-label={locale==="zh"?"已选产品":"Selected products"}>
   {rows.map(row=><Link className="siai-v3-button" key={row.id} href={href(ids.filter(id=>id!==row.id))}>{row.name} ×</Link>)}
   <Link className="siai-v3-button" href={href([])}>{locale==="zh"?"清空":"Clear"}</Link>
  </nav>}
  {rows.length>0?<ComparisonTable locale={locale} rows={rows} onlyDifferences={params.differences==="1"&&rows.length>1}/>:<p>{c.selectPrompt}</p>}
 </DirectoryFrame>;
}
