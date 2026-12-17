import {notFound} from "next/navigation";
import Link from "next/link";
import {getSiaiDirectoryRows} from "@/app/siai/catalog-data";
import {DirectoryFrame,SourceFact,facts} from "@/components/siai/DirectoryReference";

type Props={params:Promise<{id:string}>};
export async function generateMetadata({params}:Props){
 const {id}=await params;
 const row=getSiaiDirectoryRows().rows.find(item=>item.id===id);
 return row?{title:row.name+"｜AI 产品资料｜灵犀场",description:row.strength,robots:{index:row.recordStatus!=="source_preview",follow:true},alternates:{canonical:"/siai/product/"+encodeURIComponent(id)}}:{robots:{index:false,follow:true}};
}
export default async function Page({params}:Props){
 const {id}=await params;
 const row=getSiaiDirectoryRows().rows.find(item=>item.id===id);
 if(!row)notFound();
 return <DirectoryFrame title={row.name}>
  <p>{row.recordStatus==="source_preview"?"官方资料预览 · ":""}{row.company} · {row.checkedAt?"资料核验 "+row.checkedAt:"日期待核验"}</p>
  <div className="flex flex-wrap gap-4"><a className="underline" href={row.website}>访问官网 ↗</a><Link className="underline" href={"/siai/compare?compare="+encodeURIComponent(id)}>加入对比</Link></div>
  <dl className="grid gap-4 md:grid-cols-2">{facts.map(([label,key,source])=><div key={key} className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-4">
   <dt className="mb-2 font-bold">{label}</dt><dd><SourceFact value={row[key]} source={source?row[source]:null}/></dd>
  </div>)}</dl>
 </DirectoryFrame>;
}
