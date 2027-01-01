import Link from "next/link";
import {directoryCopy} from "@/lib/siai-directory-copy";
import {SIAI_FACET_WORDS} from "@/lib/siai-home-facet-labels";
import {paymentMatches,TASK_FACETS,taskMatches} from "@/lib/siai-home-facets";
import {languageAlternates,localePath,type SeoLocale} from "@/lib/seo/global-seo";
import {absolutePrimary} from "@/lib/seo/site-domains";
import {getSiaiDirectoryRows} from "@/app/siai/catalog-data";
import {DirectoryFrame,SourceFact,directoryPath,profileValue} from "@/components/siai/DirectoryReference";

import {regionChannels,regionCodes,regionFromQuery,resolveRegion} from "@/lib/siai/region-evidence";
import {ProductMark} from "./ProductMark";
import {numericPlans,planPriceLabel,documentedPlanSource} from "@/lib/siai/directory-v3";

export type AccessParams={task?:string;commercial?:string;budget?:string;q?:string;region?:string;payment?:string;verified?:string;channel?:string;page?:string};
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
 const rawRegion=typeof params.region==="string"?params.region.trim().slice(0,60):"";
 const region=regionFromQuery(rawRegion);
 const regionNames=new Intl.DisplayNames([locale],{type:"region"});
 const regionName=(code:string)=>regionNames.of(code)??code;
 const payment=methods.find(([key])=>key===params.payment)?.[0];
 const verified=params.verified==="1";
 const zh=locale==="zh";
 const channel=regionChannels.find(value=>value===params.channel);
 const task=TASK_FACETS.find(value=>value===params.task)??"all";
 const license=params.commercial==="sourced";
 const budget=typeof params.budget==="string"&&/^\d+(?:\.\d{1,2})?$/.test(params.budget)?Math.min(100000,Number(params.budget)):null;
 const rows=getSiaiDirectoryRows().rows.filter(row=>
  (!query||(row.name+" "+row.company).toLowerCase().includes(query.toLowerCase()))&&taskMatches(row,task)&&
  (!license||Boolean(row.commercialSource))&&
  (budget===null||numericPlans(row).some(plan=>plan[1]==="monthly"&&plan[3]<=budget*100))&&
  (!payment||Boolean(row.paymentSource&&paymentMatches(row,payment)))&&
  (!verified||Boolean(region?resolveRegion(row.id,region,channel).status==="available":
    !channel&&row.regionSource&&row.checkedAt))
 );
 const pages=Math.max(1,Math.ceil(rows.length/20));
 const page=Math.min(pages,Math.max(1,Number.parseInt(params.page??"",10)||1));
 const shown=rows.slice((page-1)*20,page*20);
 const pageHref=(value:number)=>path+"?"+new URLSearchParams({q:query,region:region??"",payment:payment??"",channel:channel??"",task,commercial:license?"sourced":"",budget:budget?.toString()??"",verified:verified?"1":"",page:String(value)});
 const text=(cn:string,en:string)=>zh?cn:en;
 return <DirectoryFrame title={c.access} locale={locale} description={c.regionHint}>
  <form className="siai-v3-panel siai-directory-filter" action={path}>
   <label className="siai-v3-field">{c.region}<select name="region" defaultValue={region??""}><option value="">{c.all}</option>{regionCodes.map(code=><option key={code} value={code}>{regionName(code)}</option>)}</select></label>
   <label className="siai-v3-field">{c.payment}<select name="payment" defaultValue={payment||""}><option value="">{c.all}</option>{methods.map(([key])=><option key={key} value={key}>{SIAI_FACET_WORDS[locale].paymentLabels[key]}</option>)}</select></label>
   <label className="siai-v3-field">{text("任务类型","Task")}<select name="task" defaultValue={task}>{TASK_FACETS.map(value=><option key={value} value={value}>{SIAI_FACET_WORDS[locale].taskLabels[value]}</option>)}</select></label>
   <label className="siai-v3-field">{text("商用授权","Commercial terms")}<select name="commercial" defaultValue={license?"sourced":""}><option value="">{c.all}</option><option value="sourced">{text("有官方条款","Has official terms")}</option></select></label>
   <label className="siai-v3-field">{text("月付预算 · USD","Monthly budget · USD")}<input name="budget" type="number" min={0} max={100000} step=".01" defaultValue={budget??""}/></label>
   <label className="siai-v3-field">{text("产品入口","Product channel")}<select name="channel" defaultValue={channel??""}><option value="">{c.all}</option>{regionChannels.map(key=><option key={key} value={key}>{({web:"Web",ios:"iOS",android:"Android",api:"API",enterprise:text("企业部署","Enterprise")})[key]}</option>)}</select></label>
   <label className="siai-v3-field">{c.searchProduct}<input name="q" defaultValue={query} maxLength={100}/></label>
   <div className="siai-directory-filter-actions">
    <label><input type="checkbox" name="verified" value="1" defaultChecked={verified}/> {text("只看有明确支持依据的结果","Only documented availability")}</label>
    <Link className="siai-v3-button" href={path}>{c.clear}</Link>
    <button className="siai-v3-button siai-v3-primary">{text("查询可用平台","Check platforms")}</button>
   </div>
  </form>
  <section>
   <h2>{text("查询结果","Results")} · {rows.length}</h2>
   {rawRegion&&!region&&<p>{text("目录未录入该地区，请从上方选择。","That region is not listed. Choose a region from the selector.")}</p>}
   <p>{text("地区、产品入口与付款方式需要分别核验。预算按已公开的美元月付标价筛选。","Region, access channel and payment method need separate evidence. Budget filters use documented USD monthly prices.")}</p>
   {rows.length===0?<p className="siai-v3-note">{c.empty}</p>:<div className="siai-v3-table-wrap" tabIndex={0} role="region" aria-label={c.access}>
    <table className="siai-v3-table"><thead><tr>{[c.product,text("地区可用状态","Regional status"),c.payment,text("价格及结算","Price and billing"),text("证据","Evidence"),text("操作","Actions")].map(label=><th scope="col" key={label}>{label}</th>)}</tr></thead>
    <tbody>{shown.map(row=>{
     const evidence=resolveRegion(row.id,region,channel);
     const status=evidence.status==="available"?text("官方名单支持","Officially listed"):
      evidence.status==="unavailable"?text("官方明确限制","Officially restricted"):
      region||channel?text("未找到此入口的公开地区证据","No public evidence for this channel and region"):
      row.regionSource?text("有官方地区资料","Official regional source"):text("未找到公开名单","No public list found");
     const plan=numericPlans(row).find(item=>item[1]==="monthly");
     return <tr key={row.id}>
      <th scope="row"><div className="siai-v3-identity"><ProductMark id={row.id}/><div>{row.name}<p className="siai-v3-muted">{row.company}</p></div></div></th>
      <td><strong className="siai-directory-status" data-pending={evidence.status==="undocumented"}>{status}</strong>{region&&<p>{regionName(region)}{channel&&" · "+channel.toUpperCase()}</p>}{(!region||evidence.status==="undocumented")&&<p>{profileValue(row,locale,"region")||c.unknown}</p>}</td>
      <td>{row.paymentSource?<SourceFact locale={locale} value={profileValue(row,locale,"payment")} source={row.paymentSource} showUnknown={false}/>:text("未找到公开付款说明","No public payment terms found")}{(region||channel)&&row.paymentSource&&<small className="block">{text("产品付款条款，地区与入口另有资格条件","Product-level payment terms; channel and region eligibility can differ")}</small>}</td>
      <td>{plan&&<div className="siai-v3-price">{planPriceLabel(plan,locale)} · {plan[5]}</div>}{profileValue(row,locale,"price")||c.unknown}</td>
      <td><SourceFact locale={locale} value={row.checkedAt??""} source={evidence.source||row.regionSource||documentedPlanSource(row).href} showUnknown={false}/></td>
      <td><Link className="siai-v3-button" href={directoryPath(row.id,locale)}>{text("查看详情","View profile")} →</Link></td>
     </tr>;
    })}</tbody></table>
   </div>}
   {pages>1&&<nav className="flex flex-wrap gap-2 mt-3" aria-label={text("分页","Pagination")}>
    {Array.from({length:pages},(_,i)=><Link key={i} className="siai-v3-button" href={pageHref(i+1)} aria-current={page===i+1?"page":undefined}>{i+1}</Link>)}
   </nav>}
  </section>
  <section><h2>{text("使用条件说明","Availability guidance")}</h2>
   <div className="siai-directory-cards">
    <article className="siai-v3-panel"><h3>{text("付款前核实","Verify before paying")}</h3><p>{text("以对应产品和地区的官方结账页确认付款渠道。","Confirm payment methods at the official checkout for your product and region.")}</p></article>
    <article className="siai-v3-panel"><h3>{text("不确定条件","Unverified conditions")}</h3><p>{text("未找到公开资料的地区不会列为已支持。数据中心位置不代表产品可购买。","Unverified means the available evidence does not establish the selected conditions.")}</p></article>
    <article className="siai-v3-panel"><h3>{text("资料纠错","Suggest a correction")}</h3><p>{text("提交厂商官方地区或计费来源。","Submit an official source for regional availability or pricing.")}</p><Link href={"/siai/claim"+(zh?"":"?lang=en")}>{text("提交资料更正","Suggest a correction")} →</Link></article>
   </div>
  </section>
 </DirectoryFrame>;
}
