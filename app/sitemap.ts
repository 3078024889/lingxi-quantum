import type {MetadataRoute} from "next";
import {headers} from "next/headers";
import {buildSiteSitemap} from "@/lib/seo/sitemap-build";
import {seoSiteForRequest} from "@/lib/seo/siai-domain-policy";
import {languageAlternates,localePath,SEO_LOCALES,type SeoLocale} from "@/lib/seo/global-seo";
import {PRIMARY_SITE} from "@/lib/seo/site-domains";
import {publishedMarketplacePages} from "@/lib/sasi-marketplace/public-pages";
import {getPublishedSiaiRows} from "@/app/siai/catalog-data";
import {siaiLandingShouldIndex} from "@/lib/siai-seo-policy";

export default async function sitemap():Promise<MetadataRoute.Sitemap>{
  const h=await headers();
  const site=seoSiteForRequest(h.get("host"),h.get("x-forwarded-host"),h.get("x-lingxi-public-host"));
  const sitemap=buildSiteSitemap(site,siaiLandingShouldIndex());
  if(site!==PRIMARY_SITE)return sitemap;
  sitemap.push(...["/solutions","/siai/access"].map(path=>({url:site+path})));
  if(siaiLandingShouldIndex()){
    for(const row of getPublishedSiaiRows()){
      const path="/siai/product/"+encodeURIComponent(row.id);
      const languages=Object.fromEntries(Object.entries(languageAlternates(path)).map(([lang,url])=>[lang,site+url]));
      for(const locale of Object.keys(SEO_LOCALES) as SeoLocale[]){
        sitemap.push({url:site+localePath(locale,path),alternates:{languages}});
      }
    }
  }
  const products=await publishedMarketplacePages().catch(()=>[]);
  return sitemap.concat(products.map(({id})=>({url:PRIMARY_SITE+"/sasi/marketplace/"+id})));
}
