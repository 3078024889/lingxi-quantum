"use client";

import Link from "next/link";
import type {ReactNode} from "react";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import {SEO_LOCALES,localePath} from "@/lib/seo/global-seo";
import {toolCardLine,toolHubCopy} from "@/lib/tools/hub-copy-v1470";
import {toolTitle} from "@/lib/tools/card-i18n";
import {publicToolSurface} from "@/lib/tools/public-surface";
import {ToolUiLocaleProvider} from "./ToolUiText";
import ToolGlyph from "./ToolGlyph";
import PdfCompressWorkbench from "./PdfCompressWorkbench";
import {pdfWorkspaceCopy as ui} from "./pdf-workspace-copy";
import styles from "./PdfWorkspace.module.css";

const relatedSlugs=["pdf-workspace","pdf-editor","image-to-pdf","ocr"];
const related=publicToolSurface().filter(item=>relatedSlugs.includes(item.slug));
const otherLinks=[
 ["/tools/pdf-merge-split","PDF 合并与拆分","Merge or split PDFs"],
 ["/tools/pdf-to-jpg","PDF 转图片","PDF to images"],
 ["/tools/pdf-protect","PDF 加密","Protect a PDF"],
 ["/tools/split-pdf","拆分 PDF","Split PDF"],
 ["/tools/merge-pdf","合并 PDF","Merge PDF"]
] as const;

export default function PdfCompressionPage({slug="pdf-compress",guide}:{slug?:"pdf-compress"|"compress-pdf";guide?:ReactNode}){
 const {lang,t}=useLingxiLang();
 const locale=SEO_LOCALES[lang];
 const directory=localePath(lang,"/tools");
 const toolLink=(href:string)=>href+(lang==="zh"?"":"?lang="+lang);
 const text=(zh:string,en:string)=>lang==="zh"?zh:en;
 return <ToolUiLocaleProvider lang={lang}><main className={styles.page} data-pdf-workspace lang={locale.hreflang} dir={locale.dir}>
  <div className={styles.rail}>
   <nav className={styles.breadcrumb} aria-label={toolHubCopy(lang,"kicker")}>
    <Link href={localePath(lang,"/")}>{t("home")}</Link> / <Link href={directory}>{toolHubCopy(lang,"kicker")}</Link> / <span aria-current="page">{ui.title[lang]}</span>
   </nav>
   <header className={styles.header}>
    <div><h1>{ui.title[lang]}</h1><p>{ui.intro[lang]}</p></div>
    <Link className={styles.button} href={directory}>{toolHubCopy(lang,"kicker")} <span aria-hidden="true">→</span></Link>
   </header>

   <PdfCompressWorkbench slug={slug}/>

   <section className={styles.section} aria-labelledby="pdf-guide">
    <div className={styles.sectionHead}><h2 id="pdf-guide">{ui.how[lang]}</h2><a href="#pdf-compression">{ui.back[lang]}</a></div>
    <ol className={styles.steps}>{ui.steps.map((step,i)=><li className={styles.card} key={step.en}>
     <b aria-hidden="true">{String(i+1).padStart(2,"0")}</b>
     <div><h3>{step[lang]}</h3><p>{ui.stepBody[i][lang]}</p></div>
    </li>)}</ol>
   </section>

   <section className={styles.section} aria-labelledby="pdf-related">
    <h2 id="pdf-related">{ui.related[lang]}</h2>
    <div className={styles.tools}>
     {relatedSlugs.map(id=>{
      const item=related.find(tool=>tool.slug===id);
      if(!item)return null;
      return <Link className={styles.card+" "+styles.tool} key={id} href={toolLink(item.href)}>
       <ToolGlyph kind={item.kind} slug={id}/>
       <div><h3>{toolTitle(lang,id,lang==="zh"?item.titleZh:item.titleEn)}</h3><p>{toolCardLine(lang,id,item.kind,item.descZh,item.descEn)}</p></div>
       <span aria-hidden="true">→</span>
      </Link>;
     })}
    </div>
    <nav className={styles.linkRow} aria-label={ui.related[lang]}>
     {otherLinks.filter((_,i)=>slug==="compress-pdf"||i<3).map(([href,zh,en])=><Link href={toolLink(href)} key={href}>{text(zh,en)}</Link>)}
    </nav>
   </section>

   <section className={styles.section} aria-labelledby="pdf-faq">
    <h2 id="pdf-faq">{ui.faq[lang]}</h2>
    <div className={styles.faq}>
     <article className={styles.card}><h3>{ui.blurQ[lang]}</h3><p>{ui.blurA[lang]}</p></article>
     <article className={styles.card}><h3>{ui.searchQ[lang]}</h3><p>{ui.searchA[lang]}</p></article>
    </div>
   </section>
   <div className={styles.footerLinks}>
    <Link href={toolLink("/tools/pass")}>{ui.pass[lang]}</Link>
    <Link href="/account/orders">{text("订单与使用记录","Orders & usage")}</Link>
   </div>
   {guide&&<div className={styles.guideResources}>{guide}</div>}
  </div>
 </main></ToolUiLocaleProvider>;
}
