import type {MetadataRoute} from "next";
import {headers} from "next/headers";
import {buildSiteSitemap} from "@/lib/seo/sitemap-build";
import {dualSiteLanguageAlternates,seoSiteForRequest} from "@/lib/seo/siai-domain-policy";
import {localePath,SEO_LOCALES,type SeoLocale} from "@/lib/seo/global-seo";
import {CHINA_SITE,PRIMARY_SITE} from "@/lib/seo/site-domains";
import {publishedMarketplacePages} from "@/lib/sasi-marketplace/public-pages";
import {getPublishedSiaiRows} from "@/app/siai/catalog-data";
import {siaiLandingShouldIndex} from "@/lib/siai-seo-policy";

export default async function sitemap():Promise<MetadataRoute.Sitemap>{
  const h=await headers();
  const site=seoSiteForRequest(h.get("host"),h.get("x-forwarded-host"),h.get("x-lingxi-public-host"));
  const sitemap=buildSiteSitemap(site,siaiLandingShouldIndex());
  if(site===CHINA_SITE){
    // China sitemap mirrors the public catalog in zh-CN only; other locales
    // stay on .com and are cross-linked through hreflang alternates.
    if(siaiLandingShouldIndex()){
      for(const row of getPublishedSiaiRows()){
        const path="/siai/product/"+encodeURIComponent(row.id);
        sitemap.push({url:CHINA_SITE+path,alternates:{languages:dualSiteLanguageAlternates(path)},changeFrequency:"weekly",priority:0.6});
      }
    }
    const chinaProducts=await publishedMarketplacePages().catch(()=>[]);
    return sitemap.concat(chinaProducts.map(({id})=>({url:CHINA_SITE+"/sasi/marketplace/"+id,alternates:{languages:dualSiteLanguageAlternates("/sasi/marketplace/"+id)}})));
  }

  if(siaiLandingShouldIndex()){
    for(const row of getPublishedSiaiRows()){
      const path="/siai/product/"+encodeURIComponent(row.id);
      const languages=dualSiteLanguageAlternates(path);
      for(const locale of Object.keys(SEO_LOCALES) as SeoLocale[]){
        sitemap.push({url:site+localePath(locale,path),alternates:{languages}});
      }
    }
  }
  const products=await publishedMarketplacePages().catch(()=>[]);
  return sitemap.concat(products.map(({id})=>({url:PRIMARY_SITE+"/sasi/marketplace/"+id,alternates:{languages:dualSiteLanguageAlternates("/sasi/marketplace/"+id)}})));
}
