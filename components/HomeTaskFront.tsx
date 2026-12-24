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
 zh:"每个工具每天免费 1 次 · 多数工具在浏览器本地处理，文件不上传 · 用完开通工具包不限次",
 en:"1 free use per tool every day · Most tools run locally in your browser, files stay on your device · ToolPass removes the limit",
 ja:"各ツール毎日1回無料 · 多くのツールはブラウザ内で処理しファイルは送信されません · ToolPassで無制限",
 ko:"도구마다 하루 1회 무료 · 대부분 브라우저에서 로컬 처리, 파일 업로드 없음 · ToolPass로 무제한",
 fr:"1 usage gratuit par outil chaque jour · La plupart des outils traitent vos fichiers localement, sans envoi · ToolPass supprime la limite",
 de:"1 Gratis-Nutzung pro Tool täglich · Die meisten Tools arbeiten lokal im Browser, ohne Upload · ToolPass hebt das Limit auf",
 es:"1 uso gratis por herramienta al día · La mayoría procesa en tu navegador, sin subir archivos · ToolPass elimina el límite",
 pt:"1 uso grátis por ferramenta ao dia · A maioria processa no navegador, sem enviar arquivos · O ToolPass remove o limite",
 ar:"استخدام مجاني واحد لكل أداة يومياً · معظم الأدوات تعمل محلياً في المتصفح دون رفع الملفات · الباقة تلغي الحد"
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

const summaries = {
 zh:["处理文件与日常办公","选模型、比价格、算成本","购买与发布原创软件"],
 en:["Process files and everyday tasks","Compare models, prices and access","Buy and publish original software"],
 ja:["ファイル処理と日常の作業","モデル・料金・利用条件を比較","ソフトを購入・公開"],
 ko:["파일 처리 및 일상 업무","모델·가격·이용 조건 비교","소프트웨어 구매 및 출시"],
 fr:["Traiter vos fichiers au quotidien","Comparer modèles, tarifs et accès","Acheter et publier des logiciels"],
 de:["Dateien und Alltagsaufgaben bearbeiten","Modelle, Preise und Zugang vergleichen","Software kaufen und veröffentlichen"],
 es:["Procesa archivos y tareas cotidianas","Compara modelos, precios y acceso","Compra y publica software"],
 pt:["Processe arquivos e tarefas do dia a dia","Compare modelos, preços e acesso","Compre e publique software"],
 ar:["معالجة الملفات والمهام اليومية","مقارنة النماذج والأسعار والإتاحة","شراء البرامج ونشرها"]
} satisfies Record<SeoLocale,[string,string,string]>;

export function HomeTaskHeading({locale}:{locale:SeoLocale}) {
 const copy=homePositioning(locale);
 return <header className="home-intro">
  <h1 id="lx-home-hero-title">{titles[locale]}</h1>
  <p>{locale==="zh"?"灵犀场 · 全球智能服务与实用工具平台":copy.title}</p>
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
