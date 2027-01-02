"use client";

import Link from "next/link";
import {useEffect,useMemo,useRef,useState} from "react";
import {coreToolSurface,coreToolIcon} from "@/lib/tools/core-workspaces";
import OriginalsCards from "./OriginalsCards";
import {ORIGINALS_TOOLS,ORIGINALS_VISIBLE,type OriginalsTool} from "@/lib/tools/originals/catalog";
import {originalsCopy} from "@/lib/tools/originals/copy";
import {publicToolSurface,type PublicToolSurfaceItem} from "@/lib/tools/public-surface";
import {isLingxiLang,useLingxiLang,type LingxiLang} from "@/lib/lingxi-i18n";
import {toolTitle} from "@/lib/tools/card-i18n";
import {toolCategoryLabel,toolHubCopy,toolCardLine} from "@/lib/tools/hub-copy-v1470";
import {TOOL_DISPLAY_CATEGORIES,toolDisplayCategories,type ToolDisplayCategory} from "@/lib/tools/display-taxonomy";
import {searchToolItems} from "@/lib/tools/search-intents-v44r2.mjs";
import {isAnonymousLocalTool,localFreeCopy} from "@/lib/tools/local-free-tools";
import {GLOBAL_TOOL_CATALOG,SEO_LOCALES,localePath,toolDescription} from "@/lib/seo/global-seo";
import RecentTools from "./RecentTools";
import ToolGlyph from "./ToolGlyph";
import styles from "./ToolsHubV11.module.css";

const copy=(zh:string,en:string,ja:string,ko:string,fr:string,de:string,es:string,pt:string,ar:string)=>({zh,en,ja,ko,fr,de,es,pt,ar});
const COPY={
 title:copy("100+ 在线实用工具","100+ online tools","100以上のオンラインツール","100+ 온라인 도구","Plus de 100 outils en ligne","Über 100 Online-Tools","Más de 100 herramientas en línea","Mais de 100 ferramentas online","أكثر من 100 أداة عبر الإنترنت"),
 common:copy("常用工作区","Everyday workspaces","よく使う作業スペース","자주 쓰는 작업 공간","Espaces de travail courants","Häufig genutzte Arbeitsbereiche","Espacios de trabajo habituales","Espaços de trabalho habituais","مساحات العمل الشائعة"),
 continue:copy("从实际需求出发，完成处理后可继续使用关联工具。","Start with a task and continue with related tools when your result is ready.","作業を選び、処理後は関連ツールへ進めます。","작업을 선택하고 처리 후 관련 도구를 이어서 사용하세요.","Choisissez une tâche, puis poursuivez avec les outils associés.","Wähle eine Aufgabe und arbeite mit passenden Tools weiter.","Elige una tarea y continúa con herramientas relacionadas.","Escolha uma tarefa e continue com ferramentas relacionadas.","اختر مهمة ثم تابع باستخدام الأدوات ذات الصلة."),
 more:copy("更多工具","More tools","その他のツール","도구 더 보기","Plus d’outils","Weitere Tools","Más herramientas","Mais ferramentas","المزيد من الأدوات"),
 reset:copy("查看常用工作区","Show everyday workspaces","よく使う作業スペースへ","자주 쓰는 작업 공간 보기","Voir les espaces courants","Häufige Arbeitsbereiche anzeigen","Ver espacios habituales","Ver espaços habituais","عرض مساحات العمل الشائعة"),
 results:copy("搜索结果","Search results","検索結果","검색 결과","Résultats","Suchergebnisse","Resultados de búsqueda","Resultados da pesquisa","نتائج البحث"),
 search:copy("搜索","Search","検索","검색","Rechercher","Suchen","Buscar","Pesquisar","بحث"),
 all:copy("全部工具","All tools","すべてのツール","모든 도구","Tous les outils","Alle Tools","Todas las herramientas","Todas as ferramentas","كل الأدوات"),
 embed:copy("免费嵌入网站","Embed on your site","サイトに埋め込む","사이트에 삽입","Intégrer au site","Auf Website einbetten","Integrar en web","Incorporar no site","تضمين في موقعك"),
 pass:copy("全场工具包","ToolPass","ツールパス","도구 이용권","Pass outils","ToolPass","Pase de herramientas","Passe de ferramentas","باقة الأدوات"),
 passTitle:copy("全场 100+ 实用工具畅用","Access 100+ practical tools","100以上の実用ツールを利用","100+ 실용 도구 이용","Accédez à plus de 100 outils","Über 100 praktische Tools nutzen","Accede a más de 100 herramientas","Aceda a mais de 100 ferramentas","استخدم أكثر من 100 أداة عملية"),
 passBody:copy("持续更新 · 多文件处理 · 双站账户通用","New tools, batch processing and one account across both sites","随時更新・複数ファイル処理・両サイト共通アカウント","지속 업데이트 · 여러 파일 처리 · 두 사이트 공용 계정","Nouveautés, traitement par lots et compte commun aux deux sites","Neue Tools, Stapelverarbeitung und ein Konto für beide Websites","Nuevas herramientas, procesamiento por lotes y una cuenta para ambos sitios","Novas ferramentas, processamento em lote e uma conta para ambos os sites","أدوات جديدة ومعالجة دفعات وحساب واحد للموقعين"),
 plans:copy("查看方案","View plans","プランを見る","요금제 보기","Voir les offres","Tarife ansehen","Ver planes","Ver planos","عرض الخطط"),
 wallet:copy("余额与充值","Balance & top-up","残高とチャージ","잔액 및 충전","Solde et recharge","Guthaben und Aufladen","Saldo y recarga","Saldo e carregamento","الرصيد والشحن"),
 help:copy("工具分类与帮助","Tool categories & help","ツール分類とヘルプ","도구 분류 및 도움말","Catégories et aide","Kategorien und Hilfe","Categorías y ayuda","Categorias e ajuda","فئات الأدوات والمساعدة"),
 browse:copy("查看分类内的工具","Browse tools in this category","カテゴリ内のツールを見る","이 분류의 도구 보기","Voir les outils de cette catégorie","Tools dieser Kategorie ansehen","Ver herramientas de esta categoría","Ver ferramentas nesta categoria","عرض أدوات هذه الفئة"),
 index:copy("浏览完整工具索引","Browse the complete tool index","全ツール索引を見る","전체 도구 색인 보기","Consulter l’index des outils","Vollständigen Toolindex ansehen","Ver el índice completo","Ver o índice completo","تصفح فهرس الأدوات الكامل"),
};
const guides=[
 {category:"pdf",label:copy("PDF 与文档","PDF & documents","PDF と文書","PDF 및 문서","PDF et documents","PDF und Dokumente","PDF y documentos","PDF e documentos","PDF والمستندات")},
 {category:"image",related:"recognition",relatedLabel:"OCR",label:copy("图片与 OCR","Images & OCR","画像とOCR","이미지 및 OCR","Images et OCR","Bilder und OCR","Imágenes y OCR","Imagens e OCR","الصور وOCR")},
 {category:"media",label:copy("视频 / 音频","Video & audio","動画と音声","영상 및 오디오","Vidéo et audio","Video und Audio","Vídeo y audio","Vídeo e áudio","الفيديو والصوت")},
 {category:"privacy",related:"file",label:copy("文件与隐私","Files & privacy","ファイルとプライバシー","파일 및 개인정보","Fichiers et confidentialité","Dateien und Datenschutz","Archivos y privacidad","Ficheiros e privacidade","الملفات والخصوصية")}
] as const;

