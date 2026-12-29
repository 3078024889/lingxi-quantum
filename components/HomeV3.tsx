"use client";

import {useEffect,useState} from "react";
import Link from "next/link";
import Image from "next/image";
import Nav from "./Nav";
import Footer from "./Footer";
import HomeProblemHub,{homePositioning} from "./HomeProblemHub";
import {HomeTaskHeading,HomeTaskLinks} from "./HomeTaskFront";
import OriginalsCards from "./tools/OriginalsCards";
import {ORIGINALS_VISIBLE} from "@/lib/tools/originals/catalog";
import HomeSeoAnswers,{HomeVendor,homeEditorialCopy} from "./HomeSeoAnswers";
import {HomeGlobalGrowth,homeGrowthCopy} from "./HomeGlobalGrowth";
import {usePreferredCurrency,type PreferredCurrency} from "./CurrencyPreferenceProvider";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import {localePath,SEO_LOCALES,type SeoLocale} from "@/lib/seo/global-seo";
import {SIAI_DISCOVERY} from "@/lib/siai-search-discovery";
import {ALL_TOOLS_PASS_CATALOG} from "@/lib/tools/commerce/all-tools-pass";

export type HomeListing={id:string;title:string;price_cny_minor:number;price_usd_minor:number};
const topicPaths=["/siai?intent=cost#siai-cost-estimator","/siai?intent=all#siai-market","/siai/compare","/siai/access","/siai?intent=api#siai-cost-estimator","/siai"];
const topicLabels=["价格与额度","按任务选择","模型能力","地区与付款","全领域比较","产品资料"];

const stepsZh=[
 ["选择工具，按权益体验","上传文件、选择操作、查看结果。"],
 ["选择适合的工具包","确认期限、金额和实际计价币种。"],
 ["余额不足时充值并购买","到账后返回原订单确认购买，再继续工具任务。"]
];

function useListingCovers(listings:HomeListing[]){
 const [covers,setCovers]=useState<Record<string,string>>({});
 useEffect(()=>{
  if(!listings.length)return;
  const signal=new AbortController();
  fetch("/api/sasi/marketplace/images?listingIds="+listings.map(item=>item.id).join(","),{signal:signal.signal})
   .then(async response=>{
    if(!response.ok)return;
    const result=await response.json() as {items?:Record<string,Array<{kind:string;url:string}>>};
    setCovers(Object.fromEntries(Object.entries(result.items??{}).flatMap(([id,images])=>{
     const cover=images.find(image=>image.kind==="cover")??images[0];
     return cover?[[id,cover.url]]:[];
    })));
   }).catch(()=>{});
  return ()=>signal.abort();
 },[listings]);
 return covers;
}

