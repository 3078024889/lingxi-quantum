"use client";

import Link from "next/link";
import {useState} from "react";
import LingxiMiniIcon, {type LingxiIconName} from "@/components/LingxiMiniIcon";
import {type LingxiLang} from "@/lib/lingxi-i18n";
import {toolCategoryLabel} from "@/lib/tools/hub-copy-v1470";
import {publicToolSurface} from "@/lib/tools/public-surface";
import {ALL_TOOLS_PASS_CATALOG} from "@/lib/tools/commerce/all-tools-pass";
import {comparisonCategories, publishedToolComparisons as toolComparisons, type ComparisonCategory, type ComparisonPrice, type ToolComparison} from "@/lib/tools/commerce/toolpass-comparisons";
import {trackToolEvent} from "@/lib/tools/analytics-client";
import styles from "./ToolPassPremium.module.css";

const tools = publicToolSurface();
const bySlug = new Map(tools.map(tool => [tool.slug,tool]));
const groups = new Map([...new Set(tools.map(tool => tool.category))].map(category => [category,tools.filter(tool => tool.category === category)]));
const labels = {
 free:["有免费方案","Has a free option"], monthly:["月付","Monthly"], annual:["年付或年度合约","Annual"],
 credits:["积分","Credits"], "one-time":["单次付费","One-off"], api:["API","API"],
 week:["7 天","7 days"], hour:["小时","hour"], metered:["按用量","Usage-based"], upgrade:["付费升级","Paid upgrade"],
 "per-thousand":["千单位","1,000 units"], "per-million-characters":["百万字符","million characters"],
 "per-thousand-pages":["千页","1,000 pages"],
 web:["浏览器","Browser"], desktop:["桌面","Desktop"], mobile:["移动端","Mobile"],
 local:["本地","On-device"], cloud:["云端","Cloud"],
} as const;

const categoryIcons: Record<ComparisonCategory, LingxiIconName> = {
 pdf:"pdf",translation:"translate",image:"image",photo:"idcard",video:"video",
 audio:"audio",ocr:"ocr",file:"switch",privacy:"privacy",food:"food",
};

const brandAssets:Record<string,string> = {
 "Adobe Acrobat":"adobe.ico",DeepL:"deepl.ico",Canva:"canva.ico",iLovePDF:"ilovepdf.ico",
 Convertio:"convertio.ico",PhotoAiD:"photoaid.ico",Kapwing:"kapwing.ico",
 "Google Cloud Vision":"google-cloud.ico",Privnote:"privnote.ico",MyFitnessPal:"myfitnesspal.png",
 Descript:"descript.png","WatermarkRemover.io":"watermarkremover.png",
 CapCut:"capcut.svg",VEED:"veed.svg",Kdenlive:"kdenlive.svg","Bitwarden Send":"bitwarden.svg",
 Photopea:"photopea.svg",GIMP:"gimp.svg",Inkscape:"inkscape.svg",Audacity:"audacity.svg",
 "DaVinci Resolve":"davinciresolve.svg",FFmpeg:"ffmpeg.svg",Pandoc:"pandoc.svg",LibreOffice:"libreoffice.svg",
 "Google Cloud Translation":"google-cloud.ico",
};

function VendorMark({name}:{name:string}){
 const asset=brandAssets[name];
 return asset?<img className={styles.vendorLogo} src={"/tool-comparison-brands/"+asset} alt="" width={24} height={24} loading="lazy"/>:
  null;
}

const popular = [
 ["e-sign-pdf","pdf"],["document-translate","translate"],["batch-image","image"],["id-photo-ai","idcard"],["video-watermark-remover","video"],["ocr","ocr"],
] as const satisfies ReadonlyArray<readonly [string,LingxiIconName]>;

