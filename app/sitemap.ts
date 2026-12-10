import type {MetadataRoute} from "next";
import {headers} from "next/headers";
import {buildSiteSitemap} from "@/lib/seo/sitemap-build";
import {seoSiteForRequest} from "@/lib/seo/siai-domain-policy";
import {PRIMARY_SITE} from "@/lib/seo/site-domains";
import {publishedMarketplacePages} from "@/lib/sasi-marketplace/public-pages";
import {siaiLandingShouldIndex} from "@/lib/siai-seo-policy";

export default async function sitemap():Promise<MetadataRoute.Sitemap>{
  const h=await headers();
  const site=seoSiteForRequest(h.get("host"),h.get("x-forwarded-host"),h.get("x-lingxi-public-host"));
  const sitemap=buildSiteSitemap(site,siaiLandingShouldIndex());
  if(site!==PRIMARY_SITE)return sitemap;
  const products=await publishedMarketplacePages().catch(()=>[]);
  return sitemap.concat(products.map(({id})=>({url:PRIMARY_SITE+"/sasi/marketplace/"+id})));
}
