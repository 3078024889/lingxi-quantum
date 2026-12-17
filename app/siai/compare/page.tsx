import {getSiaiDirectoryRows} from "@/app/siai/catalog-data";
import {ComparisonTable,DirectoryFrame} from "@/components/siai/DirectoryReference";
import {taskMatches,type TaskFacet} from "@/lib/siai-home-facets";
import {readSiaiShareState} from "@/lib/siai-share-state";

const taskFilters:ReadonlyArray<[TaskFacet,string]>=[["all","全部任务"],["code","编程"],["research","研究"],["image","图片"],["video","视频"],["audio","音频"]];
export const metadata={title:"AI 横向对比｜灵犀场",robots:{index:false,follow:true}};
export default async function Page({searchParams}:{searchParams:Promise<{compare?:string|string[];differences?:string;task?:string}>}){
 const params=await searchParams;
 const catalog=getSiaiDirectoryRows().rows;
 const task=taskFilters.find(([value])=>value===params.task)?.[0]??"all";
 const comparison=typeof params.compare==="string"?params.compare:Array.isArray(params.compare)?params.compare.join(","):"";
 const defaultIds=catalog.filter(row=>/^(ChatGPT|Claude|Gemini)$/i.test(row.name)).map(row=>row.id).join(",");
 const ids=readSiaiShareState("compare="+encodeURIComponent(comparison||defaultIds),catalog.map(row=>row.id),[]).compareIds;
 const rows=ids.flatMap(id=>catalog.filter(row=>row.id===id));
 return <DirectoryFrame title="AI 横向对比">
  <form className="flex flex-wrap items-end gap-3" action="/siai/compare">
   <label className="grid gap-1">任务<select name="task" defaultValue={task} className="min-h-11 rounded-lg border bg-[var(--lx-panel)] p-2">{taskFilters.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
   {[0,1,2].map(index=><label key={index} className="grid gap-1">产品 {index+1}
    <select name="compare" defaultValue={ids[index]||""} className="min-h-11 rounded-lg border bg-[var(--lx-panel)] p-2"><option value="">请选择</option>{catalog.filter(row=>ids.includes(row.id)||taskMatches(row,task)).map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select>
   </label>)}
   <label className="py-2"><input name="differences" value="1" type="checkbox" defaultChecked={params.differences==="1"}/> 仅看差异</label>
   <button className="min-h-11 rounded-xl bg-indigo-600 px-4 text-white">更新对比</button>
  </form>
  {rows.length>0?<ComparisonTable rows={rows} onlyDifferences={params.differences==="1"&&rows.length>1}/>:<p>请选择要对比的产品。</p>}
 </DirectoryFrame>;
}
