import Link from "next/link";
import AfternoonArtworkIcon,{type AfternoonIconKind} from "@/components/AfternoonArtworkIcon";
import LingxiMiniIcon,{type LingxiIconName} from "@/components/LingxiMiniIcon";
import {getGlobalTool,localePath,toolTitle,toolDescription,type SeoLocale} from "@/lib/seo/global-seo";
import styles from "./HomeTaskFront.module.css";

const tools: ReadonlyArray<[string,LingxiIconName]> = [
 ["pdf-compress","pdf"],["pdf-merge-split","folder"],["image-to-pdf-pro","image"],["ocr","ocr"],
 ["e-sign-pdf","document"],["image-workspace","compress"],["pdf-pages","pdf"],["audio-transcription","audio"]
];

const titles: Record<SeoLocale,string> = {
 zh:"用工具，选 AI，找软件。",
 en:"Use tools. Compare AI. Find software.",
 ja:"ツールを使う。AIを選ぶ。ソフトを探す。",
 ko:"도구를 쓰고, AI를 비교하고, 소프트웨어를 찾으세요.",
 fr:"Utilisez des outils. Comparez les IA. Trouvez des logiciels.",
 de:"Tools nutzen. KI vergleichen. Software finden.",
 es:"Usa herramientas. Compara IA. Encuentra software.",
 pt:"Use ferramentas. Compare IAs. Encontre software.",
 ar:"استخدم الأدوات، وقارن الذكاء الاصطناعي، واعثر على البرامج."
};
const sections: Record<SeoLocale,[string,string,string,string]> = {
 zh:["在线实用工具","全球百强 AI 排行榜","SASI 智能软件市场","常用工具"],
 en:["Online tools","Global Top 100 AI Ranking","SASI Software Marketplace","Popular tools"],
 ja:["オンラインツール","世界AIトップ100","SASI ソフトウェア市場","人気のツール"],
 ko:["온라인 도구","글로벌 AI 100 순위","SASI 소프트웨어 마켓","인기 도구"],
 fr:["Outils en ligne","Top 100 mondial des IA","Marché logiciel SASI","Outils populaires"],
 de:["Online-Tools","Globale KI-Top-100","SASI-Softwaremarktplatz","Beliebte Tools"],
 es:["Herramientas en línea","Top 100 mundial de IA","Mercado de software SASI","Herramientas populares"],
 pt:["Ferramentas online","Top 100 global de IA","Mercado de software SASI","Ferramentas populares"],
 ar:["أدوات عبر الإنترنت","أفضل 100 خدمة ذكاء اصطناعي عالميًا","سوق برامج SASI","أدوات شائعة"]
};
const destinations: ReadonlyArray<[string,AfternoonIconKind]> = [
 ["/tools","tools"],["/siai","chart"],["/sasi","layers"]
];

export function HomeTaskHeading({locale}:{locale:SeoLocale}) {
 const [online,ranking,market]=sections[locale];
 return <header className={styles.heading}>
  <h1 id="lx-home-hero-title">{titles[locale]}</h1>
  <p>100+ {online} · {ranking} · {market}</p>
 </header>;
}

export function HomeTaskLinks({locale}:{locale:SeoLocale}) {
 const names=sections[locale];
 return <div className={styles.links}>
  <div className={styles.destinations}>
   {destinations.map(([path,icon],index)=>
    <Link key={path} className={styles.destination} href={index===2&&locale!=="zh"?"/sasi?lang="+locale:localePath(locale,path)}>
     <AfternoonArtworkIcon kind={icon} className={styles.destinationArt}/>
     <span className={styles.destinationCopy}><strong>{names[index]}</strong>
      {locale==="zh"&&<small>{["压缩、转换、识别与编辑文件","比较官方价格、额度、地区和商用条件","查看在售软件、授权和文件交付"][index]}</small>}
     </span><span aria-hidden="true">→</span>
    </Link>
   )}
  </div>
  <h2>{names[3]}</h2>
  <div className={styles.tools}>
   {tools.map(([slug,icon])=>{
    const tool=getGlobalTool(slug);
    if(!tool)return null;
    return <Link key={slug} className={styles.tool} href={"/tools/"+slug+(locale==="zh"?"":"?lang="+locale)}>
     <LingxiMiniIcon name={icon}/>
     <span><strong>{toolTitle(locale,tool)}</strong><small>{toolDescription(locale,tool)}</small></span>
     <span aria-hidden="true">→</span>
    </Link>;
   })}
  </div>
  <div className={styles.shortcuts}>
   <Link href="/tools/pass"><LingxiMiniIcon name="orders" size="nav"/>{locale==="zh"?"工具包":"ToolPass"}<span aria-hidden="true">→</span></Link>
   <Link href="/ai-wallet"><LingxiMiniIcon name="wallet" size="nav"/>{locale==="zh"?"余额与充值":"Balance & top-up"}<span aria-hidden="true">→</span></Link>
  </div>
 </div>;
}
