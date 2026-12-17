import {notFound} from "next/navigation";
import {AccessDirectory,accessMetadata,type AccessParams} from "@/components/siai/AccessDirectory";
import {isSeoLocale,LOCALIZED_LOCALES} from "@/lib/seo/global-seo";
type Props={params:Promise<{locale:string}>;searchParams:Promise<AccessParams>};
export function generateStaticParams(){return LOCALIZED_LOCALES.map(locale=>({locale}));}
export async function generateMetadata({params,searchParams}:Props){
 const {locale}=await params;
 if(!isSeoLocale(locale)||locale==="zh")notFound();
 return accessMetadata(locale,await searchParams);
}
export default async function Page({params,searchParams}:Props){
 const {locale}=await params;
 if(!isSeoLocale(locale)||locale==="zh")notFound();
 return <AccessDirectory locale={locale} params={await searchParams}/>;
}
