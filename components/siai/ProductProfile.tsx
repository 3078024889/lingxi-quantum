import Link from "next/link";
import {notFound} from "next/navigation";
import {getSiaiCatalog} from "@/app/siai/catalog-data";
import {rankSiaiDirectoryRows} from "@/app/siai/capital-ranking";
import {documentedPlanSource,numericPlans,planPriceLabel,vendorKey} from "@/lib/siai/directory-v3";
import {apiServiceOffer} from "@/lingxifield-ai-market/lib/market-api-service-catalog";
import {interestSite} from "@/lib/siai/interest";
import {SourceFact,facts,profileValue} from "@/components/siai/DirectoryReference";
import {ProductMark} from "./ProductMark";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import {capabilityProfile} from "../../lingxifield-ai-market/lib/capability-profiles";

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

export function ProductProfile({id,locale,fromRank}:{id:string;locale:SeoLocale;fromRank?:string|string[]}){
 const catalog=rankSiaiDirectoryRows(getSiaiCatalog().rows);
 const row=catalog.find(item=>item.id===id);
 if(!row)notFound();
 const words=text[locale];
 const rankingPath=localePath(locale,"/siai");
 const rankParams=typeof fromRank==="string"?new URLSearchParams(fromRank.slice(0,4096)):null;
 const restoredFilters=new URLSearchParams();
 const allowedFilters=["q","category","task","payment","evidence","budget","market","commercial","compare","hours"];
 for(const field of allowedFilters){
  const value=rankParams?.get(field);
  if(value)restoredFilters.set(field,value.slice(0,240));
 }
 const backToRanking=rankingPath+(restoredFilters.size?"?"+restoredFilters:"");
 const zh=locale==="zh", plans=numericPlans(row), api=apiServiceOffer(id);
 const planSource=documentedPlanSource(row);
 const meteredPlans=id==="salesforce-agentforce"?[
  {name:"Salesforce Foundations",terms:zh?"企业版及以上客户符合条件可获 10 万 Flex Credits":"100,000 Flex Credits for eligible Enterprise Edition or higher customers",price:"US$0",source:"https://help.salesforce.com/s/articleView?id=004811240&language=en_US&type=1"},
  {name:"Flex Credits",terms:zh?"按代理执行的操作消耗积分":"Credits are consumed by agent actions",price:zh?"US$500 / 100,000 积分":"US$500 / 100,000 credits",source:"https://www.salesforce.com/agentforce/pricing/"},
  {name:"Conversations",terms:zh?"按对话计费":"Conversation-based billing",price:zh?"US$2 / 次对话":"US$2 / conversation",source:"https://www.salesforce.com/agentforce/pricing/"},
 ]:[];
 const capabilities=capabilityProfile(id);
 const related=catalog.filter(item=>item.id!==id&&vendorKey(item)===vendorKey(row));
 const hasOtherApiRates=api.unitRates.length>0||api.videoRates.length>0;
 const compare=(ids:string[])=>localePath(locale,"/siai/compare")+"?"+new URLSearchParams({compare:ids.join(",")});
 const label=(chinese:string,english:string)=>zh?chinese:english;
 const supplier=[
  [row.kind==="company"?label("公司名称","Vendor"):label("项目负责人","Project steward"),row.company,row.companySource],
  [row.legalScope==="group_parent"?label("集团法定注册名称","Legal name of parent company"):label("法定注册名称","Legal name"),row.legal,row.legalSource],
  [row.creator?.role==="project_creator"?label("项目原作者","Project creator"):row.creator?.role==="lead_author"?label("主要作者","Lead authors"):label("主要创始人","Founders"),row.creator?.[zh?"zh":"en"],row.creator?.source],
  [label("上市信息","Listing status"),row.ipoFiling?label("已提交上市申请","IPO filing recorded"):row.listing==="listed_company"?label("公司已上市","Publicly listed"):row.listing==="listed_parent"?label("所属集团已上市","Parent publicly listed"):undefined,row.listingSource],
  [label("成立时间","Founded"),row.year?.toString(),row.yearSource],
  [row.capital?.metric==="registeredCapital"?label("注册资本","Registered capital"):label("市值","Market capitalization"),row.capital?new Intl.NumberFormat(locale,{style:"currency",currency:row.capital.currency}).format(row.capital.amount)+" · "+row.capital.date+" · "+row.capital.entity+(row.capital.ticker?" ("+row.capital.ticker+")":""):undefined,row.capital?.source],
  [label("资本资料排名","Capital directory rank"),row.capitalRank?.toString(),row.capital?.source],
  [label("资料更新日期","Review date"),row.checkedAt,row.website]
 ] as const;
 const sources=[
  [label("产品官网","Official website"),row.website],
  [label("品牌官方资料","Brand source"),row.brandSource],
  [label("所属集团关系","Parent company relationship"),row.capital?.relationshipSource],
  ...facts.map(([, ,source],i)=>[words[i+1],source?row[source]:null] as const),
  ...supplier.map(([title,,source])=>[title,source] as const),
  [label("已核验套餐价格","Verified plan pricing"),planSource.href],
 ].filter((item):item is readonly [string,string]=>Boolean(item[1]?.startsWith("https://")));
 const anchors=[
  ["overview",label("产品概览","Overview")],["pricing",label("免费额度与价格","Pricing and quotas")],
  ["region",label("地区与付款","Region and payment")],["models",label("代表模型","Models")],
  ["commercial",label("商用授权","Commercial terms")],["vendor",label("完整厂商资料","Vendor profile")],
  ["official-evidence",label("官方证据","Official sources")],
 ] as const;
 const readFact=(key:Parameters<typeof profileValue>[2])=>{
  const value=profileValue(row,locale,key)?.trim();
  return value&&value!=="—"?value:"";
 };
 const factKey=(value:string)=>value.normalize("NFKC").toLowerCase().replace(/[\p{P}\p{S}\s]+/gu,"");
 const paragraphs=[...new Map([readFact("strength"),row.about].filter(Boolean).reverse().map(value=>[factKey(value),value])).values()].reverse();
 const featureItems=[...new Map(row.features.map(value=>[factKey(value),value])).values()]
  .filter(value=>!paragraphs.some(paragraph=>factKey(paragraph).includes(factKey(value))));
 const freeTerms=readFact("free");
 const billingDetails=readFact("price");
 const hasPricing=Boolean(freeTerms||billingDetails||plans.length||meteredPlans.length);
 const heading=(value:string)=><h2 className="mb-3">{value}</h2>;
 return <><Nav/><main className="lx-page-inset siai-v4-profile space-y-4 py-5" lang={zh?"zh-CN":locale} dir={locale==="ar"?"rtl":"ltr"}>
  <nav aria-label={label("面包屑","Breadcrumb")}><Link href={localePath(locale,"/siai")}>{label("全球SIAI百强排行榜","Global SIAI rankings")}</Link> › {row.name}</nav>
  <header className="siai-v3-panel siai-v4-hero-title">
   <div className="siai-v3-identity"><ProductMark id={row.id} size={68}/><div><h1>{row.name}</h1><p><Link href={"/siai/vendors/"+vendorKey(row)+(zh?"":"?lang=en")}>{row.company}</Link> · {row.category}</p><small>{words[9]} · {row.checkedAt?<time dateTime={row.checkedAt}>{row.checkedAt}</time>:words[10]}</small></div></div>
   <div className="flex flex-wrap gap-2"><a className="siai-v3-button siai-v3-primary" href={row.website} target="_blank" rel="noreferrer">{words[12]} ↗</a>
    <Link className="siai-v3-button" href={compare([id])}>{words[11]}</Link>
    <Link className="siai-v3-button" href={backToRanking}>{label("返回榜单","Back to rankings")}</Link></div>
  </header>
  <nav className="siai-v3-panel flex flex-wrap gap-2" aria-label={label("资料目录","Profile sections")}>{anchors.map(([key,title])=><a key={key} className="siai-v3-button flex-1" href={"#"+key}>{title}</a>)}</nav>
  <section id="overview">{heading(label("核心能力与使用场景","Capabilities and use cases"))}
   <div className="grid gap-3 lg:grid-cols-3">
    {zh&&capabilities?.capabilities.map(item=><article className="siai-v3-panel" key={item.name}><h3>{item.name}</h3><p><SourceFact locale={locale} value={item.outcome} source={item.source}/></p></article>)}
    <article className="siai-v3-panel lg:col-span-3"><h3>{label("功能与适用范围","Features and scope")}</h3>
     {paragraphs.map(paragraph=><p key={paragraph} className="mt-2">{paragraph}</p>)}
     {featureItems.length>0&&<ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1">{featureItems.map(feature=><li key={feature}>{feature}</li>)}</ul>}
    </article>
   </div>
  </section>
  <section id="pricing">{heading(label("免费额度、真实价格与套餐","Free quotas and documented pricing"))}
   {hasPricing?<div className="siai-v3-table-wrap"><table className="siai-v3-table"><thead><tr>{[label("方案","Plan"),label("积分 / 条件","Quota / terms"),label("真实价格","Price"),label("官方来源","Official source")].map(value=><th key={value} scope="col">{value}</th>)}</tr></thead>
    <tbody>{freeTerms&&meteredPlans.length===0&&<tr><th scope="row">{label("免费与试用条件","Free and trial terms")}</th><td colSpan={2}>{freeTerms}</td><td><SourceFact value={row.freeSource?row.checkedAt??"":""} source={row.freeSource} locale={locale} showUnknown={false}/></td></tr>}
    {meteredPlans.map(plan=><tr key={plan.name}><th scope="row">{plan.name}</th><td>{plan.terms}</td><td className="siai-v3-price">{plan.price}</td><td><SourceFact locale={locale} value="2026-12-31" source={plan.source}/></td></tr>)}
    {plans.map(plan=><tr key={plan[0]+plan[1]}><th scope="row">{plan[0]}</th><td>{plan[6]?plan[6]+" "+label("积分/月","credits/mo"):label("套餐条件见官网","See official plan terms")}</td><td className="siai-v3-price">{planPriceLabel(plan,locale)} · {plan[5]}</td><td><SourceFact value={planSource.checkedAt??""} source={planSource.href} locale={locale} showUnknown={false}/></td></tr>)}
    {billingDetails&&meteredPlans.length===0&&<tr><th scope="row">{label("完整计费说明","Full billing details")}</th><td colSpan={2}>{billingDetails}</td><td><SourceFact value={row.checkedAt??""} source={row.priceSource} locale={locale} showUnknown={false}/></td></tr>}</tbody></table></div>:null}
  </section>
  {api.tokenRates.length>0&&<section>{heading(label("模型 API 价格记录","Model API pricing records"))}
   <div className="siai-v3-table-wrap"><table className="siai-v3-table"><thead><tr><th>{label("模型","Model")}</th><th>{label("输入 / 百万 Token","Input / 1M tokens")}</th><th>{label("输出 / 百万 Token","Output / 1M tokens")}</th><th>{words[8]}</th></tr></thead>
    <tbody>{api.tokenRates.map(rate=><tr key={rate.id}><td>{rate.model}</td><td>{rate.currency} {rate.inPerMillion}</td><td>{rate.currency} {rate.outPerMillion}</td><td><SourceFact value={rate.checkedAt} source={rate.source} locale={locale}/></td></tr>)}</tbody></table></div></section>}
  {hasOtherApiRates&&<section>{heading(label("API 按量计费","Metered API pricing"))}
   <div className="siai-v3-table-wrap"><table className="siai-v3-table"><thead><tr><th>{label("模型与服务","Model or service")}</th><th>{label("单价与计费单位","Price and billing unit")}</th><th>{words[8]}</th></tr></thead><tbody>
    {api.unitRates.map(rate=><tr key={rate.id}><th scope="row">{rate.name}</th><td>{rate.currency} {rate.price} / {rate.unit}</td><td><SourceFact locale={locale} value={rate.checkedAt} source={rate.source}/></td></tr>)}
    {api.videoRates.map(rate=><tr key={rate.id}><th scope="row">{rate.model} · {rate.resolution}</th><td>{rate.perSecond!==null?<>{rate.currency} {rate.perSecond} / {label("秒","second")}</>:<ul>
     {rate.apiPerMillionNoVideo!==undefined&&<li>{rate.currency} {rate.apiPerMillionNoVideo} / {label("百万 Token（无视频输入）","1M tokens without video input")}</li>}
     {rate.apiPerMillionWithVideo!==undefined&&<li>{rate.currency} {rate.apiPerMillionWithVideo} / {label("百万 Token（含视频输入）","1M tokens with video input")}</li>}
     {rate.apiPerMillionNoVideo===undefined&&rate.apiPerMillionWithVideo===undefined&&<li>{label("单价见官方计费说明","See official billing terms")}</li>}
    </ul>}</td><td><SourceFact locale={locale} value={rate.checkedAt} source={rate.source}/></td></tr>)}
   </tbody></table></div>
  </section>}
  <section>{heading(label("地区、支付、代表模型与商用授权","Region, payment, models and commercial use"))}
   <div className="siai-v4-pair">{facts.slice(3).map(([,key,source],index)=><article className="siai-v3-panel" id={key} key={key}>
    <h3>{id==="salesforce-agentforce"&&key==="region"?label("AWS 实例部署地区","AWS instance regions"):words[index+4]}</h3><p className="mt-2"><SourceFact locale={locale} value={profileValue(row,locale,key)} source={source?row[source]:null} showUnknown={false}/></p>
   </article>)}</div></section>
  <section id="vendor">{heading(label("完整厂商档案","Complete vendor profile"))}
   <dl className="siai-v3-panel grid gap-x-6 gap-y-3 md:grid-cols-2">{supplier.filter(([,value,source])=>value||source).map(([term,value,source])=><div key={term} className="grid grid-cols-[minmax(85px,1fr)_3fr] gap-2 border-b py-2"><dt>{term}</dt><dd><SourceFact locale={locale} value={value??""} source={source} showUnknown={false}/></dd></div>)}</dl>
   {related.length>0&&<div className="mt-3 flex flex-wrap gap-3"><strong>{label("同厂商产品","Products from this vendor")}</strong>{related.map(item=><Link key={item.id} href={profilePath(item.id,locale)}>{item.name}</Link>)}</div>}
  </section>
  <section id="official-evidence">{heading(label("官方证据与资料更新","Official evidence and reviews"))}<div className="siai-v3-panel">
   <ul className="grid gap-3 md:grid-cols-2">{sources.map(([title,href],index)=><li key={title+index}><a href={href} target="_blank" rel="noreferrer">{title} ↗</a></li>)}</ul>
   <Link className="siai-v3-button mt-3" href={"/siai/claim?"+new URLSearchParams({product:row.id,name:row.name,lang:locale})}>{label("提交资料纠错","Suggest a correction")}</Link>
  </div></section>
 </main><Footer/></>;
}
