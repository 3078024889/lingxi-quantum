import type {OriginalsTool} from "@/lib/tools/originals/catalog";
import {SEO_LOCALES,type SeoLocale} from "./global-seo";
import {PRIMARY_SITE} from "./site-domains";

export function originalsCanonical(tool:OriginalsTool,locale:SeoLocale="zh"){
 return `${PRIMARY_SITE}/tools/originals/${tool}${locale==="zh"?"":"?lang="+locale}`;
}

export function originalsLanguageUrls(tool:OriginalsTool){
 const languages=Object.fromEntries((Object.keys(SEO_LOCALES) as SeoLocale[]).map(locale=>[
   SEO_LOCALES[locale].hreflang,originalsCanonical(tool,locale)
 ]));
 return {...languages,"x-default":originalsCanonical(tool)};
}
