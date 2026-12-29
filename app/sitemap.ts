import type {MetadataRoute} from "next";
import {headers} from "next/headers";
import {buildSiteSitemap} from "@/lib/seo/sitemap-build";
import {seoSiteForRequest} from "@/lib/seo/siai-domain-policy";
import {languageAlternates,localePath,SEO_LOCALES,type SeoLocale} from "@/lib/seo/global-seo";
import {CHINA_SITE,PRIMARY_SITE} from "@/lib/seo/site-domains";
import {publishedMarketplacePages} from "@/lib/sasi-marketplace/public-pages";
import {getPublishedSiaiRows} from "@/app/siai/catalog-data";
import {siaiLandingShouldIndex} from "@/lib/siai-seo-policy";
import {vendorKey} from "@/lib/siai/directory-v3";

export default async function sitemap():Promise<MetadataRoute.Sitemap>{
  const h=await headers();
  const site=seoSiteForRequest(h.get("host"),h.get("x-forwarded-host"),h.get("x-lingxi-public-host"));
  const sitemap=buildSiteSitemap(site,siaiLandingShouldIndex());
  if(siaiLandingShouldIndex()){
    const rows=getPublishedSiaiRows();
    for(const section of ["tasks","value","methodology"])sitemap.push({url:site+"/siai/"+section});
    for(const id of new Set(rows.filter(row=>row.companySource).map(vendorKey)))sitemap.push({url:site+"/siai/vendors/"+id});
    for(const row of rows){
      const path="/siai/product/"+encodeURIComponent(row.id);
      const languages={...Object.fromEntries(Object.entries(languageAlternates(path)).map(([lang,url])=>[lang,PRIMARY_SITE+url])),"zh-CN":CHINA_SITE+path,zh:PRIMARY_SITE+path};
      const locales:SeoLocale[]=site===PRIMARY_SITE?Object.keys(SEO_LOCALES) as SeoLocale[]:["zh"];
      for(const locale of locales){
        sitemap.push({url:site+localePath(locale,path),alternates:{languages}});
      }
    }
  }
  if(site!==PRIMARY_SITE)return sitemap;
  const products=await publishedMarketplacePages().catch(()=>[]);
  return sitemap.concat(products.map(({id})=>({url:PRIMARY_SITE+"/sasi/marketplace/"+id})));
}
