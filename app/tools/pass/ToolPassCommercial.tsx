"use client";

import Link from "next/link";
import {useState} from "react";
import LingxiMiniIcon, {type LingxiIconName} from "@/components/LingxiMiniIcon";
import {type LingxiLang} from "@/lib/lingxi-i18n";
import {toolCategoryLabel} from "@/lib/tools/hub-copy-v1470";
import {publicToolSurface} from "@/lib/tools/public-surface";
import {ALL_TOOLS_PASS_CATALOG} from "@/lib/tools/commerce/all-tools-pass";
import {comparisonCategories, toolComparisons, type ToolComparison} from "@/lib/tools/commerce/toolpass-comparisons";
import {trackToolEvent} from "@/lib/tools/analytics-client";
import styles from "./ToolPassPremium.module.css";

const tools = publicToolSurface();
const bySlug = new Map(tools.map(tool => [tool.slug,tool]));
const groups = new Map([...new Set(tools.map(tool => tool.category))].map(category => [category,tools.filter(tool => tool.category === category)]));
const labels = {
 free:["有免费方案","Has a free option"], monthly:["月付","Monthly"], annual:["年付或年度合约","Annual"],
 credits:["积分","Credits"], "one-time":["单次付费","One-off"], api:["API","API"],
 week:["7 天","7 days"], hour:["小时","hour"], metered:["按用量","Usage-based"], upgrade:["付费升级","Paid upgrade"],
 web:["浏览器","Browser"], desktop:["桌面","Desktop"], mobile:["移动端","Mobile"],
 local:["本地","On-device"], cloud:["云端","Cloud"],
} as const;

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
 const [expanded,setExpanded] = useState(false);
 const [days,setDays] = useState(30);
 const [selected,setSelected] = useState<string[]>([]);
 const [allowFree,setAllowFree] = useState(false);
 const [costQuery,setCostQuery] = useState("");
 const [usage,setUsage] = useState("");
 const [hours,setHours] = useState("");
 const [directory,setDirectory] = useState("");
 const search = query.trim().toLowerCase();
 const results = toolComparisons.filter(row =>
  (category === "all" || row.category === category) &&
  (billing === "all" || row.billing.some(value=>value===billing) || (billing === "paid" && row.billing.some(value=>value!=="free"))) &&
  (platform === "all" || row.platform.some(value=>value===platform)) &&
  (processing === "all" || row.processing?.some(value=>value===processing)) &&
  (!batch || row.batch === true) &&
  (market === "all" || row.prices?.some(price=>price.market===market)) &&
  (!search || [row.name,row.vendor,...row.tasks,...row.tools.map(slug=>toolName(slug,lang))].some(value=>value.toLowerCase().includes(search)))
 );
 const pass = ALL_TOOLS_PASS_CATALOG.find(offer => offer.days === days)!;
 const pricedRows = toolComparisons
  .filter(row=>row.prices?.length || row.billing.includes("free"))
  .sort((a,b)=>Number(Boolean(b.prices?.length))-Number(Boolean(a.prices?.length)));
 const productSearch = costQuery.trim().toLowerCase();
 const matchingCosts = productSearch
  ? pricedRows.filter(row=>[row.name,...row.tasks].some(term=>term.toLowerCase().includes(productSearch)))
  : pricedRows.slice(0,8);
 const productChoices = [...new Set([...matchingCosts,...pricedRows.filter(row=>selected.includes(row.name))])];
 const months = days === 365 ? 12 : Math.ceil(days / 30);
 const selectedRows = pricedRows.filter(row=>selected.includes(row.name));
 const quotes = selectedRows.map(row=>{
  if (row.billing.length === 1 && row.billing[0] === "free" || allowFree && row.billing.includes("free")) return {row,cost:0};
  const cycle = days === 7 ? "week" : days === 365 ? "annual" : "monthly";
  const price = row.prices?.find(item => item.cycle === cycle)
   ?? row.prices?.find(item => item.cycle === "monthly")
   ?? row.prices?.find(item => item.cycle === "hour" || item.cycle === "credits" && item.credits);
  if (!price) return {row};
  const units = Number(usage);
  if (price.cycle === "credits" && (!Number.isSafeInteger(units) || units <= 0 || units > 1000000)) return {row};
  const mediaHours = Number(hours);
  if (price.cycle === "hour" && (!Number.isFinite(mediaHours) || mediaHours <= 0 || mediaHours > 100000)) return {row};
  const cycles = price.cycle === "monthly" ? months : price.cycle === "credits" ? Math.ceil(units / price.credits!) : price.cycle === "hour" ? mediaHours : 1;
  return {row,cost:Math.round(price.minor*cycles),currency:price.currency,price,cycles};
 });
 const totals = new Map<string,number>();
 for (const quote of quotes) if (quote.currency && quote.cost !== undefined) totals.set(quote.currency,(totals.get(quote.currency) ?? 0)+quote.cost);
 const directoryQuery = directory.trim().toLowerCase();

 function selectRow(row:ToolComparison) {
  setSelected(current=>current.includes(row.name)?current.filter(name=>name!==row.name):[...current,row.name]);
 }

 return <>
  <section className={styles.commercialSection} id="price-comparison" aria-labelledby="pass-comparison">
   <h2 id="pass-comparison">{zh?"全球实用工具价格与功能对比":"Global tool pricing and features"}</h2>
   <p>{zh?"按实际任务比较。价格按原币种和付款周期展示，地区、税费及功能范围请核对官网。":"Compare by task. Prices retain their original currency and billing terms. Check regional availability, taxes and scope on each official site."}</p>
   <div className={styles.filters}>
    <div className={styles.chips} aria-label={zh?"工具类别":"Tool category"}>
     {[["all",zh?"全部类别":"All categories"],...Object.entries(comparisonCategories).map(([key,label])=>[key,pick(label)])].map(([key,label])=>
      <button key={key} type="button" aria-pressed={category===key} onClick={()=>{setCategory(key);setExpanded(false);}}>{label}</button>)}
    </div>
    <input type="search" aria-label={zh?"搜索品牌或功能":"Search brands or features"} placeholder={zh?"搜索品牌或功能":"Search brands or features"} value={query} onChange={e=>{setQuery(e.target.value);setExpanded(false);}}/>
   </div>
   <details className={styles.advancedFilters}>
    <summary>{zh?"更多筛选":"More filters"}</summary>
    <div className={styles.filters}>
     <label>{zh?"计费方式":"Billing"}<select value={billing} onChange={e=>setBilling(e.target.value)}>
      <option value="all">{zh?"全部":"All"}</option><option value="paid">{zh?"有付费方案":"Has a paid option"}</option>
      {(["free","monthly","annual","credits","one-time","metered","upgrade","api"] as const).map(key=><option key={key} value={key}>{pick(labels[key])}</option>)}
     </select></label>
     <label>{zh?"使用平台":"Platform"}<select value={platform} onChange={e=>setPlatform(e.target.value)}>
      <option value="all">{zh?"全部":"All"}</option>{(["web","desktop","mobile","api"] as const).map(key=><option key={key} value={key}>{pick(labels[key])}</option>)}
     </select></label>
     <label>{zh?"处理方式":"Processing"}<select value={processing} onChange={e=>setProcessing(e.target.value)}>
      <option value="all">{zh?"全部":"All"}</option>{(["local","cloud"] as const).map(key=><option key={key} value={key}>{pick(labels[key])}</option>)}
     </select></label>
     <label>{zh?"已核价地区":"Verified price market"}<select value={market} onChange={e=>setMarket(e.target.value)}>
      <option value="all">{zh?"全部":"All"}</option><option value="US">{zh?"美国":"United States"}</option><option value="EU">{zh?"欧元区参考":"Euro-area reference"}</option>
     </select></label>
     <label className={styles.checkLabel}><input type="checkbox" checked={batch} onChange={e=>setBatch(e.target.checked)}/>{zh?"已确认支持批量":"Confirmed batch support"}</label>
    </div>
   </details>
   <div className={styles.tableScroll} tabIndex={0} role="region" aria-labelledby="pass-comparison">
    <table className={styles.comparisonTable}>
     <thead><tr>{(zh?["品牌","主要任务","计费方式","官方价格与来源","灵犀场"]:["Brand","Main tasks","Billing","Official prices & sources","Lingxifield"]).map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
     <tbody>{results.slice(0,expanded?results.length:6).map(row=>{
      const slug = row.tools.find(item=>bySlug.has(item));
      const href = slug && toolHref(slug,lang);
      return <tr key={row.name}>
       <th scope="row">{row.name}</th><td>{pick(row.tasks)}{row.free&&<small>{pick(row.free)}</small>}</td>
       <td>{row.billing.map(key=>pick(labels[key])).join(" · ")}</td>
       <td>
        {row.prices?.map(price=><span className={styles.priceLine} key={price.plan+"-"+price.cycle}>{price.plan} · {price.currency} {money(price.minor,price.currency,locale)} / {pick(labels[price.cycle])} ({price.market}){price.terms&&<small>{pick(price.terms)}</small>}</span>)}
        {!row.prices?.length && row.billing.some(key=>key!=="free") && <span className={styles.priceLine}>{zh?"以官网结账页面为准":"See official checkout"}</span>}
        <a href={row.official} target="_blank" rel="noopener noreferrer">{zh?"官方资料":"Official source"}</a> <time dateTime={row.verifiedOn}>{row.verifiedOn}</time>
       </td>
       <td>{href&&slug&&<Link className={styles.outlineAction} href={href} onClick={()=>trackToolEvent("pass_tool_clicked",slug,{entry:"compare"})}>{zh?"立即体验":"Try the tool"}</Link>}</td>
      </tr>;
     })}</tbody>
    </table>
   </div>
   <p role="status">{results.length ? (zh ? "匹配 "+results.length+" 条 · 共 "+toolComparisons.length+" 条官网资料" : results.length+" matching entries out of "+toolComparisons.length) : (zh?"没有符合当前筛选的产品。":"No tools match these filters.")}</p>
   {results.length>6&&<button type="button" className={styles.outlineAction} aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?(zh?"收起":"Show fewer"):(zh?"查看全部匹配项目":"Show all matches")}</button>}
  </section>
  <section className={styles.commercialSection} id="cost-calculator" aria-labelledby="pass-calculator">
   <h2 id="pass-calculator">{zh?"全球工具使用成本计算器":"Tool cost calculator"}</h2>
   <p>{zh?"选择用得上的产品和周期。按购买所需的完整账期计算，跨币种费用分开显示。":"Select the products and period you need. Estimates use whole billing periods and keep currencies separate."}</p>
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
      {productChoices.map(row=><label key={row.name}><input type="checkbox" checked={selected.includes(row.name)} onChange={()=>selectRow(row)}/><span>{row.name}<small>{pick(row.tasks)}</small>{allowFree&&row.free&&<small>{pick(row.free)}</small>}</span></label>)}
     </fieldset>
     <label className={styles.checkLabel}><input type="checkbox" checked={allowFree} onChange={e=>setAllowFree(e.target.checked)}/>{zh?"可使用免费版的额度和功能":"Free tiers meet my limits and feature needs"}</label>
     {selectedRows.some(row=>row.prices?.some(price=>price.cycle==="credits"))&&
      <label>{zh?"需要的积分数":"Credits needed"} <input type="number" min={1} max={1000000} step={1} value={usage} onChange={e=>setUsage(e.target.value)}/></label>}
     {selectedRows.some(row=>row.prices?.some(price=>price.cycle==="hour"))&&
      <label>{zh?"需要转录的小时数":"Hours of transcription"} <input type="number" min={0.01} max={100000} step="any" value={hours} onChange={e=>setHours(e.target.value)}/></label>}
    </div>
    <div className={styles.quote} aria-live="polite">
     <strong>ToolPass · {days} {zh?"天":"days"}</strong>
     <p className={styles.quotePrice}>{currency} {money(pass.price*100,currency,locale)}</p>
     {quotes.length>0&&<ul>{quotes.map(quote=><li key={quote.row.name}><b>{quote.row.name}</b>
      {quote.cost===undefined?(quote.row.prices?.every(price=>price.cycle==="annual")&&quote.row.prices.length
       ?(zh?" · 已核价的方案按年计费":" · Verified plan is billed annually")
       :(zh?" · 需到官网确认":" · Check official pricing")):
       quote.currency?( " · "+quote.currency+" "+money(quote.cost,quote.currency,locale)+" · "+(quote.price?.cycle==="monthly"?(zh?quote.cycles+" 个账期":quote.cycles+" billing periods"):quote.price?.cycle==="credits"?(zh?quote.cycles+" 份积分包":quote.cycles+" credit packs"):quote.price?.terms?pick(quote.price.terms):pick(labels[quote.price!.cycle]))):
        (zh?" · 免费方案":" · Free tier")}
     </li>)}</ul>}
     {Array.from(totals,([iso,total])=><p key={iso}>{zh?"已核价小计":"Verified subtotal"} · {iso} <strong>{money(total,iso,locale)}</strong></p>)}
     <p>{zh?"参考价格以各方案的计费条件估算。功能、限额、税费和授权请核对官网。":"Estimates use each plan’s billing terms. Check official features, usage caps, taxes and licensing."}</p>
     <a className={styles.outlineAction} href="#pass-plans">{zh?"查看套餐":"See plans"}</a>
    </div>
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
