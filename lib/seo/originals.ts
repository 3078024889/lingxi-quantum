import {ORIGINALS_PUBLISHED,ORIGINALS_TOOLS,type OriginalsTool} from "@/lib/tools/originals/catalog";
import {originalsCopy} from "@/lib/tools/originals/copy";
import {SEO_LOCALES,type SeoLocale} from "./global-seo";
import {CHINA_SITE,PRIMARY_SITE} from "./site-domains";

export function originalsCanonical(tool:OriginalsTool,locale:SeoLocale="zh"){
 const origin=locale==="zh"?CHINA_SITE:PRIMARY_SITE;
 return `${origin}/tools/originals/${tool}${locale==="zh"?"":"?lang="+locale}`;
}

export function originalsLanguageUrls(tool:OriginalsTool){
 const languages=Object.fromEntries((Object.keys(SEO_LOCALES) as SeoLocale[]).map(locale=>[
   SEO_LOCALES[locale].hreflang,originalsCanonical(tool,locale)
 ]));
 return {...languages,"x-default":originalsCanonical(tool,"en")};
}

export function originalsSeoEntries(site:string){
 if(!ORIGINALS_PUBLISHED)return [];
 return (Object.keys(ORIGINALS_TOOLS) as OriginalsTool[]).flatMap(tool=>{
  const alternates={languages:originalsLanguageUrls(tool)};
  return (Object.keys(SEO_LOCALES) as SeoLocale[])
   .filter(locale=>(locale==="zh"?CHINA_SITE:PRIMARY_SITE)===site)
   .map(locale=>({url:originalsCanonical(tool,locale),alternates}));
 });
}

export function originalsDiscoveryLines(){
 if(!ORIGINALS_PUBLISHED)return [];
 return [
  "",
  "## Lingxifield Originals",
  "Files are processed on the device. Tools support up to 40 files per task and 48 MiB per file, subject to the selected operation. Sign in for the daily free use or use an active ToolPass.",
  ...(Object.keys(ORIGINALS_TOOLS) as OriginalsTool[]).map(tool=>{
   const entry=ORIGINALS_TOOLS[tool];
   return `- [${originalsCopy("en",entry.zh)}](${originalsCanonical(tool,"en")}): ${originalsCopy("en",entry.lead)} [${entry.zh}](${originalsCanonical(tool)}).`;
  }),
 ];
}