const cases = [
 {title:["合同需要签字，没有打印机？","Need to sign a PDF without printing?"],steps:["e-sign-pdf","pdf-compress"],detail:["把签名放到合同页上，下载后重开检查位置。文件过大时再压缩。","Place the signature on the contract, then download and reopen it to check placement. Compress the file if needed."]},
 {title:["商品图要统一尺寸？","Need uniform product images?"],steps:["batch-image","compress-image"],detail:["选中多张照片并统一输出尺寸。保存后检查图片大小，再按需要压缩。","Select multiple photos and set a consistent output size. Check the saved dimensions and compress if needed."]},
 {title:["外语 PDF 需要交付译文？","Need to deliver a translated PDF?"],steps:["document-translate"],detail:["选择目标语言并试译，逐页核对译文，确认后保存 PDF。扫描页请核对识别提示。","Choose the target language, review each translated page and save the PDF. Review recognition warnings on scanned pages."]},
 {title:["扫描图片中的文字无法复制？","Can't copy text from a scanned image?"],steps:["ocr"],detail:["上传清晰图片，校对识别出的文字，再复制或保存。","Upload a clear image, review the extracted text, then copy or save it."]},
 {title:["报名照片需要换底色？","Need a different background for an ID photo?"],steps:["id-photo-ai"],detail:["按报名要求选规格和底色，先预览位置，再保存。","Use the application's size and background requirements, preview the placement and save." ]},
 {title:["视频需要导出字幕再翻译？","Need to translate a video's captions?"],steps:["video-transcription","subtitle-translate"],detail:["转录视频并保存字幕，单独上传字幕翻译，复查时间轴后下载。","Transcribe the video and save captions, then upload the subtitle file for translation. Check timing before downloading."]},
] as const;
const calculatorCycles: ComparisonPrice["cycle"][]=["monthly","annual","credits","week","hour","one-time"];

function toolHref(slug:string,lang:LingxiLang) {
 const tool = bySlug.get(slug);
 return tool ? tool.href + (lang === "zh" ? "" : "?lang=" + lang) : undefined;
}

function toolName(slug:string,lang:LingxiLang) {
 const tool = bySlug.get(slug);
 return (lang === "zh" ? tool?.titleZh : tool?.titleEn) || slug;
}

function money(minor:number,currency:string,locale:string) {
 return new Intl.NumberFormat(locale,{style:"currency",currency}).format(minor / 100);
}

export function ToolPassPopular({lang}:{lang:LingxiLang}) {
 const zh = lang === "zh";
 return <section className={styles.commercialSection} aria-labelledby="pass-popular">
  <h2 id="pass-popular">{zh?"热门工具 · 立即体验":"Popular tools to try"}</h2>
  <div className={styles.popularTools}>{popular.map(([slug,icon])=>{
   const href = toolHref(slug,lang);
   return href && <Link key={slug} href={href} onClick={()=>trackToolEvent("pass_tool_clicked",slug,{entry:"popular"})}><LingxiMiniIcon name={icon} size="nav"/><strong>{toolName(slug,lang)}</strong></Link>;
  })}</div>
 </section>;
}

