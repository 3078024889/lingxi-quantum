import Link from "next/link";
import {notFound} from "next/navigation";
import Nav from "@/components/Nav";
import GrowthAttributionPanel from "@/components/money/GrowthAttributionPanel";
import {moneyAdministrator} from "@/lib/money/operator-settings";

export const dynamic="force-dynamic";
export const metadata={title:"全球搜索增长中心｜灵犀场",robots:{index:false,follow:false}};

export default async function Page({searchParams}:{searchParams:Promise<{days?:string}>}){
 const user=await moneyAdministrator().catch(()=>null);
 if(!user)notFound();
 const requested=Number((await searchParams).days);
 const days=[7,30,90].includes(requested)?requested:7;
 return <><Nav/><main className="mx-auto max-w-[1280px] space-y-5 px-4 py-8">
  <h1 className="text-3xl font-bold">全球搜索增长中心</h1>
  <nav className="flex flex-wrap gap-3" aria-label="统计时间范围">{[7,30,90].map(n=><Link key={n} aria-current={days===n?"page":undefined} className="rounded-xl border px-4 py-2" href={"/account/search-growth?days="+n}>最近 {n} 天</Link>)}</nav>
  <div className="grid gap-3 sm:grid-cols-3">{["搜索曝光与索引覆盖","搜索引擎自然点击","生成式 AI 引用"].map(label=><section key={label} className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-4"><h2 className="font-semibold">{label}</h2><p>未接入</p></section>)}</div>
  <p className="text-sm">站内访问与工具事件来自灵犀场服务器，时间窗口按过去 {days} × 24 小时计算。</p>
  <GrowthAttributionPanel days={days}/>
 </main></>;
}
