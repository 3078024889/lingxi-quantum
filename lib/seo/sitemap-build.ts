import type {MetadataRoute} from "next";
import {GLOBAL_TOOL_CATALOG,SEO_LOCALES,SEO_TOPICS,localePath,type SeoLocale} from "./global-seo";
import {CHINA_SITE,PRIMARY_SITE} from "./site-domains";
import {dualSiteLanguageAlternates,homeLanguageAlternates,siaiLanguageAlternates} from "./siai-domain-policy";

/**
 * Dual-site sitemaps: .cn is the Chinese site (zh-CN, indexable by Baidu and
 * other domestic engines), .com is the international site (zh + 8 locales,
 * indexable by Google/Bing and AI search). Both list their full public
 * surface from the same catalog; hreflang alternates cross-link the hosts
 * (zh-CN -> .cn, everything else -> .com) and each host self-canonicalizes.
 */
const CORE_PATHS=["/products","/tools","/discoveries","/solutions","/siai/access","/siai/cost-calculator"];
const TAIL_PATHS=["/tools/pass","/sasi","/sasi/delivery","/about","/privacy","/terms","/refunds","/legal/sasi","/release","/announcements","/partners"];
function toolPaths():string[] {
  return GLOBAL_TOOL_CATALOG.filter(t=>t.slug!=="image-to-pdf-pro").map(t=>"/tools/"+t.slug);
}
export function buildSiteSitemap(site:string,siaiIndexable:boolean):MetadataRoute.Sitemap {
  if(site===CHINA_SITE){
    const rows:MetadataRoute.Sitemap=[
      {url:CHINA_SITE+"/",alternates:{languages:homeLanguageAlternates()},changeFrequency:"daily",priority:1},
    ];
    for(const path of CORE_PATHS)
      rows.push({url:CHINA_SITE+path,alternates:{languages:dualSiteLanguageAlternates(path)},changeFrequency:"weekly",priority:0.9});
    if(siaiIndexable){
      rows.push({url:CHINA_SITE+"/siai",alternates:{languages:siaiLanguageAlternates()},changeFrequency:"daily",priority:0.9});
      rows.push({url:CHINA_SITE+"/siai/spend-diagnostic",alternates:{languages:dualSiteLanguageAlternates("/siai/spend-diagnostic")},changeFrequency:"weekly",priority:0.8});
    }
    for(const path of toolPaths())
      rows.push({url:CHINA_SITE+path,alternates:{languages:dualSiteLanguageAlternates(path)},changeFrequency:"weekly",priority:0.8});
    for(const topic of Object.keys(SEO_TOPICS)){
      const path="/discover/"+topic;
      rows.push({url:CHINA_SITE+path,alternates:{languages:dualSiteLanguageAlternates(path)},changeFrequency:"weekly",priority:0.6});
    }
    // Only pages responding with their own public content belong in the XML sitemap.
    for(const path of TAIL_PATHS)
      rows.push({url:CHINA_SITE+path,alternates:{languages:dualSiteLanguageAlternates(path)},changeFrequency:"monthly",priority:0.5});
    return rows;
  }
  const paths=["/",...CORE_PATHS,...toolPaths(),...Object.keys(SEO_TOPICS).map(topic=>"/discover/"+topic)];
  const rows:MetadataRoute.Sitemap=[];
  for(const path of paths){
    const languages=dualSiteLanguageAlternates(path);
    for(const locale of Object.keys(SEO_LOCALES) as SeoLocale[])
      rows.push({url:PRIMARY_SITE+localePath(locale,path),alternates:{languages}});
  }
  if(siaiIndexable){
    const languages=siaiLanguageAlternates();
    for(const locale of Object.keys(SEO_LOCALES) as SeoLocale[])
      rows.push({url:PRIMARY_SITE+localePath(locale,"/siai"),alternates:{languages},changeFrequency:"daily",priority:0.9});
    const diagnosticLanguages=dualSiteLanguageAlternates("/siai/spend-diagnostic");
    for(const locale of Object.keys(SEO_LOCALES) as SeoLocale[])
      rows.push({url:PRIMARY_SITE+localePath(locale,"/siai/spend-diagnostic"),alternates:{languages:diagnosticLanguages},changeFrequency:"weekly",priority:0.8});
  }
  // Only pages responding with their own public content belong in the XML sitemap.
  // Retired SASI creation routes and the old marketplace root redirect; only canonical public pages are listed.
  for(const path of TAIL_PATHS)
    rows.push({url:PRIMARY_SITE+path,alternates:{languages:dualSiteLanguageAlternates(path)}});
  return rows;
}