export default function HomeV3({initialLocale,initialCurrency,listings}:{initialLocale:SeoLocale;initialCurrency:PreferredCurrency;listings:HomeListing[]}){
 const {lang,t}=useLingxiLang();
 const locale=lang??initialLocale;
 const zh=locale==="zh";
 const {ready,currency:preferred}=usePreferredCurrency();
 const currency=ready?preferred:initialCurrency;
 const growth=homeGrowthCopy(locale);
 const editorial=homeEditorialCopy(locale);
 const discovery=SIAI_DISCOVERY[locale];
 const covers=useListingCovers(listings);
 const ranking=localePath(locale,"/siai");
 const l=(path:string)=>localePath(locale,path);
 const linked=(path:string)=>zh?path:path+(path.includes("?")?"&":"?")+"lang="+locale;
 const localTopic=(path:string)=>path==="/siai/compare"||path==="/siai/access"?l(path):path.replace(/^\/siai(?=[?#]|$)/,ranking);
 const wallet="/ai-wallet?currency="+currency+"#wallet-topup";
 const money=(value:number)=>new Intl.NumberFormat(SEO_LOCALES[locale].hreflang,{
  style:"currency",currency,currencyDisplay:"narrowSymbol",minimumFractionDigits:0,maximumFractionDigits:2
 }).format(value);
 const pass=linked("/tools/pass");
 const quickLinks=[
  [linked("/tools/pdf-compress"),zh?"PDF 压缩":"PDF"],
  [linked("/tools/ocr"),zh?"图片文字识别":"OCR"],
  [ranking+"?intent=free#siai-market",zh?"AI 免费额度":discovery.topics[0].q],
  [l("/siai/cost-calculator"),zh?"AI 视频价格":"AI video costs"],
  [linked("/sasi")+"#products","MT5 EA"]
 ];
 return <>
  <Nav homeLayout/>
  <div className="home-v3" data-home-version="3" lang={SEO_LOCALES[locale].hreflang} dir={SEO_LOCALES[locale].dir}>
   <main className="home-main">
    <section className="home-hero" aria-labelledby="lx-home-hero-title">
     <div className="home-hero-banner">
      <div className="home-banner-art">
       <Image src="/images/home-hero-celestial-signature.webp" alt="" fill priority sizes="(max-width: 700px) 100vw, 75vw" />
      </div>
      <div className="home-banner-copy">
       <HomeTaskHeading locale={locale}/>
       <div className="home-banner-actions">
        <Link className="home-button home-primary" href={l("/tools")}>{zh?"立即使用工具":homePositioning(locale).primary} →</Link>
        <Link className="home-button" href={pass}>{homePositioning(locale).secondary} →</Link>
       </div>
       <div className="home-banner-proof">{homePositioning(locale).proof.map(line=><span key={line}>✓ {line}</span>)}</div>
       <HomeProblemHub lang={locale}/>
      </div>
     </div>
     <nav className="home-links home-quick-links" aria-label={zh?"常见需求":"Popular searches"}>
      {zh&&<span>常见需求</span>}{quickLinks.map(([href,label])=><Link key={href} href={href}>{label}</Link>)}
     </nav>
     <HomeTaskLinks locale={locale} afterBusiness={
      <aside className="home-card home-quick-pass" aria-label="ToolPass">
       <div><strong>{zh?"全场实用工具包 ToolPass":"ToolPass"}</strong><p>{zh?"100+ 在线实用工具，一个工具包":"100+ online tools, one pass"}</p></div>
       <p>{zh?"每日免费额度 · 有效期内不限次数手动使用权益范围内工具":"Daily free allowance · Unlimited manual use of eligible tools while active"}</p>
       <div className="home-pass-prices">{ALL_TOOLS_PASS_CATALOG.slice(0,2).map((offer,index)=><span key={offer.sku}><b>{money(offer.price)}</b> / {growth.planDays[index]}</span>)}</div>
       <Link className="home-button home-primary" href={pass}>{zh?"查看工具包与全球价格对比":"View ToolPass and compare global prices"} →</Link>
      </aside>
     } afterOffer={ORIGINALS_VISIBLE?<OriginalsCards lang={locale}/>:null}/>
    </section>

    <section className="home-section" aria-labelledby="home-daily-siai">
     <div className="home-section-head"><h2 id="home-daily-siai">{zh?"今日 AI 发现":"Daily AI discovery"}</h2></div>
     <nav className="home-grid home-three" aria-labelledby="home-daily-siai">
      {[[ "/siai/rising","每日热搜与趋势","Search trends"],["/siai/tasks","按任务选 AI","Find AI by task"],["/siai/value","比较价格与免费额度","Compare plans and free tiers"]].map(([href,z,e])=>
       <Link className="home-card font-semibold" key={href} href={href+(zh?"":"?lang=en")}>{zh?z:e} →</Link>)}
     </nav>
    </section>
    <section className="home-section" aria-labelledby="lx-home-siai-categories-title" data-testid="home-siai-categories">
     <div className="home-section-head"><div><h2 id="lx-home-siai-categories-title">{zh?"全球百强 AI 排行榜":growth.marketSiaiTitle}</h2><p>{discovery.homeIntro}</p></div><Link href={ranking}>{zh?"进入完整排行榜":discovery.trio[0]} →</Link></div>
     <nav className="home-links" aria-label={discovery.trio[0]}>
      <Link href={ranking+"?q="+encodeURIComponent(zh?"写作":"writing")}>{zh?"写作与办公": "Writing"}</Link>
      <Link href={ranking+"?intent=api#siai-cost-estimator"}>{zh?"编程与模型 API":"Model APIs"}</Link>
      <Link href={ranking+"?intent=video#siai-market"}>{zh?"图片与视频":"Video & images"}</Link>
      <Link href={l("/siai/cost-calculator")}>{zh?"AI 成本计算":"AI cost calculator"}</Link>
      <Link href={l("/siai/access")}>{zh?"地区与付款查询":"Regions & payments"}</Link>
      <Link href={l("/siai/compare")}>{zh?"AI 横向比较":"Compare AI"}</Link>
     </nav>
     <div className="home-grid home-three">
      {discovery.topics.map((topic,index)=><article key={topic.q} id={"siai-search-home-"+index} className="home-card">
       <h3>{topic.q}</h3><p>{topic.home}</p><Link href={localTopic(topicPaths[index])}>{zh?topicLabels[index]:topic.q} →</Link>
      </article>)}
     </div>
     <nav className="home-links home-section-end home-tool-topics" aria-label={growth.toolsTitle}><strong>{growth.toolsTitle}</strong>{growth.toolCategories.map(item=><Link key={item.href} href={linked(item.href)}>{item.title}</Link>)}</nav>
    </section>

    <section className="home-section" aria-labelledby="home-market-title">
     <div className="home-section-head"><div><h2 id="home-market-title">{growth.marketSasiTitle}</h2><p>{editorial.servicesText}</p></div><Link href={linked("/sasi")+"#products"}>{zh?"全部软件":editorial.services[0]} →</Link></div>
     <div className="home-grid home-market">
      <div className="home-card home-listings">
       {listings.length?listings.map(item=><article className="home-listing" key={item.id}>
        {covers[item.id]&&<img src={covers[item.id]} width={56} height={56} alt="" decoding="async"/>}
        <div><h3><Link href={linked("/sasi/marketplace/"+item.id)}>{item.title}</Link></h3>
         <p>{money((currency==="CNY"?item.price_cny_minor:item.price_usd_minor)/100)} · <Link href={linked("/sasi/marketplace/"+item.id)}>{zh?"商品详情与授权":editorial.services[0]} →</Link></p>
        </div>
       </article>):<div><h3>{growth.marketSasiTitle}</h3><p>{growth.marketSasiDesc}</p><Link href={linked("/sasi")+"#products"}>{editorial.services[0]} →</Link></div>}
      </div>
      <article className="home-card">
       <h3>{zh?"开发者发布软件":editorial.services[1]}</h3>
       <p>{zh?"提交软件资料、商品版本、授权及安装说明，通过审核后上架。":growth.marketSasiDesc}</p>
       <div className="home-links"><Link href={linked("/sasi/seller")}>{editorial.services[1]} →</Link><Link href="/sasi/delivery">{editorial.services[2]}</Link><Link href="/legal/sasi">{editorial.services[3]}</Link></div>
      </article>
     </div>
    </section>

    <section className="home-section" id="toolpass-membership" aria-labelledby="lx-home-toolpass-title">
     <div className="home-section-head"><div><h2 id="lx-home-toolpass-title">{growth.passTitle}</h2><p>{growth.passBenefits.join(" · ")}</p></div><Link href={pass}>{zh?"完整权益说明":growth.planCta} →</Link></div>
     <ol className="home-grid home-three home-steps" aria-label={editorial.stepsHeading.replace(/^\d+\s*\|\s*/,"")}>
      {editorial.steps.map((step,index)=><li className="home-card" key={step}><h3>{String(index+1).padStart(2,"0")} {zh?stepsZh[index][0]:step}</h3>{zh&&<p>{stepsZh[index][1]} {step}</p>}</li>)}
     </ol>
     <p className="home-payment-note">{zh?"充值增加钱包余额。购买成功后才开通对应权益，按当前订单选择人民币或美元。":growth.passValueLead}</p>
     <div className="home-actions"><Link className="home-button home-strong" href={wallet}>{t("recharge")} →</Link><Link className="home-button" href={pass}>{growth.planCta}</Link></div>
    </section>

    <HomeSeoAnswers locale={locale}/>
    <HomeGlobalGrowth lang={locale}/>
    <HomeVendor locale={locale}/>
    <section className="home-card home-topic-note" aria-label={discovery.footerTitle}>
     <h2>{zh?"全球SIAI排行榜｜全球SI AI工具行情平台":discovery.homeTitle}</h2>
     <p>{homePositioning(locale).lead}</p><p>{discovery.rankIntro} {discovery.footerNote}</p>
     <nav className="home-links" aria-label={discovery.footerTitle}>{discovery.topics.map((item,index)=><Link key={item.q} href={localTopic(topicPaths[index])}>{item.q}</Link>)}</nav>
    </section>
   </main>
  </div>
  <Footer/>
 </>;
}
