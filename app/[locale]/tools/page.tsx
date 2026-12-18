import {publicPageMetadata} from "@/lib/seo/page-metadata";
import type {Metadata} from "next";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import ToolsHubV11 from "@/components/tools/ToolsHubV11";
import {notFound} from "next/navigation";
import {LOCALIZED_LOCALES,SEO_LOCALES,isSeoLocale} from "@/lib/seo/global-seo";

type Props={params:Promise<{locale:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>};
export function generateStaticParams(){return LOCALIZED_LOCALES.map(locale=>({locale}))}
export async function generateMetadata(props:Props):Promise<Metadata>{
 const params=await props.params;
 if(!isSeoLocale(params.locale)||params.locale==="zh")return {};
 const locale=params.locale,c=SEO_LOCALES[locale];
 return publicPageMetadata(locale,"/tools",c.toolsTitle,c.toolsDesc);
}
export default async function LocalizedTools(props:Props){
 const params=await props.params;
 if(!isSeoLocale(params.locale)||params.locale==="zh")notFound();
 const search=await props.searchParams;
 return <><Nav/><ToolsHubV11 key={JSON.stringify(search)} initialSearch={search}/><Footer/></>;
}
