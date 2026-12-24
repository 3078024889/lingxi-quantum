import {CHINA_HOST,CHINA_SITE,PRIMARY_HOST,PRIMARY_SITE} from "./site-domains";
import {languageAlternates,localePath,SEO_LOCALES,type SeoLocale} from "./global-seo";

/** Only known production hosts can select an SEO origin. Never echo arbitrary Host headers. */
function knownHost(value:string|null|undefined):string|null {
  const host=(value||"").split(",")[0].trim().toLowerCase().split(":")[0].replace(/^www\./,"");
  return host===CHINA_HOST||host===PRIMARY_HOST?host:null;
}
export function seoSiteForRequest(host:string|null|undefined,forwardedHost?:string|null,publicHost?:string|null):string {
  // On Vercel, the internal Host can be normalized to the primary origin while
  // X-Forwarded-Host retains the verified public .cn domain used by the visitor.
  // Both inputs are allowlisted: never echo an arbitrary incoming hostname.
  // ECS overwrites this SEO-only marker; Vercel rewrites X-Forwarded-Host.
  // This selects public metadata only, never authentication or redirects.
  const regional=publicHost&&/^(?:www\.)?lingxifield\.(?:cn|com)$/i.test(publicHost)?knownHost(publicHost):null;
  const trusted=regional||knownHost(forwardedHost)||knownHost(host);
  return trusted===CHINA_HOST?CHINA_SITE:PRIMARY_SITE;
}
/** Resolve the SEO origin from the build's explicit public URL, using the same host allowlist. */
export function seoSiteForBuild(publicSiteUrl?:string):string {
  if(!publicSiteUrl)return PRIMARY_SITE;
  try { return seoSiteForRequest(null,null,new URL(publicSiteUrl).host); }
  catch { return PRIMARY_SITE; }
}
/**
 * Dual-site hreflang: zh-CN is the China site (.cn), zh and every other
 * locale stay on the international site (.com), x-default is .com.
 * Both hosts are independently indexable; each page self-canonicalizes
 * on the host that serves it (see canonicalUrlForSite).
 */
export function dualSiteLanguageAlternates(path:string):Record<string,string> {
  const urls:Record<string,string>={};
  for(const locale of Object.keys(SEO_LOCALES) as SeoLocale[]){
    urls[SEO_LOCALES[locale].hreflang]=PRIMARY_SITE+localePath(locale,path);
  }
  urls["zh"]=PRIMARY_SITE+path;
  urls["zh-CN"]=CHINA_SITE+path;
  urls["x-default"]=PRIMARY_SITE+path;
  return urls;
}
/** Absolute self-canonical for a page served by `site`; non-zh locales only exist on .com. */
export function canonicalUrlForSite(site:string,locale:SeoLocale,path:string):string {
  return locale==="zh"&&site===CHINA_SITE?CHINA_SITE+path:PRIMARY_SITE+localePath(locale,path);
}
export function siaiLanguageAlternates():Record<string,string> {
  return dualSiteLanguageAlternates("/siai");
}
export function homeLanguageAlternates():Record<string,string> {
  return dualSiteLanguageAlternates("/");
}