type Search = Record<string,string|string[]|undefined>;
const catalog = publicToolSurface();
const featured = coreToolSurface(catalog);
const featuredHrefs = new Set(featured.map(tool=>tool.href));
const localized = GLOBAL_TOOL_CATALOG.filter(tool=>tool.slug!=="image-to-pdf-pro");
const originals = Object.keys(ORIGINALS_TOOLS) as OriginalsTool[];
const originalTasks:Record<OriginalsTool,string>={
 fusion:"工作流 合成器 配方 workflow recipe",
 "time-machine":"文件恢复 历史版本 快照 file recovery version snapshot",
 archaeology:"文件去重 重复文件 相似图片 find duplicates deduplication",
 inspector:"文件验收 交付检测 文件格式 检查文件 delivery check file validation",
 "universal-fit":"社媒尺寸 素材适配 批量尺寸 图片尺寸 social media sizes aspect ratio",
};

export default function ToolsHubV11({initialSearch={}}:{initialSearch?:Search}){
 const {lang,t}=useLingxiLang(isLingxiLang(initialSearch.lang)?initialSearch.lang:undefined);
 const labels=(key:keyof typeof COPY)=>COPY[key][lang];
 const initialCategory=TOOL_DISPLAY_CATEGORIES.find(id=>id===initialSearch.category)??"all";
 const [q,setQ]=useState(typeof initialSearch.q==="string"?initialSearch.q.slice(0,160):"");
 const [showAll,setShowAll]=useState(initialSearch.view==="all");
 const [category,setCategory]=useState<ToolDisplayCategory>(initialCategory);
 const [freeOnly,setFreeOnly]=useState(initialSearch.access==="local");
 const [ready,setReady]=useState(false);
 const searchRef=useRef<HTMLInputElement>(null);
 const resultRef=useRef<HTMLHeadingElement>(null);
 const access=localFreeCopy(lang);
 const directory=localePath(lang,"/tools");
 const home=localePath(lang,"/");
 useEffect(()=>{
  const shortcut=(event:KeyboardEvent)=>{
   if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="k"){
    event.preventDefault();
    searchRef.current?.focus();
   }
  };
  window.addEventListener("keydown",shortcut);
  try{
   const input=(sessionStorage.getItem("lx-global-search")||"").trim();
   if(input){
    setQ(value=>value||input.slice(0,160));
    sessionStorage.removeItem("lx-global-search");
   }
  }catch{}
  setReady(true);
  return()=>window.removeEventListener("keydown",shortcut);
 },[]);
 const expanded=showAll||Boolean(q.trim())||category!=="all"||freeOnly;
 const list=useMemo(()=>searchToolItems(
  (expanded?catalog:featured).filter(item=>!freeOnly||isAnonymousLocalTool(item)),q,category,
  (item:PublicToolSurfaceItem)=>toolDisplayCategories(item.slug),
  (item:PublicToolSurfaceItem)=>[lang==="zh"?item.titleZh:toolTitle(lang,item.slug,item.titleEn),toolCardLine(lang,item.slug,item.kind,item.descZh,item.descEn),toolCategoryLabel(lang,item.category)].join(" ")
 ) as PublicToolSurfaceItem[],[expanded,q,category,lang,freeOnly]);
 const originalMatches=useMemo(()=>{
  if(!ORIGINALS_VISIBLE||category!=="all"||freeOnly)return [];
  const words=q.normalize("NFKC").trim().toLowerCase().split(/\s+/).filter(Boolean);
  return originals.filter(tool=>{
   const entry=ORIGINALS_TOOLS[tool];
   const searchText=[tool,entry.zh,entry.en,entry.lead,entry.leadEn,
    originalsCopy(lang,entry.zh),originalsCopy(lang,entry.lead),originalTasks[tool],
    originalsCopy(lang,"灵犀场原创"),"灵犀场原创 lingxifield originals"].join(" ").normalize("NFKC").toLowerCase();
   return words.every(word=>searchText.includes(word));
  });
 },[q,category,lang,freeOnly]);
 const resultTitle=q.trim()?labels("results"):category!=="all"?toolCategoryLabel(lang,category):expanded?labels("all"):labels("common");
 const toolHref=(item:PublicToolSurfaceItem)=>lang==="zh"?item.href:item.href+"?lang="+lang;
 const guideHref=(kind:ToolDisplayCategory)=>directory+"?category="+kind+"#tool-results";
 function reset(){
  setQ("");
  setCategory("all");
  setFreeOnly(false);
  setShowAll(false);
 }

 return <main className={styles.hub} data-tools-directory lang={SEO_LOCALES[lang].hreflang} dir={SEO_LOCALES[lang].dir}>
  <div className={styles.rail}>
   <nav className={styles.breadcrumb} aria-label={toolHubCopy(lang,"kicker")}>
    <Link href={home}>{t("home")}</Link> / <span aria-current="page">{toolHubCopy(lang,"kicker")}</span>
   </nav>
   <header className={styles.heading}>
    <div><h1>{labels("title")}</h1><p>{lang==="zh"?toolHubCopy(lang,"subtitle"):SEO_LOCALES[lang].toolsDesc}</p></div>
    <Link className={styles.button} href="/tools/pass#pass-plans">{labels("pass")} <span aria-hidden="true">→</span></Link>
   </header>

   <section className={styles.searchPanel} aria-label={labels("search")}>
    <form className="lx11-tool-searchbox lx26-tools-search" action={directory} onSubmit={event=>{
     event.preventDefault();
     if(!list.length&&originalMatches.length)document.getElementById("originals-title")?.focus();
     else resultRef.current?.focus();
    }}>
     <input ref={searchRef} name="q" value={q} maxLength={160} onChange={event=>setQ(event.target.value)} placeholder={toolHubCopy(lang,"search")} aria-label={toolHubCopy(lang,"search")}/>
     {category!=="all"&&<input type="hidden" name="category" value={category}/>}
     {freeOnly&&<input type="hidden" name="access" value="local"/>}
     {showAll&&<input type="hidden" name="view" value="all"/>}
     <button className={styles.primary} type="submit">{labels("search")}</button>
    </form>
    <div className={styles.chips} role="group" aria-label={labels("help")}>
     {ORIGINALS_VISIBLE&&<Link href={directory+"#lingxifield-originals"} onClick={event=>{
      if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      if(!q.trim()&&category==="all"&&!freeOnly)return;
      event.preventDefault();
      reset();
      requestAnimationFrame(()=>document.getElementById("originals-title")?.focus());
     }}>{originalsCopy(lang,"灵犀场原创")}</Link>}
     {TOOL_DISPLAY_CATEGORIES.map(id=><button type="button" key={id} disabled={!ready} onClick={()=>setCategory(id)} aria-pressed={category===id}>{toolCategoryLabel(lang,id)}</button>)}
    </div>
    <div className={styles.filters}>
     <div className={styles.chips} role="group" aria-label={access[3]}>
      {[false,true].map(value=><button type="button" key={String(value)} disabled={!ready} aria-pressed={freeOnly===value} onClick={()=>setFreeOnly(value)}>{access[value?1:0]}</button>)}
     </div>
     <Link href="/partners">{labels("embed")} <span aria-hidden="true">↗</span></Link>
    </div>
   </section>

   {originalMatches.length>0&&<OriginalsCards lang={lang} tools={originalMatches}/>}
   <RecentTools/>

   <section id="tool-results" className={styles.results} aria-labelledby="tools-directory-heading">
    <div className={styles.sectionHead}>
     <div><h2 id="tools-directory-heading" ref={resultRef} tabIndex={-1}>{resultTitle}</h2><p aria-live="polite">{expanded?new Intl.NumberFormat(SEO_LOCALES[lang].hreflang).format(list.length+(q.trim()?originalMatches.length:0))+" · ":""}{labels("continue")}</p></div>
     {expanded?
      <button className={styles.button} type="button" disabled={!ready} onClick={reset}>{labels("reset")}</button>:
      <Link className={styles.button} href={directory+"?view=all#tool-results"} onClick={event=>{
       if(!ready||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
       event.preventDefault();
       setShowAll(true);
       resultRef.current?.focus();
      }}>{labels("more")} <span aria-hidden="true">→</span></Link>}
    </div>
    {list.length?<div className={styles.grid}>
     {list.map(item=>{
      const title=lang==="zh"?item.titleZh:toolTitle(lang,item.slug,item.titleEn);
      return <Link href={toolHref(item)} key={item.href} className={styles.card+" lx11-tool-card"} data-tool-slug={item.slug}>
       <span className={styles.icon}><ToolGlyph kind={item.kind} slug={coreToolIcon(item.slug)}/></span>
       <div className={styles.cardText}>
        <h3>{title}</h3><p>{toolCardLine(lang,item.slug,item.kind,item.descZh,item.descEn)}</p>
        {isAnonymousLocalTool(item)&&<small className={styles.badge}>{access[2]}</small>}
       </div>
       <span className={styles.arrow} aria-hidden="true">→</span>
      </Link>;
     })}
    </div>:originalMatches.length>0?null:<div className={styles.empty}><strong>{t("noTool")}</strong><p>{t("noToolLead")}</p>
     <div className={styles.suggestions}>
      {guides.map(guide=><Link key={guide.category} href={guideHref(guide.category)}>{guide.label[lang]}</Link>)}
     </div>
    </div>}
   </section>

   <section className={styles.band} aria-labelledby="directory-pass">
    <h2 id="directory-pass">ToolPass{lang==="zh"?" 工具包":""}</h2>
    <div className={styles.pass}>
     <div><h3>{labels("passTitle")}</h3><p>{labels("passBody")}</p></div>
     <div className={styles.actions}>
      <Link className={styles.button} href="/tools/pass#pass-plans">{labels("plans")}</Link>
      <Link className={styles.darkButton} href="/ai-wallet#wallet-topup">{labels("wallet")}</Link>
     </div>
    </div>
   </section>

   <section className={styles.band} aria-labelledby="directory-help">
    <h2 id="directory-help">{labels("help")}</h2>
    <div className={styles.grid}>
     {guides.map(guide=><article className={styles.guide} key={guide.category}>
      <Link href={guideHref(guide.category)}><h3>{guide.label[lang]}</h3><p>{labels("browse")}</p></Link>
      {"related" in guide&&<Link className={styles.related} href={guideHref(guide.related)}>
       {"relatedLabel" in guide?guide.relatedLabel:toolCategoryLabel(lang,guide.related)} <span aria-hidden="true">→</span>
      </Link>}
     </article>)}
    </div>
    <details className={styles.index}>
     <summary>{labels("index")}</summary>
     <ul className={styles.grid}>
      {lang==="zh"?
       catalog.filter(item=>!featuredHrefs.has(item.href)||expanded).map(item=><li key={item.href}><Link href={item.href}>{item.titleZh}</Link></li>):
       localized.map(item=><li key={item.slug}><Link href={localePath(lang,"/tools/"+item.slug)}>{toolTitle(lang,item.slug,item.en)}</Link><p>{toolDescription(lang,item)}</p></li>)}
     </ul>
    </details>
   </section>
  </div>
 </main>;
}