export function ToolPassCommercial({lang,currency,locale}:{lang:LingxiLang;currency:"CNY"|"USD";locale:string}) {
 const zh = lang === "zh";
 const pick = (label:readonly [string,string]) => label[zh?0:1];
 const [category,setCategory] = useState("all");
 const [query,setQuery] = useState("");
 const [billing,setBilling] = useState("all");
 const [platform,setPlatform] = useState("all");
 const [processing,setProcessing] = useState("all");
 const [batch,setBatch] = useState(false);
 const [market,setMarket] = useState("all");
 const [priceCurrency,setPriceCurrency] = useState("all");
 const [priceStatus,setPriceStatus] = useState("all");
 const [priceSort,setPriceSort] = useState("featured");
 const [maxMonthly,setMaxMonthly] = useState("");
 const [expanded,setExpanded] = useState(false);
 const [days,setDays] = useState(30);
 const [selected,setSelected] = useState<string[]>([]);
 const [chosenPlans,setChosenPlans] = useState<Record<string,string>>({});
 const [usdRate,setUsdRate] = useState("7.00");
 const [eurRate,setEurRate] = useState("");
 const [allowFree,setAllowFree] = useState(false);
 const [costQuery,setCostQuery] = useState("");
 const [quantities,setQuantities] = useState<Record<string,string>>({});
 const [directory,setDirectory] = useState("");
 const search = query.trim().toLowerCase();
 const publicCurrency = priceCurrency === "all" ? "USD" : priceCurrency;
 const monthlyCost = (row:ToolComparison) => {
  const prices=row.prices?.filter(price=>price.currency===publicCurrency&&(market==="all"||price.market===market)&&(price.cycle==="monthly"||price.cycle==="annual"))||[];
  return Math.min(...prices.map(price=>price.minor/(price.cycle==="annual"?12:1)));
 };
 const displayOrder=["Adobe Acrobat","DeepL","Canva","WatermarkRemover.io","PhotoAiD","Kapwing","Descript","Google Cloud Vision","Convertio","Privnote","MyFitnessPal","iLovePDF"];
 const position=(row:ToolComparison)=>{const index=displayOrder.indexOf(row.name);return index<0?displayOrder.length:index};
 const results = toolComparisons.filter(row =>
  (category === "all" || row.category === category) &&
  (billing === "all" || row.billing.some(value=>value===billing) || (billing === "paid" && row.billing.some(value=>value!=="free"))) &&
  (platform === "all" || row.platform.some(value=>value===platform)) &&
  (processing === "all" || row.processing?.some(value=>value===processing)) &&
  (!batch || row.batch === true) &&
  ((market==="all"&&priceCurrency==="all")||row.prices?.some(price=>
   (market==="all"||price.market===market)&&(priceCurrency==="all"||price.currency===priceCurrency))) &&
  (priceStatus==="all" || priceStatus==="verified"&&Boolean(row.verifiedOn) || priceStatus==="free"&&Boolean(row.free) ||
   priceStatus==="quote"&&row.enterpriseQuote) &&
  (maxMonthly==="" || monthlyCost(row)<=Number(maxMonthly)*100) &&
  (!search || [row.name,row.vendor,...row.tasks,...(row.prices||[]).map(price=>price.plan),...row.tools.map(slug=>toolName(slug,lang))].some(value=>value.toLowerCase().includes(search)))
 ).sort((a,b)=>{
  if(priceSort==="featured")return position(a)-position(b);
  const left=monthlyCost(a),right=monthlyCost(b);
  if(!Number.isFinite(left)||!Number.isFinite(right))return Number(!Number.isFinite(left))-Number(!Number.isFinite(right));
  return priceSort==="low"?left-right:right-left;
 });
 const pass = ALL_TOOLS_PASS_CATALOG.find(offer => offer.days === days)!;
 const pricedRows = toolComparisons
  .filter(row=>row.prices?.some(price=>calculatorCycles.includes(price.cycle))||
   row.free&&(allowFree||row.billing.every(key=>key==="free")))
  .sort((a,b)=>position(a)-position(b));
 const productSearch = costQuery.trim().toLowerCase();
 const matchingCosts = productSearch
  ? pricedRows.filter(row=>[row.name,...row.tasks].some(term=>term.toLowerCase().includes(productSearch)))
  : pricedRows.slice(0,6);
 const productChoices = [...new Set([...matchingCosts,...pricedRows.filter(row=>selected.includes(row.name))])];
 const months = days === 365 ? 12 : Math.ceil(days / 30);
 const selectedRows = pricedRows.filter(row=>selected.includes(row.name));
 function planKey(price:ComparisonPrice){return [price.plan,price.currency,price.cycle,price.market].join(":");}
 const quotes = selectedRows.map(row=>{
  const options=(row.prices||[]).filter(price=>calculatorCycles.includes(price.cycle));
  if (row.free && (row.billing.every(key=>key==="free") || allowFree && !chosenPlans[row.name])) return {row,cost:0,options};
  const cycle = days === 7 ? "week" : days === 365 ? "annual" : "monthly";
  const price = options.find(item=>planKey(item)===chosenPlans[row.name])
   ?? options.find(item => item.cycle === cycle)
   ?? options.find(item => item.cycle === "monthly")
   ?? options.find(item => item.cycle === "annual")
   ?? options[0];
  if (!price) return {row,options};
  const quantityKey=row.name+":"+planKey(price);
  const units = Number(quantities[quantityKey]??"");
  if ((price.cycle === "credits" || price.cycle==="one-time") && (!Number.isSafeInteger(units) || units <= 0 || units > 1000000)) return {row,price,options};
  const mediaHours = units;
  if (price.cycle === "hour" && (!Number.isFinite(mediaHours) || mediaHours <= 0 || mediaHours > 100000)) return {row,price,options};
  const cycles = price.cycle === "monthly" ? (price.annualCommitment?Math.max(12,months):months)
   : price.cycle === "credits" ? Math.ceil(units / price.credits!) : price.cycle === "hour" ? mediaHours
   : price.cycle==="week"?Math.ceil(days/7):price.cycle==="one-time"?units:1;
  return {row,cost:Math.round(price.minor*cycles),currency:price.currency,price,cycles,options};
 });
 const totals = new Map<string,number>();
 for (const quote of quotes) if (quote.currency && quote.cost !== undefined) totals.set(quote.currency,(totals.get(quote.currency) ?? 0)+quote.cost);
 const rates={USD:Number(usdRate),EUR:Number(eurRate)};
 const convertible =
  [...totals.keys(),currency].every(iso=>iso==="CNY"||rates[iso as keyof typeof rates]>0&&rates[iso as keyof typeof rates]<=10000);
 const fullQuote=quotes.length>0&&quotes.every(quote=>quote.cost!==undefined);
 const referenceRmb=fullQuote&&convertible?[...totals].reduce((sum,[iso,total])=>sum+total*rates[iso as keyof typeof rates],0):null;
 const difference=referenceRmb===null?null:Math.round(referenceRmb-pass.price*100*(currency==="USD"?rates.USD:1));
 const directoryQuery = directory.trim().toLowerCase();

 function selectRow(row:ToolComparison) {
  setSelected(current=>current.includes(row.name)?current.filter(name=>name!==row.name):[...current,row.name]);
 }

 return <>
  <section className={styles.commercialSection} id="price-comparison" aria-labelledby="pass-comparison">
   <h2 id="pass-comparison">{zh?"全球实用工具价格与功能对比":"Global tool pricing and features"}</h2>
   <p>{zh?"按实际任务比较。价格按原币种和付款周期展示，地区、税费及功能范围请核对官网。":"Compare by task. Prices retain their original currency and billing terms. Check regional availability, taxes and scope on each official site."}</p>
   <aside className={styles.compareOffer} aria-label={zh?"ToolPass 套餐总览":"ToolPass plans at a glance"}>
    <strong className={styles.comparisonIdentity}><LingxiMiniIcon name="tools" size="nav"/>灵犀场 ToolPass</strong>
    <ul>{ALL_TOOLS_PASS_CATALOG.map(offer=><li key={offer.sku}><a href={"#"+offer.sku}><b>{money(offer.price*100,currency,locale)}</b> / {offer.days}{zh?"天":" days"}</a></li>)}</ul>
    <span>{zh?"一次开通 · 100+ 实用工具":"One purchase · 100+ tools"}<small>{zh?"一次付费，有效期内不限次使用 100+ 权益工具（正常人工操作）":"Pay once for unlimited manual use of 100+ included tools during the pass"}</small></span>
    <a className={styles.primaryAction} href="#pass-plans">{zh?"查看全部套餐":"See all plans"}</a>
   </aside>
   <div className={styles.filters}>
    <div className={styles.chips} aria-label={zh?"工具类别":"Tool category"}>
     {[["all",zh?"全部类别":"All categories"],...Object.entries(comparisonCategories).map(([key,label])=>[key,pick(label)])].map(([key,label])=>
      <button key={key} type="button" aria-pressed={category===key} onClick={()=>{setCategory(key);setExpanded(false);}}>{label}</button>)}
    </div>
    <input type="search" aria-label={zh?"搜索品牌或功能":"Search brands or features"} placeholder={zh?"搜索品牌或功能":"Search brands or features"} value={query} onChange={e=>{setQuery(e.target.value);setExpanded(false);}}/>
     <label>{zh?"计费方式":"Billing"}<select value={billing} onChange={e=>setBilling(e.target.value)}>
      <option value="all">{zh?"全部":"All"}</option><option value="paid">{zh?"有付费方案":"Has a paid option"}</option>
      {(["free","monthly","annual","credits","one-time","metered","upgrade","api"] as const).map(key=><option key={key} value={key}>{pick(labels[key])}</option>)}
     </select></label>
    <label>{zh?"原币种":"Original currency"}<select value={priceCurrency} onChange={e=>setPriceCurrency(e.target.value)}>
     <option value="all">{zh?"全部币种":"All currencies"}</option><option value="USD">USD</option><option value="EUR">EUR</option>
    </select></label>
    <label>{zh?"价格排序":"Price sort"}<select value={priceSort} onChange={e=>setPriceSort(e.target.value)}>
     <option value="featured">{zh?"代表性方案":"Representative plans"}</option>
     <option value="low">{publicCurrency} {zh?"月均低到高":"monthly equivalent ↑"}</option>
     <option value="high">{publicCurrency} {zh?"月均高到低":"monthly equivalent ↓"}</option>
    </select></label>
   </div>
   <details className={styles.advancedFilters}>
    <summary>{zh?"更多筛选":"More filters"}</summary>
    <div className={styles.filters}>
     <label>{zh?"使用平台":"Platform"}<select value={platform} onChange={e=>setPlatform(e.target.value)}>
      <option value="all">{zh?"全部":"All"}</option>{(["web","desktop","mobile","api"] as const).map(key=><option key={key} value={key}>{pick(labels[key])}</option>)}
     </select></label>
     <label>{zh?"处理方式":"Processing"}<select value={processing} onChange={e=>setProcessing(e.target.value)}>
      <option value="all">{zh?"全部":"All"}</option>{(["local","cloud"] as const).map(key=><option key={key} value={key}>{pick(labels[key])}</option>)}
     </select></label>
     <label>{zh?"已核价地区":"Verified price market"}<select value={market} onChange={e=>setMarket(e.target.value)}>
      <option value="all">{zh?"全部":"All"}</option><option value="US">{zh?"美国":"United States"}</option><option value="EU">{zh?"欧元区参考":"Euro-area reference"}</option>
     </select></label>
     <label>{zh?"价格与免费额度":"Prices and free allowance"}<select value={priceStatus} onChange={e=>setPriceStatus(e.target.value)}>
      <option value="all">{zh?"全部":"All"}</option>
      <option value="verified">{zh?"已核验":"Verified"}</option>
      <option value="free">{zh?"已核验免费方案":"Verified free option"}</option>
      <option value="quote">{zh?"有企业询价方案":"Has enterprise quotes"}</option>
     </select></label>
     <label>{zh?"月均价格上限":"Maximum monthly equivalent"} ({publicCurrency})
      <input type="number" min="0" step="any" value={maxMonthly} onChange={e=>setMaxMonthly(e.target.value)}/>
     </label>
     <label className={styles.checkLabel}><input type="checkbox" checked={batch} onChange={e=>setBatch(e.target.checked)}/>{zh?"已确认支持批量":"Confirmed batch support"}</label>
    </div>
   </details>
   <p><a className={styles.outlineAction} href="#pass-plans">{zh?"一个工具包 · 查看四档开通价":"One ToolPass · See plan prices"} →</a></p>
   <div className={styles.tableScroll} tabIndex={0} role="region" aria-labelledby="pass-comparison">
    <table className={styles.comparisonTable}>
     <thead><tr>{(zh?["类别","品牌与套餐","主要任务","官方价格","额度与计费条件","灵犀场对应工具"]:["Category","Brand and plans","Main tasks","Official price","Allowance and billing","Related tools"]).map(label=><th key={label} scope="col">{label}{label===(zh?"灵犀场对应工具":"Related tools")&&<small>{zh?"ToolPass 有效期内不限次":"Unlimited during your pass"}</small>}</th>)}</tr></thead>
     <tbody>{results.slice(0,expanded?results.length:12).map(row=>{
      const availablePrices=row.prices?.filter(price=>(priceCurrency==="all"||price.currency===priceCurrency)&&(market==="all"||price.market===market))||[];
      const availableTools=row.tools.filter(slug=>Boolean(toolHref(slug,lang)));
      const [primaryTool,...otherTools]=availableTools;
      const toolLink=(slug:string)=><Link key={slug} href={toolHref(slug,lang)!} className={styles.outlineAction} onClick={()=>trackToolEvent("pass_tool_clicked",slug,{entry:"compare"})}>{toolName(slug,lang)} →</Link>;
      return <tr key={row.name}>
       <td><span className={styles.comparisonIdentity}><LingxiMiniIcon name={categoryIcons[row.category]} size="tiny"/><strong>{pick(comparisonCategories[row.category])}</strong></span></td>
       <th scope="row"><span className={styles.comparisonIdentity}><VendorMark name={row.name}/><span>{row.name}</span></span><small><a href={row.official} target="_blank" rel="noopener noreferrer">{zh?"官方资料":"Official source"}</a>{row.verifiedOn&&<> · <time dateTime={row.verifiedOn}>{row.verifiedOn}</time></>}</small></th>
       <td>{pick(row.tasks)}</td>
       <td>
        {availablePrices.map(price=><span className={styles.priceLine} key={planKey(price)}><small>{price.plan} · {price.market}{price.source&&<> · <a href={price.source} target="_blank" rel="noopener noreferrer">{zh?"官方定价":"Official price"}</a>{price.checkedAt&&<> · <time dateTime={price.checkedAt}>{price.checkedAt}</time></>}</>}</small>
         <strong>{price.currency} {money(price.minor,price.currency,locale)}</strong> / {price.cycle==="credits"&&price.credits ? price.credits+" "+(zh?"积分":"credits") : pick(labels[price.cycle])}
        </span>)}
        {row.free&&<strong className={styles.freePrice}>{zh?"0 元 · 免费方案":"0 · Free option"}</strong>}
        {row.enterpriseQuote&&<small>{zh?"企业方案需询价":"Enterprise quote available"}</small>}
       </td>
       <td>{availablePrices.map(price=>price.terms&&<small key={planKey(price)}>{price.plan} · {pick(price.terms)}</small>)}
        {row.free&&<small>{pick(row.free)}</small>}
        {!row.verifiedOn&&<small>{row.billing.map(key=>pick(labels[key])).join(" · ")}</small>}
       </td>
       <td className={styles.relatedTools}>{primaryTool&&toolLink(primaryTool)}{row.name==="MyFitnessPal"&&<small>{zh?"共同任务仅为餐食热量估算":"Overlap: meal calorie estimates only"}</small>}{otherTools.length>0&&<details>
        <summary>{zh?"更多对应工具":"More related tools"}</summary>{otherTools.map(toolLink)}
       </details>}</td>
      </tr>;
     })}</tbody>
    </table>
   </div>
   <p role="status">{results.length ? (zh ? "匹配 "+results.length+" 条 · "+toolComparisons.length+" 条产品记录，已核验 "+toolComparisons.filter(row=>row.verifiedOn).length+" 条" : results.length+" matches · "+toolComparisons.filter(row=>row.verifiedOn).length+" of "+toolComparisons.length+" records verified") : (zh?"没有符合当前筛选的产品。":"No tools match these filters.")}</p>
   {results.length>12&&<button type="button" className={styles.outlineAction} aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?(zh?"收起":"Show fewer"):(zh?"查看全部匹配项目":"Show all matches")}</button>}
  </section>
  <section className={styles.commercialSection} id="cost-calculator" aria-labelledby="pass-calculator">
   <h2 id="pass-calculator">{zh?"一个工具包，还是分别购买？":"One tool pass or separate plans?"}</h2>
   <p>{zh?"ToolPass 一次付费，有效期内不限次使用 100+ 权益工具。分别购买的费用按所选套餐与账期计算。":"One payment unlocks unlimited manual use of 100+ included tools during the pass. Separate plans are calculated using their actual billing terms."}</p>
   <div className={styles.calculatorGrid}>
    <div>
     <label>{zh?"使用周期":"Usage period"} <select value={days} onChange={e=>setDays(Number(e.target.value))}>{ALL_TOOLS_PASS_CATALOG.map(offer=>
      <option key={offer.sku} value={offer.days}>{offer.days} {zh?"天":"days"}</option>)}</select></label>
     <fieldset className={styles.productChoices}>
      <legend>{zh?"按需求勾选要比较的产品":"Select products by task"}</legend>
      <label className={styles.productSearch}>
       <input type="search" aria-label={zh?"查找可估价产品":"Find products to estimate"} placeholder={zh?"查找更多可估价产品":"Search more products to estimate"} value={costQuery} onChange={event=>setCostQuery(event.target.value)}/>
      </label>
      {productSearch&&!matchingCosts.length&&<p className={styles.productSearch}>{zh?"没有找到可计算的产品。":"No products match this estimate search."}</p>}
      {productChoices.map(row=><label key={row.name}><input type="checkbox" checked={selected.includes(row.name)} onChange={()=>selectRow(row)}/><VendorMark name={row.name}/><span>{row.name}<small>{pick(row.tasks)}</small>{allowFree&&row.free&&<small>{pick(row.free)}</small>}</span></label>)}
     </fieldset>
     <label className={styles.checkLabel}><input type="checkbox" checked={allowFree} onChange={e=>setAllowFree(e.target.checked)}/>{zh?"可使用免费版的额度和功能":"Free tiers meet my limits and feature needs"}</label>
    </div>
    <div className={styles.quote} aria-live="polite">
     <strong>ToolPass · {days} {zh?"天":"days"}</strong>
     <p className={styles.quotePrice}>{currency} {money(pass.price*100,currency,locale)}</p>
     <p>{zh?"一次开通，覆盖权益内 100+ 实用工具。":"One purchase covers 100+ included tools."}</p>
     <ul className={styles.coverageIcons}>{Object.entries(comparisonCategories).map(([category,names])=><li key={category}><LingxiMiniIcon name={categoryIcons[category as ComparisonCategory]} size="nav"/>{pick(names)}</li>)}</ul>
     {quotes.length>0&&<ul className={styles.selectedPlans}>{quotes.map(quote=><li key={quote.row.name}><b>{quote.row.name}</b>
      {quote.options.length>0&&<select aria-label={quote.row.name+" "+(zh?"套餐":"plan")} value={chosenPlans[quote.row.name]||""} onChange={e=>setChosenPlans({...chosenPlans,[quote.row.name]:e.target.value})}>
       <option value="">{zh?"按周期匹配套餐":"Match the selected period"}</option>
       {quote.options.map(price=><option value={planKey(price)} key={planKey(price)}>{price.plan} · {money(price.minor,price.currency,locale)} / {pick(labels[price.cycle])} · {price.market}</option>)}
      </select>}
      {quote.price&&(["credits","one-time","hour"].includes(quote.price.cycle))&&(()=>{
       const price=quote.price,quantityKey=quote.row.name+":"+planKey(price);
       const isHour=price.cycle==="hour";
       const unit=zh?(isHour?"转录小时数":price.cycle==="credits"?"积分数":"购买份数"):
        (isHour?"Hours of transcription":price.cycle==="credits"?"Credits needed":"Quantity to purchase");
       return <label className={styles.quoteQuantity}>{quote.row.name} · {unit}
        <input type="number" min={isHour ? .01 : 1} max={isHour ? 100000 : 1000000} step={isHour?"any":1} value={quantities[quantityKey]??""}
         onChange={event=>{const value=event.target.value;setQuantities(previous=>({...previous,[quantityKey]:value}));}}/>
       </label>;
      })()}
      {quote.cost===undefined?(quote.row.prices?.every(price=>price.cycle==="annual")&&quote.row.prices.length
       ?(zh?" · 已核价的方案按年计费":" · Verified plan is billed annually")
       :(zh?" · 请填写用量再计算":" · Enter usage to calculate")):
       quote.currency?(" · "+quote.currency+" "+money(quote.cost,quote.currency,locale)):
        (zh?" · 免费方案":" · Free tier")}
      {quote.price?.terms&&<small>{pick(quote.price.terms)}</small>}
      {quote.price?.annualCommitment&&<small>{zh?"预算计入完整 12 个月合约":"Budget includes the full 12-month commitment"}</small>}
     </li>)}</ul>}
     {Array.from(totals,([iso,total])=><p key={iso}>{zh?"已核价小计":"Verified subtotal"} · {iso} <strong>{money(total,iso,locale)}</strong></p>)}
     <p>{zh?"参考价格以各方案的计费条件估算。功能、限额、税费和授权请核对官网。":"Estimates use each plan’s billing terms. Check official features, usage caps, taxes and licensing."}</p>
     <a className={styles.outlineAction} href="#pass-plans">{zh?"查看套餐":"See plans"}</a>
    </div>
   </div>
   <div className={styles.exchangeSummary}>
    <label>{zh?"示例汇率 · 1 USD = 人民币":"Example rate · CNY per USD"} <input type="number" min="0.0001" max="10000" step="any" value={usdRate} onChange={e=>setUsdRate(e.target.value)}/></label>
    {totals.has("EUR")&&<label>{zh?"1 EUR = 人民币":"CNY per EUR"} <input type="number" min="0.0001" max="10000" step="any" value={eurRate} onChange={e=>setEurRate(e.target.value)}/></label>}
    {referenceRmb!==null&&difference!==null&&<p aria-live="polite">
     {zh?"分别购买参考":"Separate purchase estimate"} <strong>{money(Math.round(referenceRmb),"CNY",locale)}</strong> · {zh?"同币种预算差额":"Budget difference in CNY"} <strong>{money(difference,"CNY",locale)}</strong>
    </p>}
    <small>{zh?"示例汇率可调整，非实时汇率。不同产品的功能、额度和服务深度可能不同。":"Adjust the example rates. They are not live rates. Features, quotas and service levels vary."}</small>
   </div>
  </section>
  <section className={styles.commercialSection} aria-labelledby="pass-directory">
   <h2 id="pass-directory">{zh?"100+ 工具权益清单":"100+ tool directory"}</h2>
   <p>{zh?"从现有工具目录直达工作区。各工具的输入规格和支持范围以实际工具页为准。":"Open live tools directly from the catalog. Each workspace shows its file requirements and availability."}</p>
   <input type="search" value={directory} placeholder={zh?"搜索工具名称":"Find a tool"} aria-label={zh?"搜索工具名称":"Find a tool"} onChange={e=>setDirectory(e.target.value)}/>
   <div className={styles.directory}>{Array.from(groups,([key,entries])=>{
    const matches=entries.filter(tool=>!directoryQuery||[tool.titleZh,tool.titleEn,tool.slug].some(value=>value.toLowerCase().includes(directoryQuery)));
    return matches.length>0&&<details key={key} open={directoryQuery?true:undefined}>
     <summary>{toolCategoryLabel(lang,key)} <span>{matches.length}</span></summary>
     <ul>{matches.map(tool=><li key={tool.href}><Link href={toolHref(tool.slug,lang)!} onClick={()=>trackToolEvent("pass_tool_clicked",tool.slug,{entry:"directory"})}>{toolName(tool.slug,lang)}</Link></li>)}</ul>
    </details>;
   })}</div>
   {directoryQuery && !tools.some(tool=>[tool.titleZh,tool.titleEn,tool.slug].some(value=>value.toLowerCase().includes(directoryQuery)))&&<p role="status">{zh?"没有匹配的工具。":"No matching tools."}</p>}
  </section>
  <section className={styles.commercialSection} aria-labelledby="pass-cases">
   <h2 id="pass-cases">{zh?"按真实任务试用":"Try a real task"}</h2>
   <div className={styles.cases}>{cases.map(sample=><article key={sample.title[1]}>
    <h3>{pick(sample.title)}</h3><p>{pick(sample.detail)}</p>
    <div>{sample.steps.map(slug=>{const href=toolHref(slug,lang);return href&&<Link key={slug} className={styles.outlineAction} href={href} onClick={()=>trackToolEvent("pass_tool_clicked",slug,{entry:"case"})}>{toolName(slug,lang)} →</Link>;})}</div>
   </article>)}</div>
  </section>
 </>;
}
