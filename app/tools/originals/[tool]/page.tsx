import type { Metadata } from "next";
import { notFound } from "next/navigation";
import OriginalsWorkbench from "@/components/tools/OriginalsWorkbench";
import { isOriginalsTool, ORIGINALS_TOOLS, ORIGINALS_VISIBLE, ORIGINALS_PUBLISHED } from "@/lib/tools/originals/catalog";
import {originalsCopy} from "@/lib/tools/originals/copy";
import {originalsCanonical,originalsLanguageUrls} from "@/lib/seo/originals";
import {SEO_LOCALES,type SeoLocale} from "@/lib/seo/global-seo";

export async function generateMetadata({params,searchParams}:{params:Promise<{tool:string}>;searchParams:Promise<{lang?:string|string[]}>}):Promise<Metadata>{
  const {tool}=await params;
  if(!ORIGINALS_PUBLISHED||!isOriginalsTool(tool))return {robots:{index:false,follow:false}};
  const {lang}=await searchParams;
  const locale:SeoLocale=typeof lang==="string"&&Object.hasOwn(SEO_LOCALES,lang)?lang as SeoLocale:"zh";
  const entry=ORIGINALS_TOOLS[tool];
  const title=originalsCopy(locale,entry.zh);
  const description=originalsCopy(locale,entry.lead);
  const url=originalsCanonical(tool,locale);
  return {title,description,openGraph:{type:"website",title,description,url},
   alternates:{canonical:url,languages:originalsLanguageUrls(tool)}};
}
export default async function OriginalsPage({params,searchParams}:{params:Promise<{tool:string}>;searchParams:Promise<{maxMiB?:string|string[];lang?:string|string[]}>}){
  const {tool}=await params;
  if(!ORIGINALS_VISIBLE||!isOriginalsTool(tool))notFound();
  const {maxMiB,lang}=await searchParams;
  const parsed=typeof maxMiB==="string"?Number(maxMiB):NaN;
  const limitMiB=Number.isFinite(parsed)&&parsed>=.001&&parsed<=128?parsed:10;
  const initialLang=typeof lang==="string"&&Object.hasOwn(SEO_LOCALES,lang)?lang as SeoLocale:undefined;
  const locale=initialLang??"zh";
  const entry=ORIGINALS_TOOLS[tool];
  const url=originalsCanonical(tool,locale);
  const structuredData={
    "@context":"https://schema.org",
    "@type":"WebApplication",
    "@id":url+"#tool",
    url,
    name:originalsCopy(locale,entry.zh),
    description:originalsCopy(locale,entry.lead),
    applicationCategory:"UtilitiesApplication",
    operatingSystem:"Web",
    inLanguage:SEO_LOCALES[locale].hreflang,
    publisher:{"@type":"Organization",name:"LINGXIFIELD",url:"https://lingxifield.com/"},
  };
  return <>
    {ORIGINALS_PUBLISHED&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(structuredData).replace(/</g,"\\u003c")}}/>}
    <OriginalsWorkbench tool={tool} initialLimitMiB={limitMiB} initialLang={initialLang}/>
  </>;
}
