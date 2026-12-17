import Link from "next/link";
import {getPublishedSiaiRows} from "@/app/siai/catalog-data";
import {DirectoryFrame,SourceFact,directoryPath} from "@/components/siai/DirectoryReference";

export async function generateMetadata({searchParams}:{searchParams:Promise<Record<string,unknown>>}){
 const filtered=Object.keys(await searchParams).length>0;
 return {title:"AI 地区与付款查询｜灵犀场",alternates:{canonical:"/siai/access"},robots:{index:!filtered,follow:true}};
}
const methods=[["card","银行卡"],["wechat","微信支付"],["alipay","支付宝"],["paypal","PayPal"],["appstore","应用商店"]] as const;
export default async function Page({searchParams}:{searchParams:Promise<{q?:string;region?:string;payment?:string;verified?:string}>}){
 const params=await searchParams;
 const query=typeof params.q==="string"?params.q.trim().slice(0,100):"";
 const region=typeof params.region==="string"?params.region.trim().slice(0,60):"";
 const payment=methods.find(([key])=>key===params.payment)?.[0];
 const verified=params.verified==="1";
 const rows=getPublishedSiaiRows().filter(row=>
  (!query||(row.name+" "+row.company).toLowerCase().includes(query.toLowerCase()))&&
  (!region||Boolean(row.regionSource&&row.region.toLowerCase().includes(region.toLowerCase())))&&
  (!payment||row.verifiedPaymentRails?.includes(payment))&&
  (!verified||Boolean(row.regionSource&&row.paymentSource&&row.checkedAt))
 );
 return <DirectoryFrame title="AI 地区与付款查询">
  <p>地区搜索匹配官方资料中的文字，也可能匹配限制说明。付款筛选使用目录已有的已核验方式。</p>
  <form className="flex flex-wrap items-end gap-3" action="/siai/access">
   <label className="grid gap-1">搜索 AI 产品<input name="q" defaultValue={query} className="min-h-11 rounded-lg border bg-[var(--lx-panel)] p-2"/></label>
   <label className="grid gap-1">搜索地区说明<input name="region" defaultValue={region} className="min-h-11 rounded-lg border bg-[var(--lx-panel)] p-2"/></label>
   <label className="grid gap-1">付款方式<select name="payment" defaultValue={payment||""} className="min-h-11 rounded-lg border bg-[var(--lx-panel)] p-2"><option value="">全部</option>{methods.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
   <label className="py-2"><input type="checkbox" name="verified" value="1" defaultChecked={verified}/> 地区及付款均有来源</label>
   <button className="min-h-11 rounded-xl bg-indigo-600 px-4 text-white">查询</button><Link className="py-2 underline" href="/siai/access">清空筛选</Link>
  </form>
  {rows.length===0?<p>没有符合条件的资料。</p>:<div className="overflow-x-auto" tabIndex={0} role="region" aria-label="地区和付款资料">
   <table className="w-full min-w-[680px] border-collapse bg-[var(--lx-panel)]"><thead><tr><th>产品</th><th>地区说明</th><th>付款及渠道说明</th><th>核验日期</th></tr></thead>
   <tbody>{rows.map(row=><tr key={row.id} className="border-t border-[var(--lx-line)]"><th scope="row" className="sticky start-0 bg-[var(--lx-panel)] p-3"><Link className="underline" href={directoryPath(row.id)}>{row.name}</Link></th>
    <td className="p-3"><SourceFact value={row.region} source={row.regionSource}/></td><td className="p-3"><SourceFact value={row.payment} source={row.paymentSource}/></td><td className="whitespace-nowrap p-3">{row.checkedAt||"待核验"}</td></tr>)}</tbody></table>
  </div>}
 </DirectoryFrame>;
}
