import {notFound} from "next/navigation";
import {CompareDirectory,compareMetadata,type CompareParams} from "@/components/siai/CompareDirectory";
import {isSeoLocale,LOCALIZED_LOCALES} from "@/lib/seo/global-seo";
type Props={params:Promise<{locale:string}>;searchParams:Promise<CompareParams>};
export function generateStaticParams(){return LOCALIZED_LOCALES.map(locale=>({locale}));}
export async function generateMetadata({params}:Props){
 const {locale}=await params;
 if(!isSeoLocale(locale)||locale==="zh")notFound();
 return compareMetadata(locale);
}
export default async function Page({params,searchParams}:Props){
 const {locale}=await params;
 if(!isSeoLocale(locale)||locale==="zh")notFound();
 return <CompareDirectory locale={locale} params={await searchParams}/>;
}
