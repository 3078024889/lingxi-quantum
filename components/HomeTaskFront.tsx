import Link from "next/link";
import AfternoonArtworkIcon,{type AfternoonIconKind} from "@/components/AfternoonArtworkIcon";
import LingxiMiniIcon from "@/components/LingxiMiniIcon";
import {getGlobalTool,localePath,toolTitle,toolDescription,type SeoLocale} from "@/lib/seo/global-seo";
import {HOME_TOOL_SHORTCUTS} from "@/lib/tools/core-workspaces";
import {homePositioning} from "./HomeProblemHub";

const titles: Record<SeoLocale,string> = {
 zh:"100+ 在线工具，每天免费试用。",
 en:"100+ online tools. Try free every day.",
 ja:"ツールを使う。AIを選ぶ。ソフトを探す。",
 ko:"도구를 쓰고, AI를 비교하고, 소프트웨어를 찾으세요.",
 fr:"Utilisez des outils. Comparez les IA. Trouvez des logiciels.",
 de:"Tools nutzen. KI vergleichen. Software finden.",
 es:"Usa herramientas. Compara IA. Encuentra software.",
 pt:"Use ferramentas. Compare IAs. Encontre software.",
 ar:"استخدم الأدوات، وقارن الذكاء الاصطناعي، واعثر على البرامج."
};
const freeRule: Record<SeoLocale,string> = {
 zh:"每个工具每日免费限额内可用 · 多数工具在浏览器本地处理，文件不上传 · 用完开通工具包不限次",
 en:"Free within the daily limit. Beyond that, get a ToolPass for unlimited use of 100+ tools during its validity — great value.title}</p>
   {locale==="zh"&&<p className="home-brand-function">PDF、图片、音视频、OCR、电子签名，一站处理日常文件。</p>}
  <small>{freeRule[locale]}</small>
  <small>{locale==="zh"?"另有全球 SIAI AI 排行榜 · SASI 软件市场（MT5 EA 与源码授权）":copy.subline}</small>
 </header>;
}

export function HomeTaskLinks({locale}:{locale:SeoLocale}) {
 const [online,ranking,market,popular]=sections[locale];
 const names=[`100+ ${online}`,ranking,market];
 return <>
  <div className="home-grid home-business">
   {destinations.map(([path,icon],index)=>{
    const href=index===2&&locale!=="zh"?"/sasi?lang="+locale:localePath(locale,path);
    const detail=locale==="zh"?["PDF、图片、音视频、OCR、电子签名与隐私工具。","模型能力、免费额度、付款方式、地区及商用授权。","MT5 EA、交易指标、成品软件、源码授权与交付。"][index]:null;
    return <article className="home-card" key={path}>
     <h2><AfternoonArtworkIcon kind={icon} className="home-business-icon"/>{names[index]}</h2>
     <p><strong>{summaries[locale][index]}</strong>{detail&&<small className="home-business-detail">{detail}</small>}</p>
     <Link data-testid={index===1?"home-global-siai-entry":undefined} className={index===0?"home-button home-primary":"home-button"} href={href}>
      {locale==="zh"?["立即使用工具","比较 AI 平台","浏览软件"][index]:summaries[locale][index]} →
     </Link>
    </article>;
   })}
  </div>
  <div className="home-section-head home-tool-heading"><h2>{popular}</h2><Link href={localePath(locale,"/tools")}>{locale==="zh"?"查看全部 100+ 工具":`100+ ${online}`} →</Link></div>
  <div className="home-grid home-four home-tools">
   {HOME_TOOL_SHORTCUTS.map(({slug,icon,zh,leadZh})=>{
    const tool=getGlobalTool(slug);
    if(!tool)return null;
    return <Link key={slug} className="home-card home-tool" href={"/tools/"+slug+(locale==="zh"?"":"?lang="+locale)}>
     <span className="home-tool-icon"><LingxiMiniIcon name={icon} size="nav"/></span>
     <span><strong>{locale==="zh"?zh:toolTitle(locale,tool)}</strong><small>{locale==="zh"?leadZh:toolDescription(locale,tool)}</small></span>
    </Link>;
   })}
  </div>
 </>;
}
