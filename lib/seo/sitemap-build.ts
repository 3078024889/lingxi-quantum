import type {MetadataRoute} from "next";
import {GLOBAL_TOOL_CATALOG,SEO_LOCALES,SEO_TOPICS,localePath,languageAlternates,type SeoLocale} from "./global-seo";
import {CHINA_SITE,PRIMARY_SITE} from "./site-domains";
import {homeLanguageAlternates,siaiLanguageAlternates} from "./siai-domain-policy";
import {ORIGINALS_PUBLISHED,ORIGINALS_TOOLS,type OriginalsTool} from "../tools/originals/catalog";
import {originalsCanonical,originalsLanguageUrls} from "./originals";

/**
 * Keep two independently verified sitemap hosts consistent with their canonical signals.
 * The Chinese homepage and regional SIAI directory are regional entries.
 * Mirrored tool and guide paths use their international canonical URLs.
 */
export function buildSiteSitemap(site:string,siaiIndexable:boolean):MetadataRoute.Sitemap {
  if(site===CHINA_SITE){
    const home={url:CHINA_SITE+"/",alternates:{languages:homeLanguageAlternates()}};
    return siaiIndexable?[home,{
      url:CHINA_SITE+"/siai",
      alternates:{languages:siaiLanguageAlternates()},
      changeFrequency:"daily",
      priority:0.9
    }]:[home];
  }
  const paths=["/","/products","/tools","/discoveries","/solutions","/siai/access","/siai/cost-calculator",...GLOBAL_TOOL_CATALOG.filter(t=>t.slug!=="image-to-pdf-pro").map(t=>"/tools/"+t.slug),...Object.keys(SEO_TOPICS).map(topic=>"/discover/"+topic)];
  const rows:MetadataRoute.Sitemap=[];
  for(const path of paths){
    const languages=path==="/"?homeLanguageAlternates():Object.fromEntries(Object.entries(languageAlternates(path)).map(([lang,url])=>[lang,PRIMARY_SITE+url]));
    for(const locale of Object.keys(SEO_LOCALES) as SeoLocale[])
      rows.push({url:PRIMARY_SITE+localePath(locale,path),alternates:{languages}});
  }
  if(siaiIndexable){
    const languages=siaiLanguageAlternates();
    for(const locale of Object.keys(SEO_LOCALES) as SeoLocale[])
      rows.push({url:PRIMARY_SITE+localePath(locale,"/siai"),alternates:{languages},changeFrequency:"daily",priority:0.9});
    const diagnosticLanguages=Object.fromEntries((Object.keys(SEO_LOCALES) as SeoLocale[]).map(locale=>[SEO_LOCALES[locale].hreflang,PRIMARY_SITE+localePath(locale,"/siai/spend-diagnostic")]));
    for(const locale of Object.keys(SEO_LOCALES) as SeoLocale[])
      rows.push({url:PRIMARY_SITE+localePath(locale,"/siai/spend-diagnostic"),alternates:{languages:diagnosticLanguages},changeFrequency:"weekly",priority:0.8});
  }
  // Only pages responding with their own public content belong in the XML sitemap.
  // Retired SASI creation routes and the old marketplace root redirect; only canonical public pages are listed.
  if(ORIGINALS_PUBLISHED){
    for(const tool of Object.keys(ORIGINALS_TOOLS) as OriginalsTool[]){
      const alternates={languages:originalsLanguageUrls(tool)};
      for(const locale of Object.keys(SEO_LOCALES) as SeoLocale[])rows.push({url:originalsCanonical(tool,locale),alternates});
    }
  }
  for(const path of ["/tools/pass","/sasi","/sasi/delivery","/about","/privacy","/terms","/refunds","/legal/sasi","/release","/announcements","/partners"])
    rows.push({url:PRIMARY_SITE+path});
  return rows;
}
